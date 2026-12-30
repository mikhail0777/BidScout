import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { connect, migrate } from '../worker/db.ts'
import { fields, type Notice } from '../worker/canadabuys.ts'
import { authorize, refresh, nextRefresh, thresholds } from '../worker/pipeline.ts'
import { retry, validate, stage } from '../worker/inputs.ts'
import { stats } from '../worker/canadabuys.ts'

const fixed = new Date('2026-12-30T18:05:58.393Z')
const name = 'bid_test_' + randomBytes(6).toString('hex')
const demo = {
  id: 'A',
  title: 'Janitorial Services Ottawa',
  titleFr: 'Entretien ménager à Ottawa',
  buyer: 'Fictional organisation',
  published: '2026-12-01',
  status: 'Open',
  category: '*SRV',
  closes: '2027-01-01T13:00:00',
  descriptionFr: 'Ligne une,\r\nligne deux',
  attachments: 'https://example.invalid/one.pdf,https://example.invalid/two.pdf',
}
type Row = Partial<Notice> & { lotId?: string }
function csv(...rows: Row[]) {
  return [
    ...[Object.values(fields).join(',') + ',bidscoutLotId'],
    ...rows.map((row) => {
      const data: Row = { ...demo, ...row }
      return [...(Object.keys(fields) as (keyof typeof fields)[]), 'lotId' as const]
        .map((k) => '"' + (data[k] ?? '').replaceAll('"', '""') + '"')
        .join(',')
    }),
  ].join('\r\n')
}
test('isolated PostgreSQL + PostGIS, fixed clock lifecycle and failure recovery', async (t) => {
  const admin = await connect('postgres', true)
  await admin.query('create database ' + name)
  try {
    const owner = await connect(name, true)
    const db = await connect(name)
    const other = await connect(name)
    try {
      await migrate(owner)
      await migrate(owner)
      await t.test('migration mismatch rolls back and preserves prior metadata', async () => {
        const before = (await owner.query('select checksum from migrations where version=2')).rows[0]
          .checksum
        await owner.query("update migrations set checksum='test' where version=2")
        await assert.rejects(migrate(owner), /checksum mismatch/)
        await owner.query('update migrations set checksum=$1 where version=2', [before])
        await migrate(owner)
      })
      const read = async (sql: string) => (await db.query(sql)).rows
      const importFile = (text: string, overrides = {}) =>
        refresh(db, {
          source: 'offline',
          now: fixed,
          load: async () => ({ bytes: Buffer.from(text) }),
          ...overrides,
        })
      const a = csv({})
      const extension = { amendment: '001', amended: '2026-12-20', closes: '2027-02-02T13:00:00' }
      const amended = csv(extension)
      const cancelled = csv({ ...extension, status: 'Cancelled', amendment: '002' })
      const active = async () =>
        (
          await db.query(
            "select ref from current_notices where status='Open' and missing_since is null and closes>$1 and ref='A'",
            [fixed],
          )
        ).rowCount
      await t.test('database authorization, least privilege and source lock', async () => {
        await assert.rejects(authorize(owner), /operator required/)
        await owner.query('set role pg_read_all_settings')
        await assert.rejects(owner.query('select * from bid.snapshots'), { code: '42501' })
        await owner.query('reset role')
        await assert.rejects(db.query('delete from versions'), { code: '42501' })
        await other.query('select pg_advisory_lock(681533,1)')
        await assert.rejects(importFile(a), /source busy/)
        await other.query('select pg_advisory_unlock_all()')
      })
      await t.test('A twice, deadline extension, omitted, then explicit cancellation', async () => {
        assert.equal((await importFile(a)).inserted, 1)
        assert.equal((await importFile(a)).unchanged, 1)
        assert.equal((await importFile(amended)).changed, 1)
        assert.equal(await active(), 1)
        // Allow one missing identity in a one-record test using a complete replacement file.
        const limits = { drop: 1, missing: 1, rejected: 0 }
        assert.equal((await importFile(csv({ id: 'B' }), { limits })).missing, 1)
        assert.equal(await active(), 0)
        assert.deepEqual(
          await read(
            "select status,revision,missing_since is not null as pending from current_notices where ref='A'",
          ),
          [{ status: 'Open', revision: 2, pending: true }],
        )
        assert.equal((await importFile(cancelled, { limits })).changed, 1)
        await importFile(cancelled)
        assert.equal(await active(), 0)
        const history = await read(
          "select v.notice,v.revision,v.status,d.raw_value,e.kind from source_records r join versions v on v.notice=r.notice join deadlines d on (d.notice,d.revision)=(v.notice,v.revision) join change_events e on (e.notice,e.revision)=(v.notice,v.revision) where r.ref='A' order by v.revision",
        )
        assert.equal(new Set(history.map((v) => v.notice)).size, 1)
        assert.deepEqual(
          history.map((v) => [v.revision, v.status, v.raw_value, v.kind]),
          [
            [1, 'Open', demo.closes, 'created'],
            [2, 'Open', extension.closes, 'deadline'],
            [3, 'Cancelled', extension.closes, 'cancelled'],
          ],
        )
        assert.equal((await read("select * from source_records where ref='A'")).length, 1)
        assert.equal(
          (
            await read(
              "select * from documents where notice=(select notice from source_records where ref='A')",
            )
          ).length,
          6,
        )
        const row = (await read("select data,closes from current_notices where ref='A'"))[0]
        assert.equal(row.data.descriptionFr, demo.descriptionFr)
        assert.equal(row.closes.toISOString(), '2027-02-02T18:00:00.000Z')
      })
      await t.test('empty, schema rename, invalid CSV and row quarantine retain last good', async () => {
        for (const input of [
          '',
          csv(),
          a.replace(fields.title, 'renamed'),
          a.slice(0, -1),
          csv({ id: '' }),
          a + ',extra',
        ]) {
          await assert.rejects(importFile(input))
          assert.equal((await read("select revision from current_notices where ref='A'"))[0].revision, 3)
        }
        assert.equal((await read('select * from rejected_rows')).length >= 6, true)
        assert.equal(
          (await read("select freshness from source_health where id='offline'"))[0].freshness,
          'stale',
        )
      })
      await t.test(
        'backend termination before commit rolls back and abandoned run is recovered',
        async () => {
          const crashed = await connect(name)
          crashed.on('error', () => {})
          const pid = (await crashed.query('select pg_backend_pid() as pid')).rows[0].pid
          await assert.rejects(
            refresh(crashed, {
              source: 'offline',
              now: fixed,
              load: async () => ({ bytes: Buffer.from(amended) }),
              beforeCommit: async () => {
                assert.equal(await active(), 0)
                await owner.query('select pg_terminate_backend($1,5000)', [pid])
              },
            }),
          )
          await crashed.end().catch(() => {})
          assert.equal(
            (await read('select state from import_runs order by id desc limit 1'))[0].state,
            'staged',
          )
          assert.equal(await active(), 0)
          await importFile(cancelled)
          assert.equal((await read("select * from import_runs where state='interrupted'")).length, 1)
          assert.equal((await read('select * from staged')).length, 0)
          assert.equal(await active(), 0)
        },
      )
      await t.test('confirmed reopening, repeats and lots with similar titles', async () => {
        const reopened = csv({ ...extension, amendment: '003' })
        await importFile(reopened)
        await importFile(reopened)
        assert.equal(await active(), 1)
        assert.equal((await read('select kind from change_events where revision=4'))[0].kind, 'reopened')
        const withLots = csv(
          { ...extension, amendment: '003' },
          { id: 'C', lotId: '001' },
          { id: 'C', lotId: '002' },
          { id: 'D' },
          { id: 'E', title: 'Snow clearing Lot 7' },
          { id: '' },
        )
        const result = await importFile(withLots, { limits: { ...thresholds({}), rejected: 0.2 } })
        assert.equal(result.rejected, 1)
        assert.equal(result.inserted, 4)
        assert.deepEqual(
          (await read('select code from lots order by code')).map((r) => r.code),
          ['001', '002', '7'],
        )
        await assert.rejects(importFile(reopened), /size drop/)
        assert.equal((await read('select * from current_notices where missing_since is null')).length, 5)
        assert.equal((await read('select * from snapshots')).length, 3)
        assert.equal((await read('select * from active_notices')).length, 0)
      })
      await t.test('scheduled time, persisted skip and stale banner state', async () => {
        assert.equal(nextRefresh(fixed).toISOString(), '2026-12-31T13:45:00.000Z')
        assert.equal((await importFile(a, { scheduled: true })).skipped, true)
        await owner.query(
          "update sources set last_error=null,last_success=now()-interval '31 hours' where id='offline'",
        )
        assert.equal(
          (await read("select freshness from source_health where id='offline'"))[0].freshness,
          'stale',
        )
      })
    } finally {
      await Promise.all([db.end(), other.end(), owner.end()])
    }
  } finally {
    await admin.query('drop database ' + name)
    await admin.end()
  }
})
test('bounded transient retries and permanent errors (simulated transport)', async () => {
  let count = 0
  const sometimes = async () => {
    if (++count < 3) throw { status: 503 }
    return 1
  }
  const wait = async () => {}
  assert.equal(await retry(sometimes, wait), 1)
  count = 0
  await assert.rejects(
    retry(async () => {
      count++
      throw { status: 429 }
    }, wait),
  )
  assert.equal(count, 3)
  count = 0
  await assert.rejects(
    retry(async () => {
      count++
      throw { status: 403 }
    }, wait),
  )
  assert.equal(count, 1)
})
test('normalized hash, conflict quarantine and history confirmation by exact identity', async () => {
  const select = async (rows: Row[]) =>
    validate(Buffer.from(csv(...rows)), 'history', [], stats(), new Set([JSON.stringify(['A', ''])]))
  const a = [...(await select([{ id: 'B', status: 'Expired' }, { status: 'Withdrawn' }])).values()]
  assert.equal(a.length, 1)
  assert.equal(stage(a[0], 'history').data.state, 'Withdrawn')
  const normalized = {
    ...a[0],
    descriptionFr: demo.descriptionFr.normalize('NFD').replace('\r\n', '\n'),
  }
  assert.equal(stage(a[0], 'open').hash, stage(normalized, 'new').hash)
  await assert.rejects(select([{}, { status: 'Cancelled' }]), /conflicting identifier/)
  await assert.rejects(select([{}, { title: 'Different work' }]), /conflicting identifier/)
  assert.throws(() => thresholds({ BID_MAX_DROP: '1.1' }), /invalid threshold/)
})
