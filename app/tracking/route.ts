import { NextResponse } from 'next/server'
import { session, workspace, transaction, membership, origin, unsubscribe } from '../../lib/accounts'
import { filters, uuid } from '../../lib/filters'
import { read } from '../../lib/database'
import { download } from '../../lib/tracking'
import { stages, kinds, zones, cadences, stamp } from '../../lib/bids'
const deny = () => new Response('This request is unavailable.', { status: 403 })
const go = (path: string) => NextResponse.redirect(new URL(path, origin), 303)
export async function GET(req: Request) {
  const u = await session()
  if (!u) return deny()
  const q = new URL(req.url).searchParams
  if (q.has('format')) return download(u, q.get('org') || '', q.get('format') || '').catch(deny)
  return tracked(u).catch(deny)
}
async function tracked(u: NonNullable<Awaited<ReturnType<typeof session>>>) {
  const { current } = await workspace(u)
  const ids = current
    ? await transaction(u, async (db) =>
        (await db.query('select notice from team.bids where org=$1', [current.org])).rows.map(
          (r) => r.notice,
        ),
      )
    : []
  return NextResponse.json(
    { org: current?.org, edit: current?.edit, ids },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
export async function POST(req: Request) {
  if (Number(req.headers.get('content-length') ?? Infinity) > 20000) return deny()
  const f = await req.formData()
  const get = (name: string) => String(f.get(name) || '').trim()
  const action = get('action'),
    org = get('org'),
    id = get('id')
  const code = new URL(req.url).searchParams.get('code')
  if (code && uuid.test(code) && (get('List-Unsubscribe') === 'One-Click' || action === 'unsubscribe')) {
    await unsubscribe(code)
    return go('/unsubscribe?done=1')
  }
  if (req.headers.get('origin') !== origin) return deny()
  const user = await session()
  if (!user) return deny()
  const alerts = '/app/alerts',
    detail = '/app/bids?id=' + encodeURIComponent(id)
  return transaction(user, async (db) => {
    const role = await membership(db, user, org)
    const manage = ['Manager', 'Owner'].includes(role)
    if (action === 'search') {
      const query = filters(Object.fromEntries(new URLSearchParams(get('query'))))
      delete query.selected
      delete query.page
      await db.query('insert into team.searches(org,filters) values($1,$2) on conflict do nothing', [
        org,
        query,
      ])
      return go(alerts + '?notice=saved')
    }
    if (action === 'forget') {
      await db.query('delete from team.searches where org=$1 and id=$2', [org, id])
      return go(alerts)
    }
    if (action === 'preferences') {
      const cadence = get('cadence'),
        zone = get('zone')
      if (
        !cadences.includes(cadence) ||
        !zones.includes(zone) ||
        !['delivery', 'quiet_from', 'quiet_to'].every((k) => /^([01]\d|2[0-3]):[0-5]\d$/.test(get(k)))
      )
        return deny()
      await db.query(
        `insert into team.preferences(org,enabled,cadence,zone,delivery,quiet_from,quiet_to,reminders)
 values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(org,person) do update set enabled=$2,cadence=$3,zone=$4,delivery=$5,quiet_from=$6,quiet_to=$7,reminders=$8`,
        [
          org,
          get('enabled') === 'on',
          cadence,
          zone,
          get('delivery'),
          get('quiet_from'),
          get('quiet_to'),
          !!get('reminders'),
        ],
      )
      return go(alerts + '?notice=saved')
    }
    if (action === 'pause') {
      await db.query('update team.preferences set enabled=false where org=$1 and person=$2', [
        org,
        user.id,
      ])
      return go(alerts + '?notice=saved')
    }
    if (!uuid.test(id)) return deny()
    const activity = async (kind: string, entry: string) =>
      db.query('insert into team.activities(org,notice,kind,entry) values($1,$2,$3,$4)', [
        org,
        id,
        kind,
        entry,
      ])
    if (action === 'save') {
      if (
        !manage ||
        !(await read((c) => c.query("select id from bid.listings where id=$1 and state='Open'", [id])))
          .data.rowCount
      )
        return deny()
      if (
        (
          await db.query('insert into team.bids(org,notice) values($1,$2) on conflict do nothing', [
            org,
            id,
          ])
        ).rowCount
      )
        await activity('Saved', 'Added to the team workspace')
      return go(detail)
    }
    if (
      !(
        await db.query(
          'select 1 from team.bids where org=$1 and notice=$2 and team.can_edit(org,notice) for update',
          [org, id],
        )
      ).rowCount
    )
      return deny()
    const entry = get('entry')
    if (action === 'move') {
      const stage = get('stage'),
        date = get('submitted'),
        ref = get('reference')
      if (!stages.includes(stage) || ref.length > 100) return deny()
      if (stage === 'Submitted') {
        if (
          get('confirm') !== 'on' ||
          !/^\d{4}-\d\d-\d\d$/.test(date) ||
          date > Temporal.Now.plainDateISO('America/Toronto').toString()
        )
          return go(detail + '&confirm=1')
        await db.query(
          'update team.bids set stage=$3,submitted=$4,reference=$5 where org=$1 and notice=$2',
          [org, id, stage, date, ref],
        )
      } else await db.query('update team.bids set stage=$3 where org=$1 and notice=$2', [org, id, stage])
      await activity(
        'Progress',
        stage + (stage === 'Submitted' ? ' · Manually confirmed ' + date + ' ' + ref : ''),
      )
    } else if (action === 'assign' && manage) {
      const who = get('assigned') || null
      const assignee = who
        ? (await db.query('select email from team.roster($1) where person=$2', [org, who])).rows[0]
        : null
      if (who && !assignee) return deny()
      await db.query('update team.bids set assigned=$3 where org=$1 and notice=$2', [org, id, who])
      await activity('Assignment', assignee?.email || 'Unassigned')
    } else if (action === 'note' && entry && entry.length <= 2000) await activity('Note', entry)
    else if (action === 'task' && entry && entry.length <= 150 && kinds.includes(get('kind'))) {
      let due
      try {
        due = Temporal.PlainDateTime.from(get('due'))
          .toZonedDateTime('America/Toronto', { disambiguation: 'reject' })
          .toInstant()
          .toString()
      } catch {
        return go(detail + '&time=verify')
      }
      await db.query('insert into team.tasks(org,notice,label,kind,due) values($1,$2,$3,$4,$5)', [
        org,
        id,
        entry,
        get('kind'),
        due,
      ])
      await activity(get('kind'), entry + ' · ' + stamp(due))
    } else if (action === 'toggle') {
      const row = (
        await db.query(
          'update team.tasks set done=not done where org=$1 and notice=$2 and id=$3 returning done,label',
          [org, id, get('task')],
        )
      ).rows[0]
      if (!row) return deny()
      await activity(row.done ? 'Completed' : 'Reopened', row.label)
    } else return deny()
    return go(get('board') ? '/app/bids?view=board' : detail)
  }).catch(deny)
}
