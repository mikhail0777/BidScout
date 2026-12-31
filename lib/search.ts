import type { Client, PoolClient } from 'pg'
import { size, uuid, type Filters } from './filters.ts'
import { reviews, official } from '../worker/review.ts'
import * as he from 'he'

type Connection = Client | PoolClient
export type Listing = {
  soon: boolean
  id: string
  ref: string
  title: string
  title_fr: string
  buyer: string
  buyer_fr: string
  trades: string[]
  cents: number | null
  pay_unit: string
  published: string
  closes: string | null
  quality: string
  locality: string
  province: string
  region_en: string
  region_fr: string
  state: string
  km: number | null
  kind: string
  solicitation: string
  raw_date: string
  amended: string
  amendment: string
  last_seen: string
  lot: string
}
export type Detail = Listing & {
  body: string
  body_fr: string
  lots: string[]
  officialUrl: string
  direct: boolean
  docs: { language: string; url: string; ordinal: number }[]
  history: {
    revision: number
    amended: string
    amendment: string
    occurred: string
    kind: string
    closes: string | null
  }[]
}
export type Health = { last_success: string | null; freshness: string; source_modified: string | null }
export type Results = {
  list: Listing[]
  total: number
  page: number
  pages: number
  detail: Detail | null
  places: string[]
  suggestion?: { key: keyof Filters; count: number }
}
const columns = `id,ref,title,title_fr,buyer,buyer_fr,trades,cents::float8,pay_unit,published::text,closes,closes<=now()+interval '7 days' as soon,
 quality,locality,province,region_en,region_fr,state,kind,solicitation,raw_date,amended,amendment,last_seen,lot`
const known = new Set([
  ...reviews.map((r) => r[0]),
  'cb-93-52772025',
  'cb-661-47864322',
  'cb-387-2651855',
  'ws5762930164-doc5979192369',
  'ws5703372389-doc5965667788',
])
export function safeUrl(value: string) {
  try {
    const u = new URL(value)
    if (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      [
        'canadabuys.canada.ca',
        'portal.us.bn.cloud.ariba.com',
        'www.merx.com',
        'discovery.ariba.com',
        'sscp2pspc.ssc-spc.gc.ca',
      ].includes(u.hostname)
    )
      return u.href
  } catch {}
  return ''
}
function clean<T>(v: T): T {
  return JSON.parse(
    JSON.stringify(v, (_k, value) =>
      typeof value === 'string' && value.includes('&') ? he.decode(value) : value,
    ),
  )
}
export async function getDetail(db: Connection, id: string, includeDocs = true): Promise<Detail | null> {
  if (!uuid.test(id)) return null
  const row = (await db.query(`select ${columns},url,url_fr from bid.listings where id=$1`, [id]))
    .rows[0]
  if (!row) return null
  const text = (await db.query('select body,body_fr,lots from bid.detail_text where id=$1', [id]))
    .rows[0]
  const docs = !includeDocs
    ? []
    : (
        await db.query(
          'select language,url,ordinal from bid.public_docs where id=$1 order by language,ordinal',
          [id],
        )
      ).rows.filter((d) => safeUrl(d.url))
  const history = (
    await db.query(
      'select revision,amended,amendment,occurred,kind,closes from bid.public_history where id=$1 order by revision desc',
      [id],
    )
  ).rows
  const path = row.ref.toLowerCase()
  const direct = known.has(path) ? official + path : safeUrl(row.url) || safeUrl(row.url_fr)
  delete row.url
  delete row.url_fr
  return {
    ...clean({ ...row, ...text, history }),
    docs,
    officialUrl:
      direct ||
      'https://canadabuys.canada.ca/en/tender-opportunities?words=' +
        encodeURIComponent(row.solicitation || row.ref),
    direct: !!direct,
  }
}

function predicate(f: Filters) {
  const args: string[] = []
  const bind = (s: string) => '$' + args.push(s)
  const terms: Partial<Record<keyof Filters, string>> = {}
  const distance = f.radius || f.sort === 'Distance'
  const anchor = distance ? bind(f.place || 'Ottawa') : ''
  const base = distance
    ? `with centre as (select position as pt from bid.listings where bid.normalize(locality)=bid.normalize(${anchor}) and position is not null order by id limit 1) `
    : ''
  const km = distance ? 'st_distance(position,(select pt from centre))/1000.0' : 'null::float8'
  let rank = ''
  if (f.q) {
    const q = `plainto_tsquery('simple',bid.normalize(${bind(f.q)}))`
    terms.q = 'search_text @@ ' + q
    rank = 'ts_rank(search_text,' + q + ') desc,'
  }
  if (f.exclude) {
    const words = f.exclude.match(/[\p{L}\p{N}]+/gu)?.slice(0, 20) ?? []
    if (words.length)
      terms.exclude =
        "not (search_text @@ to_tsquery('simple',bid.normalize(" + bind(words.join(' | ')) + ')))'
  }
  if (f.status !== 'All')
    terms.status =
      f.status === 'Closed'
        ? "state in ('Cancelled','Expired','Closed','Withdrawn')"
        : 'state=' + bind(f.status || 'Open')
  if (f.source) terms.source = 'source=lower(' + bind(f.source) + ')'
  if (f.trade) terms.trade = 'trades && string_to_array(' + bind(f.trade) + ",',')"
  if (f.kind) terms.kind = f.kind === 'Unknown' ? "coalesce(kind,'')=''" : 'kind=' + bind(f.kind)
  if (f.quality) terms.quality = 'quality=lower(' + bind(f.quality) + ')'
  if (f.place && !f.radius) {
    const provinces: Record<string, string> = {
      ON: 'Ontario',
      QC: 'Quebec',
      BC: 'British Columbia',
      AB: 'Alberta',
      MB: 'Manitoba',
      SK: 'Saskatchewan',
      NB: 'New Brunswick',
      NS: 'Nova Scotia',
      PE: 'Prince Edward Island',
      NL: 'Newfoundland and Labrador',
      YT: 'Yukon',
      NT: 'Northwest Territories',
      NU: 'Nunavut',
    }
    const province = Object.entries(provinces).find(([ab, name]) =>
      [ab, name].some((s) => s.localeCompare(f.place!, 'en', { sensitivity: 'base' }) === 0),
    )
    const place = bind(province?.[1] || f.place)
    terms.place = `(bid.normalize(locality)=bid.normalize(${place}) or province=${bind(province?.[0] || f.place.toUpperCase())} or
 (quality='region only' and strpos(bid.normalize(concat_ws(' ',region_en,region_fr)),bid.normalize(${place}))>0))`
  }
  if (f.radius)
    terms.radius = `st_dwithin(position,(select pt from centre),${bind(f.radius)}::float8*1000)`
  if (f.days) terms.days = `closes>=now() and closes<=now()+${bind(f.days)}::int*interval '1 day'`
  for (const k of ['until', 'from', 'before', 'after'] as const)
    if (f[k])
      terms[k] =
        (k === 'until' || k === 'from' ? "(closes at time zone 'America/Toronto')::date" : 'published') +
        (k === 'until' || k === 'before' ? '<=' : '>=') +
        bind(f[k]) +
        '::date'
  if (f.budget === 'Undisclosed') terms.budget = 'cents is null'
  if (f.budget === 'Disclosed') terms.budget = 'cents is not null'
  for (const k of ['min', 'max'] as const)
    if (f[k])
      terms[k] =
        `(cents ${k === 'min' ? '>=' : '<='} ${bind(f[k])}::bigint*100 ${f.budget === 'Include unknown' ? 'or cents is null' : ''})`
  if (f.unit)
    terms.unit =
      f.unit === 'Unknown' ? 'pay_unit is null' : 'lower(pay_unit)=lower(' + bind(f.unit) + ')'
  const order: Record<string, string> = {
    'Closing soon': 'closes asc nulls last',
    Newest: 'published desc',
    Distance: 'km asc nulls last',
    'Value high': 'cents desc nulls last',
    'Value low': 'cents asc nulls last',
    Relevance:
      rank +
      `(quality='approximate') desc,(trades[1] not in ('Unclassified','Other services','Goods','Construction')) desc,published desc`,
  }
  const where = (ignore?: string) =>
    Object.entries(terms)
      .filter(([k]) => k !== ignore)
      .map(([, v]) => '(' + v + ')')
      .join(' and ') || 'true'
  return { base, where, args, km, order, terms }
}

export async function searchIds(db: Connection, f: Filters) {
  const { base, where, args } = predicate(f)
  return (
    await db.query<{ id: string }>(base + 'select id from bid.listings where ' + where(), args)
  ).rows.map((row) => row.id)
}

export async function search(db: Connection, f: Filters) {
  const { base, where, args, km, order, terms } = predicate(f)
  const total = Number(
    (await db.query(base + 'select count(*) from bid.listings where ' + where(), args)).rows[0].count,
  )
  const pages = Math.max(1, Math.ceil(total / size))
  const page = Math.max(1, Math.min(pages, Number(f.page) || 1))
  const list = clean(
    (
      await db.query(
        `${base}select ${columns},${km} km from bid.listings where ${where()} order by ${order[f.sort || 'Relevance']},id limit ${size} offset ${(page - 1) * size}`,
        args,
      )
    ).rows,
  ) as Listing[]
  const selected = list.find((n) => n.id === f.selected) ?? list[0]
  const detail = selected ? await getDetail(db, selected.id) : null
  const places = (
    await db.query(
      'select distinct locality from bid.listings where position is not null order by locality',
    )
  ).rows.map((r) => r.locality as string)
  let suggestion
  if (!total) {
    const keys = (Object.keys(terms) as (keyof Filters)[]).filter((k) => !!f[k])
    if (keys.length) {
      const counts = (
        await db.query(
          base +
            'select count(*) filter(where ' +
            where() +
            ') base,' +
            keys.map((k, i) => 'count(*) filter(where ' + where(k) + ') as c' + i).join(',') +
            ' from bid.listings',
          args,
        )
      ).rows[0]
      suggestion = keys
        .map((key, i) => ({ key, count: Number(counts['c' + i]) }))
        .sort((a, b) => b.count - a.count)[0]
    }
  }
  return { list, total, page, pages, detail, places, suggestion }
}
