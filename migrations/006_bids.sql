create table team.bids(
 org uuid references team.profiles on delete cascade,
 notice uuid references bid.notices, saved_at timestamptz default now() not null,
 stage text default 'Saved' not null check(stage in ('Saved','Reviewing','Preparing','Submitted','Won','Lost','Passed')),
 assigned uuid,submitted date, reference text,
 primary key(org,notice),foreign key(org,assigned) references team.members(org,person) on delete set null (assigned),
 check(stage<>'Submitted' or submitted is not null)
);
create table team.activities(
 org uuid, notice uuid,id uuid default gen_random_uuid(),created timestamptz not null default now(),
 actor uuid default team.actor(),kind text not null,entry text not null,
 primary key(org,notice,id),foreign key(org,notice) references team.bids on delete cascade
);
create table team.tasks(
 org uuid,notice uuid,id uuid default gen_random_uuid(),label text not null,
 kind text not null check(kind in ('Task','Mandatory site visit','Questions due')),
 due timestamptz not null, done boolean not null default false,
 primary key(org,notice,id), foreign key(org,notice) references team.bids on delete cascade
);
create function team.can_edit(target uuid,item uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from team.bids where org=target and notice=item and
 (team.level(target) in ('Owner','Manager') or (team.level(target)='Member' and assigned=team.actor())))
$$;
create function team.roster(target uuid) returns table(person uuid,email text) language sql stable security definer set search_path=pg_catalog as $$
 select person,email from team.members where org=target and team.level(target) in ('Owner','Manager')
$$;
revoke all on function team.can_edit(uuid,uuid),team.roster(uuid) from public;
grant execute on function team.can_edit(uuid,uuid),team.roster(uuid) to bid_app;
alter table team.bids enable row level security;
alter table team.activities enable row level security;
alter table team.tasks enable row level security;
create policy view_bids on team.bids for select to bid_app using(team.level(org) is not null);
create policy save_bid on team.bids for insert to bid_app with check(team.level(org) in ('Owner','Manager') and stage='Saved');
create policy move_bid on team.bids for update to bid_app using(team.can_edit(org,notice))
 with check(team.level(org) in ('Owner','Manager') or (team.level(org)='Member' and assigned=team.actor()));
create policy view_activity on team.activities for select to bid_app using(team.level(org) is not null);
create policy add_activity on team.activities for insert to bid_app with check(team.can_edit(org,notice) and actor=team.actor());
create policy view_tasks on team.tasks for select to bid_app using(team.level(org) is not null);
create policy edit_tasks on team.tasks to bid_app using(team.can_edit(org,notice));
grant select,insert,update(stage,assigned,submitted,reference) on team.bids to bid_app;
grant select,insert on team.activities to bid_app;
grant select,insert,update(done) on team.tasks to bid_app;

create table team.searches(
 org uuid,person uuid default team.actor(),id uuid default gen_random_uuid(), filters jsonb not null,
 created timestamptz not null default now(),primary key(org,person,id),unique(org,person,filters),
 foreign key(org,person) references team.members on delete cascade
);
create table team.preferences(
 org uuid,person uuid default team.actor(), enabled boolean not null default false,
 cadence text not null check(cadence in ('Instant','Daily','Weekly')),
 zone text not null, delivery time not null,quiet_from time not null, quiet_to time not null,
 reminders boolean not null,token uuid not null unique default gen_random_uuid(),
 bounced boolean not null default false, changed timestamptz not null default now(),
 primary key(org,person),foreign key(org,person) references team.members on delete cascade
);
create table team.consent(
 org uuid,person uuid, recorded timestamptz default clock_timestamp(),enabled boolean,cadence text,zone text,
 foreign key(org,person) references team.preferences on delete cascade
);
create table team.watches(
 org uuid,person uuid,notice uuid references bid.notices,primary key(org,person,notice),
 foreign key(org,person) references team.preferences on delete cascade
);
create table team.outbox(
 org uuid,person uuid,notice uuid,revision integer,event text,reason text not null,
 created timestamptz not null default now(),due timestamptz not null default now(),deadline timestamptz,
 state text not null default 'pending' check(state in ('pending','captured','suppressed','failed')),
 attempts integer not null default 0,sent timestamptz, receipt text,
 primary key(person,notice,revision,event),
 foreign key(org,person) references team.preferences on delete cascade,
 foreign key(notice,revision) references bid.versions
);
create index pending_alerts on team.outbox(due) where state='pending';
create table team.attempts(
 person uuid,notice uuid,revision integer,event text,attempt integer,at timestamptz,outcome text,
 primary key(person,notice,revision,event,attempt),
 foreign key(person,notice,revision,event) references team.outbox on delete cascade
);
alter table team.searches enable row level security;
alter table team.preferences enable row level security;
alter table team.consent enable row level security;
alter table team.watches enable row level security;
alter table team.outbox enable row level security;
alter table team.attempts enable row level security;
create policy personal on team.searches to bid_app using(person=team.actor() and team.level(org) is not null);
create policy personal on team.preferences to bid_app using(person=team.actor() and team.level(org) is not null);
create policy personal on team.consent for select to bid_app using(person=team.actor() and team.level(org) is not null);
create policy personal on team.outbox for select to bid_app using(person=team.actor() and team.level(org) is not null);
grant select,insert,delete on team.searches to bid_app;
grant select,insert(org,enabled,cadence,zone,delivery,quiet_from,quiet_to,reminders),
 update(enabled,cadence,zone,delivery,quiet_from,quiet_to,reminders) on team.preferences to bid_app;
grant select on team.outbox,team.consent to bid_app;

create function team.record_consent() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 insert into team.consent(org,person,enabled,cadence,zone) values(new.org,new.person,new.enabled,new.cadence,new.zone);
 if not new.enabled or new.bounced then
 update team.outbox set state='suppressed' where org=new.org and person=new.person and state='pending';
 end if;
 return null;
end $$;
create trigger consent_log after insert or update on team.preferences for each row execute function team.record_consent();
create function team.opt_out(code uuid) returns void language sql security definer set search_path=pg_catalog as $$
 update team.preferences set enabled=false where token=code and enabled
$$;
revoke all on function team.opt_out(uuid) from public;
grant execute on function team.opt_out(uuid) to bid_app;

-- A revision and its watch notifications commit or roll back together.
create function team.changed() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 update team.outbox set state='suppressed' where notice=new.notice and state='pending'
 and (event='New match' or event like 'Reminder%');
 insert into team.outbox(org,person,notice,revision,event,reason)
 select p.org,p.person,new.notice,new.revision,e.kind,'A notice you follow changed'
 from team.preferences p join bid.change_events e on e.notice=new.notice and e.revision=new.revision
 where p.enabled and not p.bounced and
 (exists(select from team.bids b where b.org=p.org and b.notice=new.notice)
 or exists(select from team.watches w where (w.org,w.person,w.notice)=(p.org,p.person,new.notice)))
 on conflict do nothing;
 return null;
end $$;
create trigger enqueue_change after update of revision on bid.source_records for each row
 when (old.revision is distinct from new.revision) execute function team.changed();

grant usage on schema team,bid to bid_notify;
grant select on bid.listings,bid.detail_text,bid.public_history,bid.public_health,bid.sources to bid_notify;
grant select on team.bids,team.tasks,team.preferences,team.searches,team.watches,team.outbox to bid_notify;
grant insert,delete on team.watches to bid_notify;
grant insert,update on team.outbox to bid_notify;
grant insert on team.attempts to bid_notify;
grant update(bounced) on team.preferences to bid_notify;
create policy dispatch on team.bids for select to bid_notify using(true);
create policy dispatch on team.tasks for select to bid_notify using(true);
create policy dispatch on team.preferences to bid_notify using(true);
create policy dispatch on team.searches for select to bid_notify using(true);
create policy dispatch on team.watches to bid_notify using(true);
create policy dispatch on team.outbox to bid_notify using(true);
create policy dispatch on team.attempts to bid_notify using(true);
create view team.recipients as select p.*,m.email from team.preferences p join team.members m using(org,person);
grant select on team.recipients to bid_notify;
