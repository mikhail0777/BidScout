import { Pool, type PoolClient } from 'pg'
import { readFileSync } from 'node:fs'
import type { Account } from './accounts'
import type { JobBody } from './job-input'
import { uuid } from './filters'

export type Job = {
  id: string
  body: JobBody
  deadline: Date
  images: number
  state?: string
  partner: boolean
  reference?: string
  revision: number
  feedback?: string
  duplicate?: boolean
  permit?: string
}
export type Thread = {
  id: string
  post: string
  title: string
  own: boolean
  disabled: boolean
  live: boolean
  basis: string
  availability: string
  proposal: string
  status: string
}
let pool: Pool
export async function market<T>(user: Account | null, run: (db: PoolClient) => Promise<T>) {
  const database = process.env.BIDSCOUT_JOB_TEST_DB || 'postgres'
  if (database !== 'postgres' && !/^jobtest_[a-f0-9]{32}$/.test(database)) throw Error()
  pool ??= new Pool({
    host: '127.0.0.1',
    port: 55439,
    database,
    user: 'bid_app',
    password: readFileSync('.local/bid_app', 'utf8').trim(),
    max: 5,
    statement_timeout: 6000,
  })
  const c = await pool.connect()
  try {
    await c.query('begin')
    if (user) {
      await c.query("select set_config('bid.session',$1,true)", [user.sid])
      if (!(await c.query('select 1 where team.actor()=$1', [user.id])).rowCount) throw Error()
    }
    const out = await run(c)
    await c.query('commit')
    return out
  } catch (e) {
    await c.query('rollback')
    throw e
  } finally {
    c.release(database !== 'postgres')
  }
}
export const regions = async (db: PoolClient) =>
  (await db.query<{ province: string }>('select province from jobs.hourly')).rows.map((x) => x.province)
export async function board(user: Account | null, view: string, q: Record<string, string>) {
  return market(user, async (db) => {
    const flags = (
      await db.query(
        'select jobs.moderator() as mod,jobs.me() is not null as active,exists(select from jobs.partners) as partner',
      )
    ).rows[0]
    const id = uuid.test(q.id) ? q.id : null
    const enabled = await regions(db)
    const admin = view === 'review' && flags.mod
    const own = ['my-posts', 'post'].includes(view)
    const page = Math.max(1, Math.min(10000, parseInt(q.page) || 1))
    let rows: Job[] = []
    if (own || admin) {
      rows = (
        await db.query<Job>(
          `select id,body,deadline,cardinality(photos) as images,revision,feedback,permit,reference,reference is not null as partner,
 case when deadline<=now() and state not in ('Closed','Filled') then 'Expired'
 when state='Open' and not jobs.available(poster,body,reference,permit) then 'Unavailable' else state end as state,
 case when state in ('Draft','Pending') then jobs.duplicate(id,body,reference) end as duplicate
 from jobs.posts where ${admin ? "state='Pending' and deadline>now() and poster<>jobs.me()" : 'poster=jobs.me()'} and ($1::uuid is null or id=$1) order by changed desc,id limit 21 offset $2`,
          [id, (page - 1) * 20],
        )
      ).rows
    } else if (view === 'jobs') {
      rows = (
        await db.query<Job>(
          `select * from jobs.public_posts where ($1::uuid is null or id=$1) and
 ($2='' or body->>'trade'=$2) and ($3='' or body->>'kind'=$3) and
 ($4='' or strpos(lower(body->>'area'),lower($4))>0) and
 ($5='' or to_tsvector('simple',body) @@ plainto_tsquery('simple',$5))
 and ($6='' or body->>'unit'=$6) and ($7='' or body->>'province'=$7)
 order by deadline,id limit 21 offset $8`,
          [
            id,
            q.trade || '',
            q.kind || '',
            q.area || '',
            q.q || '',
            q.unit || '',
            q.province || '',
            (page - 1) * 20,
          ],
        )
      ).rows
    }
    const counts = (
      await db.query(
        'select count(*) filter(where partner)::int as partners,count(*) filter(where not partner)::int as direct from jobs.public_posts',
      )
    ).rows[0]
    const threads =
      user && view === 'inbox'
        ? (
            await db.query<Thread>(
              'select i.*,c.* from jobs.conversations() c join jobs.interests i on i.id=c.thread order by updated desc',
            )
          ).rows
        : []
    const history = threads.some((t) => t.id === id)
      ? (
          await db.query(
            'select sender=jobs.me() as mine,body,sent from jobs.messages where thread=$1 order by sent,id',
            [id],
          )
        ).rows
      : []
    const reports = admin
      ? (
          await db.query(
            "select r.id,r.reason,p.body->>'title' as title from jobs.reports r join jobs.posts p on p.id=r.post where r.resolved is null order by r.created",
          )
        ).rows
      : []
    const holds = admin ? (await db.query('select person from jobs.suspended')).rows : []
    const audit = admin
      ? (
          await db.query(
            "select action,at,target from jobs.audit where action in ('approve','return','suspend','reinstate','dismiss') order by at desc limit 12",
          )
        ).rows
      : []
    const mine = !!(
      user &&
      id &&
      view === 'jobs' &&
      (await db.query('select from jobs.posts where poster=jobs.me() and id=$1', [id])).rowCount
    )
    return { flags, rows, threads, history, reports, holds, audit, counts, enabled, id, mine, page }
  })
}
