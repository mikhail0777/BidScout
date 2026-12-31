-- Only the two public classification fields are added to the discovery reader.
create view bid.classifications as
 select c.notice id,concat_ws(' ',c.data->>'unspsc',c.data->>'gsin') codes
 from bid.current_notices c join bid.listings l on l.id=c.notice;
grant select on bid.classifications to bid_reader;

create table team.scores (
 org uuid references team.profiles on delete cascade,
 notice uuid, revision integer, formula text not null,
 result jsonb not null check(jsonb_typeof(result)='object'),
 valid_until timestamptz not null,
 primary key(org,notice),
 foreign key(notice,revision) references bid.versions
);
create index score_notice on team.scores(notice);
create table team.feedback (
 org uuid references team.profiles on delete cascade,
 notice uuid, revision integer,
 reason text not null check(reason in ('Not interested','Wrong trade','Wrong location','Expired work')),
 recorded timestamptz not null default now(),
 primary key(org,notice,revision),
 foreign key(notice,revision) references bid.versions
);
alter table team.scores enable row level security;
alter table team.feedback enable row level security;
create policy read_scores on team.scores for select using
 (team.level(org) in ('Owner','Manager') and valid_until>now());
create policy write_scores on team.scores for insert with check(team.level(org) in ('Owner','Manager'));
create policy decisions on team.feedback using(team.level(org) in ('Owner','Manager'));
grant select,insert on team.scores to bid_app;
grant select,insert,delete on team.feedback to bid_app;

-- Serialize refreshes with edits. No broad delete privilege on computed results.
create function team.begin_scoring(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if team.level(target) not in ('Owner','Manager') or team.level(target) is null then raise exception 'Denied'; end if;
 perform 1 from team.profiles where org=target for update;
 delete from team.scores where org=target;
end $$;
revoke all on function team.begin_scoring(uuid) from public;
grant execute on function team.begin_scoring(uuid) to bid_app;
create function team.invalidate_profile() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 delete from team.scores where org=coalesce(new.org,old.org);
 return null;
end $$;
create trigger clear_profile_scores after update on team.profiles for each row execute function team.invalidate_profile();
create trigger clear_credential_scores after insert or update or delete on team.credentials for each row execute function team.invalidate_profile();
create function team.invalidate_notice() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 delete from team.scores where notice=new.notice;
 return null;
end $$;
create trigger clear_notice_scores after update of revision,missing_since on bid.source_records
 for each row when (old.revision is distinct from new.revision or old.missing_since is distinct from new.missing_since)
 execute function team.invalidate_notice();
create trigger clear_location_scores after update on bid.locations for each row execute function team.invalidate_notice();
create trigger clear_deadline_scores after update on bid.deadlines for each row execute function team.invalidate_notice();
