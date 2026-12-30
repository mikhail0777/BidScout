import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fields, parseNotices, instant, request, type Notice } from '../worker/canadabuys.ts'
import { match, unique, eligible, counts, classify } from '../worker/scope.ts'

const base = {
  id: 'fiction-01',
  solicitation: 'demo',
  buyer: 'Fictional services',
  title: 'Janitorial Services, Ottawa',
  published: '2025-05-20',
  closes: '2099-06-10T10:00:00',
  status: 'Open',
  category: '*SRV',
}
function csv(...changes: Partial<Notice>[]) {
  const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"'
  return (
    '\uFEFF' +
    Object.values(fields).join(',') +
    '\r\n' +
    changes
      .map((change) => {
        const n: Partial<Notice> = { ...base, ...change }
        return (Object.keys(fields) as (keyof typeof fields)[]).map((k) => quote(n[k] ?? '')).join(',')
      })
      .join('\r\n')
  )
}
async function read(raw: string) {
  const records: Notice[] = []
  for await (const row of parseNotices(Readable.from([Buffer.from(raw)]))) records.push(row)
  return records
}
test('synthetic UTF-8 BOM and accented French fields, quoted comma, newline and escaped quotes, no price', async () => {
  const descriptionFr = 'Étage, entrée\r\nLocal "B"'
  const [n] = await read(csv({ descriptionFr, titleFr: 'Entretien ménager' }))
  assert.equal(n.descriptionFr, descriptionFr)
  assert.equal(n.titleFr, 'Entretien ménager')
  assert.equal(n.priceCents, null)
  assert.equal(n.currency, null)
})
test('bilingual duplicate then amendment of same notice, repeated import', async () => {
  const records = await read(csv({}, { title: '', titleFr: 'Entretien ménager' }))
  const [n] = unique(records)
  assert.equal(n.title, base.title)
  assert.equal(n.titleFr, 'Entretien ménager')
  assert.equal(unique([...records, ...records]).length, 1)
  const amended = { ...n, amended: '2025-05-26', amendment: '002', status: 'Cancelled' }
  assert.deepEqual(unique([amended, n]), [amended])
})
test('same project revisions preserve first publication and distinct lots', async () => {
  const bids = unique(
    await read(
      csv(
        { title: 'A0000-123456 - Snow removal' },
        { id: 'b', published: '2025-08-01', title: 'A0000-123456.B - Snow removal' },
        { id: 'c', title: 'A0000-123456 - Snow removal lot 2' },
      ),
    ),
  )
  assert.equal(bids.length, 2)
  assert.equal(bids[0].published, base.published)
})
test('published offset remains fixed in summer and winter, ambiguous and invalid dates unknown', () => {
  assert.equal(instant('2026-07-10T13:00:00'), '2026-07-10T18:00:00.000Z')
  assert.equal(instant('2026-01-10T13:00'), '2026-01-10T18:00:00.000Z')
  for (const raw of [
    '',
    '2026-02-29T10:00',
    '2026-07-01',
    '12/01/2026',
    '2026-07-10T24:00',
    '2026-01-10T13:00Z',
  ])
    assert.equal(instant(raw), null)
})
test('deadline boundary, ambiguous, closed and cancelled', async () => {
  const [n] = await read(csv({}))
  const now = n.closingUTC!
  assert.equal(eligible(n, now), false)
  assert.equal(eligible({ ...n, closingUTC: null }, '2026'), false)
  assert.equal(eligible({ ...n, status: 'Cancelled' }, '2026'), false)
  assert.equal(eligible(n, '2026'), true)
})
test('French snow work, equipment, multiple trades and goods-only rejection', async () => {
  const [n] = await read(csv({ title: '', titleFr: 'Déneigement et tonte à Gatineau' }))
  assert.deepEqual(match(n), ['Snow removal', 'Landscaping'])
  assert.deepEqual(match({ ...n, category: '*GD' }), [])
  assert.deepEqual(match({ ...n, title: 'Snow removal equipment rental' }), [])
  assert.deepEqual(counts(classify([n])), [1, 0, 0, 1, 0, 0, 0])
})
test('buyer location ignored, Ontario separate, regional and unresolved sites held out', async () => {
  const list = await read(
    csv(
      {},
      { title: 'Janitorial Services in Toronto' },
      { title: 'Janitorial Services', region: 'Ontario', buyer: 'Ottawa' },
      { title: 'Janitorial Services' },
    ),
  )
  assert.deepEqual(counts(classify(list)), [2, 2, 1, 1, 1, 1, 0])
})
test('missing headers, empty file and unclosed quotes fail', async () => {
  for (const input of ['', 'title\nX', csv({}).slice(0, -1)]) await assert.rejects(read(input))
})
test('no external URL from row or private destination permitted', async () => {
  await assert.rejects(request('http://127.0.0.1/'))
  await assert.rejects(request('https://canadabuys.canada.ca.example.org'))
})
test('CLI local file is isolated, marks history unknown and cannot replace live report', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'bidscout-'))
  const path = join(folder, 'demo.csv')
  try {
    await writeFile(path, csv({}))
    const cmd = ['worker/audit.ts', '--file', path]
    const report = execFileSync(process.execPath, cmd, { encoding: 'utf8' })
    assert.match(report, /OFFLINE/)
    assert.match(report, /30 and 90 days unknown/)
    assert.match(report, /Commercial cleaning \| 1 \| 1 \| 1 \| 1/)
    assert.throws(() => execFileSync(process.execPath, [...cmd, '--write'], { stdio: 'pipe' }))
  } finally {
    await unlink(path)
    await rmdir(folder)
  }
})
