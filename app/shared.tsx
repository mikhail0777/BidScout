'use client'
import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  Compass,
  Database,
  Share2,
  Check,
  CircleHelp,
  AlertTriangle,
  X,
  CloudOff,
  ArrowUpRight,
  MapPin,
  Building2,
  Sparkles,
  Leaf,
  Snowflake,
  ShieldCheck,
  HardHat,
  Package,
  BriefcaseBusiness,
  FileText,
} from 'lucide-react'
import { day, time } from '../lib/filters'
import type { Listing, Health } from '../lib/search'

export function Brand() {
  return (
    <Link href="/discover" className="brand" aria-label="BidScout home">
      <svg width="32" height="36" viewBox="0 0 40 44" aria-hidden="true">
        <path fill="#086451" d="M1 7a6 6 0 016-6h18l13 13v23a6 6 0 01-6 6H7a6 6 0 01-6-6Z" />
        <path fill="#82d8ae" d="M24 1v9a5 5 0 005 5h9Z" />
        <path fill="white" d="M29 16 22 30 9 35l6-14z" />
        <path fill="#68c29d" d="m9 35 10-10 3 5Z" />
        <circle cx="19" cy="25" r="2.6" fill="#086451" />
      </svg>
      Bid<span>Scout</span>
    </Link>
  )
}
export function Share({
  href,
  label = 'Share',
  compact = false,
}: {
  href: string
  label?: string
  compact?: boolean
}) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (copied) {
      const t = setTimeout(() => setCopied(false), 2000)
      return () => clearTimeout(t)
    }
  }, [copied])
  async function copy() {
    const url = new URL(href, location.origin).href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      window.prompt('Copy this link', url)
    }
  }
  return (
    <button
      type="button"
      className={'share ' + (compact ? 'icon' : '')}
      onClick={copy}
      title={label}
      aria-label={label}
    >
      {copied ? <Check /> : <Share2 />}
      {!compact && label}
      <span role="status" className={copied ? 'toast' : 'sr-only'}>
        {copied ? 'Link copied' : ''}
      </span>
    </button>
  )
}
export function Source() {
  return (
    <span className="source">
      <svg viewBox="0 0 30 18" width="22" height="14" aria-hidden="true" fill="#d72f3c">
        <rect width="6" height="18" />
        <rect x="24" width="6" height="18" />
        <path d="M15 1l2 4 2-1-1 5 3-2v2l2 1-5 3 1 1-3.5-.5V17h-1v-3.5L11 14l1-1-5-3 2-1V7l3 2-1-5 2 1Z" />
      </svg>
      CanadaBuys
    </span>
  )
}
export function Header({ health }: { health: Health }) {
  const path = usePathname()
  const params = useSearchParams().toString()
  const [signed, setSigned] = useState(false)
  useEffect(() => {
    fetch('/session', { cache: 'no-store' })
      .then((res) => setSigned(res.ok))
      .catch(() => setSigned(false))
  }, [])
  const dialog = useRef<HTMLDialogElement>(null)
  const [help, setHelp] = useState(false)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const change = () => setOffline(!navigator.onLine)
    change()
    window.addEventListener('offline', change)
    window.addEventListener('online', change)
    return () => {
      window.removeEventListener('online', change)
      window.removeEventListener('offline', change)
    }
  }, [])
  function open(tips: boolean) {
    setHelp(tips)
    dialog.current?.showModal()
  }
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header>
        <div className="wrap bar">
          <Brand />
          <nav>
            <Link aria-current="page" href="/discover">
              <Compass />
              Discover
            </Link>
            <button onClick={() => open(false)}>
              <Database />
              Data sources
            </button>
          </nav>
          <button className="sync" onClick={() => open(false)}>
            <i className={health.freshness === 'fresh' ? 'dot' : 'dot stale'} />
            {health.last_success
              ? 'Updated ' + day(health.last_success, false) + ' at ' + time(health.last_success)
              : 'Awaiting update'}
          </button>
          <button className="help" onClick={() => open(true)} aria-label="Search tips">
            <CircleHelp />
            <span>Search tips</span>
          </button>
          <a
            className="account-link"
            href={
              signed
                ? '/app/settings'
                : '/login?next=' + encodeURIComponent(path + (params ? '?' + params : ''))
            }
          >
            {signed ? 'Account' : 'Sign in'}
          </a>
        </div>
      </header>
      {(health.freshness !== 'fresh' || offline) && (
        <div className="warning" role="status">
          {offline ? <CloudOff /> : <AlertTriangle />}
          {offline
            ? 'Offline. Reconnect to refresh results.'
            : health.last_success
              ? 'Source data is stale. Check deadlines on CanadaBuys.'
              : 'No successful import yet. Try again later.'}
        </div>
      )}
      <dialog ref={dialog} aria-label={help ? 'Search tips' : 'Data sources'}>
        <div className="line">
          <h2>{help ? 'Search tips' : 'Data sources'}</h2>
          <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        {help ? (
          <>
            <p>
              Search English or French titles, buyers, descriptions and reference numbers. Every keyword
              must match. Accents are optional.
            </p>
            <p>
              Use Location for the work site. Keyword matches can mention a city anywhere in the notice.
              A radius uses approximate straight-line distance between locality centres. Region-only
              notices have no reliable distance.
            </p>
            <p>
              Closing dates use Ottawa time. Always check the official notice for changes and
              eligibility.
            </p>
          </>
        ) : (
          <>
            <h3>
              <Source />
            </h3>
            <p>
              Federal Open and New tender notices. This search excludes municipal listings, private jobs
              and awards.
            </p>
            <p>
              Last successful check ·{' '}
              {health.last_success ? new Date(health.last_success).toUTCString() : 'Unknown'}
              <br />
              Open file modified ·{' '}
              {health.source_modified ? new Date(health.source_modified).toUTCString() : 'Unknown'}
            </p>
            <a
              className="textlink"
              target="_blank"
              rel="noreferrer"
              href="https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2"
            >
              View official dataset <ArrowUpRight />
            </a>
            <Credit />
          </>
        )}
      </dialog>
    </>
  )
}
export function Credit() {
  return (
    <p className="credit">
      Contains information licensed under the{' '}
      <a
        href="https://open.canada.ca/en/open-government-licence-canada"
        target="_blank"
        rel="noreferrer"
      >
        Open Government Licence – Canada
      </a>
      .
    </p>
  )
}
export function TradeIcon({ trade }: { trade: string }) {
  const Icon =
    (
      {
        'Commercial cleaning': Sparkles,
        Landscaping: Leaf,
        'Snow removal': Snowflake,
        Construction: HardHat,
        Security: ShieldCheck,
        Goods: Package,
        'Other services': BriefcaseBusiness,
      } as Record<string, typeof FileText>
    )[trade] ?? FileText
  return <Icon />
}
export function place(n: Listing) {
  if (n.locality) return [n.locality, n.province].filter(Boolean).join(', ')
  return (
    (n.region_en || n.region_fr || '').replaceAll('*', '').split(/\r?\n/).filter(Boolean).join(' · ') ||
    'Location unknown'
  )
}
export function Place({ item }: { item: Listing }) {
  return (
    <span className="inline">
      <MapPin />
      {place(item)}
    </span>
  )
}
export function Buyer({ item }: { item: Listing }) {
  return (
    <span className="buyer">
      <Building2 />
      {item.buyer || item.buyer_fr || 'Buyer undisclosed'}
    </span>
  )
}
export function Unavailable() {
  return (
    <main className="message">
      <Brand />
      <h1>Unable to load notices</h1>
      <p>Check your connection and try again. Your search is still in the address bar.</p>
      <button className="primary" onClick={() => location.reload()}>
        Try again
      </button>
    </main>
  )
}
