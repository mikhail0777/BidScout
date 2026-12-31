import { parse } from 'csv-parse/sync'
import sharp from 'sharp'
import { trades } from './filters.ts'
export const kinds = ['Residential', 'Commercial', 'Subcontract', 'Hourly']
export const roles = ['Homeowner', 'Business', 'General contractor']
export const categories = trades.filter((t) => !['Goods', 'Unclassified'].includes(t))
export const provinces = 'ON QC AB BC MB NB NL NS NT NU PE SK YT'.split(' ')
export const units = ['Fixed', 'Per visit', 'Per month', 'Per season', 'Hourly']
export const columns = [
  'reference',
  'role',
  'kind',
  'trade',
  'title',
  'scope',
  'area',
  'province',
  'amount',
  'unit',
  'hours',
  'start',
  'end',
  'deadline',
  'tools',
  'qualifications',
]
export const template = columns.join(',') + '\r\n'
export class Invalid extends Error {}
export type Entry = Record<string, string>
export function csvRows(data: string): Entry[] {
  try {
    const rows: string[][] = parse(data, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      max_record_size: 8000,
    })
    if (JSON.stringify(rows.shift()) !== JSON.stringify(columns) || !rows.length || rows.length > 10)
      throw Error()
    const seen = new Set<string>()
    return rows.map((row) => {
      const ref = row[0].toLowerCase()
      if (!/^[a-z0-9_-]{2,50}$/.test(ref) || seen.has(ref)) throw Error()
      seen.add(ref)
      return Object.fromEntries(columns.map((name, i) => [name, row[i]]))
    })
  } catch {
    throw new Invalid('Use the CSV template with 1–10 rows and unique reference codes.')
  }
}
export const publicText = (value: string) => {
  const text = value
    .normalize('NFKC')
    .replace(/[\p{Cf}\p{Cc}]/gu, ' ')
    .trim()
  if (
    /@|https?:|www\.|\b[\w-]+\.(ca|com|org|net)\b|(?:\d[\s.()+/-]*){7}|\b[a-z]\d[a-z]\s*\d[a-z]\d\b|\b\d+[a-z]?(?:[- ]+\d+)?\s+(?:[\p{L}.'’-]+\s+){0,5}(?:rd|road|street|st|avenue|ave|drive|dr|crescent|cres|lane|ln|way|trail|place|court|ct|circle|boulevard|blvd|terrace|route|rue|chemin|ch|promenade|highway|parkway|square|pl|pkwy)\b|\b(?:rue|chemin|avenue|boulevard)\s+\S+\s+\d+|\b(?:apt|suite|unit)\s*#?\d+|\d+\.\d+\s*,\s*-?\d+\.\d+/iu.test(
      text,
    )
  )
    throw new Invalid(
      'Remove contact details, precise locations and links. Use only a town or district.',
    )
  return text
}
export function validate(row: Entry, enabled: string[], now = Date.now()) {
  const field = (k: string, max: number, min = 0) => {
    const value = publicText(row[k] || '')
    if (value.length < min || value.length > max)
      throw new Invalid('Check ' + k + ' length (' + min + '–' + max + ' characters).')
    return value
  }
  const { kind, trade, role, unit, province, start, end, hours, amount } = row
  if (
    !kinds.includes(kind) ||
    !categories.includes(trade) ||
    !roles.includes(role) ||
    !units.includes(unit) ||
    !provinces.includes(province)
  )
    throw new Invalid('Choose a valid trade, job type, province and price unit.')
  if (
    (kind === 'Hourly' && (!enabled.includes(province) || unit !== 'Hourly' || !hours)) ||
    (kind !== 'Hourly' && unit === 'Hourly')
  )
    throw new Invalid('Hourly work requires an approved province, hourly rate and estimated hours.')
  if (
    !/^\d{1,9}(\.\d{1,2})?$/.test(amount) ||
    Number(amount) <= 0 ||
    (hours && (!/^\d{1,5}(\.\d{1,2})?$/.test(hours) || !Number(hours)))
  )
    throw new Invalid('Enter a positive CAD amount and valid hours.')
  const area = field('area', 65, 2)
  if (!/^[\p{L} .’'()-]+$/u.test(area)) throw new Invalid('Use only a town or district.')
  let deadline: string
  try {
    if (
      !/^\d{4}-\d{2}-\d{2}T\d\d:\d\d$/.test(row.deadline) ||
      ![start, end].every((s) => /^\d{4}-\d{2}-\d{2}$/.test(s))
    )
      throw Error()
    const d = Temporal.PlainDateTime.from(row.deadline).toZonedDateTime('America/Toronto', {
      disambiguation: 'reject',
    })
    deadline = d.toInstant().toString()
    if (
      d.epochMilliseconds <= now ||
      d.epochMilliseconds > now + 180 * 86400000 ||
      Temporal.PlainDate.compare(start, end) > 0 ||
      Temporal.PlainDate.compare(d.toPlainDate(), start) > 0
    )
      throw Error()
  } catch {
    throw new Invalid(
      'Choose an unambiguous Ottawa deadline within 180 days, then a start and end in order.',
    )
  }
  return {
    deadline,
    body: {
      role,
      kind,
      trade,
      province,
      area,
      unit,
      cents: Math.round(Number(amount) * 100),
      hours,
      start,
      end,
      title: field('title', 110, 5),
      scope: field('scope', 2500, 15),
      tools: field('tools', 250),
      qualifications: field('qualifications', 400),
    },
  }
}
export type JobBody = ReturnType<typeof validate>['body']
export async function cleanPhoto(bytes: Buffer) {
  try {
    if (bytes.length > 3 * 1024 * 1024) throw Error()
    if (
      ![
        bytes.subarray(0, 2).equals(Buffer.from([255, 216])),
        bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a',
        bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP',
      ].some(Boolean)
    )
      throw Error()
    const input = sharp(bytes, { limitInputPixels: 16000000, failOn: 'warning' })
    const meta = await input.metadata()
    if (!['jpeg', 'webp', 'png'].includes(meta.format) || (meta.pages || 1) > 1) throw Error()
    return await input
      .autoOrient()
      .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 83 })
      .toBuffer()
  } catch {
    throw new Invalid('Use a still JPEG, PNG or WebP up to 3 MB and 16 megapixels.')
  }
}
