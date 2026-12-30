-- Run once in the migration transaction. The bid schema is private.
revoke all on schema bid from public;
create table sources (
  id text primary key, last_success timestamptz, next_refresh timestamptz,
  last_size integer, last_error text, failures int not null default 0,
  stale_after interval not null default interval '30 hours'
);
insert into sources(id) values('canadabuys'),('offline');

create table import_runs (
  id bigint generated always as identity primary key,
  source text not null references sources, started timestamptz not null, finished timestamptz,
  actor text not null default session_user, trigger_kind text not null,
  state text not null check(state in ('fetching','staged','published','failed','interrupted')),
  error text, attempts int not null default 0,
  received int not null default 0, inserted int not null default 0, changed int not null default 0,
  unchanged int not null default 0, rejected int not null default 0, missing int not null default 0,
  checksums jsonb not null default '{}', limits jsonb not null
);
create index runs_recent on import_runs(source,id desc);
create unique index single_running on import_runs(source) where state in ('fetching','staged');

create table snapshots (
  run_id bigint references import_runs, resource text, url text, modified text, checksum text not null,
  compressed bytea not null, primary key(run_id,resource)
);
create table rejected_rows (
  run_id bigint references import_runs, resource text, row_number integer, reason text not null,
  primary key(run_id,resource,row_number)
);
create table staged (
  run_id bigint references import_runs, ref text, lot text, data jsonb not null, hash text not null,
  origin text not null, primary key(run_id,ref,lot)
);
create table notices (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null
);
create table source_records (
  source text references sources, ref text, lot text, notice uuid not null unique references notices,
  revision integer not null check(revision>0), last_seen timestamptz not null,
  missing_since timestamptz, primary key(source,ref,lot)
);
create index pending_verification on source_records(source,missing_since) where missing_since is not null;
create table versions (
  notice uuid references notices, revision integer, run_id bigint not null references import_runs,
  hash text not null, origin text not null, data jsonb not null, status text not null,
  published date not null, trades text[] not null,
  primary key(notice,revision), unique(run_id,notice)
);
alter table source_records add foreign key(notice,revision) references versions deferrable initially deferred;
create index version_status on versions(status,published desc);
create index version_trades on versions using gin(trades);
create index version_titles on versions using gin(to_tsvector('simple',data->>'title'||' '||(data->>'titleFr')));
create table lots (
  notice uuid, revision int, code text, evidence text not null,
  primary key(notice,revision,code), foreign key(notice,revision) references versions
);
create table locations (
  notice uuid, revision int, region_en text, region_fr text, quality text not null,
  locality text, province text, position geography(point,4326), km double precision,
  primary key(notice,revision), foreign key(notice,revision) references versions
);
create index locations_point on locations using gist(position);
create index locations_province on locations(province,locality);
create table deadlines (
  notice uuid, revision int, raw_value text not null, source_zone text not null, closes timestamptz,
  primary key(notice,revision), foreign key(notice,revision) references versions
);
create index closing_time on deadlines(closes);
create table documents (
  notice uuid, revision int, language text check(language in ('en','fr')), ordinal integer,
  url text not null, primary key(notice,revision,language,ordinal),
  foreign key(notice,revision) references versions
);
create table change_events (
  notice uuid, revision int, kind text not null, previous_revision int, occurred timestamptz not null,
  primary key(notice,revision), foreign key(notice,revision) references versions,
  foreign key(notice,previous_revision) references versions
);
create view source_health as
select s.*,case when last_success is null then 'never published'
  when last_error is not null or now()-last_success>stale_after then 'stale'
  else 'fresh' end as freshness,
  (select count(*) from source_records r where r.source=s.id and missing_since is not null) as pending
from sources s;
create view current_notices as
select r.*,v.data,v.status,v.published,v.trades,v.origin,d.closes,l.quality,l.locality,l.province,l.km
from source_records r join versions v using(notice,revision)
join deadlines d using(notice,revision) join locations l using(notice,revision);
create view active_notices as
select notice,revision,source,ref,lot,data->>'title' as title,data->>'titleFr' as title_fr,
  data->>'buyer' as buyer, published,closes,quality,locality,province,km,trades
from current_notices where source='canadabuys' and status='Open' and missing_since is null
and closes>now() and published <= (now() at time zone 'America/Toronto')::date;
revoke all on all tables in schema bid from public;
grant usage on schema bid to bid_operator;
grant select on all tables in schema bid to bid_operator;
grant insert,update on sources,import_runs,source_records to bid_operator;
grant insert on notices,versions,locations,deadlines,lots,documents,rejected_rows,change_events to bid_operator;
grant insert,delete on staged,snapshots to bid_operator;
grant usage on all sequences in schema bid to bid_operator;
