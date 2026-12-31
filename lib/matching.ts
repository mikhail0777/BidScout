// No I/O or implicit clock. Bump when rules, vocabulary or point values change.
export const formula = 'fit-1.2'
export const weights = { trade: 40, location: 25, capacity: 15, budget: 10, schedule: 10 } as const
export const dictionary: Record<string, { terms: string[]; codes: string[] }> = {
  'Commercial cleaning': {
    terms: [
      'building sanitation',
      'janitorial',
      'housekeeping',
      'custodial',
      'office cleaning',
      'building cleaning',
      'commercial cleaning',
      'entretien ménager',
      'nettoyage commercial',
      'nettoyage de bureaux',
    ],
    codes: ['76110000', '76111500'],
  },
  'Snow removal': {
    terms: [
      'parking lot plowing',
      'snow removal',
      'snow clearing',
      'snow plowing',
      'snow and ice',
      'salting',
      'winter maintenance',
      'déneigement',
      'déglaçage',
      'entretien hivernal',
    ],
    codes: ['72102903'],
  },
  Landscaping: {
    terms: [
      'tree pruning',
      'landscaping',
      'lawn care',
      'lawn maintenance',
      'grass cutting',
      'grounds maintenance',
      'mowing',
      'tonte',
      'aménagement paysager',
      'entretien des terrains',
      'entretien des pelouses',
    ],
    codes: ['72102902'],
  },
}
export type Profile = Record<string, string | undefined>
export type Offer = {
  id: string
  kind?: string
  title: string
  body: string
  category: string
  codes: string
  trades: string[]
  state: string
  quality: string
  km: number | null
  closes: string
  cents: number | null
}
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const has = (s: string, term: string) => !!fold(term) && (' ' + s + ' ').includes(' ' + fold(term) + ' ')
export function vocabulary(trade: string) {
  return Object.hasOwn(dictionary, trade) ? dictionary[trade] : { terms: [], codes: [] }
}
function classify(n: Offer, trade: string) {
  const title = fold(n.title)
  const rules = vocabulary(trade)
  if (!rules.terms.length) return n.trades.includes(trade) ? 'Discovery classification' : null
  if (/\bGD\b/.test(n.category) && !/\b(SRV|CNST)\b/.test(n.category)) return null
  if (
    /\b(workshop|seminar|training|formation|atelier|laundry|dry cleaning|supply arrangement|rental|mowers?|tondeuses?|snowblowers?|supply of|fourniture de)\b/.test(
      title,
    ) &&
    !/with operator|avec operateur/.test(title)
  )
    return null
  const term = rules.terms.find((t) => has(title, t))
  if (term) return 'Title contains “' + term + '”'
  if (n.trades.includes(trade)) return 'Discovery service classification'
  const code = rules.codes.find((c) => n.codes.split(/\D+/).includes(c))
  if (code) return 'Service code ' + code
  const scope = fold(n.body)
  const phrase = rules.terms.find((t) => has(scope, t))
  if (phrase && /\b(services|maintenance|entretien|work|travaux)\b/.test(title))
    return 'Scope mentions “' + phrase + '”'
  return null
}
export function requirements(text: string) {
  const words = fold(text)
  const crew =
    Number(words.match(/\b(?:minimum crew of|minimum crew size|equipe minimale de) (\d{1,4})\b/)?.[1]) ||
    null
  const start = text.match(
    /(?:work starts|start date|debut des travaux|début des travaux)\s*:?\s*(\d{4}-\d{2}-\d{2})\b/i,
  )?.[1]
  const insurance = text
    .split(/[.;\n]/)
    .some(
      (line) =>
        /\b(insurance|assurance)\b/.test(fold(line)) &&
        /\b(mandatory|required|must|obligatoire|exigee)\b/.test(fold(line)) &&
        !/\b(not|optional|facultative|pas)\b/.test(fold(line)),
    )
  const certificate = text
    .match(
      /(?:required certification|certification required|certification obligatoire)\s*:\s*([^.;\n]{1,60})/i,
    )?.[1]
    .trim()
  const mandatory = /\b(mandatory|must|required|obligatoire|doit|exigee?)\b/.test(words)
  return { crew, start, insurance, certificate, mandatory }
}
type Key = keyof typeof weights
export const groups = [
  'Top picks',
  'Other related results',
  'Location needs review',
  'Requirements not met',
] as const
export type Group = (typeof groups)[number]
export function score(p: Profile, n: Offer, instant: string) {
  const now = Date.parse(instant)
  if (!Number.isFinite(now)) throw Error('Invalid clock')
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
  const parts: Record<Key, number | null> = {
    trade: null,
    location: null,
    capacity: null,
    budget: null,
    schedule: null,
  }
  const reasons: string[] = [],
    gaps: string[] = [],
    checks: string[] = [],
    blockers: string[] = []
  const words = fold(n.title + ' ' + n.body)
  const trade = p.trade || ''
  const informational =
    /^(apn|rfi|rfsa|rfpq|eoi|itq)\b/.test(fold(n.title)) ||
    /information|^request for supply arrangement|qualification|expression of interest|advance procurement/i.test(
      n.kind || '',
    )
  const evidence = trade && !informational ? classify(n, trade) : null
  const outside = n.quality === 'foreign' || (n.km != null && !!p.radius && n.km > Number(p.radius))
  const excluded = (p.exclude || '').split(/[\s,;]+/).some((x) => has(words, x))
  const req = requirements(n.title + '\n' + n.body)
  if (trade) {
    parts.trade = evidence ? 1 : 0
    if (evidence) reasons.push(trade + ' · ' + evidence)
  }
  if (outside) parts.location = 0
  else if (n.km != null && p.radius) {
    parts.location = 1
    reasons.push('About ' + Math.round(n.km) + ' km from ' + p.place + ' · within ' + p.radius + ' km')
  }
  if (req.crew) {
    if (p.crew) {
      parts.capacity = Number(+p.crew >= req.crew)
      if (parts.capacity) reasons.push('Your crew meets the stated minimum of ' + req.crew)
      else blockers.push('Minimum crew of ' + req.crew + ' exceeds your reported ' + p.crew)
    } else checks.push('Confirm a crew of at least ' + req.crew)
  }
  if (n.cents != null && (p.minimum || p.maximum)) {
    parts.budget = Number(
      (!p.minimum || n.cents >= +p.minimum * 100) && (!p.maximum || n.cents <= +p.maximum * 100),
    )
    if (parts.budget) reasons.push('Published amount fits your budget range')
    else gaps.push('Outside your preferred budget')
  }
  if (req.start && p.availability && /^\d{4}-\d\d-\d\d$/.test(p.availability)) {
    parts.schedule = Number(p.availability <= req.start)
    if (parts.schedule) reasons.push('Available by the stated start date')
    else gaps.push('Work starts before your availability')
  }
  if (req.insurance) {
    if (/^(none|no|aucune)$/i.test(p.insurance || ''))
      blockers.push('Insurance required · profile reports no insurance')
    else checks.push(p.insurance ? 'Verify insurance terms and proof' : 'Insurance proof missing')
  }
  if (req.certificate) {
    if (
      p.qualification &&
      fold(p.qualification) === fold(req.certificate) &&
      p.expiry &&
      p.expiry < today
    )
      blockers.push(req.certificate + ' expired on ' + p.expiry)
    else checks.push('Verify current proof of ' + req.certificate)
  }
  if (req.mandatory) checks.push('Review mandatory wording in the official documents')
  let coverage = 0,
    earned = 0
  for (const key of Object.keys(weights) as Key[]) {
    const value = parts[key]
    if (value === null) {
      gaps.push(
        {
          trade: 'Trade unknown',
          location: 'Work location or distance unconfirmed',
          capacity: 'Crew fit unknown',
          budget: n.cents == null ? 'Budget undisclosed' : 'Budget preference unknown',
          schedule: 'Schedule fit unknown',
        }[key],
      )
      continue
    }
    coverage += weights[key]
    earned += value * weights[key]
  }
  const fit = coverage ? Math.round((100 * earned) / coverage) : null
  const group: Group | null =
    n.state !== 'Open' ||
    !(Date.parse(n.closes) > now) ||
    p.mode === 'Post work' ||
    !evidence ||
    outside ||
    excluded
      ? null
      : blockers.length
        ? groups[3]
        : parts.location === null
          ? groups[2]
          : coverage >= 75 && fit !== null && fit >= 80 && !checks.length
            ? groups[0]
            : groups[1]
  const removed = informational
    ? 'Notice type'
    : !evidence
      ? 'Trade'
      : outside
        ? 'Service radius'
        : excluded
          ? 'Excluded words'
          : null
  return {
    formula,
    removed,
    parts,
    earned,
    coverage,
    fit,
    limited: coverage < 75,
    group,
    reasons: reasons.slice(0, 2),
    gaps,
    checks,
    blockers,
    evidence,
    requirements: req,
  }
}
export type Result = ReturnType<typeof score>
export function compare(a: { result: Result; notice: Offer }, b: { result: Result; notice: Offer }) {
  const order = (g: Group | null) => (g ? groups.indexOf(g) : groups.length)
  return (
    order(a.result.group) - order(b.result.group) ||
    (b.result.fit ?? -1) - (a.result.fit ?? -1) ||
    b.result.coverage - a.result.coverage ||
    Date.parse(a.notice.closes) - Date.parse(b.notice.closes) ||
    a.notice.id.localeCompare(b.notice.id)
  )
}
