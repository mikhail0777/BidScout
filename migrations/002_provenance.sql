-- A reference can move from New to Open without a material change.
alter table source_records add column latest_origin text check(latest_origin in ('open','new','history'));
update source_records r set latest_origin=v.origin from versions v
where (v.notice,v.revision)=(r.notice,r.revision);
create or replace view current_notices as
select r.source,r.ref,r.lot,r.notice,r.revision,r.last_seen,r.missing_since,
  v.data,v.status,v.published,v.trades,r.latest_origin as origin,d.closes,l.quality,l.locality,l.province,l.km
from source_records r join versions v using(notice,revision)
join deadlines d using(notice,revision) join locations l using(notice,revision);

alter table sources add column source_modified timestamptz;
update sources s set source_modified=(
  select x.modified::timestamptz from snapshots x join import_runs i on x.run_id=i.id
  where i.source=s.id and state='published' and resource='open' order by i.id desc limit 1);
create or replace view source_health as
select s.id,s.last_success,s.next_refresh,s.last_size,s.last_error,s.failures,s.stale_after,
  case when last_success is null then 'never published'
    when last_error is not null or now()-last_success>stale_after or now()-source_modified>stale_after then 'stale'
    else 'fresh' end as freshness,
  (select count(*) from source_records r where r.source=s.id and missing_since is not null) as pending,
  s.source_modified
from sources s;
