-- Queries are separated by a marker so each statement uses typed bind parameters.
-- The worker runs all of them inside one transaction.
create temp table delta on commit drop as
select s.*,coalesce(r.notice,gen_random_uuid()) as notice,coalesce(r.revision,0)+1 as revision,
       v.status previous_status, v.data->>'closingUTC' previous_close
from staged s join import_runs i on i.id=s.run_id
left join source_records r on (r.source,r.ref,r.lot)=(i.source,s.ref,s.lot)
left join versions v on (v.notice,v.revision)=(r.notice,r.revision)
where s.run_id=$1 and v.hash is distinct from s.hash
-- next
insert into notices select d.notice,i.started from delta d join import_runs i on i.id=d.run_id where revision=1
-- next
insert into versions(notice,revision,run_id,hash,origin,data,status,published,trades)
select notice,revision,run_id,hash,origin,data, data->>'state',(data->>'published')::date,
array(select jsonb_array_elements_text(data->'trades')) from delta
-- next
insert into deadlines select notice,revision,data->>'closes','UTC-05:00',(data->>'closingUTC')::timestamptz from delta
-- next
insert into locations
select notice,revision,data->>'region',data->>'regionFr',data->>'quality',data->>'city',data->>'province',
  case when data ? 'lon' then ST_SetSRID(ST_MakePoint((data->>'lon')::float8,(data->>'lat')::float8),4326)::geography end,
  (data->>'km')::float8 from delta
-- next
insert into lots
select notice,revision,code,case when lot<>'' then 'provided identifier' else 'explicit title label' end
from delta cross join lateral jsonb_array_elements_text(data->'lots') t(code)
-- next
insert into documents
select notice,revision,language,ordinal,url from delta
cross join (values ('en','attachments'),('fr','attachmentsFr')) as langs(language,field)
cross join lateral regexp_split_to_table(data->>field,',\s*(?=https?://)') with ordinality t(url,ordinal)
where url<>''
-- next
insert into change_events
select notice,revision,
  case when revision=1 then 'created'
    when data->>'state'<>previous_status then case data->>'state' when 'Open' then 'reopened'
      when 'Cancelled' then 'cancelled' when 'Withdrawn' then 'withdrawn' else 'closed' end
    when data->>'closingUTC' is distinct from previous_close then 'deadline'
    else 'amended' end,
  nullif(revision-1,0),i.started from delta d join import_runs i on i.id=d.run_id
-- next
insert into source_records(source,ref,lot,notice,revision,last_seen)
select i.source,d.ref,d.lot,d.notice,d.revision,i.started from delta d join import_runs i on i.id=d.run_id
where revision=1
-- next
update source_records r set last_seen=i.started,missing_since=null,
  latest_origin=s.origin,
  revision=coalesce(d.revision,r.revision)
from staged s join import_runs i on i.id=s.run_id left join delta d using(run_id,ref,lot)
where s.run_id=$1 and (r.source,r.ref,r.lot)=(i.source,s.ref,s.lot)
-- next
update source_records r set missing_since=coalesce(r.missing_since,i.started)
from import_runs i,versions v
where i.id=$1 and r.source=i.source and (v.notice,v.revision)=(r.notice,r.revision) and v.status='Open'
and not exists(select 1 from staged s where (s.run_id,s.ref,s.lot)=(i.id,r.ref,r.lot))
-- next
update import_runs i set inserted=(select count(*) from delta where revision=1),
changed=(select count(*) from delta where revision>1),
unchanged=(select count(*) from staged where run_id=i.id)-(select count(*) from delta),
missing=(select count(*) from source_records where source=i.source and missing_since is not null),
state='published',finished=clock_timestamp() where i.id=$1 returning inserted,changed,unchanged,missing,received,rejected
