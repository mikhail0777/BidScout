create schema team;
revoke all on schema team from public;
grant usage on schema team to bid_app;
alter default privileges revoke execute on functions from public;

create table team.profiles(
 org uuid primary key default gen_random_uuid(),
 profile jsonb not null default '{}',
 updated timestamptz not null default now()
);
create table team.members(
 org uuid references team.profiles on delete cascade,
 person uuid not null, email text not null,
 access text not null check(access in ('Owner','Manager','Member','Viewer')),
 primary key(org,person)
);
create index by_person on team.members(person);
create table team.credentials(
 org uuid primary key references team.profiles on delete cascade,
 qualification text, expiry date, insurance text
);
create table team.files(
 org uuid references team.profiles on delete cascade,
 id uuid default gen_random_uuid(), body text not null check(octet_length(body)<=65536),
 created timestamptz default now(),primary key(org,id)
);
create table team.invites(
 org uuid references team.profiles on delete cascade,
 id uuid default gen_random_uuid(),email text not null,
 access text not null check(access in ('Manager','Member','Viewer')),
 digest text unique not null, expires timestamptz not null default now()+interval '7 days',
 primary key(org,id), unique(org,email)
);

-- Resolve a live Supabase session, never an actor supplied by the browser.
create function team.actor() returns uuid language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 return (select user_id from auth.sessions where id=nullif(current_setting('bid.session',true),'')::uuid
 and (not_after is null or not_after>now()));
end $$;
create function team.level(target uuid) returns text language sql stable security definer set search_path=pg_catalog as $$
 select access from team.members where org=target and person=team.actor()
$$;
create function team.create_org() returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare target uuid;
begin
 insert into team.profiles default values returning org into target;
 insert into team.members values(target,team.actor(),(select email from auth.users where id=team.actor() and email_confirmed_at is not null),'Owner');
 return target;
end $$;
create function team.join_org(code text) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare entry team.invites;
begin
 delete from team.invites where digest=encode(sha256(convert_to(code,'UTF8')),'hex')
 and expires>now() and email=(select email from auth.users where id=team.actor() and email_confirmed_at is not null)
 returning * into strict entry;
 insert into team.members values(entry.org,team.actor(),entry.email,entry.access);
 return entry.org;
end $$;
create function team.manage(target uuid, who uuid, new_role text) returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform 1 from team.profiles where org=target for update;
 if team.level(target) is distinct from 'Owner' then raise exception 'Denied'; end if;
 if new_role='Remove' then
 delete from team.members where org=target and person=who;
 else
 update team.members set access=new_role where org=target and person=who;
 end if;
 if not found or not exists(select from team.members where org=target and access='Owner') then raise exception 'Keep an owner'; end if;
end $$;
create function team.erase() returns void language plpgsql security definer set search_path=pg_catalog as $$
declare who uuid:=team.actor();
begin
 perform 1 from auth.users where id=who for update;
 if who is null then raise exception 'Denied'; end if;
 perform 1 from team.profiles where org in(select org from team.members where person=who) order by org for update;
 if exists(select from team.members m where person=who and access='Owner' and not exists
 (select from team.members n where n.org=m.org and n.person<>who and n.access='Owner')) then raise exception 'Keep an owner'; end if;
 delete from team.members where person=who;
 delete from team.invites where email=(select email from auth.users where id=who);
 delete from auth.users where id=who;
end $$;

alter table team.members enable row level security;
create policy roster on team.members for select using(person=team.actor() or team.level(org)='Owner');
alter table team.invites enable row level security;
create policy owners on team.invites using(team.level(org)='Owner') with check(team.level(org)='Owner');
alter table team.profiles enable row level security;
create policy view_profile on team.profiles for select using(team.level(org) is not null);
create policy edit_profile on team.profiles for update using(team.level(org) in ('Owner','Manager'));
create policy close_org on team.profiles for delete using(team.level(org)='Owner');
alter table team.credentials enable row level security;
create policy qualifications on team.credentials using(team.level(org) in ('Owner','Manager'));
alter table team.files enable row level security;
create policy documents on team.files using(team.level(org) in ('Owner','Manager'));

grant execute on all functions in schema team to bid_app;
grant select on team.members to bid_app;
grant select,delete,update(profile,updated) on team.profiles to bid_app;
grant select,insert,update,delete on team.credentials,team.files to bid_app;
grant select(org,id,email,access,expires),insert,delete on team.invites to bid_app;
alter default privileges grant execute on functions to public;
