export const size = 10
export type Params = Record<string, string | string[] | undefined>
export const trades = [
  'Commercial cleaning',
  'Landscaping',
  'Snow removal',
  'Security',
  'Construction',
  'Goods',
  'Other services',
  'Unclassified',
]
export const labels = {
  q: 'Keywords',
  place: 'Location',
  radius: 'Radius',
  trade: 'Trade',
  exclude: 'Exclude',
  source: 'Source',
  kind: 'Type',
  status: 'Status',
  quality: 'Location quality',
  until: 'Closes by',
  after: 'Published from',
  before: 'Published by',
  from: 'Closes from',
  days: 'Closing',
  min: 'Min CAD',
  max: 'Max CAD',
  budget: 'Budget',
  unit: 'Pay unit',
}
export const sorts = ['Relevance', 'Closing soon', 'Newest', 'Distance', 'Value high', 'Value low']
export const options = {
  trade: trades,
  source: ['CanadaBuys'],
  budget: ['Disclosed', 'Undisclosed', 'Include unknown'],
  quality: ['Approximate', 'Region only', 'Uncertain', 'Foreign'],
  status: ['Closed', 'Undated', 'Unconfirmed', 'All'],
  kind: [
    'Request for Proposal',
    'Request for Standing Offer',
    'Request for Supply Arrangement',
    'Request for Information',
    'Invitation to Tender',
    'RFP against Supply Arrangement',
    'Unknown',
  ],
  days: ['7', '14', '30', '60'],
  unit: ['Hourly', 'Fixed', 'Unknown'],
  sort: sorts,
}
export type Filters = Partial<Record<keyof typeof labels | 'sort' | 'page' | 'selected', string>>
export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export function filters(input: Params): Filters {
  const result: Filters = {}
  for (const key of [...Object.keys(labels), 'sort', 'page', 'selected'] as (keyof Filters)[]) {
    const raw = input[key]
    const v = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 150).replace(/\0/g, '')
    if (!v) continue
    if (key === 'trade') {
      const chosen = trades.filter((t) => v.split(',').includes(t))
      if (chosen.length) result.trade = chosen.join(',')
      continue
    }
    if (key in options && !options[key as keyof typeof options].includes(v)) continue
    if (
      ['until', 'after', 'before', 'from'].includes(key) &&
      (!/^[1-9]\d{3}-\d\d-\d\d$/.test(v) ||
        !Number.isFinite(Date.parse(v)) ||
        new Date(v).toISOString().slice(0, 10) !== v)
    )
      continue
    if (['min', 'max', 'radius', 'page'].includes(key) && !/^\d{1,10}$/.test(v)) continue
    if (key === 'selected' && !uuid.test(v)) continue
    result[key] = v
  }
  return result
}
export function query(f: Filters) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(f))
    if (v && !(k === 'page' && v === '1') && !(k === 'sort' && v === 'Relevance')) p.set(k, v)
  return p.size ? '?' + p : ''
}
export function discover(f: Filters) {
  return '/discover' + query(f)
}
export function permalink(id: string) {
  return '/opportunities/' + id
}
export function day(value: string, year = true) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Toronto',
    month: 'short',
    day: 'numeric',
    year: year ? 'numeric' : undefined,
  }).format(new Date(value.length === 10 ? value + 'T12:00Z' : value))
}
export function time(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Toronto',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(value))
}
export function amount(cents: number | null) {
  return cents == null
    ? 'Undisclosed'
    : new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(cents / 100) + ' CAD'
}
