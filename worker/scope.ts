import { merge, type Notice } from './canadabuys.ts'

export const trades = ['Snow removal', 'Landscaping', 'Commercial cleaning'] as const
export type Trade = (typeof trades)[number]
export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ')

// A WS number may cover unrelated phases. Collapse different document IDs
// only for matching buyer, solicitation and title after revision cleanup.
export function key(n: Notice) {
  const title = fold(n.title || n.titleFr)
    .replace(/(\b[a-z0-9]+-\d{6})[.-][a-z]\b/g, '$1')
    .replace(/\b(amendment|revision|modification)\s*#?\d+\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  return n.buyer && n.solicitation && title
    ? [fold(n.buyer), fold(n.solicitation), title].join('|')
    : n.id
}
export function unique(list: Notice[]) {
  const byId = new Map<string, Notice>()
  for (const n of list) merge(byId, n)
  const bids = new Map<string, Notice>()
  for (const n of byId.values()) {
    const previous = bids.get(key(n))
    if (!previous) bids.set(key(n), n)
    else {
      const newer = (n.amended || n.published) >= (previous.amended || previous.published)
      const published = [previous.published, n.published].sort()[0]
      bids.set(key(n), { ...(newer ? n : previous), published })
    }
  }
  return [...bids.values()]
}

export function match(n: Notice): Trade[] {
  const title = fold(n.title + ' ' + n.titleFr)
  const scope = fold(n.description + ' ' + n.descriptionFr)
  if (
    !/\b(SRV|CNST)\b/.test(n.category) ||
    /information|supply arrangement|qualification|expression of interest|advance procurement/i.test(
      n.type,
    ) ||
    /\b(apn|rfsa|rfi|rfpq|eoi|itq|rental|laundry|location de|dry cleaning|supply arrangement)\b/.test(
      title,
    ) ||
    /not a bid solicitation/.test(scope)
  )
    return []
  const found: Trade[] = []
  const operated = /equipment with operator|equipement avec operateur/.test(title)
  const work = operated ? title + ' ' + scope : title
  if (
    /snow (?:and ice|removal|plow|clear)|winter maintenance|salting|deneigement|deglacage|entretien hivernal/.test(
      work,
    )
  )
    found.push(trades[0])
  if (
    /landscap|lawn (care|maintenance)|grass cutting|mowing|grounds maintenance|tonte|amenagement paysager|entretien des (?:terrains|pelouses)/.test(
      work,
    ) ||
    (/exterior maintenance|entretien exterieur/.test(title) &&
      /entretien des terrains|grounds maintenance/.test(scope))
  )
    found.push(trades[1])
  if (
    /janitorial|housekeeping|custodial|(?:office|building|commercial) cleaning|entretien menager|nettoyage (?:commercial|de bureaux)|cleaning services (?:for|at) the embassy/.test(
      title,
    ) ||
    (/cleaning and maintenance/.test(title) && /janitorial/.test(scope))
  )
    found.push(trades[2])
  return found
}

// Approximate locality points, deliberately coarse. Only reviewed work-site
// phrases may use these points. Never scan buyer, contact or submission fields.
type Point = [string, string, number, number]
const ottawa: Point = ['Ottawa', 'ON', 45.33339, -75.58429]
const titleSites: [RegExp, Point][] = [
  [/\bottawa\b/, ottawa],
  [/gatineau/, ['Gatineau', 'QC', 45.48, -75.64]],
  [/cn tower|tour cn|toronto/, ['Toronto', 'ON', 43.64, -79.39]],
  [/sept-iles/, ['Sept-Îles', 'QC', 50.2, -66.3]],
  [/north vancouver/, ['North Vancouver', 'BC', 49.32, -123.07]],
  [/delta, bc/, ['Delta', 'BC', 49.09, -123.08]],
  [/saskatoon/, ['Saskatoon', 'SK', 52.13, -106.67]],
  [/shilo, manitoba/, ['CFB Shilo', 'MB', 49.8, -99.6]],
  [/cartier-brebeuf|old quebec/, ['Québec City', 'QC', 46.82, -71.22]],
  [/dundurn/, ['Dundurn', 'SK', 51.81, -106.5]],
  [/charlottetown/, ['Charlottetown', 'PE', 46.24, -63.13]],
  [/sioux lookout/, ['Sioux Lookout', 'ON', 50.1, -91.92]],
  [/petawawa research forest/, ['Petawawa Research Forest', 'ON', 46, -77.4]],
  [/woodstock armory, nb/, ['Woodstock', 'NB', 46.15, -67.57]],
  [/st[.-] ?john.s/, ["St. John's", 'NL', 47.56, -52.71]],
  [/esquimalt/, ['Esquimalt', 'BC', 48.43, -123.41]],
  [/jasper national park/, ['Jasper', 'AB', 52.87, -118.08]],
  [/valcartier/, ['Valcartier', 'QC', 46.9, -71.5]],
]
const scopeSites: [RegExp, Point][] = [
  [/located at (?:1030 innes road|2074 and 2086 walkley road), ottawa, ontario/, ottawa],
  [/saint-hyacinthe research/, ['Saint-Hyacinthe', 'QC', 45.63, -72.96]],
  [/located at canadian forces base \(cfb\) borden/, ['Borden', 'ON', 44.27, -79.91]],
  [
    /parrtown community correctional center \(ccc\) location in saint john/,
    ['Saint John', 'NB', 45.27, -66.06],
  ],
  [
    /jamieson community correctional center \(ccc\) location in dartmouth/,
    ['Dartmouth', 'NS', 44.67, -63.57],
  ],
]
export function distance(site: Point) {
  const rad = Math.PI / 180
  const a =
    Math.sin(((site[2] - ottawa[2]) * rad) / 2) ** 2 +
    Math.cos(site[2] * rad) *
      Math.cos(ottawa[2] * rad) *
      Math.sin(((site[3] - ottawa[3]) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}
export function location(n: Notice) {
  const title = fold(n.title + ' ' + n.titleFr)
  if (/embassy|high commission|ambassade/.test(title)) return 'foreign'
  const scope = fold(n.description + ' ' + n.descriptionFr)
  const points = [
    ...titleSites.filter(([re]) => re.test(title)),
    ...scopeSites.filter(([re]) => re.test(scope)),
  ]
  if (points.length > 1 && new Set(points.map(([, p]) => p[0])).size > 1) return 'uncertain'
  return points[0]?.[1] ?? (n.region || n.regionFr ? 'region only' : 'uncertain')
}

export function eligible(n: Notice, now: string) {
  return (
    (n.status === 'Open' || (!n.status && n.statusFr === 'Ouvert')) &&
    !!n.closingUTC &&
    n.closingUTC > now
  )
}

export function classify(rows: Notice[]) {
  return rows.map((n) => ({ n, trades: match(n), site: location(n) })).filter((r) => r.trades.length)
}
export type Classified = ReturnType<typeof classify>
export function counts(rows: Classified) {
  const sites = rows.flatMap((r) => (typeof r.site === 'string' ? [] : [r.site]))
  return [
    sites.length,
    sites.filter((p) => p[1] === 'ON').length,
    sites.filter((p) => p[0] === 'Ottawa').length,
    sites.filter((p) => distance(p) <= 75).length,
    ...['region only', 'uncertain', 'foreign'].map((k) => rows.filter((r) => r.site === k).length),
  ]
}
