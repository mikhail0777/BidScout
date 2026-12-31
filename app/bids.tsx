import Link from 'next/link'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Download,
  Columns3,
  Rows3,
  Clock3,
  Bookmark,
  TriangleAlert,
  CheckCircle2,
  Bell,
} from 'lucide-react'
import { portfolio, inbox, agenda, type Bid } from '../lib/tracking'
import { stamp, stages, cadences, kinds, zones, deliveryTime } from '../lib/bids'
import { discover, permalink, uuid, day, labels } from '../lib/filters'
import type { Account } from '../lib/accounts'
import { Board, Move } from './bid-controls'

type Props = { user: Account; org: string }
function Form({
  org,
  id = '',
  action,
  children,
}: {
  org: string
  id?: string
  action: string
  children: React.ReactNode
}) {
  return (
    <form className="bm-form" method="post" action="/tracking">
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      {children}
    </form>
  )
}
export async function Upcoming({ user, org }: Props) {
  const { bids, tasks } = await portfolio(user, org)
  if (!bids.length) return null
  const events = agenda(bids, tasks)
  return (
    <section className="bm-panel">
      <h2>
        <CalendarDays />
        Upcoming deadlines
      </h2>
      {!events.length && <p>No pending dates for active bids.</p>}
      {events.map((d) => (
        <div className="bm-split bm-line" key={d.id}>
          <div>
            <strong>{d.label}</strong>
            <small>{d.at ? stamp(d.at) : 'Verify time on the original notice'}</small>
          </div>
          <a href={'/app/bids?id=' + d.bid.notice}>{d.bid.title}</a>
        </div>
      ))}
    </section>
  )
}
function When({ bid: b }: { bid: Bid }) {
  return (
    <div className="bm-dates">
      {b.dates.map((d, i) => (
        <span key={i}>
          {d.at ? <CalendarDays /> : <TriangleAlert />}
          {d.label} · {d.at ? stamp(d.at) : 'Verify time on the original notice'}
        </span>
      ))}
    </div>
  )
}
export async function Bids({ user, org, q }: Props & { q: Record<string, string> }) {
  const id = uuid.test(q.id) ? q.id : undefined
  const { bids, tasks, history, manage, role, roster, health } = await portfolio(user, org, id)
  const canEdit = (b: Bid) => manage || (role === 'Member' && b.assigned === user.id)
  const bid = bids.find((b) => b.notice === id)
  const assignee = (b: Bid) =>
    roster.find((r) => r.person === b.assigned)?.email ||
    (b.assigned === user.id ? 'You' : b.assigned ? 'Assigned' : 'Unassigned')
  const board = q.view === 'board'
  const openTasks = (notice?: string) => {
    const count = tasks.filter((t) => !t.done && (!notice || t.notice === notice)).length
    return count + (count === 1 ? ' open task' : ' open tasks')
  }
  const stale = health.freshness !== 'fresh' && (
    <div className="ac-note ac-error">
      <TriangleAlert />
      Source data may be stale. Verify all dates with the buyer.
    </div>
  )
  if (bid) {
    const edit = canEdit(bid)
    return (
      <div className="bm-page">
        <div className="bm-split">
          <Link href="/app/bids">
            <ArrowLeft /> All bids
          </Link>
          <a href={permalink(bid.notice)}>
            View opportunity <ArrowUpRight />
          </a>
        </div>
        {stale}
        <section className="bm-panel bm-hero">
          <div className="bm-split">
            <span className="bm-pill">
              <Bookmark />
              {bid.stage}
            </span>
            <small>Source · {bid.state}</small>
          </div>
          <h1>{bid.title}</h1>
          <p>
            {bid.buyer} · {bid.ref}
          </p>
          <When bid={bid} />
          {manage && (
            <a href={'/app/prepare?org=' + org + '&id=' + bid.notice}>
              Checklist &amp; draft <ArrowUpRight />
            </a>
          )}
          {bid.submitted && (
            <p>
              Manually reported submission · {day(bid.submitted)} {bid.reference}
            </p>
          )}
          <small>Saving or changing progress never submits a bid.</small>
        </section>
        <section className="bm-panel">
          {q.confirm && (
            <div className="ac-note">Confirm the submission date before moving to Submitted.</div>
          )}
          {edit && <Move org={org} id={bid.notice} stage={bid.stage} confirm={!!q.confirm} />}
          {manage ? (
            <Form org={org} id={bid.notice} action="assign">
              <label>
                Assignee
                <select name="assigned" defaultValue={bid.assigned || ''}>
                  <option value="">Unassigned</option>
                  {roster.map((m) => (
                    <option key={m.person} value={m.person}>
                      {m.email}
                    </option>
                  ))}
                </select>
              </label>
              <button>Assign</button>
            </Form>
          ) : (
            <p>Assignee · {assignee(bid)}</p>
          )}
        </section>
        <section className="bm-panel">
          <h2>
            <CheckCircle2 />
            Tasks &amp; dates
          </h2>
          {tasks
            .filter((t) => t.notice === id)
            .map((t) => (
              <div className="bm-split bm-line" key={t.id}>
                <div>
                  {t.done ? <s>{t.label}</s> : <strong>{t.label}</strong>}
                  <small>
                    {t.kind} · {stamp(t.due)}
                  </small>
                </div>
                {edit && (
                  <Form org={org} id={id} action="toggle">
                    <input type="hidden" name="task" value={t.id} />
                    <button>{t.done ? 'Reopen' : 'Complete'}</button>
                  </Form>
                )}
              </div>
            ))}
          {q.time && (
            <p role="alert">
              Verify the local time. Choose an unambiguous time outside the daylight saving transition.
            </p>
          )}
          {edit && (
            <Form org={org} id={id} action="task">
              <label>
                Type
                <select name="kind">
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Task name
                <input required maxLength={150} name="entry" />
              </label>
              <label>
                Due in Ottawa
                <input type="datetime-local" name="due" required />
              </label>
              <button>Add task</button>
            </Form>
          )}
        </section>
        <section className="bm-panel">
          <h2>
            <Clock3 />
            Activity
          </h2>
          {edit && (
            <Form org={org} id={id} action="note">
              <label>
                Team note
                <textarea name="entry" required maxLength={2000} rows={2} />
              </label>
              <button>Add note</button>
            </Form>
          )}
          {history.map((a, i) => (
            <div className="bm-line" key={i}>
              <small>
                {a.kind} ·{' '}
                {a.actor === user.id
                  ? 'You'
                  : roster.find((r) => r.person === a.actor)?.email || 'Teammate'}{' '}
                · {stamp(a.created)}
              </small>
              <strong className="bm-note">{a.entry}</strong>
            </div>
          ))}
          <a href={permalink(bid.notice)}>
            See buyer amendments in notice history <ArrowUpRight />
          </a>
        </section>
      </div>
    )
  }
  return (
    <div className="bm-page">
      <div className="bm-split">
        <h1>Bids</h1>
        <div className="bm-tabs">
          <Link href="/app/bids" aria-current={!board ? 'page' : undefined}>
            <Rows3 />
            List
          </Link>
          <Link href="/app/bids?view=board" aria-current={board ? 'page' : undefined}>
            <Columns3 />
            Board
          </Link>
        </div>
      </div>
      {stale}
      <div className="bm-split">
        <strong>
          {bids.length} tracked · {openTasks()}
        </strong>
        <div className="bm-tools">
          <a href={'/tracking?format=ics&org=' + org}>
            <CalendarDays />
            Calendar
          </a>
          <a href={'/tracking?format=csv&org=' + org}>
            <Download />
            CSV
          </a>
        </div>
      </div>
      {!bids.length ? (
        <section className="bm-panel bm-hero">
          <h2>Start tracking a notice</h2>
          <p>Save an opportunity to organize dates, notes and team responsibilities here.</p>
          <Link href="/discover" className="primary">
            Discover work
          </Link>
        </section>
      ) : board ? (
        <Board
          org={org}
          items={bids.map((b) => ({
            title: b.title,
            notice: b.notice,
            stage: b.stage,
            state: b.state,
            closing: b.closes ? day(b.closes) : 'Verify closing',
            edit: canEdit(b),
          }))}
        />
      ) : (
        stages.map((stage) => {
          const list = bids.filter((b) => b.stage === stage)
          return list.length ? (
            <section className="bm-panel" key={stage}>
              <h2>
                {stage} · {list.length}
              </h2>
              {list.map((b) => (
                <article className="bm-line" key={b.notice}>
                  <div className="bm-split">
                    <small>CanadaBuys · {b.ref}</small>
                    <small>Source · {b.state}</small>
                  </div>
                  <h3>
                    <a href={'/app/bids?id=' + b.notice}>
                      {b.title}
                      <ArrowUpRight />
                    </a>
                  </h3>
                  <When bid={b} />
                  <small>
                    {assignee(b)} · {openTasks(b.notice)}
                  </small>
                </article>
              ))}
            </section>
          ) : null
        })
      )}
    </div>
  )
}

export async function Alerts({ user, org }: Props) {
  const { searches, settings, events, health, log } = await inbox(user, org)
  const p = settings || {
    cadence: 'Daily',
    delivery: '08:00',
    quiet_from: '21:00',
    quiet_to: '07:00',
    zone: 'America/Toronto',
  }
  const pending = events.filter(
    (e) =>
      e.state === 'pending' &&
      e.event === 'New match' &&
      e.n?.state === 'Open' &&
      e.n.revision === e.revision,
  )
  const next = deliveryTime(new Date(), p)
  return (
    <div className="bm-page">
      <div className="bm-split">
        <h1>Alerts</h1>
        <span className="bm-pill">
          <Bell />
          {p.bounced ? 'Delivery blocked' : p.enabled ? p.cadence : 'Off'}
        </span>
      </div>
      <section className="bm-panel">
        <h2>Saved searches</h2>
        {!searches.length && <p>Choose filters in Discover and save your search to follow new work.</p>}
        {searches.map((s) => (
          <div key={s.id} className="bm-split bm-line">
            <a href={discover(s.filters)}>
              {Object.entries(s.filters)
                .map(([k, v]) => (labels[k as keyof typeof labels] || 'Sort') + ' · ' + v)
                .join(' / ') || 'All open notices'}
            </a>
            <Form org={org} action="forget" id={s.id}>
              <button>Remove</button>
            </Form>
          </div>
        ))}
        <Link href="/discover">
          Find more work <ArrowUpRight />
        </Link>
      </section>
      <section className="bm-panel">
        <h2>Email preferences</h2>
        <p>
          Mail stays in the local test inbox. Digests group new matches. Changes and reminders follow
          quiet hours. Weekly deliveries are on Monday.
        </p>
        <Form org={org} action="preferences">
          <label className="bm-check">
            <input type="checkbox" name="enabled" defaultChecked={p.enabled} />I want email alerts for
            this team
          </label>
          <label>
            Frequency
            <select name="cadence" defaultValue={p.cadence}>
              {cadences.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Time zone
            <select name="zone" defaultValue={p.zone}>
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          {(['delivery', 'quiet_from', 'quiet_to'] as const).map((k, i) => (
            <label key={k}>
              {['Digest time', 'Quiet from', 'Quiet until'][i]}
              <input type="time" name={k} required defaultValue={p[k].slice(0, 5)} />
            </label>
          ))}
          <label className="bm-check">
            <input type="checkbox" name="reminders" defaultChecked={p.reminders} />
            Remind me 7 days, 72 hours and 24 hours before saved deadlines
          </label>
          <button className="primary">Save preferences</button>
        </Form>
        {p.enabled && (
          <Form org={org} action="pause">
            <button>Pause and unsubscribe</button>
          </Form>
        )}
        <details>
          <summary>Consent history</summary>
          {log.map((l, i) => (
            <small key={i}>
              {stamp(l.recorded, l.zone)} · {l.enabled ? l.cadence : 'Off'}
            </small>
          ))}
        </details>
      </section>
      <section className="bm-panel">
        <h2>Digest preview</h2>
        <p>
          {health.freshness !== 'fresh'
            ? 'Waiting for fresh source data.'
            : !p.enabled
              ? 'Delivery is off.'
              : p.cadence === 'Instant'
                ? 'Matches arrive individually.'
                : 'Next delivery window · ' + stamp(next, p.zone)}
        </p>
        {pending.length ? (
          pending.map((e) => (
            <div className="bm-line" key={e.notice}>
              <a href={permalink(e.notice)}>{e.n.title}</a>
              <small>
                {e.reason} · Closes {stamp(e.n.closes, p.zone)}
              </small>
            </div>
          ))
        ) : (
          <small>No new matches queued.</small>
        )}
      </section>
      <section className="bm-panel">
        <h2>Notification history</h2>
        {events
          .filter((e) => e.state !== 'pending' || e.event !== 'New match')
          .map((e, i) => (
            <div key={i} className="bm-line">
              <small>
                {e.state} · {stamp(e.sent || e.due, p.zone)}
              </small>
              <a href={permalink(e.notice)}>{e.n?.title || 'Notice'}</a>
              <p>
                {e.event.split(' ')[0]} · {e.reason}
              </p>
            </div>
          ))}
        {!events.length && <p>New matches, revisions and reminders will appear here.</p>}
      </section>
    </div>
  )
}
