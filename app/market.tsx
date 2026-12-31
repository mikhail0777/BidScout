import Link from 'next/link'
import Image from 'next/image'
import { redirect, notFound } from 'next/navigation'
import {
  MapPin,
  CalendarDays,
  Inbox,
  BriefcaseBusiness,
  SquarePen,
  ClipboardList,
  ShieldCheck,
  ArrowUpRight,
  ArrowLeft,
  Clock3,
  CheckCircle2,
  Search,
  FileDown,
  MessageCircle,
  TriangleAlert,
  Layers,
} from 'lucide-react'
import { Frame } from './workspace'
import { session } from '../lib/accounts'
import { board, type Job, type Thread } from '../lib/jobs'
import { roles, kinds, units, provinces, categories } from '../lib/job-input'
import { amount, day } from '../lib/filters'
import { stamp } from '../lib/bids'
import { JobForm } from './job-form'

const external = [
  [
    'City of Ottawa',
    'MERX',
    'https://ottawa.ca/en/business/doing-business-city/procurement/bidding-opportunities',
  ],
  ['Supply Ontario', 'Ontario Tenders Portal', 'https://supplyontario.ca/vendors'],
  [
    'Ottawa-Carleton schools',
    'bids&tenders',
    'https://www.ocdsb.ca/about-us/departments/supply-chain-management-department/doing-business-with-ocdsb',
  ],
  [
    'Ottawa Catholic schools',
    'bids&tenders',
    'https://www.ocsb.ca/our-board/departments/supply-chain-risk-management/',
  ],
  [
    'Carleton University',
    'Bonfire · MERX',
    'https://carleton.ca/procurement/doing-business-with-carleton/',
  ],
  [
    'University of Ottawa',
    'MERX',
    'https://www.uottawa.ca/about-us/administration-services/financial-resources/doing-business-with-uottawa',
  ],
  ['Ottawa Community Housing', 'MERX', 'https://www.och-lco.ca/join-our-team/contractors-suppliers/'],
  [
    'Morley Hoppner',
    'Subtrade registration',
    'https://morleyhoppner.com/register-as-a-subtrade-or-supplier/',
  ],
]
type Model = Awaited<ReturnType<typeof board>>
type Query = Record<string, string>
function Action({
  action,
  id,
  revision = 0,
  label,
  children,
  primary = false,
}: {
  action: string
  id: string
  revision?: number
  label: string
  children?: React.ReactNode
  primary?: boolean
}) {
  return (
    <form action="/job-action" method="post" className="jb-action">
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      {children}
      <button className={primary ? 'primary' : 'jb-outline'}>{label}</button>
    </form>
  )
}
function Options({ list }: { list: string[] }) {
  return list.map((s) => <option key={s}>{s}</option>)
}
function Editor({ job, enabled }: { job?: Job; enabled: string[] }) {
  const d = job?.body
  return (
    <>
      <div>
        <div className="ac-step">
          <SquarePen /> Job details
        </div>
        <h1>{job ? 'Edit job' : 'Post a job'}</h1>
        <p>
          Share the scope and approximate area. You’ll preview the listing before sending it for review.
        </p>
      </div>
      <JobForm>
        <input type="hidden" name="action" value="preview" />
        <input type="hidden" name="id" value={job?.id || ''} />
        <input type="hidden" name="revision" value={job?.revision || 0} />
        <section className="ac-card ac-form">
          <h2>
            <BriefcaseBusiness />
            The work
          </h2>
          <div className="jb-grid">
            <label>
              Posting as
              <select name="role" defaultValue={d?.role}>
                <Options list={roles} />
              </select>
            </label>
            <label>
              Job type
              <select name="kind" defaultValue={d?.kind}>
                <Options list={enabled.length ? kinds : kinds.slice(0, 3)} />
              </select>
            </label>
            <label>
              Trade
              <select name="trade" defaultValue={d?.trade}>
                <Options list={categories} />
              </select>
            </label>
            <label>
              Province or territory
              <select name="province" defaultValue={d?.province}>
                <Options list={provinces} />
              </select>
            </label>
          </div>
          <label>
            Town or district
            <input name="area" required placeholder="Ottawa" maxLength={65} defaultValue={d?.area} />
          </label>
          <label>
            Job title
            <input
              name="title"
              placeholder="What needs doing?"
              minLength={5}
              required
              maxLength={110}
              defaultValue={d?.title}
            />
          </label>
          <label>
            Scope of work
            <textarea
              name="scope"
              rows={5}
              required
              minLength={15}
              maxLength={2500}
              defaultValue={d?.scope}
              placeholder="Describe the work, frequency and expected results."
            />
          </label>
          <small>
            Leave out addresses, names, phone numbers, links and email. Contractors respond through your
            private inbox.
          </small>
        </section>
        <section className="ac-card ac-form">
          <h2>
            <CalendarDays />
            Budget and timing
          </h2>
          <div className="jb-grid">
            <label>
              Budget or rate (CAD)
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                defaultValue={d ? d.cents / 100 : ''}
              />
            </label>
            <label>
              Price unit
              <select name="unit" defaultValue={d?.unit}>
                <Options list={enabled.length ? units : units.slice(0, -1)} />
              </select>
            </label>
            <label>
              Start date
              <input name="start" type="date" required defaultValue={d?.start} />
            </label>
            <label>
              End date
              <input name="end" type="date" required defaultValue={d?.end} />
            </label>
            <label>
              Estimated hours
              <input name="hours" type="number" min="0.01" step="0.01" defaultValue={d?.hours} />
            </label>
            <label>
              Respond by (Ottawa time)
              <input
                name="deadline"
                type="datetime-local"
                required
                defaultValue={
                  job
                    ? Temporal.Instant.fromEpochMilliseconds(+job.deadline)
                        .toZonedDateTimeISO('America/Toronto')
                        .toPlainDateTime()
                        .toString()
                        .slice(0, 16)
                    : ''
                }
              />
            </label>
          </div>
          <small>
            Choose a deadline within 180 days, on or before the start date.{' '}
            {enabled.length
              ? 'Hourly jobs require hours and are available in ' + enabled.join(', ') + '.'
              : 'Hourly jobs are disabled pending review.'}
          </small>
        </section>
        <section className="ac-card ac-form">
          <h2>
            <ClipboardList />
            Site requirements
          </h2>
          <label>
            Tools and equipment
            <input name="tools" maxLength={250} defaultValue={d?.tools} />
          </label>
          <label>
            Required qualifications
            <input name="qualifications" maxLength={400} defaultValue={d?.qualifications} />
          </label>
          <label>
            Site photos
            <input name="photos" type="file" multiple accept="image/jpeg,image/png,image/webp" />
          </label>
          <small>
            Up to three still photos, 3 MB each. Metadata is removed. Keep faces, house numbers and
            identifying signs out of view.
          </small>
          {!!job?.images && (
            <label className="jb-check">
              <input type="checkbox" name="remove" />
              Remove previous photos unless replaced
            </label>
          )}
        </section>
        {job && (
          <div className="ac-note">
            <TriangleAlert />
            Saving removes this listing from search until it passes review again.
          </div>
        )}
      </JobForm>
    </>
  )
}
function Fact({ job: j, full = false }: { job: Job; full?: boolean }) {
  const b = j.body
  return (
    <section className="bm-panel jb-fact">
      <div className="ac-row">
        <span className="bm-pill">
          {b.kind} · {b.trade}
        </span>
        <small>{j.state || (j.partner ? 'Approved partner' : 'Direct post')}</small>
      </div>
      <h2>{b.title}</h2>
      <div className="jb-meta">
        <span>
          <MapPin />
          {b.area}, {b.province} · Approximate
        </span>
        <span>
          <Clock3 />
          Respond by {stamp(j.deadline)}
        </span>
      </div>
      <div className="jb-price">
        {amount(b.cents)} <small>· {b.unit}</small>
      </div>
      {full && (
        <>
          <p>{b.scope}</p>
          <div className="jb-grid jb-spec">
            <div>
              <small>Posted by</small>
              {b.role}
            </div>
            <div>
              <small>Work dates</small>
              {day(b.start)} – {day(b.end)}
            </div>
            <div>
              <small>Tools</small>
              {b.tools || 'Unspecified'}
            </div>
            <div>
              <small>Qualifications</small>
              {b.qualifications || 'Unspecified'}
            </div>
            {b.hours && (
              <div>
                <small>Estimated hours</small>
                {b.hours}
              </div>
            )}
          </div>
          {!!j.images && (
            <div className="jb-images">
              {Array.from({ length: j.images }, (_, i) => (
                <Image
                  key={i}
                  alt={'Work site photo ' + (i + 1)}
                  unoptimized
                  src={'/job-action?id=' + j.id + '&photo=' + (i + 1)}
                  width={560}
                  height={400}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}
function Report({ id, thread = false }: { id: string; thread?: boolean }) {
  return (
    <details className="bm-panel">
      <summary>Report {thread ? 'participant' : 'listing'}</summary>
      <Action id={id} action={thread ? 'reportThread' : 'report'} label="Send report">
        <label>
          Reason for review
          <textarea name="content" required minLength={3} maxLength={500} />
        </label>
      </Action>
    </details>
  )
}
function Interest({ id, t }: { id: string; t?: Thread }) {
  return (
    <Action action="interest" id={id} label={t ? 'Update interest' : 'Express interest'} primary>
      <div className="jb-grid">
        <label>
          Price basis
          <input
            name="basis"
            required
            maxLength={120}
            placeholder="CAD amount and unit"
            defaultValue={t?.basis}
          />
        </label>
        <label>
          Availability
          <input name="availability" required maxLength={160} defaultValue={t?.availability} />
        </label>
      </div>
      <label>
        Private introduction
        <textarea name="content" rows={3} maxLength={2000} required defaultValue={t?.proposal} />
      </label>
      <small>One response per job. You can edit it in your inbox.</small>
    </Action>
  )
}
function Pager({ q, m, view }: { q: Query; m: Model; view: string }) {
  const link = (n: number) => '/' + view + '?' + new URLSearchParams({ ...q, page: String(n) })
  return (
    <div className="ac-row">
      {m.page > 1 && <Link href={link(m.page - 1)}>Previous page</Link>}
      {m.rows.length > 20 && <Link href={link(m.page + 1)}>Next page</Link>}
    </div>
  )
}
function Browse({ m, q, signed }: { m: Model; q: Query; signed: boolean }) {
  if (m.id) {
    const j = m.rows[0]
    if (!j)
      return (
        <>
          <h1>Listing unavailable</h1>
          <p>This job is closed, expired or awaiting review.</p>
          <Link href="/jobs">Find other jobs</Link>
        </>
      )
    return (
      <>
        <Link href="/jobs">
          <ArrowLeft /> Private jobs
        </Link>
        <h1>Job overview</h1>
        <Fact job={j} full />
        {m.mine ? (
          <Link href={'/my-posts?id=' + j.id}>Manage this listing</Link>
        ) : signed ? (
          <>
            <section className="bm-panel">
              <h2>
                <MessageCircle />
                Respond privately
              </h2>
              <Interest id={j.id} />
            </section>
            <Report id={j.id} />
          </>
        ) : (
          <Link className="primary" href={'/login?next=' + encodeURIComponent('/jobs?id=' + j.id)}>
            Sign in to express interest
          </Link>
        )}
      </>
    )
  }
  return (
    <>
      <div className="ac-row">
        <h1>Private jobs</h1>
        <Link href="/post" className="primary">
          <SquarePen />
          Post a job
        </Link>
      </div>
      <form className="bm-panel ac-form" action="/jobs">
        <div className="jb-grid">
          <label>
            Keywords
            <input name="q" defaultValue={q.q} placeholder="Search job descriptions" />
          </label>
          <label>
            Town or district
            <input name="area" defaultValue={q.area} />
          </label>
          {(
            [
              ['trade', 'Trade', categories],
              ['kind', 'Job type', m.enabled.length ? kinds : kinds.slice(0, -1)],
              ['unit', 'Price unit', m.enabled.length ? units : units.slice(0, -1)],
              ['province', 'Province', provinces],
            ] as const
          ).map(([k, title, list]) => (
            <label key={k}>
              {title}
              <select name={k} defaultValue={q[k]}>
                <option value="">Any</option>
                <Options list={list} />
              </select>
            </label>
          ))}
        </div>
        <div className="ac-row">
          <Link href="/jobs">Clear filters</Link>
          <button className="primary">
            <Search />
            Search jobs
          </button>
        </div>
      </form>
      <div className="ac-row">
        <h2>
          {m.rows.length > 20 ? '20+' : m.rows.length} {m.rows.length === 1 ? 'result' : 'results'}
        </h2>
        <small>
          All open jobs · {m.counts.direct} direct · {m.counts.partners} partner
        </small>
      </div>
      {m.rows.slice(0, 20).map((j) => (
        <article key={j.id}>
          <Fact job={j} />
          <Link href={'/jobs?id=' + j.id}>
            View job <ArrowUpRight />
          </Link>
        </article>
      ))}
      {!m.rows.length && (
        <section className="bm-panel jb-empty">
          <div className="ac-badge">
            <Search />
          </div>
          <h2>No open jobs here yet</h2>
          <p>Check the town and trade or explore public tenders.</p>
          <Link href="/discover">
            Browse CanadaBuys <ArrowUpRight />
          </Link>
        </section>
      )}
      <Pager m={m} q={q} view="jobs" />
      <section className="bm-panel">
        <h2>
          <Layers />
          Other places to look
        </h2>
        <p>
          External procurement and registration pages. These sources add no listings to the results
          above.
        </p>
        {external.map(([name, via, url]) => (
          <div key={name} className="jb-source">
            <a href={url} target="_blank" rel="noreferrer">
              {name}
              <ArrowUpRight />
            </a>
            <small>{via}</small>
          </div>
        ))}
      </section>
    </>
  )
}
function Posts({ m, q, review }: { m: Model; q: Query; review: boolean }) {
  return (
    <>
      <div className="ac-row">
        <h1>{review ? 'Review queue' : m.id ? 'Listing preview' : 'My posts'}</h1>
        {!review && (
          <Link href="/post" className="primary">
            <SquarePen />
            New job
          </Link>
        )}
      </div>
      {review && (
        <div className="ac-note">
          <ShieldCheck />
          Review every field and photo. Return unsafe, duplicate or unlicensed work. Never publish test
          listings.
        </div>
      )}
      {m.id && (
        <Link href="/my-posts">
          <ArrowLeft /> All posts
        </Link>
      )}
      {!review && m.flags.partner && !m.id && (
        <details className="bm-panel">
          <summary>Partner CSV import</summary>
          <p>
            Only submit work covered by your permission agreement. Upload up to ten records with unique
            references. Dates use YYYY-MM-DD and deadlines use YYYY-MM-DDTHH:mm in Ottawa time.
          </p>
          <a href="/job-action?template=1" download="bidscout-partner.csv">
            <FileDown />
            Download CSV template
          </a>
          <form method="post" encType="multipart/form-data" action="/job-action" className="ac-form">
            <label>
              Partner CSV
              <input type="file" name="csv" required accept=".csv" />
            </label>
            <button className="primary" name="action" value="import">
              Validate and preview
            </button>
          </form>
        </details>
      )}
      {!m.rows.length && (
        <section className="bm-panel">
          <h2>{review ? 'No pending jobs' : 'No listings to show'}</h2>
          <p>
            {review
              ? 'New submissions will appear here.'
              : 'Drafts and reviewed posts will appear here.'}
          </p>
        </section>
      )}
      {m.rows.slice(0, 20).map((j) => {
        const target = { id: j.id, revision: j.revision }
        return (
          <article key={j.id} className="ac-stack jb-post">
            <Fact job={j} full={review || !!m.id} />
            {j.reference && (
              <small>
                Partner reference · {j.reference} · Permission {j.permit}
              </small>
            )}
            {j.duplicate && (
              <div className="ac-note ac-error">
                <TriangleAlert />
                Possible duplicate. Compare references, site and dates before resubmitting.
              </div>
            )}
            {j.feedback && <p>Reviewer feedback · {j.feedback}</p>}
            {review ? (
              <section className="bm-panel ac-form">
                {!j.duplicate && (
                  <Action {...target} action="approve" label="Approve and publish" primary>
                    <label className="jb-check">
                      <input name="checked" type="checkbox" required />I verified rights, safety, scope
                      and privacy.
                    </label>
                  </Action>
                )}
                <Action {...target} action="return" label="Return for edits">
                  <label>
                    Reason
                    <textarea name="content" required minLength={3} maxLength={500} />
                  </label>
                </Action>
              </section>
            ) : (
              <div className="jb-actions">
                {!m.id && <Link href={'/my-posts?id=' + j.id}>View preview</Link>}
                <Link href={'/post?id=' + j.id}>
                  {['Closed', 'Filled', 'Expired', 'Paused'].includes(j.state || '')
                    ? 'Edit and relist'
                    : 'Edit'}
                </Link>
                {m.id && j.state === 'Draft' && !j.duplicate && (
                  <Action {...target} action="submit" label="Submit for review" primary />
                )}
                {j.state === 'Open' && (
                  <>
                    <Action {...target} action="pause" label="Pause" />
                    <Action {...target} action="fill" label="Mark filled" />
                  </>
                )}
                {!['Closed', 'Filled'].includes(j.state || '') && (
                  <Action {...target} action="close" label="Close job" />
                )}
              </div>
            )}
          </article>
        )
      })}
      <Pager q={q} m={m} view={review ? 'review' : 'my-posts'} />
      {review && (
        <>
          <section className="bm-panel">
            <h2>Open reports</h2>
            {!m.reports.length && <small>No unresolved reports.</small>}
            {m.reports.map((r) => (
              <div key={r.id} className="bm-line">
                <strong>{r.title}</strong>
                <p>{r.reason}</p>
                <div className="jb-actions">
                  <Action id={r.id} action="dismiss" label="Dismiss report" />
                  <Action id={r.id} action="suspend" label="Suspend reported account" />
                </div>
              </div>
            ))}
          </section>
          <section className="bm-panel">
            <h2>Suspensions and recent decisions</h2>
            {m.holds.map((h) => (
              <div key={h.person} className="ac-row">
                <small>Account · {h.person.slice(-8)}</small>
                <Action action="reinstate" id={h.person} label="Reinstate" />
              </div>
            ))}
            {m.audit.map((a, i) => (
              <small key={i}>
                {stamp(a.at)} · {a.action} · {a.target.slice(-8)}
              </small>
            ))}
          </section>
        </>
      )}
    </>
  )
}
function Messages({ m }: { m: Model }) {
  const t = m.threads.find((x) => x.id === m.id)
  if (m.id && !t) notFound()
  return (
    <>
      <h1>Inbox</h1>
      {!t ? (
        <>
          {!m.threads.length && (
            <section className="bm-panel">
              <h2>No conversations yet</h2>
              <p>Private replies and your expressions of interest will appear here.</p>
              <Link href="/jobs">Find jobs</Link>
            </section>
          )}
          {m.threads.map((row) => (
            <Link key={row.id} href={'/inbox?id=' + row.id} className="bm-panel jb-thread">
              <MessageCircle />
              <div>
                <small>
                  {row.own ? 'Response received' : 'Your interest'} ·{' '}
                  {row.disabled ? 'Blocked' : row.status} · {row.id.slice(-6)}
                </small>
                {row.title}
                <small>
                  {row.basis} · {row.availability}
                </small>
              </div>
            </Link>
          ))}
        </>
      ) : (
        <>
          <Link href="/inbox">
            <ArrowLeft /> All conversations
          </Link>
          <section className="bm-panel">
            <div className="ac-row">
              <span className="bm-pill">{t.status}</span>
              <small>Private · {t.id.slice(-6)}</small>
            </div>
            <h2>{t.title}</h2>
            <p>{t.proposal}</p>
            <strong>
              {t.basis} · {t.availability}
            </strong>
            {t.live &&
              !t.disabled &&
              (t.own ? (
                <div className="jb-actions bm-line">
                  {t.status !== 'Shortlisted' && (
                    <Action id={t.id} action="shortlist" label="Shortlist" />
                  )}
                  <Action id={t.id} action="decline" label="Decline" />
                  <Action id={t.id} action="hire" label="Hire and mark filled" primary />
                </div>
              ) : (
                <details>
                  <summary>Edit interest</summary>
                  <Interest id={t.post} t={t} />
                </details>
              ))}
          </section>
          <section className="bm-panel ac-form">
            <h2>
              <MessageCircle />
              Messages
            </h2>
            {m.history.map((h, i) => (
              <div key={i} className={'jb-bubble' + (h.mine ? ' jb-mine' : '')}>
                <small>
                  {h.mine ? 'You' : t.own ? 'Contractor' : 'Poster'} · {stamp(h.sent)}
                </small>
                {h.body}
              </div>
            ))}
            {t.disabled || !t.live ? (
              <div className="ac-note">
                {t.disabled ? 'Blocked. Messaging is disabled.' : 'This conversation is closed.'}
              </div>
            ) : (
              <Action action="message" label="Send reply" id={t.id} primary>
                <label>
                  Private reply
                  <textarea required name="content" maxLength={2000} rows={3} />
                </label>
              </Action>
            )}
            {!t.disabled && <Action id={t.id} action="block" label="Block participant" />}
          </section>
          <Report id={t.id} thread />
        </>
      )}
    </>
  )
}
export async function Market({ view, query }: { view: string; query: Query }) {
  const user = await session()
  if (!user && view !== 'jobs') redirect('/login?next=' + encodeURIComponent('/' + view))
  const q = Object.fromEntries(Object.entries(query).filter(([, v]) => typeof v === 'string'))
  const m = await board(user, view, q)
  if ((view === 'review' && !m.flags.mod) || (q.id && !m.id)) notFound()
  if (view === 'post' && m.id && !m.rows[0]) notFound()
  const links = [
    ['jobs', 'Find jobs', BriefcaseBusiness],
    ['post', 'Post', SquarePen],
    ['my-posts', 'My posts', ClipboardList],
    ['inbox', 'Inbox', Inbox],
    ['review', 'Review', ShieldCheck],
  ] as const
  return (
    <Frame signed={!!user}>
      <div className="ac-layout jb-layout">
        <aside>
          <div className="ac-identity">
            <div className="ac-badge">
              <BriefcaseBusiness />
            </div>
            <strong>Local work</strong>
            <small>Private jobs and subcontracts</small>
          </div>
          <nav>
            {links.map(([path, label, Icon]) =>
              path === 'review' && !m.flags.mod ? null : (
                <Link key={path} href={'/' + path} aria-current={view === path ? 'page' : undefined}>
                  <Icon />
                  {label}
                </Link>
              ),
            )}
          </nav>
          {user ? (
            <Link href="/app/today" className="jb-back">
              Your workspace <ArrowUpRight />
            </Link>
          ) : (
            <Link className="jb-back" href="/login?next=/jobs">
              Sign in
            </Link>
          )}
        </aside>
        <div className="ac-stack">
          {q.notice && (
            <div className="ac-note" role="status">
              <CheckCircle2 />
              {q.notice === 'imported'
                ? 'Validation passed. Review each draft before submitting.'
                : q.notice === 'reported'
                  ? 'Report sent for review.'
                  : 'Changes saved.'}
            </div>
          )}
          {q.error && (
            <div role="alert" className="ac-note ac-error">
              <TriangleAlert />
              {q.error.slice(0, 180)}
            </div>
          )}
          {user && !m.flags.active ? (
            <h1>Account access suspended</h1>
          ) : view === 'post' ? (
            <Editor enabled={m.enabled} job={m.rows.find((j) => j.id === m.id)} />
          ) : view === 'jobs' ? (
            <Browse m={m} q={q} signed={!!user} />
          ) : view === 'inbox' ? (
            <Messages m={m} />
          ) : (
            <Posts m={m} q={q} review={view === 'review'} />
          )}
        </div>
      </div>
    </Frame>
  )
}
