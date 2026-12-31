import {
  ArrowLeft,
  ClipboardCheck,
  Calculator,
  Files,
  PenLine,
  TriangleAlert,
  ShieldCheck,
  CheckCircle2,
  LockKeyhole,
} from 'lucide-react'
import AnalysisForm from './analysis-form'
import { redirect, notFound } from 'next/navigation'
import { Frame } from '../../workspace'
import { session } from '../../../lib/accounts'
import { access, loadPreparation } from '../../../lib/prepare-store'
import {
  categories,
  company,
  states,
  money,
  costs,
  extract,
  unsafe,
} from '../../../lib/preparation'
import { settings, keyFor } from '../../../lib/tender-model'
import { stamp, kinds } from '../../../lib/bids'
import './prepare.css'

const errors: Record<string, string> = {
  changed: 'The workspace changed. Check the latest version and try again.',
  upload:
    'Could not read this file. Use a plain, unlocked PDF up to 5 MB and 80 pages. You can still add facts manually.',
  duplicate: 'This document is already in your sources.',
  limit: 'This bid already has 12 sources. Add further details manually.',
  model:
    'Analysis unavailable. Check the local service, document length and quota. You can still review or add facts.',
  estimate: 'Check amounts, hours and crew size. Use a margin from 0 to 99.99%.',
  review: 'Resolve conflicting dates and review stale approvals before drafting.',
  draft: 'Review and save this exact revision before exporting.',
  failed: 'Could not complete the request. Check your entries and the local document service.',
}
function Warn({ children }: { children: React.ReactNode }) {
  return (
    <div className="prep-warn">
      <TriangleAlert />
      {children}
    </div>
  )
}
export default async function Prepare({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>
}) {
  const user = await session()
  if (!user) redirect('/login')
  const { org, id, saved, error } = await searchParams
  const target = { user, org, id }
  const data = await access(target, (db) => loadPreparation(db, target)).catch(() => null)
  if (!data) notFound()
  const {
    notice,
    facts,
    docs,
    draft,
    quote,
    basis,
    token,
    generated,
    runs,
    conflicts,
    revision,
    stale,
  } = data
  const config = settings()
  const current = draft?.basis === basis
  const missing = categories
    .slice(0, 7)
    .filter((c) => !facts.some((f) => f.category === c && ['Approved', 'Review'].includes(f.state)))
  const closing =
    notice.closes &&
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(notice.closes))
  const mismatch =
    closing &&
    facts.some(
      (f) =>
        f.category === 'Closing time' &&
        ['Approved', 'Review'].includes(f.state) &&
        f.entry.match(/\d{4}-\d\d-\d\d/g)?.some((day) => day !== closing),
    )
  const blocks = stale || conflicts.length > 0
  const fields = (action?: string) => (
    <>
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="token" value={token} />
      {action && <input type="hidden" name="action" value={action} />}
    </>
  )
  return (
    <Frame signed>
      <div className="bm-page prep">
        <div className="bm-split">
          <a href={'/app/bids?id=' + id}>
            <ArrowLeft />
            Back to bid
          </a>
          <small>
            <LockKeyhole /> Private to owners and managers
          </small>
        </div>
        <section className="bm-panel bm-hero">
          <div className="ac-step">
            <ClipboardCheck /> BID PREPARATION
          </div>
          <h1>Checklist &amp; draft</h1>
          <p>
            {notice.title} · {notice.ref}
          </p>
          <div className="bm-split">
            <strong>Buyer closing · {notice.closes ? stamp(notice.closes) : 'Verify time'}</strong>
            <span className="bm-pill">
              {
                facts.filter((f) => f.state === 'Approved' && f.reviewed_revision === revision)
                  .length
              }{' '}
              approved · {facts.length} items
            </span>
          </div>
          <small>
            Verify against official documents. Check mandatory visits and questions before closing.
            Nothing here submits a bid.
          </small>
          {(notice.state !== 'Open' || data.health.freshness !== 'fresh') && (
            <Warn>Check the buyer’s latest notice. The listing is closed or may be stale.</Warn>
          )}
        </section>
        <div className="prep-nav">
          {['Sources', 'Checklist', 'Estimate', 'Draft'].map((k) => (
            <a key={k} href={'#' + k.toLowerCase()}>
              {k}
            </a>
          ))}
        </div>
        {error && Object.hasOwn(errors, error) ? (
          <div role="alert" className="ac-note ac-error">
            <TriangleAlert />
            {errors[error]}
          </div>
        ) : saved ? (
          <div role="status" className="ac-note">
            <CheckCircle2 />
            Workspace updated.
          </div>
        ) : null}
        <section className="bm-panel" id="sources">
          <div className="bm-split">
            <h2>
              <Files />
              Sources
            </h2>
            {notice.source === 'canadabuys' && notice.body.trim() && (
              <form action="/prepare" method="post" className="bm-form">
                {fields('notice')}
                <button>Read notice text</button>
              </form>
            )}
          </div>
          <small>
            Local processing only. Upload authorized documents in issue order. Each new version
            resets approvals for review.
          </small>
          <form className="bm-form" action="/prepare" method="post" encType="multipart/form-data">
            {fields('upload')}
            <label>
              PDF · up to 5 MB
              <input required type="file" name="file" accept=".pdf,application/pdf" />
            </label>
            <label>
              Document label
              <input name="label" placeholder="Tender or addendum number" required maxLength={80} />
            </label>
            <label className="bm-check">
              <input name="amendment" type="checkbox" />
              This is an amendment
            </label>
            <label className="bm-check">
              <input type="checkbox" name="permission" required />I have permission to store and
              process this file privately.
            </label>
            <button className="primary">Read PDF</button>
          </form>
          <small>
            {process.env.BIDSCOUT_OCR === '1'
              ? 'Local OCR enabled'
              : 'OCR off · check scanned pages manually'}{' '}
            ·{' '}
            {config.model
              ? 'Optional local analysis with ' +
                config.model +
                ' · ' +
                config.quota +
                ' documents and ' +
                config.cap +
                ' compute cents per month'
              : 'Model off · using local rules and manual entry'}
          </small>
          {docs.map((doc) => {
            const run = runs.find(
              (r) => r.version === doc.version && r.cache_key === keyFor(doc, config.model),
            )
            const limited = doc.pages.some((p) => !['Text', 'Notice text'].includes(p.status))
            return (
              <div key={doc.version} className="ac-item">
                <strong>
                  v{doc.version} · {doc.label}
                  {doc.amendment ? ' · Amendment' : ''}
                </strong>
                <small>
                  {doc.pages.filter((p) => p.text).length} of {doc.pages.length} pages or sections
                  with text · notice revision {doc.revision}
                </small>
                {doc.revision !== revision && (
                  <Warn>
                    Stale source. The buyer notice changed. Compare against revision {revision}.
                  </Warn>
                )}
                {limited && (
                  <Warn>
                    Incomplete or uncertain coverage. Check{' '}
                    {doc.pages
                      .map((p, i) =>
                        ['Text', 'Notice text'].includes(p.status)
                          ? ''
                          : 'p. ' + (i + 1) + ' · ' + p.status,
                      )
                      .filter(Boolean)
                      .join(', ')}
                    .
                  </Warn>
                )}
                {doc.pages.some((p) =>
                  p.text.split(/\n|(?<=[.!?])\s+/).some((x) => x.length > 700),
                ) && (
                  <Warn>
                    Long passages were skipped. Read the source text and add missing items manually.
                  </Warn>
                )}
                {extract(doc.pages).length === 150 && (
                  <Warn>
                    Extraction stopped at 150 suggestions. Review remaining pages manually.
                  </Warn>
                )}
                {doc.pages.some((p) => unsafe.test(p.text)) && (
                  <Warn>Possible instructions to a model were excluded from suggestions.</Warn>
                )}
                <details>
                  <summary>Read source text</summary>
                  {doc.pages.map((p, i) => (
                    <div key={i}>
                      <strong>
                        p. {i + 1} · {p.status}
                      </strong>
                      <blockquote>{p.text || 'No readable text'}</blockquote>
                    </div>
                  ))}
                </details>
                {run && (
                  <small>
                    Local analysis ·{' '}
                    {run.state === 'Running' && run.expired ? 'Interrupted' : run.state} · attempt{' '}
                    {run.attempts} of 3{' '}
                    {run.elapsed_ms != null ? ' · ' + run.elapsed_ms + ' ms' : ''}
                  </small>
                )}
                {config.model &&
                  run?.state !== 'Complete' &&
                  (run?.state === 'Running' && !run.expired ? (
                    <form method="post" action="/prepare" className="bm-form">
                      {fields('cancel')}
                      <input type="hidden" name="version" value={doc.version} />
                      <input type="hidden" name="attempt" value={run.attempts} />
                      <button>Cancel analysis</button>
                    </form>
                  ) : (
                    (!run || run.attempts < 3) && (
                      <AnalysisForm attempt={(run?.attempts ?? 0) + 1}>
                        {fields('model')}
                        <input type="hidden" name="version" value={doc.version} />
                        <label className="bm-check">
                          <input required type="checkbox" name="consent" />I authorize sending this
                          document’s text to the local Ollama model for suggestions.
                        </label>
                      </AnalysisForm>
                    )
                  ))}
              </div>
            )
          })}
        </section>
        <section className="bm-panel" id="checklist">
          <h2>
            <ClipboardCheck />
            Review checklist
          </h2>
          <p>
            Suggestions can miss text, dates and tables. Verify each quote, time zone and amendment.
            A requirement never proves you qualify.
          </p>
          {missing.length > 0 && <Warn>Still unknown · {missing.join(', ')}</Warn>}
          {stale && <Warn>Notice changed. Review previous approvals again.</Warn>}
          {mismatch && (
            <Warn>
              The document closing date differs from the listing in Ottawa time. Check the buyer’s
              latest deadline and time zone.
            </Warn>
          )}
          {conflicts.length > 0 && (
            <Warn>
              Possible date conflict · {conflicts.join(', ')}. Compare sources and mark replaced
              entries Superseded.
            </Warn>
          )}
          {facts.some((f) => f.state === 'Superseded') && (
            <Warn>
              Check superseded entries against the latest version. Update any linked bid tasks
              manually.
            </Warn>
          )}
          {facts.map((f) => {
            const source = docs.find((d) => d.version === f.version)
            return (
              <article className="ac-item" key={f.id} id={'fact-' + f.id}>
                <div className="bm-split">
                  <h3>{f.category}</h3>
                  <span className="bm-pill">
                    {f.state === 'Approved' && f.reviewed_revision !== revision ? 'Stale' : f.state}
                  </span>
                </div>
                <strong>{f.entry}</strong>
                {source ? (
                  <details>
                    <summary>
                      {f.method} · v{f.version} · {source.label} · p. {f.page} · View excerpt
                    </summary>
                    <blockquote>{f.quote}</blockquote>
                  </details>
                ) : (
                  <small>Manual entry</small>
                )}
                <details>
                  <summary>Edit or review</summary>
                  <form className="bm-form" action="/prepare" method="post">
                    {fields('review')}
                    <input name="fact" type="hidden" value={f.id} />
                    <label className="wide">
                      Checklist text
                      <textarea
                        required
                        name="entry"
                        rows={2}
                        maxLength={700}
                        defaultValue={f.entry}
                      />
                    </label>
                    <label>
                      Status
                      <select name="state" defaultValue={f.state}>
                        {states.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <button>Save review</button>
                  </form>
                </details>
                {!['Superseded', 'Dismissed'].includes(f.state) && (
                  <details>
                    <summary>Create bid task</summary>
                    <form action="/tracking" method="post" className="bm-form">
                      <input type="hidden" name="org" value={org} />
                      <input type="hidden" name="id" value={id} />
                      <input type="hidden" name="action" value="task" />
                      <label>
                        Task visible to the team
                        <input
                          name="entry"
                          defaultValue={
                            'Verify ' +
                            f.category +
                            (source ? ' · v' + f.version + ' p. ' + f.page : '')
                          }
                          required
                          maxLength={150}
                        />
                      </label>
                      <label>
                        Type
                        <select
                          name="kind"
                          defaultValue={
                            f.category === 'Questions due'
                              ? kinds[2]
                              : f.category === 'Site visit' &&
                                  /mandatory|obligatoire/i.test(f.entry)
                                ? kinds[1]
                                : kinds[0]
                          }
                        >
                          {kinds.map((k) => (
                            <option key={k}>{k}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Due in Ottawa
                        <input name="due" type="datetime-local" required />
                      </label>
                      <button>Add task</button>
                    </form>
                  </details>
                )}
              </article>
            )
          })}
          <div id="manual" className="ac-item">
            <h3>Add a fact</h3>
            <form action="/prepare" method="post" className="bm-form">
              {fields('manual')}
              <label>
                Category
                <select name="category">
                  <optgroup label="Company facts">
                    {company.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Tender">
                    {categories.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </optgroup>
                </select>
              </label>
              <label>
                Status
                <select name="state">
                  <option>Review</option>
                  <option>Approved</option>
                </select>
              </label>
              <label className="wide">
                Verified information
                <textarea name="entry" maxLength={700} required />
              </label>
              <button>Add fact</button>
            </form>
          </div>
        </section>
        <section className="bm-panel" id="estimate">
          <h2>
            <Calculator />
            Cost estimate
          </h2>
          <p>Your costs and margin in CAD. The buyer’s budget is separate.</p>
          {quote && (
            <div className="ac-note bm-split">
              <strong>Total cost {money(quote.cost)}</strong>
              <strong>Before tax {money(quote.price)}</strong>
            </div>
          )}
          <form action="/prepare" method="post" className="bm-form">
            {fields('estimate')}
            {costs.map((name, i) => (
              <label key={name}>
                {name}
                <input
                  type="number"
                  required
                  name={'cost' + i}
                  min={i === 0 ? 1 : 0}
                  max={i === 0 ? 999 : i === 9 ? 99.99 : i === 1 ? 10000 : 9999999.99}
                  step={i === 0 ? 1 : 0.01}
                  defaultValue={quote?.inputs[i] ?? (i === 0 ? 1 : 0)}
                />
              </label>
            ))}
            <label className="bm-check">
              <input type="checkbox" name="approved" />
              Approve the calculated price for the draft
            </label>
            <button>Calculate and save</button>
          </form>
          <small>
            Labour uses crew size × hours per person × loaded hourly cost. Divide total cost by one
            minus the margin.
          </small>
        </section>
        <section className="bm-panel" id="draft">
          <div className="bm-split">
            <h2>
              <PenLine />
              Proposal draft
            </h2>
            {draft && <span className="bm-pill">Revision {draft.number}</span>}
          </div>
          <p>
            Start with approved company facts, scope and price. Check every claim and fill in [INPUT
            REQUIRED] before using the document.
          </p>
          {draft && !current && (
            <>
              <Warn>Stale draft. Rebuild from the current facts and review before exporting.</Warn>
              <details>
                <summary>Read previous revision</summary>
                {Object.entries(draft.sections).map(([k, v]) => (
                  <div key={k}>
                    <strong>{k}</strong>
                    <blockquote>{v}</blockquote>
                  </div>
                ))}
              </details>
            </>
          )}
          {blocks ? (
            <Warn>Resolve date conflicts and stale approvals in the checklist first.</Warn>
          ) : (
            <form className="bm-form" action="/prepare" method="post">
              {fields()}
              {Object.entries(generated).map(([key, value]) => (
                <label className="wide" key={key}>
                  {key}
                  <textarea
                    name={key}
                    rows={3}
                    required
                    maxLength={3000}
                    defaultValue={current ? draft.sections[key as keyof typeof generated] : value}
                  />
                </label>
              ))}
              <label className="bm-check">
                <input required type="checkbox" name="checked" />I reviewed this revision, approved
                my edits and checked the original documents.
              </label>
              <button name="action" value="draft" className="primary">
                Save reviewed draft
              </button>
              {current && (
                <>
                  <button name="action" value="pdf">
                    Export PDF
                  </button>
                  <button name="action" value="docx">
                    Export DOCX
                  </button>
                </>
              )}
            </form>
          )}
        </section>
      </div>
    </Frame>
  )
}
