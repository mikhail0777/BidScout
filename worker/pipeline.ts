import type { Client } from 'pg'
import { readFile } from 'node:fs/promises'
import { stats } from './canadabuys.ts'
import {
  Failure,
  live,
  retain,
  validate,
  stage,
  state,
  type Kind,
  type Load,
  type Rejection,
} from './inputs.ts'

export type Source = 'offline' | 'canadabuys'
type Options = {
  source: Source
  load?: Load
  now?: Date
  scheduled?: boolean
  beforeCommit?: () => Promise<void>
  limits?: ReturnType<typeof thresholds>
}
export function thresholds(env: Record<string,string|undefined> = process.env) {
  function fraction(name: string, fallback: number) {
    const value = Number(env[name] ?? fallback)
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new Failure('invalid threshold')
    return value
  }
  return {
    drop: fraction('BID_MAX_DROP', 0.25),
    rejected: fraction('BID_MAX_REJECTED', 0.02),
    missing: fraction('BID_MAX_MISSING', 0.25),
  }
}

export function nextRefresh(now: Date) {
  const date = new Date(now)
  date.setUTCHours(13, 45, 0, 0)
  if (date <= now) date.setUTCDate(date.getUTCDate() + 1)
  return date
}

export async function authorize(db: Client) {
  const result = await db.query(
    "select current_user='bid_operator' and session_user='bid_operator' as allowed",
  )
  if (!result.rows[0].allowed) throw new Failure('operator required')
}

export async function refresh(db: Client, options: Options) {
  await authorize(db)
  const { source, scheduled = false, now = new Date(), limits = thresholds() } = options
  if ((source === 'offline') !== !!options.load) throw new Failure('input isolation')
  const lock = [681533, source === 'offline' ? 1 : 2]
  if (!(await db.query('select pg_try_advisory_lock($1,$2) as locked', lock)).rows[0].locked)
    throw new Failure('source busy')
  const bad: Rejection[] = []
  let received = 0,
    run: string | undefined,
    inTransaction = false
  try {
    // Owning the session lock proves no other worker can still publish this run.
    const abandoned = await db.query(
      "update import_runs set state='interrupted',error='session lost',finished=$2 where source=$1 and state in ('fetching','staged') returning id",
      [source, now],
    )
    if (abandoned.rowCount) {
      await db.query('delete from staged where run_id=any($1::bigint[])', [
        abandoned.rows.map((r) => r.id),
      ])
      await db.query("update sources set last_error='interrupted',next_refresh=null where id=$1", [
        source,
      ])
    }
    const previous = (await db.query('select * from sources where id=$1', [source])).rows[0]
    if (scheduled && previous.next_refresh && previous.next_refresh > now) return { skipped: true }
    if (source === 'canadabuys') {
      const recent = await db.query(
        "select 1 from import_runs where source=$1 and started>$2::timestamptz-interval '1 minute' limit 1",
        [source, now],
      )
      if (recent.rowCount) throw new Failure('wait one minute between requests')
    }
    const trigger = scheduled ? 'scheduled' : source === 'offline' ? 'local' : 'manual'
    run = (
      await db.query(
        "insert into import_runs(source,started,state,trigger_kind,limits) values($1,$2,'fetching',$3,$4) returning id",
        [source, now, trigger, limits],
      )
    ).rows[0].id as string
    const load = options.load ?? (await live(db, run))
    if (source === 'offline') await db.query('update import_runs set attempts=1 where id=$1', [run])
    async function read(kind: Kind, wanted?: Set<string>) {
      const info = stats()
      const input = await load(kind)
      await retain(db, run!, kind, input)
      const start = bad.length
      try {
        const records = await validate(input.bytes, kind, bad, info, wanted)
        if ((bad.length - start) / info.received > limits.rejected) throw new Failure('reject threshold')
        return records
      } finally {
        received += info.received
      }
    }
    const open = await read('open')
    if (!open.size) throw new Failure('empty snapshot')
    if (previous.last_size && open.size < previous.last_size * (1 - limits.drop))
      throw new Failure('size drop')
    const rows = new Map([...open].map(([k, n]) => [k, stage(n, 'open')]))
    if (source === 'canadabuys') {
      const recent = await read('new')
      for (const [key, n] of recent) if (!rows.has(key)) rows.set(key, stage(n, 'new'))
    }
    const current = (
      await db.query(
        "select ref,lot,missing_since from current_notices where source=$1 and status='Open'",
        [source],
      )
    ).rows
    const prior = current.filter((r) => !r.missing_since)
    const absent = (r: { ref: string; lot: string }) => !rows.has(JSON.stringify([r.ref, r.lot]))
    if (prior.filter(absent).length > prior.length * limits.missing) throw new Failure('identity drop')
    const wanted = new Set(current.filter(absent).map((r) => JSON.stringify([r.ref, r.lot])))
    if (wanted.size && source === 'canadabuys') {
      const confirmations = await read('history', wanted)
      for (const [key, n] of confirmations) if (state(n) !== 'Open') rows.set(key, stage(n, 'history'))
    }
    const values = [...rows.values()]
    for (let i = 0; i < values.length; i += 100) {
      await db.query(
        'insert into staged select $1,* from jsonb_to_recordset($2) as r(ref text,lot text,data jsonb,hash text,origin text)',
        [run, JSON.stringify(values.slice(i, i + 100))],
      )
    }
    await db.query("update import_runs set state='staged',received=$2,rejected=$3 where id=$1", [
      run,
      received,
      bad.length,
    ])
    const statements = (await readFile(new URL('./publish.sql', import.meta.url), 'utf8')).split(
      '-- next',
    )
    await db.query('begin')
    inTransaction = true
    let summary
    for (const sql of statements) {
      const result = await db.query(sql, sql.includes('$1') ? [run] : [])
      if (result.rows.length) summary = result.rows[0]
    }
    await db.query(
      "update sources set last_size=$2,last_success=$3,next_refresh=$4,last_error=null,failures=0,source_modified=(select modified::timestamptz from snapshots where run_id=$5 and resource='open') where id=$1",
      [source, open.size, now, nextRefresh(now), run],
    )
    await db.query('delete from staged where run_id=$1', [run])
    await quarantine(db, run, bad)
    await options.beforeCommit?.()
    await db.query('commit')
    inTransaction = false
    return { run, ...summary }
  } catch (error) {
    if (inTransaction) await db.query('rollback')
    const reason = error instanceof Failure ? error.message : 'fetch or database failure'
    if (run) {
      await quarantine(db, run, bad)
      await db.query('delete from staged where run_id=$1', [run])
      await db.query(
        "update import_runs set state='failed',finished=clock_timestamp(),error=$2,received=$3,rejected=$4 where id=$1",
        [run, reason, received, bad.length],
      )
      await db.query(
        'update sources set last_error=$2,failures=failures+1,next_refresh=$3 where id=$1',
        [source, reason, nextRefresh(now)],
      )
    }
    throw error
  } finally {
    try {
      await db.query(
        'delete from snapshots where (run_id,resource) in (select run_id,resource from (select s.*,row_number() over(partition by resource order by run_id desc) num from snapshots s join import_runs i on i.id=s.run_id where i.source=$1) t where num>3)',
        [source],
      )
    } finally {
      await db.query('select pg_advisory_unlock($1,$2)', lock)
    }
  }
}
async function quarantine(db: Client, run: string, bad: Rejection[]) {
  if (bad.length)
    await db.query(
      'insert into rejected_rows select $1,* from jsonb_to_recordset($2) as r(resource text,num int,reason text) on conflict do nothing',
      [run, JSON.stringify(bad)],
    )
}
