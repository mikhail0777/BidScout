-- Private preparation material never joins the public catalogue.
create table team.documents(
 org uuid, notice uuid, version integer check(version>0), revision integer not null,
 label text not null, amendment boolean not null, digest text not null, body bytea,
 pages jsonb not null check(jsonb_array_length(pages) between 1 and 80),
 created timestamptz default now() not null, actor uuid default team.actor() not null,
 primary key(org,notice,version), unique(org,notice,digest),
 foreign key(org,notice) references team.bids on delete cascade,
 check(octet_length(body) between 1 and 5242880)
);
create table team.requirements(
 org uuid, notice uuid, id uuid default gen_random_uuid(), version integer, page integer,
 category text not null, quote text, entry text not null check(length(entry) between 1 and 700),
 state text default 'Review' not null check(state in ('Review','Approved','Dismissed','Superseded')),
 method text not null check(method in ('Manual','Rules','Model')),
 reviewed_revision integer, created timestamptz default now() not null,
 primary key(org,notice,id), foreign key(org,notice) references team.bids on delete cascade,
 foreign key(org,notice,version) references team.documents on delete cascade,
 check((method='Manual' and version is null and quote is null and page is null) or
       (method<>'Manual' and version is not null and page is not null and page>0 and quote is not null))
);
create unique index unique_quote on team.requirements(org,notice,version,page,category,md5(quote));
create table team.estimates(
 org uuid,notice uuid, inputs jsonb not null,cost bigint not null check(cost>=0),
 price bigint not null check(price>=cost), approved boolean not null,updated timestamptz default now(),
 primary key(org,notice), foreign key(org,notice) references team.bids on delete cascade
);
create table team.proposals(
 org uuid, notice uuid, number integer check(number>0), basis text not null, sections jsonb not null,
 actor uuid default team.actor() not null,created timestamptz default now() not null,
 primary key(org,notice,number), foreign key(org,notice) references team.bids on delete cascade
);
create table team.analysis(
 org uuid, notice uuid, version integer, cache_key text, model text not null,
 started timestamptz not null default now(),attempts integer not null default 1 check(attempts between 1 and 3),
 state text not null check(state in ('Running','Failed','Cancelled','Complete')),
 reserved integer not null check(reserved>=0), units integer generated always as ((state='Complete')::integer) stored,
 elapsed_ms integer,primary key(org,notice,version,cache_key),
 foreign key(org,notice,version) references team.documents on delete cascade
);
create index monthly_usage on team.analysis(org,started);
alter table team.documents enable row level security;
alter table team.requirements enable row level security;
alter table team.estimates enable row level security;
alter table team.proposals enable row level security;
alter table team.analysis enable row level security;
create policy prepare on team.documents to bid_app using(team.level(org) in ('Owner','Manager'));
create policy prepare on team.requirements to bid_app using(team.level(org) in ('Owner','Manager'));
create policy prepare on team.estimates to bid_app using(team.level(org) in ('Owner','Manager'));
create policy prepare on team.proposals to bid_app using(team.level(org) in ('Owner','Manager'));
create policy prepare on team.analysis to bid_app using(team.level(org) in ('Owner','Manager'));
grant select,insert on team.documents,team.proposals to bid_app;
grant select,insert,update(entry,state,reviewed_revision) on team.requirements to bid_app;
grant select,insert,update(inputs,cost,price,approved,updated) on team.estimates to bid_app;
grant select,insert,update(state,attempts,started,elapsed_ms,reserved) on team.analysis to bid_app;
