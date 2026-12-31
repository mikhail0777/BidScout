import { test } from 'node:test'
import assert from 'node:assert/strict'
import { score, compare, groups, type Offer, type Profile } from '../lib/matching.ts'
import { development, validation, heldOut, profiles } from './relevance.ts'
const now = '2026-12-30T17:00:00Z'
const p: Profile = { place: 'Ottawa', radius: '50', trade: profiles[0] }
const n: Offer = {
  id: 'test',
  title: 'Janitorial services',
  category: '*SRV',
  codes: '',
  trades: [],
  body: '',
  state: 'Open',
  quality: 'approximate',
  km: 4,
  closes: '2027-01-04T18:00:00Z',
  cents: null,
}
const run = (notice: Partial<Offer> = {}, person: Profile = {}) =>
  score({ ...p, ...person }, { ...n, ...notice }, now)
test('zero known weight and exact two-dimension fit', () => {
  const zero = score({}, { ...n, km: null }, now)
  assert.equal(zero.fit, null)
  assert.equal(zero.coverage, 0)
  const exact = run()
  assert.deepEqual([exact.fit, exact.coverage, exact.limited, exact.group], [100, 65, true, groups[1]])
  assert.equal(run({}, { minimum: '500' }).parts.budget, null)
})
test('known weights, threshold equality, gaps and denominator', () => {
  const full = { body: 'Minimum crew of 3. Work starts 2027-02-10.', cents: 200000 }
  const claims = { availability: '2027-02-01', crew: '3', minimum: '3000' }
  assert.deepEqual(run(full, claims).parts, {
    trade: 1,
    location: 1,
    capacity: 1,
    budget: 0,
    schedule: 1,
  })
  assert.equal(run(full, claims).fit, 90)
  assert.equal(run(full, { ...claims, availability: '2027-03-01' }).fit, 80)
  assert.equal(run(full, { ...claims, availability: '2027-03-01' }).group, groups[0])
  assert.equal(
    run({ ...full, body: 'Work starts 2027-02-10.' }, { ...claims, availability: '2027-03-01' }).group,
    groups[1],
  )
  assert.equal(run({ cents: 0 }, { minimum: '0' }).group, groups[0])
  assert.equal(run({ body: 'Minimum crew of 3.' }, { crew: '2' }).group, groups[3])
})
test('missing proof is a check, explicit insurance and expired certification are blockers', () => {
  const offer = { body: 'Liability insurance required.', cents: 10000 }
  const company = { maximum: '200' }
  const missing = run(offer, company)
  assert.equal(missing.coverage, 75)
  assert.equal(missing.group, groups[1])
  assert.ok(missing.checks.includes('Insurance proof missing'))
  assert.equal(run(offer, { ...company, insurance: 'None' }).group, groups[3])
  const cert = { body: 'Required certification: First Aid.' }
  const person = { qualification: 'First Aid', expiry: '2026-12-29' }
  assert.equal(run(cert, person).group, groups[3])
  assert.equal(run(cert, { ...person, qualification: 'Unrelated' }).group, groups[1])
  assert.equal(score({ ...p, ...person }, { ...n, ...cert }, '2026-12-29T12:00:00Z').blockers.length, 0)
})
test('regional work, hard exclusions, French snow and equipment', () => {
  assert.equal(run({ km: null, quality: 'region only', cents: 500 }, { maximum: '50' }).group, groups[2])
  assert.equal(run({ km: 356 }).group, null)
  assert.equal(run({ title: 'Déneigement' }, { trade: profiles[1] }).group, groups[1])
  assert.equal(
    run({ title: 'Purchase of lawn mowers', codes: '72102902' }, { trade: profiles[2] }).group,
    null,
  )
  assert.equal(run({ state: 'Cancelled' }).group, null)
  assert.equal(
    run({ title: 'APN - Facility maintenance services', body: 'Janitorial services' }).group,
    null,
  )
  assert.equal(run({ kind: 'Request for Information' }).group, null)
  assert.equal(run({ kind: 'Request for Supply Arrangement' }).group, null)
  assert.equal(run({ kind: 'RFP against Supply Arrangement' }).group, groups[1])
  assert.equal(
    run({ body: 'Optional insurance. Site visit required.' }, { insurance: 'None' }).blockers.length,
    0,
  )
  assert.equal(run({ closes: now }).group, null)
  assert.equal(run({}, { exclude: 'janitorial' }).group, null)
  assert.equal(run({}, { mode: 'Post work' }).group, null)
})
function evaluate(set: typeof development, trade: string) {
  const ranked = set
    .map((s) => {
      const notice = { ...n, id: s.id, title: s.title, ...s.facts }
      return { notice, result: score({ ...p, trade }, notice, now), hit: s.labels.includes(trade) }
    })
    .filter((r) => r.result.group && r.result.group !== groups[3])
    .sort(compare)
    .slice(0, 10)
  const ids = ranked.map((r) => r.notice.id)
  return {
    trade,
    precision: ranked.filter((r) => r.hit).length + '/' + ranked.length,
    ids,
    falsePositives: ranked.filter((r) => !r.hit).map((r) => r.notice.id),
    misses: set.filter((s) => s.labels.includes(trade) && !ids.includes(s.id)).map((s) => s.id),
  }
}
test('development labels and provisional held-out top ten', () => {
  assert.equal(
    new Set([...development, ...validation, ...heldOut].map((r) => r.id)).size,
    development.length + validation.length + heldOut.length,
  )
  for (const trade of profiles) {
    const dev = evaluate(development, trade)
    assert.deepEqual(dev.falsePositives, [])
    assert.deepEqual(dev.misses, [])
    console.log('Validation', JSON.stringify(evaluate(validation, trade)))
    console.log('Provisional', JSON.stringify(evaluate(heldOut, trade)))
  }
})
test('audited service controls score near their work sites, outside the Ottawa test area', () => {
  for (const [id, trade, place] of [
    ['cb-89-5144298', profiles[0], 'Toronto'],
    ['WS6003620718-Doc6005470542', profiles[1], 'Dundurn'],
    ['cb-254-69191977', profiles[2], 'Québec City'],
  ]) {
    const example = validation.find((row) => row.id === id)!
    const offer = { ...n, ...example.facts, id, title: example.title }
    assert.equal(score({ ...p, trade }, offer, now).group, null)
    const local = score({ ...p, trade, place }, { ...offer, km: 0 }, now)
    assert.equal(local.group, groups[1])
    assert.equal(local.coverage, 65)
  }
})
