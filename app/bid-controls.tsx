'use client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useState, useEffect, createContext, useContext } from 'react'
import { Bookmark, BookmarkCheck, BookmarkPlus, GripVertical } from 'lucide-react'
import { stages } from '../lib/bids'

type Tracking = { org: string; edit: boolean; ids: string[] }
const Context = createContext<Tracking | null>(null)
export function TrackingProvider({ children }: { children: React.ReactNode }) {
  const [data, set] = useState<Tracking | null>(null)
  useEffect(() => {
    const load = () =>
      fetch('/tracking', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then(set)
        .catch(() => set(null))
    load()
    window.addEventListener('pageshow', load)
    return () => window.removeEventListener('pageshow', load)
  }, [])
  return <Context.Provider value={data}>{children}</Context.Provider>
}
export function Save({
  id,
  query,
  compact = false,
}: {
  id?: string
  query?: string
  compact?: boolean
}) {
  const data = useContext(Context)
  if (!data) return null
  if (!data.org)
    return compact ? null : (
      <Link className="bm-save" href="/onboarding">
        Set up to save
      </Link>
    )
  if (id && data.ids.includes(id))
    return (
      <a className="bm-save" href={'/app/bids?id=' + id} aria-label="View saved bid">
        <BookmarkCheck />
        {!compact && 'Saved'}
      </a>
    )
  if (id && !data.edit) return null
  const label = id ? 'Save bid' : 'Save search'
  return (
    <form action="/tracking" method="post" className="bm-save">
      <input type="hidden" name="org" value={data.org} />
      <input type="hidden" name="id" value={id || ''} />
      <input type="hidden" name="query" value={query || ''} />
      <button
        type="submit"
        value={id ? 'save' : 'search'}
        name="action"
        aria-label={label}
        title={label}
      >
        {id ? <Bookmark /> : <BookmarkPlus />}
        {!compact && label}
      </button>
    </form>
  )
}
export function Move({
  org,
  id,
  stage,
  board = false,
  confirm = false,
}: {
  org: string
  id: string
  stage: string
  board?: boolean
  confirm?: boolean
}) {
  const [target, choose] = useState(confirm ? 'Submitted' : stage)
  return (
    <form className="bm-move" action="/tracking" method="post">
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="id" value={id} />
      {board && <input type="hidden" name="board" value="1" />}
      <label>
        Team progress
        <select name="stage" value={target} onChange={(e) => choose(e.target.value)}>
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {target === 'Submitted' && (
        <>
          <label>
            Submission date
            <input name="submitted" type="date" required />
          </label>
          <label>
            Reference (optional)
            <input name="reference" maxLength={100} />
          </label>
          <label className="bm-check">
            <input type="checkbox" required name="confirm" />I submitted this bid outside BidScout.
          </label>
        </>
      )}
      <button className={board ? '' : 'primary'} name="action" value="move">
        Update progress
      </button>
    </form>
  )
}
export function Board({
  org,
  items,
}: {
  org: string
  items: {
    notice: string
    title: string
    stage: string
    state: string
    closing: string
    edit: boolean
  }[]
}) {
  const router = useRouter()
  const [over, set] = useState('')
  return (
    <>
      <div className="bm-split">
        <small>Drag a card or use its Move bid menu.</small>
        <select
          aria-label="Jump to stage"
          className="bm-jump"
          value=""
          onChange={(e) =>
            document
              .getElementById('column-' + e.target.value)
              ?.scrollIntoView({ block: 'nearest', inline: 'start' })
          }
        >
          <option value="" disabled>
            Jump to stage
          </option>
          {stages.map((s) => (
            <option value={s} key={s}>
              {s} ({items.filter((b) => b.stage === s).length})
            </option>
          ))}
        </select>
      </div>
      <div className="bm-board" role="region" aria-label="Bid board" tabIndex={0}>
        {stages.map((stage) => {
          const cards = items.filter((b) => b.stage === stage)
          return (
            <section
              id={'column-' + stage}
              key={stage}
              className={over === stage ? 'bm-over' : ''}
              onDragOver={(e) => {
                e.preventDefault()
                set(stage)
              }}
              onDragLeave={() => set('')}
              onDrop={(e) => {
                e.preventDefault()
                set('')
                const id = e.dataTransfer.getData('text/plain')
                if (!items.some((b) => b.notice === id && b.edit && b.stage !== stage)) return
                if (stage === 'Submitted') {
                  router.push('/app/bids?id=' + id + '&confirm=1')
                  return
                }
                const form = document.createElement('form')
                form.action = '/tracking'
                form.method = 'post'
                for (const [name, value] of Object.entries({
                  action: 'move',
                  org,
                  id,
                  stage,
                  board: '1',
                })) {
                  const input = document.createElement('input')
                  input.type = 'hidden'
                  input.name = name
                  input.value = value
                  form.append(input)
                }
                document.body.append(form)
                form.submit()
              }}
            >
              <h3>
                {stage}
                <span>{cards.length}</span>
              </h3>
              {cards.map((b) => (
                <article
                  key={b.notice}
                  draggable={b.edit}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', b.notice)}
                >
                  {b.edit && <GripVertical aria-hidden />}
                  <a href={'/app/bids?id=' + b.notice}>{b.title}</a>
                  <small>
                    {b.state} · {b.closing}
                  </small>
                  {b.edit && (
                    <details>
                      <summary>Move bid</summary>
                      <Move org={org} id={b.notice} stage={stage} board />
                    </details>
                  )}
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </>
  )
}
