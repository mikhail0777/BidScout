import { Client } from 'pg'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { deadlines, deliveryTime, local, stamp, type Timing } from '../lib/bids.ts'
import { filters, labels } from '../lib/filters.ts'
import { getDetail, searchIds } from '../lib/search.ts'

export async function dispatcher(database = 'postgres') {
  const db = new Client({
    host: '127.0.0.1',
    port: 55439,
    database,
    user: 'bid_notify',
    password: (await readFile('.local/bid_notify', 'utf8')).trim(),
  })
  await db.connect()
  return db
}
type Recipient = Timing & {
  org: string
  person: string
  token: string
  email: string
  reminders: boolean
}
type Job = {
  notice: string
  revision: number
  event: string
  created: Date
  due: Date
  deadline: Date | null
  reason: string
  attempts: number
}
type Mail = { email: string; subject: string; text: string; key: string; unsubscribe: string }
export async function capture(mail: Mail) {
  const messageId = mail.key + '@bidscout.test'
  const lookup = await fetch(
    'http://127.0.0.1:8025/api/v1/search?query=' + encodeURIComponent('message-id:' + messageId),
    { redirect: 'error', signal: AbortSignal.timeout(5000) },
  )
  if (!lookup.ok) throw Error('Capture lookup failed')
  const prior = (await lookup.json()).messages?.find(
    (m: { MessageID: string }) => m.MessageID === messageId,
  )
  if (prior?.ID) return String(prior.ID)
  const response = await fetch('http://127.0.0.1:8025/api/v1/send', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      From: { Email: 'alerts@bidscout.test', Name: 'BidScout' },
      To: [{ Email: mail.email }],
      Subject: mail.subject,
      Text: mail.text,
      Headers: {
        'Message-ID': '<' + mail.key + '@bidscout.test>',
        'List-Unsubscribe': '<' + mail.unsubscribe.replace('/unsubscribe?', '/tracking?') + '>',
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }),
  })
  if (!response.ok) throw Error('Capture failed')
  return String((await response.json()).ID || mail.key)
}
const fresh = async (db: Client, now: Date) =>
  !!(
    await db.query(
      `select from bid.sources where id='canadabuys' and last_error is null and last_success is not null
 and $1::timestamptz-last_success<=stale_after and (source_modified is null or $1::timestamptz-source_modified<=stale_after)`,
      [now],
    )
  ).rowCount
const recipients = async (db: Client) =>
  (await db.query<Recipient>('select * from team.recipients where enabled and not bounced')).rows
async function atomic(db: Client, fn: () => Promise<void>) {
  await db.query('begin')
  try {
    await fn()
    await db.query('commit')
  } catch (e) {
    await db.query('rollback')
    throw e
  }
}
async function matching(db: Client, p: Recipient) {
  const hits = new Map<string, string>()
  for (const row of (
    await db.query('select filters from team.searches where org=$1 and person=$2 order by created', [
      p.org,
      p.person,
    ])
  ).rows) {
    const f = filters(row.filters)
    if (f.status && f.status !== 'All') continue
    const ids = await searchIds(db, { ...f, status: undefined })
    const why = Object.entries(f)
      .filter(([k]) => !['sort', 'status'].includes(k))
      .map(([k, v]) => (labels[k as keyof typeof labels] || k) + ' ' + v)
      .join(', ')
    for (const id of ids)
      if (!hits.has(id)) hits.set(id, 'Saved search · ' + (why || 'All open notices'))
  }
  return hits
}
async function milestones(db: Client, org: string, id: string, closes: Date | null) {
  const row = (await db.query('select body,body_fr from bid.detail_text where id=$1', [id])).rows[0]
  const dates = deadlines([row?.body, row?.body_fr].join('\n'), closes)
  for (const t of (
    await db.query('select id,kind,due from team.tasks where org=$1 and notice=$2 and not done', [
      org,
      id,
    ])
  ).rows)
    dates.push({ label: t.kind + ' ' + t.id, at: t.due })
  return dates
}
export async function enqueue(db: Client, now = new Date()) {
  if (!(await fresh(db, now))) return
  for (const p of await recipients(db))
    await atomic(db, async () => {
      const hits = await matching(db, p)
      const args = [p.org, p.person]
      const saved = (
        await db.query(
          `select b.notice,l.revision,l.closes from team.bids b join bid.listings l on b.notice=l.id
 where org=$1 and b.stage not in ('Won','Lost','Passed','Submitted') and l.state='Open' and l.closes>$2`,
          [p.org, now],
        )
      ).rows
      await db.query(
        'delete from team.watches where org=$1 and person=$2 and not (notice=any($3::uuid[]))',
        [...args, [...hits.keys()]],
      )
      for (const [id, reason] of hits) {
        const watch = await db.query(
          'insert into team.watches values($1,$2,$3) on conflict do nothing',
          [...args, id],
        )
        if (watch.rowCount)
          await db.query(
            `insert into team.outbox(org,person,notice,revision,event,reason,created,due,deadline)
 select $1,$2,id,revision,'New match',$4,$5,$5,closes from bid.listings where id=$3 and state='Open' and closes>$5
 and not exists(select from team.outbox o where o.person=$2 and o.notice=$3 and o.revision=bid.listings.revision and o.event not like 'Reminder%') on conflict do nothing`,
            [...args, id, reason, now],
          )
      }
      if (!p.reminders) return
      for (const s of saved) {
        for (const m of await milestones(db, p.org, s.notice, s.closes)) {
          if (!m.at || m.at > s.closes) continue
          for (const h of [168, 72, 24]) {
            const due = new Date(+m.at - h * 3600000)
            if (due < now) continue
            await db.query(
              `insert into team.outbox(org,person,notice,revision,event,reason,created,due,deadline)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict do nothing`,
              [
                ...args,
                s.notice,
                s.revision,
                'Reminder ' + h + 'h ' + m.label + ' ' + m.at.toISOString(),
                m.label
                  .split(' ')
                  .filter((x) => x.length < 36)
                  .join(' ') +
                  ' · ' +
                  (h === 168 ? '7 days' : h + ' hours'),
                now,
                due,
                m.at,
              ],
            )
          }
        }
      }
    })
}
const key = (p: Recipient, j: Job) => [p.person, j.notice, j.revision, j.event]
async function suppress(db: Client, p: Recipient, j: Job) {
  await db.query(
    "update team.outbox set state='suppressed' where (person,notice,revision,event)=($1,$2,$3,$4)",
    key(p, j),
  )
}
async function describe(db: Client, p: Recipient, j: Job, now: Date) {
  const n = await getDetail(db, j.notice, false)
  if (!n || n.state === 'Unconfirmed' || n.state === 'Undated') return null
  const revision = n.history.find((v) => v.revision === j.revision)
  const before = n.history.find((v) => v.revision === j.revision - 1)
  const reminder = j.event.startsWith('Reminder')
  const update = !reminder && j.event !== 'New match'
  const closes = n.closes ? new Date(n.closes) : null
  const terminal = ['cancelled', 'closed', 'withdrawn'].includes(j.event)
  if (!terminal && (n.state !== 'Open' || !closes || closes <= now)) return null
  if (!update && n.history[0]?.revision !== j.revision) return null
  const dates = await milestones(db, p.org, j.notice, closes)
  if (reminder) {
    if (
      !p.reminders ||
      !j.deadline ||
      j.deadline <= now ||
      !dates.some(
        (m) =>
          Number(m.at) === Number(j.deadline) &&
          j.event.endsWith(m.label + ' ' + j.deadline!.toISOString()),
      )
    )
      return null
    if (
      !(
        await db.query(
          "select from team.bids where org=$1 and notice=$2 and stage not in ('Won','Lost','Passed','Submitted')",
          [p.org, j.notice],
        )
      ).rowCount
    )
      return null
  }
  const heading = reminder
    ? 'Reminder'
    : j.event === 'deadline'
      ? 'Deadline changed'
      : j.event[0].toUpperCase() + j.event.slice(1)
  const lines = [heading + ' · ' + (n.title || n.title_fr), j.reason, 'Source status · ' + n.state]
  if (update) {
    lines.push(
      'Revision ' +
        (j.revision - 1) +
        ' → ' +
        j.revision +
        ' · ' +
        (before?.amendment || 'original') +
        ' → ' +
        (revision?.amendment || j.event),
    )
    if (before?.closes) lines.push('Previous close · ' + stamp(before.closes, p.zone))
    if (revision?.closes) lines.push('Revised close · ' + stamp(revision.closes, p.zone))
  }
  if (!terminal) {
    for (const m of dates.sort(
      (a, b) => (a.at?.getTime() ?? Infinity) - (b.at?.getTime() ?? Infinity),
    )) {
      if (!m.at) lines.push(m.label + ' · Verify time on CanadaBuys')
      else if (m.at > now)
        lines.push(m.label.replace(/ [a-f0-9-]{36}$/, '') + ' · ' + stamp(m.at, p.zone))
    }
  }
  lines.push('CanadaBuys · ' + n.ref, n.officialUrl, local + '/opportunities/' + n.id)
  return lines.join('\n')
}
export async function deliver(db: Client, clock?: Date, send = capture) {
  for (const recipient of await recipients(db))
    await atomic(db, async () => {
      const args = [recipient.org, recipient.person]
      const p = (
        await db.query<Recipient>(
          'select * from team.recipients where org=$1 and person=$2 and enabled and not bounced',
          args,
        )
      ).rows[0]
      const now = clock ?? new Date()
      if (!p || !(await fresh(db, now))) return
      const jobs = (
        await db.query<Job>(
          `select * from team.outbox where org=$1 and person=$2 and state='pending' and due<=$3
 order by deadline nulls first,created,event,notice,revision for update skip locked`,
          [...args, now],
        )
      ).rows
      const hits = jobs.some((j) => j.event === 'New match') ? await matching(db, p) : null
      const ready: { j: Job; text: string }[] = []
      for (const j of jobs) {
        const match = j.event === 'New match'
        const due = deliveryTime(match ? j.created : j.due, p, !match)
        if (due > now || deliveryTime(now, p, true) > now) continue
        const text = match && !hits?.has(j.notice) ? null : await describe(db, p, j, now)
        if (!text) {
          await suppress(db, p, j)
          continue
        }
        ready.push({ j, text })
      }
      const batches = p.cadence === 'Instant' ? ready.map((r) => [r]) : [ready]
      for (const batch of batches) {
        if (!batch.length) continue
        const check = clock ?? new Date()
        if (
          !(
            await db.query(
              `select from team.recipients where org=$1 and person=$2 and enabled and not bounced and token=$3
               and cadence=$4 and zone=$5 and delivery=$6 and quiet_from=$7 and quiet_to=$8 and reminders=$9`,
              [...args, p.token, p.cadence, p.zone, p.delivery, p.quiet_from, p.quiet_to, p.reminders],
            )
          ).rowCount ||
          deliveryTime(check, p, true) > check ||
          !(await fresh(db, check))
        )
          return
        const items = []
        for (const r of batch) {
          const text = await describe(db, p, r.j, check)
          if (text) items.push({ j: r.j, text })
          else await suppress(db, p, r.j)
        }
        if (!items.length) continue
        const unsubscribe = local + '/unsubscribe?code=' + p.token
        const hash = createHash('sha256')
          .update(JSON.stringify(items.map((r) => key(p, r.j))))
          .digest('hex')
        const subject =
          p.cadence === 'Instant'
            ? items[0].text.split('\n')[0]
            : p.cadence + ' digest · ' + items.length + (items.length === 1 ? ' update' : ' updates')
        let receipt = '',
          bounced = false
        try {
          receipt = await send({
            email: p.email,
            subject: 'BidScout · ' + subject.replace(/[\r\n]/g, ' ').slice(0, 145),
            text:
              items.map((r) => r.text).join('\n\n') +
              '\n\nManage alerts · ' +
              local +
              '/app/alerts\nUnsubscribe · ' +
              unsubscribe,
            key: hash,
            unsubscribe,
          })
        } catch (e) {
          bounced = e instanceof Error && e.message === 'Permanent bounce'
        }
        for (const { j } of items) {
          const attempt = j.attempts + 1
          const state = receipt ? 'captured' : bounced || attempt >= 4 ? 'failed' : 'pending'
          await db.query(
            `update team.outbox set state=$5,attempts=$6,sent=$7,receipt=$8,due=$9
 where (person,notice,revision,event)=($1,$2,$3,$4)`,
            [
              ...key(p, j),
              state,
              attempt,
              receipt ? check : null,
              receipt || null,
              new Date(+check + 60000 * 2 ** (attempt - 1)),
            ],
          )
          await db.query('insert into team.attempts values($1,$2,$3,$4,$5,$6,$7)', [
            ...key(p, j),
            attempt,
            check,
            bounced ? 'bounce' : state,
          ])
        }
        if (bounced) {
          await db.query('update team.preferences set bounced=true where org=$1 and person=$2', args)
          return
        }
      }
    })
}
export async function alerts() {
  const db = await dispatcher()
  try {
    await enqueue(db)
    await deliver(db)
  } finally {
    await db.end()
  }
}
