import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { cleanPhoto, template, csvRows, publicText, validate } from '../lib/job-input.ts'
const row =
  'LOT1,Business,Commercial,Commercial cleaning,Community centre cleaning,Weekly cleaning of lobby and entrance,Ottawa,ON,174.25,Per visit,4,2027-04-10,2027-05-10,2027-04-02T12:00,,'
test('partner template, CAD cents, precise times and jurisdiction review', () => {
  const input = csvRows(template + row)[0]
  const now = Date.parse('2027-03-01T13:00Z')
  const check = (d: Record<string, string>, enabled: string[] = []) =>
    validate({ ...input, ...d }, enabled, now)
  assert.equal(check({}).body.cents, 17425)
  assert.equal(check({}).deadline, '2027-04-02T16:00:00Z')
  assert.throws(() => check({ deadline: '2027-03-14T02:30' }))
  assert.throws(() => check({ amount: '-20' }))
  assert.throws(() => check({ deadline: '2027-04-12T14:00' }))
  assert.throws(() => csvRows(template + row + '\n' + row))
  assert.throws(() => csvRows(template.replace('title', 'email') + row))
  const hourly = { kind: 'Hourly', unit: 'Hourly' }
  assert.throws(() => check(hourly))
  assert.throws(() => check(hourly, ['QC']))
  assert.equal(check(hourly, ['ON']).body.unit, 'Hourly')
})
test('address, contact and link rejection', () => {
  for (const v of [
    '123 Queen Street',
    '85 rue des pins',
    'Ottawa K1P 1J1',
    '613-555-0134',
    '6135550111',
    '+1 (613) 555 0111',
    'crew@example.test',
    'https://example.test',
  ])
    assert.throws(() => publicText(v))
  assert.equal(publicText('Gatineau – Hull'), 'Gatineau – Hull')
})
test('decode and re-encode photos, rejecting other payloads', async () => {
  const bytes = await sharp({ create: { width: 35, height: 20, channels: 3, background: '#156344' } })
    .withExif({ IFD0: { Artist: 'fictional' } })
    .jpeg()
    .toBuffer()
  assert.ok((await sharp(bytes).metadata()).exif)
  const out = await cleanPhoto(bytes)
  assert.equal((await sharp(out).metadata()).exif, undefined)
  assert.equal((await sharp(out).metadata()).format, 'jpeg')
  await assert.rejects(cleanPhoto(Buffer.from('<svg></svg>')))
  await assert.rejects(cleanPhoto(Buffer.alloc(4 * 1024 * 1024)))
})
