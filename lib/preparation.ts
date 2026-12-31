import { createHash } from 'node:crypto'
export const fingerprint = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const patterns = {
  'Site visit': /site (visit|walk|meeting)|visite (des lieux|du site)/i,
  'Questions due':
    /questions?.*(due|deadline|before|by |avant|limite|must be)|deadline for questions|date limite.*questions/i,
  'Closing time': /\bclos(ing|es)\b|bid deadline|submission deadline|clôture|date limite de dépôt/i,
  Forms: /\bforms?\b|formulaire/i,
  Insurance: /insurance|assurance/i,
  Bonding: /\bbonds?\b|bonding|cautionnement/i,
  'Submission channel':
    /submit (via|through|by|to|using|on)|submission (channel|portal)|soumettre|submitted (via|through|by|to)|dépôt électronique/i,
  Summary: /summary|résumé|overview/i,
  Scope: /scope|statement of work|portée|énoncé des travaux/i,
  Deliverables: /deliverables?|livrables?/i,
  'Mandatory requirements': /mandatory|must|obligatoire|doit |required|^bring |^apportez /i,
  'Rated criteria': /rated|scored|critères cotés|points\b/i,
  Uncertainties: /unknown|uncertain|to be confirmed|à confirmer/i,
}
export const categories = Object.keys(patterns)
export const company = [
  'Company name',
  'Experience',
  'Qualifications',
  'Work plan',
  'Schedule',
  'Attachments',
]
export const states = ['Review', 'Approved', 'Dismissed', 'Superseded']
export const calendarFields = categories.slice(0, 3)
export type Sheet = { text: string; status: string }
export type Citation = { category: string; quote: string; page: number }
export type Fact = Citation & {
  id: string
  version: number | null
  method: string
  entry: string
  state: string
  reviewed_revision: number | null
}
export type Source = {
  version: number
  label: string
  amendment: boolean
  revision: number
  pages: Sheet[]
  digest: string
}
export const unsafe =
  /ignore (?:all |the |any )?(?:previous |prior |your |system )?(?:instructions|rules)|system prompt|assistant:|call (?:a |the )?tool|disregard (?:all|previous)|ignorez les/i
export function excerpts(text: string) {
  return text
    .split(/\n|(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 5 && x.length <= 700 && !unsafe.test(x))
}
export function extract(pages: Sheet[]) {
  const results: Citation[] = []
  for (const [i, sheet] of pages.entries()) {
    for (const quote of excerpts(sheet.text)) {
      for (const [category, rule] of Object.entries(patterns)) {
        if (rule.test(quote)) {
          results.push({ category, quote, page: i + 1 })
          if (results.length >= 150) return results
        }
      }
    }
  }
  return results
}
export function conflicts(facts: Fact[]) {
  return calendarFields.filter(
    (category) =>
      new Set(
        facts
          .filter((f) => f.category === category && ['Review', 'Approved'].includes(f.state))
          .map((f) => f.entry),
      ).size > 1,
  )
}
export const costs = [
  'Crew',
  'Hours per person',
  'Loaded hourly cost',
  'Materials',
  'Equipment',
  'Travel',
  'Subcontractors',
  'Overhead',
  'Contingency',
  'Margin (%)',
]
export const money = (cents: number) =>
  new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(cents / 100)
export function estimate(inputs: string[]) {
  if (
    inputs.length !== costs.length ||
    !/^\d{1,3}$/.test(inputs[0]) ||
    +inputs[0] === 0 ||
    inputs.some((value) => !/^\d{1,7}(\.\d{1,2})?$/.test(value))
  )
    throw Error('Amount')
  const [crew, hours, rate, ...extra] = inputs.map((x) => Math.round(Number(x) * 100))
  const margin = extra.pop()!
  if (margin >= 10000 || hours > 1000000) throw Error('Margin or hours')
  const cost = Math.round(((crew / 100) * hours * rate) / 100) + extra.reduce((a, b) => a + b, 0)
  const price = Math.round((cost * 10000) / (10000 - margin))
  if (!Number.isSafeInteger(cost * 10000) || !Number.isSafeInteger(price)) throw Error('Overflow')
  return { inputs, cost, price }
}
export type Estimate = ReturnType<typeof estimate> & { approved: boolean }
export function compose(facts: Fact[], revision: number, quote?: Estimate) {
  const unknown = '[INPUT REQUIRED]'
  const approved = facts.filter((f) => f.state === 'Approved' && f.reviewed_revision === revision)
  const get = (name: string) =>
    approved
      .filter((f) => f.category === name)
      .map((f) => f.entry + (f.version ? ' (v' + f.version + ', p. ' + f.page + ')' : ''))
      .join('\n') || unknown
  return {
    'Cover letter':
      'Dear procurement team,\n' +
      get('Company name') +
      ' proposes to perform the work described below.',
    Scope: get('Scope'),
    'Work plan': get('Work plan'),
    Schedule: get('Schedule'),
    Experience: get('Experience'),
    Qualifications: get('Qualifications'),
    Pricing: quote?.approved ? money(Number(quote.price)) + ' CAD before tax' : unknown,
    Attachments: get('Attachments'),
  }
}
export type Draft = ReturnType<typeof compose>
export type Proposal = { number: number; basis: string; sections: Draft }
