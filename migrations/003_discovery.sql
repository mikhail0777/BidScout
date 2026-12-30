create extension if not exists unaccent with schema public;
-- Build the searchable text on the write side. Never expose contact columns or raw snapshots.
create function bid.clean_text(s text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(regexp_replace(coalesce(s,''),'<[^>]*>',' ','g'),
    '[[:alnum:]_.%+-]+@[[:alnum:].-]+','[email removed]','g'),
    '(\+?1[-. ]?)?\(?[0-9]{3}\)?[-. ][0-9]{3}[-. ][0-9]{4}','[telephone removed]','g')
$$;
create function bid.normalize(s text) returns text language sql stable as $$
 select lower(public.unaccent(coalesce(s,'')))
$$;
create function bid.vector_for(d jsonb) returns tsvector language sql stable as $$
 select setweight(to_tsvector('simple',bid.normalize(concat_ws(' ',d->>'title',d->>'titleFr',d->>'id',d->>'solicitation'))),'A')
 ||setweight(to_tsvector('simple',bid.normalize(concat_ws(' ',d->>'buyer',d->>'buyerFr',d->>'city',d->>'region',d->>'regionFr',d->>'trades',d->>'unspsc',d->>'gsin'))),'B')
 ||to_tsvector('simple',bid.normalize(bid.clean_text(concat_ws(' ',d->>'description',d->>'descriptionFr'))))
$$;
alter table bid.versions add column search_text tsvector;
update bid.versions set search_text=bid.vector_for(data);
create function bid.fill_search() returns trigger language plpgsql as $$
begin new.search_text:=bid.vector_for(new.data); return new; end
$$;
create trigger index_notice before insert or update of data on bid.versions
for each row execute function bid.fill_search();
create index versions_fulltext on bid.versions using gin(search_text);
create index versions_publication on bid.versions(published desc,notice);
create view bid.listings as
select c.notice as id,c.ref,c.lot,c.revision,c.source,c.last_seen,c.published,c.closes,
case when c.status<>'Open' then c.status when c.closes<=now() then 'Expired'
 when c.missing_since is not null then 'Unconfirmed' when c.closes is null then 'Undated' else 'Open' end as state,
c.quality,c.locality,c.province,l.position,l.region_en,l.region_fr,v.search_text,
c.data->>'title' as title,c.data->>'titleFr' as title_fr,c.data->>'buyer' as buyer,c.data->>'buyerFr' as buyer_fr,
c.data->>'type' as kind,c.data->>'category' as category,c.data->>'solicitation' as solicitation,
c.data->>'amendment' as amendment,c.data->>'amended' as amended,c.data->>'closes' as raw_date,
c.data->>'url' as url,c.data->>'urlFr' as url_fr,
case when c.data->>'currency'='CAD' then (c.data->>'priceCents')::bigint end as cents,c.data->>'payUnit' as pay_unit,
case when cardinality(c.trades)>0 then c.trades
when c.data->>'category' like '%*SRV%' and bid.normalize(c.data->>'title') ~ 'security guard|intrusion alarm|access control' then array['Security']
when c.data->>'category' like '%*CNST%' then array['Construction']
when c.data->>'category' like '%*GD%' then array['Goods']
when c.data->>'category' like '%*SRV%' then array['Other services']
else array['Unclassified'] end as trades
from bid.current_notices c join bid.versions v using(notice,revision) join bid.locations l using(notice,revision)
where c.source='canadabuys' and c.published <= (now() at time zone 'America/Toronto')::date;
create view bid.detail_text as select c.notice id,bid.clean_text(c.data->>'description') as body,
 bid.clean_text(c.data->>'descriptionFr') as body_fr,c.data->'lots' as lots
 from bid.current_notices c join bid.listings a on c.notice=a.id;
create view bid.public_history as select v.notice id,v.revision,v.data->>'amended' as amended,v.data->>'amendment' as amendment,
 e.occurred,e.kind,d.closes from bid.versions v join bid.change_events e using(notice,revision)
 join bid.deadlines d using(notice,revision) join bid.listings a on v.notice=a.id;
create view bid.public_docs as select a.id,d.language,d.ordinal,d.url from bid.documents d
 join bid.listings a on (d.notice,d.revision)=(a.id,a.revision);
create view bid.public_health as select last_success,source_modified,freshness from bid.source_health where id='canadabuys';
grant usage on schema bid to bid_reader;
grant select on bid.listings,bid.detail_text,bid.public_history,bid.public_docs,bid.public_health to bid_reader;
