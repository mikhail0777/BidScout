'use client'
import { Save } from './bid-controls'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'
import {
  ArrowDownWideNarrow,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  CircleHelp,
  Compass,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
  RotateCcw,
} from 'lucide-react'
import {
  amount,
  day,
  time,
  labels,
  options,
  trades,
  sorts,
  discover,
  permalink,
  query,
  size,
  type Filters,
} from '../lib/filters'
import type { Health, Results, Listing } from '../lib/search'
import { Header, Share, Source, TradeIcon, place } from './shared'
import { Notice } from './notice'

function Panel({
  draft,
  edit,
  apply,
  clear,
  close,
  mobile,
}: {
  draft: Filters
  edit: (v: Filters) => void
  apply: (v: Filters) => void
  clear: () => void
  close?: () => void
  mobile?: boolean
}) {
  function update(values: Filters) {
    if (mobile) edit(values)
    else apply(values)
  }
  function select(k: keyof typeof options, label: string, any: string) {
    return (
      <label>
        {label}
        <select value={draft[k] || ''} onChange={(e) => update({ [k]: e.target.value })}>
          <option value="">{any}</option>
          {options[k].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    )
  }
  function input(
    k: 'min' | 'max' | 'from' | 'until' | 'after' | 'before' | 'exclude',
    label: string,
    type = 'date',
  ) {
    return (
      <label>
        {label}
        <input
          value={draft[k] || ''}
          type={type}
          min={type === 'number' ? 0 : undefined}
          onChange={(e) => edit({ [k]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <form
      className="filters paper"
      onSubmit={(e) => {
        e.preventDefault()
        apply({})
      }}
    >
      <div className="line">
        <h2>
          <SlidersHorizontal />
          Filters
        </h2>
        <button type="button" className="textlink" onClick={clear}>
          Clear all
        </button>
        {mobile && (
          <button className="icon" type="button" onClick={close} aria-label="Close filters">
            <X />
          </button>
        )}
      </div>
      <fieldset>
        <legend>Trade &amp; category</legend>
        {trades.map((t) => (
          <label className="choice" key={t}>
            <input
              type="checkbox"
              checked={(draft.trade || '').split(',').includes(t)}
              onChange={(e) => {
                const set = new Set((draft.trade || '').split(',').filter(Boolean))
                if (e.target.checked) set.add(t)
                else set.delete(t)
                update({ trade: [...set].join(',') })
              }}
            />
            {t}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Closing window</legend>
        {['', ...options.days].map((d) => (
          <label className="choice" key={d}>
            <input
              type="radio"
              name="days"
              checked={(draft.days || '') === d}
              onChange={() => update({ days: d })}
            />
            {d ? 'Next ' + d + ' days' : 'Any time'}
          </label>
        ))}
      </fieldset>
      <div className="more">
        {select('status', 'Status', 'Open')}
        <label>
          Radius from location
          <select
            value={draft.radius || ''}
            onChange={(e) =>
              update({ radius: e.target.value, place: draft.place || (e.target.value ? 'Ottawa' : '') })
            }
          >
            <option value="">Any distance</option>
            {[10, 25, 50, 75, 100, 150, 250, 500].map((v) => (
              <option key={v} value={v}>
                {v} km
              </option>
            ))}
          </select>
        </label>
        {select('quality', 'Location quality', 'All locations')}
        {select('kind', 'Notice type', 'Any type')}
        {select('source', 'Source', 'All sources')}
        {input('exclude', 'Exclude words', 'text')}
        <details open={!!(draft.after || draft.before || draft.from || draft.until)}>
          <summary>
            Custom dates <ChevronDown />
          </summary>
          {input('from', 'Closes from')}
          {input('until', 'Closes by')}
          {input('after', 'Published from')}
          {input('before', 'Published by')}
        </details>
        <details open={!!(draft.budget || draft.unit || draft.min || draft.max)}>
          <summary>
            Contract value <ChevronDown />
          </summary>
          {select('budget', 'Disclosure', 'Any value')}
          {input('min', 'Minimum CAD', 'number')}
          {input('max', 'Maximum CAD', 'number')}
          {select('unit', 'Pay unit', 'Any unit')}
        </details>
      </div>
      <div className="apply">
        <button className="primary">Apply filters</button>
      </div>
    </form>
  )
}

function ResultCard({
  n,
  f,
  selected,
  choose,
}: {
  n: Listing
  f: Filters
  selected: boolean
  choose: () => void
}) {
  return (
    <div className="bm-result">
      <Link
        className={'result paper ' + (selected ? 'selected' : '')}
        href={permalink(n.id) + query({ ...f, selected: undefined })}
        prefetch={false}
        onClick={(e) => {
          if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
          if (matchMedia('(min-width: 1024px)').matches) {
            e.preventDefault()
            choose()
            if (e.detail === 0)
              document.querySelector<HTMLElement>('.preview')?.focus({ preventScroll: true })
          } else {
            try {
              sessionStorage.setItem(
                'bid-return',
                JSON.stringify({ key: discover(f), scroll: window.scrollY }),
              )
            } catch {}
          }
        }}
      >
        <div className="line">
          <span className="category" data-trade={n.trades[0]}>
            <TradeIcon trade={n.trades[0]} />
            {n.trades.join(' · ')}
          </span>
          <span className="cardSource">CanadaBuys</span>
          <ChevronRight className="pointer" />
        </div>
        <h3>{n.title || n.title_fr}</h3>
        <div className="buyertext">{n.buyer || n.buyer_fr || 'Buyer undisclosed'}</div>
        <div className="place">
          <MapPin />
          <span>
            {place(n)}{' '}
            <span className="quality">
              {n.quality === 'approximate'
                ? n.km == null
                  ? '· Approx.'
                  : n.km < 1
                    ? '· Same locality'
                    : '· ~' + Math.round(n.km) + ' km'
                : n.quality === 'region only'
                  ? '· Region only'
                  : n.quality === 'foreign'
                    ? '· Abroad'
                    : '· Needs review'}
            </span>
          </span>
        </div>
        <div className="cardend">
          <span className={n.state === 'Open' ? 'due' + (n.soon ? ' soon' : '') : 'due muted'}>
            <CalendarDays />
            {n.state === 'Open' ? 'Closes' : n.state}{' '}
            {n.closes ? day(n.closes) + ' · ' + time(n.closes) : ''}
          </span>
          <span>{amount(n.cents)}</span>
        </div>
        {f.q && <div className="match">Keyword match · {f.q}</div>}
        <span className="sr-only">{n.kind}</span>
      </Link>
      {n.state === 'Open' && <Save id={n.id} compact />}
    </div>
  )
}
export function Discovery({ f, results, health }: { f: Filters; results: Results; health: Health }) {
  const router = useRouter()
  const [busy, transition] = useTransition()
  const form = useRef<HTMLDialogElement>(null)
  const pane = useRef<HTMLElement>(null)
  const [type, setType] = useState({ key: query(f), v: f })
  const draft = type.key === query(f) ? type.v : f
  if (type.key !== query(f)) setType({ key: query(f), v: f })
  const edit = (v: Filters) => setType({ key: query(f), v: { ...draft, ...v } })
  const { list, total, page, pages, detail, suggestion } = results
  const nav = (values: Filters, scroll = false) => {
    form.current?.close()
    const next = discover(values)
    setType({ key: query(f), v: values })
    if (next === discover(f)) {
      setType({ key: query(f), v: f })
      return
    }
    transition(() => router.push(next, { scroll }))
  }
  function showResults() {
    const toolbar = document.getElementById('results')
    if (toolbar && toolbar.getBoundingClientRect().top < 0) toolbar.scrollIntoView()
  }
  const apply = (v: Filters) => {
    showResults()
    nav({ ...draft, ...v, page: undefined, selected: undefined })
  }
  const clear = () => {
    showResults()
    nav({})
  }
  const remove = (k: keyof Filters) =>
    nav({
      ...f,
      [k]: undefined,
      ...(k === 'place' ? { radius: undefined } : {}),
      page: undefined,
      selected: undefined,
    })
  const chips = (Object.keys(labels) as (keyof typeof labels)[]).filter((k) => f[k])
  const hasRadius = !!(f.radius || f.sort === 'Distance')
  useEffect(() => {
    try {
      const r = JSON.parse(sessionStorage.getItem('bid-return') || 'null')
      if (r?.key === discover(f)) {
        sessionStorage.removeItem('bid-return')
        window.scrollTo(0, r.scroll)
      }
    } catch {}
  }, [f])
  useEffect(() => {
    if (pane.current) pane.current.scrollTop = 0
  }, [detail?.id])
  const panel = { draft, edit, apply, clear }
  function openFilter() {
    form.current?.showModal()
  }
  function paginate(p: number) {
    nav({ ...f, page: String(p), selected: undefined })
    document.getElementById('results')?.scrollIntoView()
  }
  return (
    <>
      <Header health={health} />
      <main id="main">
        <div className="hero">
          <div className="wrap heroInner">
            <div className="job-entry">
              <h1>Discover opportunities</h1>
              <div>
                <Link href="/jobs">Private jobs</Link>
                <Link href="/post">Post a job</Link>
              </div>
            </div>
            <form
              className="search"
              aria-label="Search opportunities"
              onSubmit={(e) => {
                e.preventDefault()
                apply({})
              }}
            >
              <div>
                <Search />
                <input
                  aria-label="Keywords"
                  autoComplete="off"
                  maxLength={150}
                  type="search"
                  placeholder="Search by keyword, buyer or notice ID"
                  value={draft.q || ''}
                  onChange={(e) => edit({ q: e.target.value })}
                />
              </div>
              <div>
                <MapPin />
                <input
                  aria-label="Location"
                  type="search"
                  autoComplete="off"
                  maxLength={100}
                  placeholder="City or province"
                  value={draft.place || ''}
                  onChange={(e) => edit({ place: e.target.value })}
                  list="towns"
                />
                <datalist id="towns">
                  {results.places.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </datalist>
              </div>
              <button className="primary" type="submit">
                Search
              </button>
            </form>
          </div>
        </div>
        <div className="wrap">
          {!!chips.length && (
            <div className="chips">
              {chips.map((k) => (
                <button key={k} onClick={() => remove(k)}>
                  {labels[k]} · {f[k]?.replaceAll(',', ', ')}
                  {k === 'radius' ? ' km' : k === 'days' ? ' days' : ''}
                  <X />
                </button>
              ))}
              <button className="textlink" onClick={clear}>
                Clear all
              </button>
            </div>
          )}
          {hasRadius && (
            <p className="noticebar">
              <CircleHelp />
              Approximate straight-line distances from {f.place || 'Ottawa'}.{' '}
              {f.radius ? 'Only mapped localities qualify.' : 'Unmapped locations appear last.'}
            </p>
          )}
          <div className="bm-search">
            <Save query={query(f)} />
          </div>
          <div className="layout">
            <aside className="rail">
              <Panel {...panel} />
            </aside>
            <dialog ref={form} aria-label="Filters" onCancel={() => setType({ key: query(f), v: f })}>
              <Panel
                {...panel}
                mobile
                close={() => {
                  form.current?.close()
                  setType({ key: query(f), v: f })
                }}
              />
            </dialog>
            <div className="workspace">
              <div className="toolbar" id="results">
                <h2 role="status" aria-live="polite">
                  {busy
                    ? 'Searching…'
                    : total.toLocaleString('en-CA') +
                      ' ' +
                      (total === 1 ? 'opportunity' : 'opportunities')}
                </h2>
                <button className="mobileFilter" onClick={openFilter}>
                  <SlidersHorizontal />
                  Filters
                </button>
                <label className="sort">
                  <ArrowDownWideNarrow />
                  <span>Sort by</span>
                  <select
                    aria-label="Sort by"
                    value={draft.sort || sorts[0]}
                    onChange={(e) => apply({ sort: e.target.value })}
                  >
                    {sorts.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <Share label="Share search" href={discover({ ...f, selected: undefined })} />
              </div>
              <div className="columns" aria-busy={busy}>
                <section className="results" aria-label="Search results">
                  {list.map((n) => (
                    <ResultCard
                      n={n}
                      key={n.id}
                      selected={detail?.id === n.id}
                      f={f}
                      choose={() => nav({ ...f, selected: n.id })}
                    />
                  ))}
                  {total > 0 && (
                    <nav className="pagination" aria-label="Result pages">
                      <button
                        disabled={page === 1}
                        onClick={() => paginate(page - 1)}
                        aria-label="Previous page"
                      >
                        <ChevronLeft />
                      </button>
                      <span>
                        {(page - 1) * size + 1}–{(page - 1) * size + list.length} of {total} · Page{' '}
                        {page} of {pages}
                      </span>
                      <button
                        aria-label="Next page"
                        disabled={page === pages}
                        onClick={() => paginate(page + 1)}
                      >
                        <ChevronRight />
                      </button>
                    </nav>
                  )}
                </section>
                {!list.length && (
                  <div className="empty paper">
                    <Search />
                    <h2>No matching opportunities</h2>
                    <p>
                      {f.radius &&
                      !results.places.some(
                        (p) => p.toLowerCase() === (f.place || 'Ottawa').toLowerCase(),
                      )
                        ? 'Choose a mapped city from the location suggestions for radius search.'
                        : 'Try fewer terms or adjust a filter. Work sites are limited to the locations available in the federal feed.'}
                    </p>
                    {!!suggestion?.count && (
                      <button className="primary" onClick={() => remove(suggestion.key)}>
                        Remove {labels[suggestion.key as keyof typeof labels].toLowerCase()} ·{' '}
                        {suggestion.count} results
                      </button>
                    )}
                    <button className="textlink" onClick={clear}>
                      <RotateCcw />
                      Clear all filters
                    </button>
                  </div>
                )}
                {detail && (
                  <section className="preview" aria-label="Selected notice" tabIndex={-1} ref={pane}>
                    <Notice
                      key={detail.id}
                      item={{ ...detail, km: list.find((n) => n.id === detail.id)?.km ?? null }}
                      search={{ ...f, selected: undefined }}
                    />
                  </section>
                )}
              </div>
            </div>
          </div>
          <div className="footline">
            <Source />
            Federal tender notices · Canada
          </div>
        </div>
      </main>
      <nav className="mobilebar" aria-label="Discovery tools">
        <a href="#main">
          <Compass />
          Discover
        </a>
        <button onClick={openFilter}>
          <SlidersHorizontal />
          Filters
        </button>
        <Share label="Share search" href={discover({ ...f, selected: undefined })} />
      </nav>
    </>
  )
}
