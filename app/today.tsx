import { Save } from './bid-controls'
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  MapPin,
  RotateCcw,
  TriangleAlert,
  CalendarDays,
  Compass,
} from 'lucide-react'
import { groups, formula, weights } from '../lib/matching'
import { recommendations, reasons, type Match } from '../lib/today'
import { amount, day, time, permalink, discover } from '../lib/filters'
import type { Account } from '../lib/accounts'
import './today.css'

function Decision({ org, item, undo = false }: { org: string; item: Match; undo?: boolean }) {
  return (
    <form className="td-action" action="/feedback" method="post">
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="id" value={item.notice.id} />
      <input type="hidden" name="revision" value={item.notice.revision} />
      {undo ? (
        <button name="reason" value="Undo">
          <RotateCcw />
          Undo
        </button>
      ) : (
        <>
          <select name="reason" aria-label={'Reason to dismiss ' + item.notice.ref}>
            {reasons.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <button>Dismiss</button>
        </>
      )}
    </form>
  )
}
function Card({ item, org }: { item: Match; org: string }) {
  const { notice: n, result: r } = item
  const req = r.requirements
  return (
    <article className="td-card">
      <div className="td-head">
        <div>
          <small>
            CanadaBuys · {n.ref} · Revision {n.revision}
          </small>
          <h3>
            <a href={permalink(n.id)}>
              {n.label}
              <ArrowUpRight />
            </a>
          </h3>
          <p>{n.buyer || 'Buyer undisclosed'}</p>
        </div>
        <div className="td-score">
          <strong>
            {r.fit} <span>fit</span>
          </strong>
          <span>{r.coverage}% coverage</span>
          <div>
            <i style={{ width: r.coverage + '%' }} />
          </div>
          {r.limited && <small>Limited information</small>}
        </div>
      </div>
      <div className="td-facts">
        <span>
          <MapPin />
          {n.locality || 'Work site unconfirmed'}
        </span>
        <span>
          <CalendarDays />
          Closes {day(n.closes)} · {time(n.closes)}
        </span>
        <span>{amount(n.cents)}</span>
      </div>
      <ul className="td-why">
        {r.reasons.map((v) => (
          <li key={v}>
            <CheckCircle2 />
            {v}
          </li>
        ))}
      </ul>
      {r.blockers.map((b) => (
        <div key={b} className="td-block">
          <TriangleAlert />
          {b}
        </div>
      ))}
      {r.checks.length > 0 && (
        <div className="td-check">
          <TriangleAlert />
          <div>
            <strong>Check requirement</strong>
            <br />
            {r.checks.join(' · ')}
          </div>
        </div>
      )}
      {!!r.gaps.length && <p className="td-gaps">{r.gaps.join(' · ')}</p>}
      <details>
        <summary>
          How this was scored <ChevronDown />
        </summary>
        <dl>
          {(Object.keys(weights) as (keyof typeof weights)[]).map((key) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>
                {r.parts[key] === null ? 'Unknown' : r.parts[key]! * weights[key] + ' / ' + weights[key]}
              </dd>
            </div>
          ))}
        </dl>
        <p>
          {r.earned} of {r.coverage} known points · {r.formula}
        </p>
        <p>
          <b>From the notice</b> · {n.codes || 'No classification code'}
          {req.crew ? ' · Minimum crew ' + req.crew : ''}
          {req.start ? ' · Starts ' + req.start : ''}
        </p>
        <p>
          <b>Inferred trade</b> · {r.evidence}. Check the original scope and any amendments.
        </p>
        <p>
          <b>From your profile</b> · Service area, preferences and any reported capabilities are
          self-declared.
        </p>
      </details>
      <div className="td-foot">
        <a href={permalink(n.id)}>
          Review notice <ArrowUpRight />
        </a>
        <Save id={n.id} />
        <Decision org={org} item={item} />
      </div>
    </article>
  )
}
export async function Today({
  user,
  org,
  q,
}: {
  user: Account
  org: string
  q: Record<string, string>
}) {
  const { matches, profile: p, health, mainFilter } = await recommendations(user, org)
  const shown = matches.filter((i) => !i.dismissed),
    hidden = matches.filter((i) => i.dismissed)
  const recent = hidden.find((i) => i.notice.id === q.change)
  const sections = groups.map((name, index) => ({
    name,
    index,
    items: shown.filter((i) => i.result.group === name),
  }))
  const tradeSearch = discover({ trade: p.trade })
  return (
    <div className="td">
      <div className="td-intro">
        <div className="ac-step">
          <Compass /> {p.trade} · {p.place} · {p.radius} km
        </div>
        <h1>Today</h1>
        <p>
          Fit measures alignment with your profile. Coverage shows how much we know. Neither confirms
          eligibility or predicts a win.
        </p>
        <details>
          <summary>
            What makes a top pick? <ChevronDown />
          </summary>
          <p>
            Known trade and location, at least 75% coverage, 80 fit or higher and no identified mandatory
            conflicts or unresolved checks. Verify requirements on CanadaBuys.
          </p>
          <small>{formula} · Trade 40 · Location 25 · Capacity 15 · Budget 10 · Schedule 10</small>
        </details>
      </div>
      {health.freshness !== 'fresh' && (
        <div className="ac-note ac-error">
          <TriangleAlert />
          Source data may be stale. Check CanadaBuys before acting.
        </div>
      )}
      {recent && (
        <div className="ac-note" role="status">
          Dismissed for this team · {recent.dismissed}
          <Decision org={org} item={recent} undo />
        </div>
      )}
      {q.change === 'restored' && (
        <div className="ac-note" role="status">
          Notice restored
        </div>
      )}
      {q.change === 'refresh' && (
        <div className="ac-note" role="status">
          The list changed. Review the current notices below.
        </div>
      )}
      <div className="td-counts">
        {sections.map(({ name, index, items }) => (
          <a key={name} href={'#section-' + index}>
            <strong>{items.length}</strong>
            {name}
          </a>
        ))}
      </div>
      {sections.map(({ name, index, items }) => (
        <section key={name} id={'section-' + index}>
          <h2>
            {name}
            <span>{items.length}</span>
          </h2>
          {!items.length && (
            <div className="td-empty">
              {
                [
                  'No top picks yet. Related notices can still be worth reviewing.',
                  'No other related work in this radius.',
                  'No additional notices need a location check.',
                  'No confirmed shortfalls identified.',
                ][index]
              }
              {index === 0 && !shown.length && (
                <div>
                  {mainFilter && (
                    <p>
                      {mainFilter[0]} removed the most candidates ({mainFilter[1]}).
                    </p>
                  )}
                  <a href={tradeSearch}>
                    Browse this trade across Canada <ArrowUpRight />
                  </a>
                </div>
              )}
            </div>
          )}
          {items.map((item) => (
            <Card key={item.notice.id} org={org} item={item} />
          ))}
        </section>
      ))}
      {hidden.length > 0 && (
        <details className="td-card">
          <summary>
            Dismissed by your team ({hidden.length}) <ChevronDown />
          </summary>
          {hidden.map((item) => (
            <div className="td-foot" key={item.notice.id}>
              <div>
                <a href={permalink(item.notice.id)}>{item.notice.label}</a>
                <small>{item.dismissed}</small>
              </div>
              <Decision org={org} item={item} undo />
            </div>
          ))}
        </details>
      )}
      <small>
        Federal notices ·{' '}
        {health.last_success
          ? 'Checked ' + day(health.last_success) + ' at ' + time(health.last_success)
          : 'Awaiting refresh'}{' '}
        · Approximate distances
      </small>
    </div>
  )
}
