import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { connect, migrate } from '../worker/db.ts'
import { filters, query, type Filters } from '../lib/filters.ts'
import { search, safeUrl, getDetail } from '../lib/search.ts'

test('public search in disposable PostgreSQL with 10,000 synthetic notices', async (t) => {
  const name = 'bid_search_' + randomBytes(6).toString('hex')
  const admin = await connect('postgres', true)
  await admin.query('create database ' + name)
  try {
    const db = await connect(name, true)
    try {
      await migrate(db)
      await db.query(`begin;
 insert into bid.import_runs(source,started,state,trigger_kind,limits) values('canadabuys',now(),'published','fixture','{}');
 insert into bid.notices select md5(i::text)::uuid,now() from generate_series(1,10000) i;
 insert into bid.source_records select 'canadabuys','test-'||i,'',md5(i::text)::uuid,1,now(),null,'open' from generate_series(1,10000) i;
 insert into bid.versions(notice,revision,run_id,hash,origin,data,status,published,trades)
 select md5(i::text)::uuid,1,1,'test','open',jsonb_build_object(
   'title','Fictional test work '||i,'titleFr',case when i<=5 then 'Déneigement à Montréal' else 'Test' end,
   'description',case when i=1 then 'Avoid equipment' else 'Example service' end,'buyer','Demo buyer',
   'priceCents',case when i=1 then 250000 end,'currency','CAD','payUnit',case when i=1 then 'Fixed' end,
   'type','Request for Proposal','category','*SRV','amendment','000','closes',''),
   'Open',current_date-1,array['Snow removal'] from generate_series(1,10000) i;
 insert into bid.locations select md5(i::text)::uuid,1,case when i=3 then '*Ontario' end,null,
   case when i=3 then 'region only' when i=4 then 'uncertain' else 'approximate' end,
   case when i not in (3,4) then 'Ottawa' end,case when i not in (3,4) then 'ON' end,
   case when i not in (3,4) then st_setsrid(st_makepoint(-75.58,45.33),4326)::geography end,null from generate_series(1,10000) i;
 insert into bid.deadlines select md5(i::text)::uuid,1,'','UTC-05:00',
   case when i=5 then null when i=2 then now()-interval '1 day' else now()+interval '4 days' end from generate_series(1,10000) i;
 insert into bid.change_events select id,1,'created',null,now() from bid.notices;
 commit;
 analyze bid.versions; analyze bid.source_records; analyze bid.locations; analyze bid.deadlines;
 set role bid_reader`)
      const find = (f: Filters) => search(db, f)
      await t.test('accents, exclusions, numeric budgets, unknowns and geography', async () => {
        assert.equal((await find({ q: 'DENEIGEMENT montreal' })).total, 3)
        assert.equal((await find({ q: 'déneigement', exclude: 'equipment' })).total, 2)
        assert.equal((await find({ min: '2400', max: '2500', unit: 'Fixed' })).total, 1)
        assert.equal((await find({ min: '2600', budget: 'Include unknown' })).total, 9997)
        assert.equal((await find({ place: 'Ottawa', radius: '75', q: 'déneigement' })).total, 1)
        assert.equal((await find({ radius: '75', place: 'Unmapped' })).total, 0)
        assert.equal((await find({ quality: 'Region only' })).list[0].ref, 'test-3')
        assert.equal((await find({ quality: 'Uncertain' })).list[0].ref, 'test-4')
        assert.equal(
          (await find({ days: '7', source: 'CanadaBuys', trade: 'Snow removal' })).total,
          9998,
        )
        assert.equal((await find({ until: '2010-01-01' })).total, 0)
        assert.equal((await find({ after: '2010-01-01', kind: 'Request for Proposal' })).total, 9998)
      })
      await t.test('missing date and expired deadline are never active', async () => {
        const undated = await find({ status: 'Undated' })
        assert.equal(undated.total, 1)
        assert.equal(undated.detail?.closes, null)
        const closed = await find({ status: 'Closed' })
        assert.equal(closed.detail?.state, 'Expired')
        assert.equal((await getDetail(db, closed.list[0].id))?.ref, 'test-2')
        assert.equal((await find({ status: 'All' })).total, 10000)
      })
      await t.test('equal deadline ties have stable, disjoint pages', async () => {
        const first = (await find({ sort: 'Closing soon' })).list.map((n) => n.id)
        const second = (await find({ sort: 'Closing soon', page: '2' })).list.map((n) => n.id)
        assert.deepEqual(
          first,
          (await find({ sort: 'Closing soon' })).list.map((n) => n.id),
        )
        assert.equal(new Set([...first, ...second]).size, 20)
        assert.deepEqual([...first, ...second], [...first, ...second].sort())
      })
      await t.test(
        'reader cannot see snapshots, contacts, offline versions or raw history',
        async () => {
          for (const name of ['snapshots', 'versions', 'current_notices', 'import_runs'])
            await assert.rejects(db.query('select * from bid.' + name), { code: '42501' })
        },
      )
      const samples = []
      for (let i = 0; i < 21; i++) {
        const start = performance.now()
        await find({ q: 'déneigement', trade: 'Snow removal' })
        if (i) samples.push(performance.now() - start)
      }
      const p95 = samples.sort((a, b) => a - b)[18]
      console.log('Warm 10k synthetic bilingual search including detail, 20 runs, p95 ms', p95)
      assert.ok(p95 < 500)
      await t.test('synthetic score invalidation on changes and time expiry', async () => {
        await db.query(`reset role;
        insert into bid.import_runs(source,started,state,trigger_kind,limits) values('canadabuys',now(),'published','fixture','{}');
        insert into bid.versions(notice,revision,run_id,hash,origin,data,status,published,trades)
        select notice,2,2,'changed',origin,data,status,published,trades from bid.versions where notice=md5('1')::uuid;
        create schema auth;
        create table auth.sessions(id uuid,user_id uuid,not_after timestamptz);
        insert into auth.sessions values(md5('session')::uuid,md5('member')::uuid,null);
        select set_config('bid.session',md5('session'),false);
        insert into team.profiles(org) values(md5('company')::uuid);
        insert into team.members values(md5('company')::uuid,md5('member')::uuid,'demo@example.test','Owner')`)
        const seed = `insert into team.scores values(md5('company')::uuid,md5('1')::uuid,1,'synthetic','{}',now()+interval '1 hour')`
        for (const mutation of [
          "update team.profiles set profile='{}'",
          "insert into team.credentials(org) values(md5('company')::uuid)",
          'update team.credentials set expiry=current_date',
          "update bid.locations set locality='Elsewhere' where notice=md5('1')::uuid",
          "update bid.deadlines set closes=now() where notice=md5('1')::uuid",
          "update bid.source_records set missing_since=now() where notice=md5('1')::uuid",
          "update bid.source_records set revision=2 where notice=md5('1')::uuid",
        ]) {
          await db.query(seed)
          await db.query(mutation)
          assert.equal((await db.query('select from team.scores')).rowCount, 0, mutation)
        }
        await db.query(seed)
        await db.query('set role bid_app')
        assert.equal((await db.query('select from team.scores')).rowCount, 1)
        await db.query('reset role; update team.scores set valid_until=now(); set role bid_app')
        assert.equal((await db.query('select from team.scores')).rowCount, 0)
      })
    } finally {
      await db.end()
    }
  } finally {
    await admin.query('drop database ' + name)
    await admin.end()
  }
})
test('URL and link boundaries', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '')
  assert.equal(safeUrl('https://canadabuys.canada.ca.fake.example'), '')
  const f = filters({
    q: 'nettoyage',
    trade: 'Construction,Security',
    page: '2',
    sort: 'Newest',
    min: '-1',
    after: '2026-02-30',
  })
  assert.deepEqual(filters(Object.fromEntries(new URLSearchParams(query(f)))), f)
  assert.equal(f.min, undefined)
  assert.equal(f.after, undefined)
})
