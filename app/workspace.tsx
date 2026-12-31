import { Bids, Alerts, Upcoming } from './bids'
import { Bell, BriefcaseBusiness } from 'lucide-react'
import { market, type Job } from '../lib/jobs'
import { stamp } from '../lib/bids'
import { Today } from './today'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import {
  Building2,
  UsersRound,
  Compass,
  ShieldCheck,
  LogOut,
  Download,
  CheckCircle2,
  TriangleAlert,
  MapPin,
} from 'lucide-react'
import { Brand } from './shared'
import { session, workspace, fields } from '../lib/accounts'
import { read } from '../lib/database'
import { search } from '../lib/search'
import { discover, trades, permalink } from '../lib/filters'

export function Frame({ children, signed = false }: { children: React.ReactNode; signed?: boolean }) {
  return (
    <div className="accounts">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header>
        <div className="wrap bar">
          <Brand />
          <Link className="ac-discover" href="/discover">
            <Compass />
            Discover
          </Link>
          {signed && (
            <Action action="logout" label="Sign out">
              <LogOut />
            </Action>
          )}
        </div>
      </header>
      <main id="main">{children}</main>
    </div>
  )
}
export function Notice({ code }: { code?: string }) {
  const messages: Record<string, string> = {
    sent: 'Check the local Mailpit inbox for your one-time link. If you already verified your email, sign in below.',
    changed: 'Password updated. Sign in with your new password.',
    saved: 'Changes saved.',
    expired: 'This link is invalid, expired or for a different email. Request a new link.',
    owner: 'Transfer ownership or close your organization first. Every team needs an owner.',
    confirm: 'Type DELETE and confirm your password to proceed.',
    invalid:
      'Check your entries. Use a town name and a positive radius, a valid budget range or a plain text file up to 64 KB.',
    failed: 'Unable to complete this request. Check your details and try again.',
  }
  if (!code || !Object.hasOwn(messages, code)) return null
  const ok = ['sent', 'saved', 'changed'].includes(code)
  return (
    <div className={'ac-note ' + (ok ? '' : 'ac-error')} role={ok ? 'status' : 'alert'}>
      {ok ? <CheckCircle2 /> : <TriangleAlert />}
      {messages[code]}
    </div>
  )
}
function Org({ org }: { org: string }) {
  return <input type="hidden" name="org" value={org} />
}
export function Action({
  action,
  org = '',
  id = '',
  label,
  children,
}: {
  action: string
  org?: string
  id?: string
  label: string
  children?: React.ReactNode
}) {
  return (
    <form action="/account" method="post">
      <Org org={org} />
      <input type="hidden" name="id" value={id} />
      <button name="action" value={action}>
        {children}
        {label}
      </button>
    </form>
  )
}
type Data = NonNullable<Awaited<ReturnType<typeof workspace>>['current']>
async function Basics({ data }: { data: Data | null }) {
  const p = data?.profile || {}
  const places = await read(
    async (db) =>
      (
        await db.query(
          'select distinct locality from bid.listings where position is not null order by locality',
        )
      ).rows,
  )
  return (
    <section className="ac-card">
      <div className="ac-step">01 &nbsp; / &nbsp; Service area</div>
      <h1>Where do you work?</h1>
      <p>Choose a town centre. Your home address stays private.</p>
      <form className="ac-form" action="/account" method="post">
        <Org org={data?.org || ''} />
        <fieldset className="ac-mode">
          <legend>How will you use BidScout?</legend>
          {['Find work', 'Post work', 'Both'].map((m) => (
            <label key={m}>
              <input name="mode" value={m} type="radio" defaultChecked={(p.mode || 'Find work') === m} />
              {m}
            </label>
          ))}
        </fieldset>
        <div className="ac-area">
          <label>
            Trade
            <select name="trade" defaultValue={p.trade || ''}>
              <option value="">Choose a trade</option>
              {trades.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <div className="ac-grid">
            <label>
              Service area
              <input
                list="towns"
                name="place"
                placeholder="Ottawa"
                maxLength={80}
                defaultValue={p.place}
              />
            </label>
            <datalist id="towns">
              {places.data.map((r) => (
                <option key={r.locality} value={r.locality} />
              ))}
            </datalist>
            <label>
              Radius (km)
              <input type="number" name="radius" min="1" max="9999" defaultValue={p.radius || 50} />
            </label>
          </div>
        </div>
        <button className="primary" name="action" value="basics">
          Save and continue
        </button>
      </form>
    </section>
  )
}
async function Preview({ data }: { data: Data }) {
  const { trade, place, radius, mode } = data.profile
  if (mode === 'Post work')
    return (
      <section className="ac-card">
        <h1>Posting profile saved</h1>
        <p>You can add your business details now. Job posting is not available yet.</p>
      </section>
    )
  const filters = { trade, place, radius }
  const { data: results, health } = await read((db) => search(db, filters))
  const mapped = results.places.some((v) => v.localeCompare(place, 'en', { sensitivity: 'base' }) === 0)
  return (
    <section className="ac-card">
      <div className="ac-step">
        <MapPin />
        {place} · {radius} km
      </div>
      <h1>{trade}</h1>
      <p>
        {results.total
          ? results.total + ' open federal notices'
          : mapped
            ? '0 open federal notices with confirmed locations in this radius. Try another radius or check regional notices separately.'
            : 'No mapped results. This town may lack a verified centre in the current feed.'}
      </p>
      {health.freshness !== 'fresh' && <p>Source data may be stale. Check CanadaBuys.</p>}
      {results.list.slice(0, 3).map((n) => (
        <div key={n.id}>
          <a href={permalink(n.id)}>{n.title || n.title_fr}</a>
        </div>
      ))}
      <div className="ac-row">
        <a href={discover(filters)}>View search</a>
        <a href={discover({ trade, quality: 'Region only' })}>Region-only notices across Canada</a>
      </div>
      <small>CanadaBuys · Approximate distances from the town centre</small>
    </section>
  )
}
function Team({ data }: { data: Data }) {
  const { org, role, invites, members } = data
  if (role !== 'Owner')
    return (
      <section className="ac-card">
        <h1>Team</h1>
        <p>Your role is {role}. Only an owner can manage invitations and access.</p>
      </section>
    )
  const roles = ['Manager', 'Member', 'Viewer']
  return (
    <>
      <section className="ac-card">
        <h1>Team access</h1>
        <p>
          Owners manage access and closure. Managers can edit the profile and private records. Members
          and viewers can read the business profile.
        </p>
        {members.map((m) => (
          <form className="ac-row ac-item" key={m.person} action="/account" method="post">
            <Org org={org} />
            <input type="hidden" name="id" value={m.person} />
            <strong>{m.email}</strong>
            <select aria-label={'Role for ' + m.email} name="role" defaultValue={m.access}>
              {['Owner', ...roles, 'Remove'].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <button name="action" value="role">
              Apply
            </button>
          </form>
        ))}
      </section>
      <section className="ac-card">
        <h2>Invite a teammate</h2>
        <p>Invitations expire in seven days. Delivery is limited to the local inbox.</p>
        <form className="ac-form" action="/account" method="post">
          <Org org={org} />
          <div className="ac-grid">
            <label>
              Email address
              <input name="email" type="email" required />
            </label>
            <label>
              Role
              <select name="role" defaultValue="Member">
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
          <button className="primary" name="action" value="invite">
            Send invitation
          </button>
        </form>
        {invites.map((i) => (
          <div key={i.id} className="ac-row ac-item">
            <span>
              {i.email} · {i.access} · {i.expired ? 'Expired' : 'Pending'}
            </span>
            <Action org={org} id={i.id} action="cancel" label="Revoke" />
          </div>
        ))}
      </section>
    </>
  )
}
function Options({ data }: { data: Data }) {
  const { profile: p, org, credentials } = data
  return (
    <>
      <section className="ac-card">
        <h2>Business details</h2>
        <p>
          All fields are optional. Leave anything unknown blank. Manage email delivery in{' '}
          <Link href="/app/alerts">Alerts</Link>.
        </p>
        <form className="ac-form" action="/account" method="post">
          <Org org={org} />
          <div className="ac-grid">
            {fields.map(([name, label, type]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  type={type || 'text'}
                  min={type === 'number' ? 0 : undefined}
                  maxLength={150}
                  defaultValue={credentials?.[name] ?? p[name] ?? ''}
                />
              </label>
            ))}
            <label>
              Alert preference
              <select name="cadence" defaultValue={p.cadence || ''}>
                <option value="">Undecided</option>
                {['Off', 'Instant', 'Daily', 'Weekly'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="ac-row">
            <input type="checkbox" name="remote" defaultChecked={!!p.remote} />
            Available for remote work
          </label>
          <button name="action" value="profile" className="primary">
            Save profile
          </button>
        </form>
      </section>
      <section className="ac-card">
        <h2>
          <ShieldCheck /> Private qualification notes
        </h2>
        <p>Owners and managers only. Use plain text up to 64 KB. Keep personal IDs out.</p>
        <form className="ac-form" action="/account" method="post" encType="multipart/form-data">
          <Org org={org} />
          <label>
            Text file
            <input type="file" accept=".txt" name="file" required />
          </label>
          <button name="action" value="upload">
            Upload privately
          </button>
        </form>
        {data.files.map((file, i) => (
          <div className="ac-row ac-item" key={file.id}>
            <a href={'/account?org=' + org + '&file=' + file.id}>Download note {i + 1}</a>
            <Action action="removeFile" org={org} id={file.id} label="Delete note" />
          </div>
        ))}
      </section>
    </>
  )
}
function Deletion({ data }: { data: Data | null }) {
  return (
    <details className="ac-card">
      <summary>Account deletion {data?.role === 'Owner' ? 'and organization closure' : ''}</summary>
      <p>
        Closing the organization permanently deletes its profile, invitations and files for everyone.
        Deleting your account removes all your memberships. Transfer sole ownership or close your
        organization first.
      </p>
      <form action="/account" method="post" className="ac-form">
        <Org org={data?.org || ''} />
        <label>
          Type DELETE
          <input name="confirm" required pattern="DELETE" />
        </label>
        <label>
          Current password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {data?.role === 'Owner' && (
          <button name="action" value="close">
            Close organization
          </button>
        )}
        <button name="action" value="erase">
          Delete my account
        </button>
      </form>
    </details>
  )
}
async function NearbyJobs({ trade, area }: { trade: string; area: string }) {
  if (!trade || !area) return null
  const jobs = await market(
    null,
    async (db) =>
      (
        await db.query<Job>(
          `select id,body,deadline from jobs.public_posts where body->>'trade'=$1 and lower(body->>'area')=lower($2) order by deadline,id limit 3`,
          [trade, area],
        )
      ).rows,
  )
  const browse = (
    <Link href={'/jobs?' + new URLSearchParams({ trade, area })}>
      View private jobs for your trade and town
    </Link>
  )
  if (!jobs.length) return browse
  return (
    <section className="bm-panel">
      <h2>
        <BriefcaseBusiness />
        Private jobs in {area}
      </h2>
      {jobs.map((j) => (
        <div key={j.id} className="bm-line">
          <Link href={'/jobs?id=' + j.id}>{j.body.title}</Link>
          <small>
            {trade} · {j.body.province} · Respond by {stamp(j.deadline)}
          </small>
        </div>
      ))}
      {browse}
    </section>
  )
}
export async function Profile({ view, q }: { view: string; q: Record<string, string> }) {
  const user = await session()
  if (!user) redirect('/login')
  const { groups, current: d } = await workspace(user)
  const first = view === 'onboarding',
    team = view === 'team'
  return (
    <Frame signed>
      <div className="ac-layout">
        <aside>
          <div className="ac-identity">
            <div className="ac-badge">
              <Building2 />
            </div>
            <strong>{d?.profile.name || 'My workspace'}</strong>
            <small>{user.email}</small>
            <small>{d?.role}</small>
          </div>
          {groups.length > 1 && (
            <form action="/account" method="post">
              <label>
                Organization
                <select name="org" defaultValue={d?.org}>
                  {groups.map((g, i) => (
                    <option value={g.org} key={g.org}>
                      {g.name || 'Team ' + (i + 1)} · {g.access}
                    </option>
                  ))}
                </select>
              </label>
              <button name="action" value="switch">
                Switch
              </button>
            </form>
          )}
          <nav>
            {d && (
              <>
                <Link href="/app/today" aria-current={view === 'today' ? 'page' : undefined}>
                  <Compass /> Today
                </Link>
                <Link href="/app/bids" aria-current={view === 'bids' ? 'page' : undefined}>
                  <BriefcaseBusiness /> Bids
                </Link>
                <Link href="/app/alerts" aria-current={view === 'alerts' ? 'page' : undefined}>
                  <Bell /> Alerts
                </Link>
                <Link href="/app/settings" aria-current={view === 'settings' ? 'page' : undefined}>
                  <Building2 /> Profile
                </Link>
                <Link href="/app/team" aria-current={team ? 'page' : undefined}>
                  <UsersRound /> Team
                </Link>
              </>
            )}
          </nav>
          <Link className="jb-back" href="/jobs">
            <BriefcaseBusiness /> Private jobs
          </Link>
        </aside>
        <div className="ac-stack">
          <Notice code={q.notice} />
          {view === 'today' && d && <Upcoming user={user} org={d.org} />}
          {view === 'today' && d && d.profile.mode !== 'Post work' && (
            <NearbyJobs trade={d.profile.trade} area={d.profile.place} />
          )}
          {view === 'bids' && d ? (
            <Bids user={user} org={d.org} q={q} />
          ) : view === 'alerts' && d ? (
            <Alerts user={user} org={d.org} />
          ) : view === 'today' && d ? (
            !d.edit || d.profile.mode === 'Post work' ? (
              <section className="ac-card">
                <h1>Today</h1>
                <p>
                  {!d.edit
                    ? 'Only owners and managers can use recommendations based on private qualifications.'
                    : 'Choose Find work or Both to see recommendations.'}
                </p>
                <Link href={d.edit ? '/onboarding' : '/discover'}>
                  {d.edit ? 'Edit service area' : 'Browse notices'}
                </Link>
              </section>
            ) : (
              <Today user={user} org={d.org} q={q} />
            )
          ) : !d || (first && d.edit && !q.preview) ? (
            <>
              <Basics data={d} />
              {!d && <Deletion data={null} />}
            </>
          ) : team ? (
            <Team data={d} />
          ) : (
            <>
              {first && <div className="ac-step">02 &nbsp; / &nbsp; Profile saved</div>}
              <Preview data={d} />
              <div className="ac-row">
                {d.edit && <Link href="/onboarding">Edit service area</Link>}
                {first ? (
                  <Link className="primary" href="/app/settings">
                    Finish
                  </Link>
                ) : (
                  <a href={'/account?org=' + d.org}>
                    <Download />
                    Export data
                  </a>
                )}
              </div>
              {d.edit &&
                (first ? (
                  <details className="ac-options">
                    <summary>Add optional details</summary>
                    <Options data={d} />
                  </details>
                ) : (
                  <Options data={d} />
                ))}
              {!first && <Deletion data={d} />}
            </>
          )}
        </div>
      </div>
    </Frame>
  )
}
