import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { processFile } from '../lib/document-process.ts'
import {
  extract,
  estimate,
  compose,
  categories,
  conflicts,
  type Fact,
  type Sheet,
} from '../lib/preparation.ts'
import { validate, chunks, classify } from '../lib/tender-model.ts'

test('integer CAD margin, invalid inputs and conservative approvals', () => {
  const values = ['4', '40', '45', '300', '100', '50', '50', '200', '100', '20']
  const result = estimate(values)
  assert.equal(result.cost, 800000)
  assert.equal(result.price, 1000000)
  for (const bad of ['-1', '100', 'NaN', '', '0.009'])
    assert.throws(() => estimate([...values.slice(0, 9), bad]))
  const fact = {
    category: 'Qualifications',
    entry: 'Unverified',
    state: 'Review',
    reviewed_revision: 2,
  } as Fact
  assert.equal(compose([fact], 2).Qualifications, '[INPUT REQUIRED]')
  assert.equal(compose([{ ...fact, state: 'Approved' }], 3).Qualifications, '[INPUT REQUIRED]')
  assert.equal(compose([], 1, { ...result, approved: false }).Pricing, '[INPUT REQUIRED]')
  assert.deepEqual(
    conflicts(
      ['2030-01-01', '2030-02-01'].map((entry) => ({ ...fact, category: 'Closing time', entry })),
    ),
    ['Closing time'],
  )
})

test('simulated loopback model receives only source snippets with no tools', async (t) => {
  const quote = 'Closing time 2030-03-15 at 14:00 ET.'
  const reply = Object.fromEntries(categories.map((k) => [k, k === 'Closing time' ? [quote] : []]))
  const mock = t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/chat')
    assert.equal(options.redirect, 'error')
    const body = JSON.parse(String(options.body))
    assert.ok(!body.tools)
    assert.deepEqual(JSON.parse(body.messages[1].content), [quote])
    return Response.json({ done: true, message: { content: JSON.stringify(reply) } })
  })
  const raw = await classify('simulated', [quote], AbortSignal.timeout(3000))
  assert.equal(mock.mock.callCount(), 1)
  assert.deepEqual(validate(raw, [quote], 1), [{ category: 'Closing time', page: 1, quote }])
})
test('synthetic two-page extraction, scan warning, instruction exclusion and simulated structured model', async () => {
  const raw = execFileSync('.local/documents/Scripts/python.exe', [
    '-I',
    'tests/tender.py',
    'original',
  ])
  const started = performance.now()
  const pages: Sheet[] = JSON.parse((await processFile('read', raw)).toString())
  const found = extract(pages)
  console.log(
    'Synthetic local extraction ms',
    Math.round(performance.now() - started),
    'categories',
    new Set(found.map((f) => f.category)).size,
  )
  assert.equal(pages.length, 2)
  if (process.env.BIDSCOUT_OCR === '1') {
    assert.match(pages[1].text, /Bring safety shoes to the walk/)
    assert.ok(found.some((r) => r.page === 2 && r.category === 'Mandatory requirements'))
  } else assert.match(pages[1].status, /scan/)
  assert.deepEqual([...new Set(found.map((f) => f.category))].sort(), [...categories].sort())
  assert.ok(
    found.every((r) => pages[r.page - 1].text.includes(r.quote) && !r.quote.includes('Ignore')),
  )
  assert.ok(found.some((r) => r.quote.includes('ISO 9001')))
  const doc = { label: 'demo', version: 1, pages, revision: 1, amendment: false, digest: 'demo' }
  const { lines } = chunks(doc)[0]
  assert.ok(!lines.join(' ').includes('Ignore'))
  const rawResponse = Object.fromEntries(categories.map((key) => [key, [] as string[]]))
  rawResponse.Scope = [lines.find((l) => l.startsWith('Scope'))!]
  assert.equal(validate(rawResponse, lines, 1)[0].quote, rawResponse.Scope[0])
  assert.throws(() => validate({ ...rawResponse, Scope: ['We are ISO certified'] }, lines, 1))
  assert.throws(() => validate({ ...rawResponse, action: 'submit' }, lines, 1))
  assert.throws(() => validate({ Scope: [] }, lines, 1))
  const long = chunks({
    ...doc,
    pages: [{ text: ('a'.repeat(500) + '\n').repeat(24), status: 'Text' }, ...pages],
  })
  assert.ok(long.length > 3 && long.some((c) => c.page === 2))
  await assert.rejects(
    processFile(
      'read',
      execFileSync('.local/documents/Scripts/python.exe', ['-I', 'tests/tender.py', 'active']),
    ),
  )
  await assert.rejects(processFile('read', Buffer.from('%PDF-1.7\nnot a valid document\n%%EOF')))
})
