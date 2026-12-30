import { parse } from 'csv-parse'
import { Readable } from 'node:stream'
import { createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { get } from 'node:https'

export const dataset = '6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2'
export const resources = {
  open: '5870de7c-86fe-4d05-8d73-cd412e12fdeb',
  dictionary: 'f034c950-a514-4dde-95c6-f9b8e6811c57',
  history: '5f1d6ffe-c038-407e-afbf-94b920286b40',
  new: '05b804dd-11ec-4271-8d69-d6044e1a5481',
}
export const licence = 'https://open.canada.ca/en/open-government-licence-canada'
export async function request(url: string, modified?: string) {
  const input = new URL(url)
  if (
    ![
      'https://open.canada.ca',
      'https://donnees-data.tpsgc-pwgsc.gc.ca',
      'https://canadabuys.canada.ca',
    ].includes(input.origin) ||
    input.username ||
    input.password
  )
    throw Error('Unapproved origin')
  return new Promise<Response>((resolve, reject) => {
    get(
      input,
      {
        signal: AbortSignal.timeout(120_000),
        headers: {
          ...(modified ? { 'If-Modified-Since': modified } : {}),
          'User-Agent': 'BidScout/0.1 (CanadaBuys supply audit)',
          Accept: input.pathname.endsWith('.csv') ? 'text/csv' : '*/*',
        },
      },
      (res) => {
        if (res.statusCode === 304 && modified) {
          res.resume()
          resolve(new Response(null, { status: 304 }))
          return
        }
        if (res.statusCode !== 200) {
          res.destroy()
          reject(
            Object.assign(
              Error('Official resource returned HTTP ' + res.statusCode + ' at ' + input.pathname),
              { status: res.statusCode, retryAfter: res.headers['retry-after'] },
            ),
          )
          return
        }
        resolve(
          new Response(Readable.toWeb(res) as ReadableStream<Uint8Array>, {
            headers: { 'last-modified': res.headers['last-modified'] ?? 'unknown' },
          }),
        )
      },
    ).on('error', reject)
  })
}

export async function catalogue() {
  const res = await request('https://open.canada.ca/data/api/3/action/package_show?id=' + dataset)
  type Resource = { id: string; url: string; format: string; name: string; last_modified: string }
  const { result } = (await res.json()) as {
    result: { resources: Resource[]; licence?: string; license_url: string }
  }
  if (result.license_url !== licence) throw Error('Review licence change')
  function resolve(key: keyof typeof resources) {
    const r = result.resources.find((item) => item.id === resources[key])
    const xml = key === 'dictionary'
    const origin = xml ? 'https://donnees-data.tpsgc-pwgsc.gc.ca' : 'https://canadabuys.canada.ca'
    if (!r || new URL(r.url).origin !== origin || r.format.toUpperCase() !== (xml ? 'XML' : 'CSV'))
      throw Error('Review resource metadata for ' + key)
    return r
  }
  const dictionary = resolve('dictionary')
  const xml = await (await request(dictionary.url)).text()
  if (!xml.includes('UTC-0500') || !xml.includes(fields.closes) || !xml.includes(fields.id))
    throw Error('Review changed dictionary before use')
  return { resolve, dictionary }
}

export const fields = {
  id: 'referenceNumber-numeroReference',
  solicitation: 'solicitationNumber-numeroSollicitation',
  amendment: 'amendmentNumber-numeroModification',
  amended: 'amendmentDate-dateModification',
  published: 'publicationDate-datePublication',
  closes: 'tenderClosingDate-appelOffresDateCloture',
  title: 'title-titre-eng',
  titleFr: 'title-titre-fra',
  description: 'tenderDescription-descriptionAppelOffres-eng',
  descriptionFr: 'tenderDescription-descriptionAppelOffres-fra',
  buyer: 'contractingEntityName-nomEntitContractante-eng',
  buyerFr: 'contractingEntityName-nomEntitContractante-fra',
  region: 'regionsOfDelivery-regionsLivraison-eng',
  regionFr: 'regionsOfDelivery-regionsLivraison-fra',
  status: 'tenderStatus-appelOffresStatut-eng',
  statusFr: 'tenderStatus-appelOffresStatut-fra',
  category: 'procurementCategory-categorieApprovisionnement',
  unspsc: 'unspsc',
  gsin: 'gsin-nibs',
  type: 'noticeType-avisType-eng',
  typeFr: 'noticeType-avisType-fra',
  url: 'noticeURL-URLavis-eng',
  urlFr: 'noticeURL-URLavis-fra',
  attachments: 'attachment-piecesJointes-eng',
  attachmentsFr: 'attachment-piecesJointes-fra',
}
export type Notice = Record<keyof typeof fields, string> & {
  closingUTC: string | null
  priceCents: null
  currency: null
}

export function validDay(raw: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(raw) &&
    Number.isFinite(Date.parse(raw)) &&
    new Date(raw).toISOString().slice(0, 10) === raw
  )
}

export function instant(raw: string) {
  if (
    !validDay(raw.slice(0, 10)) ||
    !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(raw)
  )
    return null
  return new Date(raw + '-05:00').toISOString()
}

export function stats() {
  return { headers: [] as string[], received: 0, rejected: 0, hash: '', modified: '' }
}

export async function* parseNotices(
  input: Readable,
  info = stats(),
  reject?: (row: number, reason: string) => void,
) {
  const hash = createHash('sha256')
  const parser = parse({
    bom: true,
    skip_empty_lines: true,
    max_record_size: 4_000_000,
    relax_column_count: !!reject,
    on_record(record, context) {
      if (context.error && reject) {
        info.received++
        info.rejected++
        reject(context.records, 'column count')
        return null
      }
      return reject ? { record, number: context.records } : record
    },
    columns(headers: string[]) {
      if (
        new Set(headers).size !== headers.length ||
        Object.values(fields).some((h) => !headers.includes(h))
      )
        throw Error('Required header missing or duplicated')
      info.headers = headers
      return headers
    },
  })
  input.on('error', (err) => parser.destroy(err))
  input.on('data', (chunk) => hash.update(chunk))
  input.pipe(parser)
  try {
    for await (const item of parser) {
      const record = reject ? item.record : item
      info.received++
      const row = {} as Notice
      for (const k of Object.keys(fields) as (keyof typeof fields)[]) row[k] = record[fields[k]].trim()
      if (!row.id || !(row.title || row.titleFr) || !validDay(row.published)) {
        info.rejected++
        reject?.(
          item.number,
          !row.id
            ? 'missing reference'
            : !(row.title || row.titleFr)
              ? 'missing title'
              : 'invalid publication',
        )
        continue
      }
      if (reject && info.headers.includes('bidscoutLotId')) {
        Object.assign(row, { lotId: record.bidscoutLotId.trim() })
      }
      if (reject) Object.defineProperty(row, 'rowNumber', { value: item.number })
      row.closingUTC = instant(row.closes)
      row.priceCents = row.currency = null
      yield row
    }
    if (!info.received || info.received === info.rejected) throw Error('Empty or unusable feed')
    info.hash = hash.digest('hex')
  } finally {
    input.destroy()
  }
}

export async function* feed(source: string, info: ReturnType<typeof stats>, offline: boolean) {
  if (offline) yield* parseNotices(createReadStream(source), info)
  else {
    const response = await request(source)
    info.modified = response.headers.get('last-modified') ?? 'unknown'
    if (!response.body) throw Error('No CSV body')
    yield* parseNotices(Readable.from(response.body), info)
  }
}

// One reference carries both languages. Prefer the latest amendment, preserving
// the first publication and only filling empty translation fields on equal versions.
export function merge(rows: Map<string, Notice>, next: Notice) {
  const prev = rows.get(next.id)
  if (!prev) return rows.set(next.id, next)
  const order =
    next.amended.localeCompare(prev.amended) ||
    next.amendment.localeCompare(prev.amendment, 'en', { numeric: true })
  const row = { ...(order < 0 ? prev : next) }
  if (!order) {
    for (const k of ['title', 'titleFr', 'description', 'descriptionFr', 'buyer', 'buyerFr'] as const)
      row[k] ||= prev[k]
  }
  row.published = prev.published < next.published ? prev.published : next.published
  return rows.set(next.id, row)
}
