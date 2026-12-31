'use client'
import { Save } from './bid-controls'
import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowUpRight,
  Maximize2,
  CalendarDays,
  MapPin,
  Wallet,
  FileText,
  Languages,
  AlertTriangle,
  History,
  Files,
  ClipboardList,
  ChevronDown,
} from 'lucide-react'
import type { Detail } from '../lib/search'
import { day, time, amount, permalink, query, discover, type Filters } from '../lib/filters'
import { Share, Buyer, Source, place, Credit } from './shared'

function requirements(body: string) {
  const blocks = body
    .split(/\r?\n|(?<=[.!?])\s+/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 15)
  const rules: [string, RegExp][] = [
    ['Mandatory', /\b(must|mandatory|required to|obligatoire|doivent|doit)\b/i],
    ['Rated', /point[- ]rated|rated criteria|critères cotés/i],
    ['Optional', /optional|facultati[fv]/i],
    [
      'Submission',
      /submit(ted)? (via|by|through|to)|bids received by|soumissions? (par|doivent)|submission method/i,
    ],
  ]
  return rules.map(([name, rx]) => ({ name, matches: blocks.filter((s) => rx.test(s)).slice(0, 3) }))
}
function fileName(url: string) {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() || 'Document')
  } catch {
    return 'Document'
  }
}
export function Notice({ item: n, back, search }: { item: Detail; back?: Filters; search?: Filters }) {
  const [fr, setFr] = useState(!n.title && !!n.title_fr)
  const [expanded, setExpanded] = useState(false)
  const [tab, setTab] = useState('Overview')
  const title = fr ? n.title_fr : n.title
  const body = fr ? n.body_fr : n.body
  const rules = requirements(body || '')
  const tabs = ['Overview', 'Requirements', 'Documents', 'History']
  const deadline = n.closes
  const href = permalink(n.id)
  const closed = n.state !== 'Open'
  const warning = closed
    ? n.state === 'Undated'
      ? 'Closing time unknown. Verify before acting.'
      : n.state === 'Unconfirmed'
        ? 'Missing from the latest snapshot. Status needs verification.'
        : 'This notice is closed. For reference only.'
    : ''
  const distance =
    n.km == null ? '' : n.km < 1 ? ' · Same locality' : ' · ~' + Math.round(n.km) + ' km straight-line'
  return (
    <>
      {back && (
        <Link className="back" href={discover(back)}>
          <ArrowLeft />
          Back to results
        </Link>
      )}
      <article id="details" aria-label="Opportunity details" className="paper detail">
        <div className="line headrow">
          <span className={'status ' + (closed ? 'inactive' : '')}>
            <i />
            {n.state}
          </span>
          <Source />
          <span className="spacer" />
          <Share compact label="Share opportunity" href={href} />
          {!back && (
            <Link
              className="icon"
              aria-label="Full opportunity details"
              title="Full opportunity details"
              href={href + query(search ?? {})}
            >
              <Maximize2 />
            </Link>
          )}
        </div>
        {warning && (
          <div className="warning">
            <AlertTriangle />
            {warning}
          </div>
        )}
        <h2 lang={fr ? 'fr' : 'en'}>{title || n.title || n.title_fr}</h2>
        <Buyer item={{ ...n, buyer: fr ? n.buyer_fr || n.buyer : n.buyer }} />
        <div className="facts">
          <div>
            <CalendarDays />
            <div>
              <small>Closing date</small>
              <b>{deadline ? day(deadline) : 'Unknown'}</b>
              <span>{deadline ? time(deadline) : 'Check original'}</span>
            </div>
          </div>
          <div>
            <MapPin />
            <div>
              <small>Work location</small>
              <b>{place(n)}</b>
              <span>
                {n.quality === 'approximate'
                  ? 'Approximate' + distance
                  : n.quality === 'region only'
                    ? 'Region only · Needs review'
                    : n.quality === 'foreign'
                      ? 'Outside Canada'
                      : 'Needs review'}
              </span>
            </div>
          </div>
          <div>
            <Wallet />
            <div>
              <small>Contract value</small>
              <b>{amount(n.cents)}</b>
              {n.pay_unit && <span>{n.pay_unit}</span>}
            </div>
          </div>
          <div>
            <FileText />
            <div>
              <small>Trade or category</small>
              <b>{n.trades.join(' · ')}</b>
            </div>
          </div>
        </div>
        <div className="action bm-sticky">
          {!closed && <Save id={n.id} />}
          <a href={n.officialUrl} className="primary" target="_blank" rel="noreferrer">
            {n.direct ? 'Open official notice' : 'Find on CanadaBuys'} <ArrowUpRight />
          </a>
        </div>
        {!n.direct && (
          <p className="note">
            Direct link unavailable. Search the official site for {n.solicitation || n.ref}.
          </p>
        )}
        <div className="tabs" role="group" aria-label="Notice sections">
          {tabs.map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
              {t === 'Documents' && !!n.docs.length && <span>{n.docs.length}</span>}
            </button>
          ))}
        </div>
        <div className="section" key={tab}>
          {(tab === 'Overview' || tab === 'Requirements') && (
            <div className="line">
              <h3>{tab === 'Overview' ? 'Scope of work' : 'Requirement evidence'}</h3>
              {n.title_fr && n.title && (
                <button
                  className="language"
                  aria-label={fr ? 'Read English' : 'Read French'}
                  onClick={() => setFr(!fr)}
                >
                  <Languages />
                  {fr ? 'English' : 'Français'}
                </button>
              )}
            </div>
          )}
          {tab === 'Overview' && (
            <>
              <div lang={fr ? 'fr' : 'en'}>
                <p className="bodytext">
                  {body
                    ? expanded
                      ? body
                      : body.slice(0, 680)
                    : 'No description in this language. Check the official notice.'}
                  {!expanded && body?.length > 680 ? '…' : ''}
                </p>
                {body?.length > 680 && (
                  <button
                    lang="en"
                    aria-expanded={expanded}
                    className="textlink"
                    onClick={() => setExpanded(!expanded)}
                  >
                    {expanded ? 'Show less' : 'Full source text'} <ChevronDown />
                  </button>
                )}
              </div>
              <dl>
                <dt>Notice type</dt>
                <dd>{n.kind || 'Unknown'}</dd>
                <dt>Solicitation</dt>
                <dd>{n.solicitation || 'Unknown'}</dd>
                <dt>Reference</dt>
                <dd>{n.ref}</dd>
                {!!n.lots?.length && (
                  <>
                    <dt>Lots</dt>
                    <dd>{n.lots.join(', ')}</dd>
                  </>
                )}
                <dt>Published</dt>
                <dd>{day(n.published)}</dd>
                <dt>Original closing</dt>
                <dd>{n.raw_date ? n.raw_date.replace('T', ' ') + ' (UTC−05:00)' : 'Unknown'}</dd>
                <dt>Source language</dt>
                <dd>{[n.title && 'English', n.title_fr && 'French'].filter(Boolean).join(' · ')}</dd>
              </dl>
            </>
          )}
          {tab === 'Requirements' && (
            <>
              <p className="note">
                Selected excerpts from the notice text. Check the full official documents for
                eligibility, visits and submission instructions.
              </p>
              {rules.map((r) => (
                <div key={r.name}>
                  <h4>
                    <ClipboardList />
                    {r.name}
                  </h4>
                  {r.matches.length ? (
                    r.matches.map((v, i) => (
                      <blockquote key={i} lang={fr ? 'fr' : 'en'}>
                        {v}
                      </blockquote>
                    ))
                  ) : (
                    <p>Unknown from the text screen</p>
                  )}
                </div>
              ))}
            </>
          )}
          {tab === 'History' && (
            <>
              <h3>Amendment history</h3>
              <p className="note">
                Only revisions observed by BidScout are available. Earlier revisions may exist on the
                official site.
              </p>
              {n.history.map((h) => (
                <div key={h.revision}>
                  <h4>
                    <History />
                    Version {h.revision} · {h.kind === 'created' ? 'First observed' : h.kind}
                  </h4>
                  <p>
                    {h.amendment ? 'Source revision ' + h.amendment : 'Revision unknown'}
                    {h.amended ? ' · ' + day(h.amended) : ''}
                    <br />
                    Observed {day(h.occurred)} · {time(h.occurred)}
                    <br />
                    Closing {h.closes ? day(h.closes) + ' · ' + time(h.closes) : 'unknown'}
                  </p>
                </div>
              ))}
            </>
          )}
          {tab === 'Documents' && (
            <>
              <h3>Source documents</h3>
              {!n.docs.length && (
                <p>No verified file links are available here. Check the official posting.</p>
              )}
              {n.docs.map((d) => (
                <a
                  key={d.language + d.ordinal}
                  href={d.url}
                  className="doc"
                  target="_blank"
                  rel="noreferrer"
                >
                  <Files />
                  {d.language.toUpperCase()} · {fileName(d.url)}
                  <ArrowUpRight />
                </a>
              ))}
            </>
          )}
        </div>
        <footer>
          Last checked {day(n.last_seen)} · {time(n.last_seen)}
          <Credit />
        </footer>
      </article>
    </>
  )
}
