import { membership, transaction, type Account } from './accounts'
import { read } from './database'
import { calendar, csv, deadlines, type Milestone } from './bids'
import type { Filters } from './filters'

export type Bid = {
  notice: string
  title: string
  buyer: string
  ref: string
  stage: string
  assigned: string | null
  reference: string
  submitted: string
  state: string
  closes: Date | null
  dates: Milestone[]
}
export type Task = { id: string; notice: string; kind: string; label: string; due: Date; done: boolean }
export type Activity = { entry: string; kind: string; created: Date; actor: string }
export async function portfolio(user: Account, org: string, id?: string) {
  return transaction(user, async (db) => {
    const role = await membership(db, user, org)
    const manage = role === 'Owner' || role === 'Manager'
    const saved = (
      await db.query<Bid>(
        'select notice,stage,assigned,submitted::text,reference from team.bids where org=$1 order by saved_at desc',
        [org],
      )
    ).rows
    const tasks = (await db.query<Task>('select * from team.tasks where org=$1 order by due', [org]))
      .rows
    const roster = (
      await db.query<{ person: string; email: string }>('select * from team.roster($1)', [org])
    ).rows
    const history = id
      ? (
          await db.query<Activity>(
            'select * from team.activities where org=$1 and notice=$2 order by created desc',
            [org, id],
          )
        ).rows
      : []
    const catalog = await read(
      async (c) =>
        (
          await c.query(
            `select l.id,l.ref,coalesce(nullif(l.title,''),l.title_fr) title,l.buyer,l.state,l.closes,concat_ws(' ',d.body,d.body_fr) body
 from bid.listings l join bid.detail_text d using(id) where l.id=any($1::uuid[])`,
            [saved.map((b) => b.notice)],
          )
        ).rows,
    )
    const bids = saved.map((b) => {
      const n = catalog.data.find((r) => r.id === b.notice)
      return {
        ...b,
        title: n?.title || 'Notice unavailable',
        buyer: n?.buyer || '',
        ref: n?.ref || '',
        state: n?.state || 'Verify',
        closes: n?.closes,
        dates: deadlines(n?.body || '', n?.closes ?? null),
      }
    })
    return { bids, tasks, history, roster, manage, role, health: catalog.health }
  })
}
export function agenda(bids: Bid[], tasks: Task[]) {
  const now = Date.now()
  return bids
    .filter((b) => b.state === 'Open' && !['Submitted', 'Won', 'Lost', 'Passed'].includes(b.stage))
    .flatMap((b) => [
      ...b.dates.map((d, i) => ({ ...d, bid: b, id: b.notice + '-' + i })),
      ...tasks
        .filter((t) => t.notice === b.notice && !t.done)
        .map((t) => ({ label: t.kind + ' · ' + t.label, bid: b, at: t.due, id: t.id })),
    ])
    .filter((d) => !d.at || +d.at > now)
    .sort((a, b) => (a.at?.getTime() ?? Infinity) - (b.at?.getTime() ?? Infinity))
}
export async function download(user: Account, org: string, format: string) {
  const { bids, tasks, roster } = await portfolio(user, org)
  const ics = format === 'ics'
  const data = ics
    ? calendar(
        agenda(bids, tasks).flatMap((d) =>
          d.at ? [{ at: d.at, title: d.label + ' · ' + d.bid.title, id: d.id }] : [],
        ),
      )
    : csv([
        [
          'Notice',
          'Title',
          'Buyer',
          'Source status',
          'Closing UTC',
          'Progress',
          'Assignee',
          'Submitted',
          'Reference',
        ],
        ...bids.map((b) => [
          b.ref,
          b.title,
          b.buyer,
          b.state,
          b.closes?.toISOString() || '',
          b.stage,
          roster.find((r) => r.person === b.assigned)?.email || '',
          b.submitted || '',
          b.reference || '',
        ]),
      ])
  return new Response(data, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': (ics ? 'text/calendar' : 'text/csv') + '; charset=utf-8',
      'Content-Disposition': 'attachment; filename="bids.' + (ics ? 'ics' : 'csv') + '"',
    },
  })
}
export async function inbox(user: Account, org: string) {
  return transaction(user, async (db) => {
    await membership(db, user, org)
    const rows = async (sql: string) => (await db.query(sql, [org, user.id])).rows
    const searches = (await rows(
      'select id,filters from team.searches where org=$1 and person=$2 order by created desc',
    )) as { id: string; filters: Filters }[]
    const settings = (
      await rows(
        'select enabled,cadence,zone,delivery,quiet_from,quiet_to,reminders,bounced from team.preferences where org=$1 and person=$2',
      )
    )[0]
    const log = await rows(
      'select * from team.consent where org=$1 and person=$2 order by recorded desc limit 8',
    )
    const events = await rows(
      `select notice,event,reason,state,due,deadline,sent,revision from team.outbox where org=$1 and person=$2 and state<>'suppressed' order by (state='pending') desc,due limit 100`,
    )
    const { data, health } = await read(
      async (c) =>
        (
          await c.query(
            "select id,coalesce(nullif(title,''),title_fr) title,state,revision,closes from bid.listings where id=any($1::uuid[])",
            [events.map((e) => e.notice)],
          )
        ).rows,
    )
    return {
      searches,
      settings,
      log,
      health,
      events: events.map((e) => ({ ...e, n: data.find((n) => n.id === e.notice) })),
    }
  })
}
