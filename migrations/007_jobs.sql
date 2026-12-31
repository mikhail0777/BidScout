create schema jobs;
revoke all on schema jobs from public;
grant usage on schema jobs to bid_app;

-- Provisioned out of band. Organization ownership conveys no platform rights.
create table jobs.staff(person uuid primary key);
create table jobs.partners(person uuid primary key, permit text not null check(length(permit)>4), expires timestamptz not null);
create table jobs.hourly(province text primary key);
create table jobs.suspended(person uuid primary key);
create table jobs.posts(
 id uuid primary key default gen_random_uuid(), poster uuid not null,
 body jsonb not null, deadline timestamptz not null,
 state text not null default 'Draft' check(state in ('Draft','Pending','Open','Paused','Closed','Filled','Returned')),
 approved_title text, revision int not null default 1, photos bytea[] not null default '{}',
 reference text, permit text, feedback text,
 created timestamptz default now(), changed timestamptz default now(),published timestamptz,
 unique(poster,reference),check(cardinality(photos)<=3),
 check(body->>'kind' in ('Residential','Commercial','Subcontract','Hourly')),
 check((body->>'cents')::bigint between 1 and 99999999999)
);
create index open_posts on jobs.posts(state,deadline);
create index post_search on jobs.posts using gin(to_tsvector('simple',body));
create table jobs.interests(
 id uuid primary key default gen_random_uuid(),post uuid references jobs.posts on delete cascade,
 respondent uuid not null, proposal text not null, basis text not null, availability text not null,
 status text default 'Interested' check(status in ('Interested','Shortlisted','Declined','Hired')),
 updated timestamptz default now(),unique(post,respondent)
);
create table jobs.messages(id uuid primary key default gen_random_uuid(), thread uuid references jobs.interests on delete cascade,
 sender uuid not null, body text not null check(length(body) between 1 and 2000),sent timestamptz default clock_timestamp());
create index conversation on jobs.messages(thread,sent);
create table jobs.blocks(person uuid,target uuid,primary key(person,target));
create table jobs.reports(id uuid primary key default gen_random_uuid(),reporter uuid not null,target uuid not null,
 post uuid references jobs.posts on delete cascade, reason text not null,created timestamptz default now(),resolved timestamptz);
create table jobs.audit(id bigint generated always as identity primary key,actor uuid not null,action text not null,
 target uuid, at timestamptz default clock_timestamp());
create index throttling on jobs.audit(actor,at);

create function jobs.me() returns uuid language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 return (select id from auth.users where id=team.actor() and email_confirmed_at is not null
 and not exists(select from jobs.suspended where person=id));
end $$;
create function jobs.moderator() returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from jobs.staff where person=jobs.me())
$$;
create function jobs.available(who uuid,info jsonb,ref text,permit_code text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select not exists(select from jobs.suspended where person=who)
 and (info->>'kind'<>'Hourly' or exists(select from jobs.hourly where province=info->>'province'))
 and (ref is null or exists(select from jobs.partners where person=who and permit=permit_code and expires>now()))
$$;
create function jobs.blocked(a uuid,b uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from jobs.blocks where (person,target) in ((a,b),(b,a))) or exists(select from jobs.suspended where person in (a,b))
$$;
create view jobs.public_posts with (security_barrier=true) as
 select id,body,deadline,cardinality(photos) as images,published,reference is not null as partner
 from jobs.posts where state='Open' and deadline>now() and jobs.available(poster,body,reference,permit);
create function jobs.photo(item uuid,idx int) returns bytea language sql stable security definer set search_path=pg_catalog as $$
 select photos[idx] from jobs.posts where id=item and (poster=jobs.me() or jobs.moderator() or exists(select from jobs.public_posts where id=item))
$$;
create function jobs.participant(item uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from jobs.interests i join jobs.posts p on p.id=i.post where i.id=item and jobs.me() in (p.poster,i.respondent))
$$;
create function jobs.conversations() returns table(thread uuid,title text,own boolean,disabled boolean,live boolean) language sql stable security definer set search_path=pg_catalog as $$
 select i.id,p.approved_title,p.poster=jobs.me(),jobs.blocked(i.respondent,p.poster),
 exists(select from jobs.public_posts where id=p.id) and i.status not in ('Declined','Hired')
 from jobs.interests i join jobs.posts p on p.id=i.post where jobs.me() in (p.poster,i.respondent)
$$;
create function jobs.duplicate(item uuid,info jsonb,ref text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from jobs.posts where id is distinct from item and state not in ('Closed','Returned','Filled') and deadline>now()
 and (lower(reference)=lower(ref) or (bid.normalize(body->>'title')=bid.normalize(info->>'title')
 and bid.normalize(body->>'area')=bid.normalize(info->>'area') and body->>'province'=info->>'province' and body->>'start'=info->>'start')))
 or exists(select from bid.listings l where l.state='Open' and
 (lower(ref) in (lower(l.ref),lower(l.solicitation)) or (bid.normalize(info->>'title') in (bid.normalize(l.title),bid.normalize(l.title_fr)) and bid.normalize(l.locality)=bid.normalize(info->>'area'))))
$$;

alter table jobs.posts enable row level security;
alter table jobs.interests enable row level security;
alter table jobs.messages enable row level security;
alter table jobs.reports enable row level security;
alter table jobs.partners enable row level security;
alter table jobs.audit enable row level security;
alter table jobs.staff enable row level security;
alter table jobs.blocks enable row level security;
alter table jobs.suspended enable row level security;
create policy own_posts on jobs.posts for select to bid_app using(poster=jobs.me() or jobs.moderator() and (state='Pending' or exists(select from jobs.reports where post=posts.id and resolved is null)));
create policy participants on jobs.interests for select to bid_app using(jobs.participant(id));
create policy participants on jobs.messages for select to bid_app using(jobs.participant(thread));
create policy reviewers on jobs.reports for select to bid_app using(jobs.moderator());
create policy permission on jobs.partners for select to bid_app using(person=jobs.me() and expires>now());
create policy reviewers on jobs.audit for select to bid_app using(jobs.moderator());
create policy reviewers on jobs.suspended for select to bid_app using(jobs.moderator());
grant select on jobs.public_posts,jobs.posts,jobs.interests,jobs.messages,jobs.reports,jobs.partners,jobs.hourly,jobs.audit,jobs.suspended to bid_app;

create function jobs.guard(who uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if who is null then raise exception 'Denied';end if;
 perform pg_advisory_xact_lock(7107,hashtext(who::text));
 if (select count(*) from jobs.audit where actor=who and at>now()-interval '1 minute')>=30 then raise exception 'Slow down';end if;
end $$;

create function jobs.draft(item uuid,version int,info jsonb,until_time timestamptz,pics bytea[],ref text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare who uuid:=jobs.me(); permission text; saved uuid;
begin
 perform jobs.guard(who);
 if ref is not null then
 select permit into strict permission from jobs.partners where person=who and expires>now();
 end if;
 if jsonb_typeof(info)<>'object' or not (info ?& array['kind','role','title','area','trade','province','scope','unit','cents','start','end'])
 or info-array['role','kind','trade','province','area','unit','cents','hours','start','end','title','scope','tools','qualifications']::text[] <> '{}'::jsonb
 or info::text like '%@%' or info->>'area' ~ '[0-9]' or (info->>'kind'='Hourly')<>(info->>'unit'='Hourly')
 then raise exception 'Invalid fields';end if;
 if until_time<=now() or until_time>now()+interval '180 days' or not jobs.available(who,info,ref,permission) then raise exception 'Unavailable';end if;
 if item is null then
 insert into jobs.posts(poster,body,deadline,photos,reference,permit) values(who,info,until_time,coalesce(pics,'{}'),ref,permission) returning id into saved;
 else
 update jobs.posts set body=info,deadline=until_time,photos=coalesce(pics,photos),state='Draft',feedback=null,revision=revision+1,changed=now()
 where id=item and revision=version and poster=who and reference is not distinct from ref and permit is not distinct from permission
 returning id into strict saved;
 end if;
 insert into jobs.audit(actor,action,target) values(who,'Preview',saved);
 return saved;
end $$;

create function jobs.act(op text,item uuid,version int,content text,basis_text text,available_text text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare who uuid:=jobs.me(); p jobs.posts; t jobs.interests; r jobs.reports; other uuid; result uuid; nextstate text;
begin
 perform jobs.guard(who);
 if op in ('dismiss','suspend') and jobs.moderator() then
 select * into strict r from jobs.reports where id=item and resolved is null for update;
 if op='suspend' then
 if r.target=who or exists(select from jobs.staff where person=r.target) then raise exception 'Denied';end if;
 insert into jobs.suspended values(r.target) on conflict do nothing;
 update jobs.posts set state='Returned',feedback='Account under review',revision=revision+1 where poster=r.target and state in ('Open','Pending');
 end if;
 update jobs.reports set resolved=now() where id=item;
 other:=r.target;
 elsif op='reinstate' and jobs.moderator() then
 delete from jobs.suspended where person=item;
 if not found then raise exception 'Denied'; end if;
 other:=item;
 else
 if op in ('message','shortlist','decline','hire','block','reportThread') then
 select * into strict p from jobs.posts where id=(select post from jobs.interests where id=item) for update;
 select * into strict t from jobs.interests where id=item and who in (respondent,p.poster) for update;
 other:=case when who=p.poster then t.respondent else p.poster end;
 result:=item;
 else
 select * into strict p from jobs.posts where id=item for update;
 other:=p.poster;
 end if;
 if op='block' then
 insert into jobs.blocks values(who,other) on conflict do nothing;
 elsif op in ('report','reportThread') and who<>other and length(content) between 3 and 500 and (op='reportThread' or exists(select from jobs.public_posts where id=p.id)) then
 insert into jobs.reports(reporter,target,post,reason) values(who,other,p.id,content);
 elsif op in ('message','interest','shortlist','decline','hire') then
 if not exists(select from jobs.public_posts where id=p.id) or jobs.blocked(who,other) or who=other or t.status in ('Declined','Hired') then raise exception 'Unavailable';end if;
 if op='interest' and length(content) between 1 and 2000 and length(basis_text) between 1 and 120 and length(available_text) between 1 and 160 then
 insert into jobs.interests(post,respondent,proposal,basis,availability) values(p.id,who,content,basis_text,available_text)
 on conflict(post,respondent) do update set proposal=excluded.proposal,basis=excluded.basis,availability=excluded.availability,updated=now()
 where jobs.interests.status not in ('Declined','Hired') returning id into strict result;
 elsif op='message' then
 insert into jobs.messages(thread,sender,body) values(t.id,who,content);
 update jobs.interests set updated=now() where id=t.id;
 elsif who=p.poster and op in ('shortlist','decline','hire') then
 update jobs.interests set status=case op when 'shortlist' then 'Shortlisted' when 'decline' then 'Declined' else 'Hired' end,updated=now() where id=item;
 if op='hire' then nextstate:='Filled'; end if;
 else raise exception 'Denied';end if;
 elsif version=p.revision then
 if who=p.poster then
 if op='submit' and p.state='Draft' then nextstate:='Pending';
 elsif op='pause' and p.state='Open' then nextstate:='Paused';
 elsif op='close' and p.state not in ('Closed','Filled') then nextstate:='Closed';
 elsif op='fill' and p.state='Open' then nextstate:='Filled';
 else raise exception 'Denied';end if;
 elsif jobs.moderator() and p.state='Pending' then
 if op='approve' then
 perform pg_advisory_xact_lock(7107,0);
 if jobs.duplicate(p.id,p.body,p.reference) then raise exception 'Possible duplicate';end if;
 nextstate:='Open';
 elsif op='return' and length(content) between 3 and 500 then nextstate:='Returned';
 else raise exception 'Denied';end if;
 else raise exception 'Denied';end if;
 if nextstate in ('Pending','Open') and (p.deadline<=now() or not jobs.available(p.poster,p.body,p.reference,p.permit)) then raise exception 'Unavailable'; end if;
 else raise exception 'Denied';end if;
 if nextstate is not null then
 update jobs.posts set state=nextstate,changed=now(),revision=revision+1,
 approved_title=case when op='approve' then body->>'title' else approved_title end,
 feedback=case when op='return' then content end,published=case when op='approve' then now() else published end where id=p.id;
 end if;
 end if;
 insert into jobs.audit(actor,action,target) values(who,op,case when op in ('suspend','reinstate','dismiss','block') then other else item end);
 return result;
end $$;

create function jobs.erase() returns void language plpgsql security definer set search_path=pg_catalog as $$
declare who uuid:=team.actor();
begin
 delete from jobs.posts where poster=who;
 delete from jobs.interests where respondent=who;
 delete from jobs.blocks where who in (person,target);
 delete from jobs.reports where who in (reporter,target);
 delete from jobs.staff where person=who;
 delete from jobs.suspended where person=who;
 delete from jobs.partners where person=who;
end $$;
revoke execute on all functions in schema jobs from public;
grant execute on function jobs.me(),jobs.moderator(),jobs.available(uuid,jsonb,text,text),jobs.photo(uuid,int),jobs.participant(uuid),jobs.conversations(),jobs.duplicate(uuid,jsonb,text),jobs.draft(uuid,int,jsonb,timestamptz,bytea[],text),jobs.act(text,uuid,int,text,text,text),jobs.erase() to bid_app;
