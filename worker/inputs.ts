import type { Client } from 'pg'
import { Readable } from 'node:stream'
import { gzipSync, gunzipSync } from 'node:zlib'
import { setTimeout as sleep } from 'node:timers/promises'
import { catalogue, request, stats, parseNotices, merge, type Notice } from './canadabuys.ts'
import { match, location, distance } from './scope.ts'
import { digest } from './db.ts'

export class Failure extends Error {}
export type Kind = 'open' | 'new' | 'history'
export type FileData = { bytes: Buffer; url?: string; modified?: string }
export type Load = (kind: Kind) => Promise<FileData>
export type Entry = Notice & { lotId?: string; rowNumber?: number }
export type Rejection = { resource: Kind; num: number; reason: string }
export const identity = (n: Entry) => JSON.stringify([n.id, n.lotId ?? ''])
const statuses: Record<string, string> = {
  Open: 'Open',
  Ouvert: 'Open',
  Cancelled: 'Cancelled',
  Annulé: 'Cancelled',
  Expired: 'Expired',
  Expiré: 'Expired',
  Closed: 'Closed',
  Fermé: 'Closed',
  Withdrawn: 'Withdrawn',
  Retiré: 'Withdrawn',
}
export function state(n: Notice) {
  return statuses[n.status || n.statusFr]
}

export async function retry<T>(fn: () => Promise<T>, wait: (ms: number) => Promise<unknown> = sleep) {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (error) {
      const e = error as { status?: number; code?: string; retryAfter?: string; name?: string }
      if (
        i >= 2 ||
        !(
          e.status === 429 ||
          e.status === 408 ||
          (e.status ?? 0) >= 500 ||
          [
            'ECONNRESET',
            'ECONNREFUSED',
            'ETIMEDOUT',
            'EAI_AGAIN',
            'ABORT_ERR',
            'ERR_STREAM_PREMATURE_CLOSE',
          ].includes(e.code ?? '') ||
          e.name === 'TimeoutError'
        )
      )
        throw error
      const delay = e.retryAfter
        ? /^\d+$/.test(e.retryAfter)
          ? Number(e.retryAfter) * 1000
          : Date.parse(e.retryAfter) - Date.now()
        : 0
      if (!Number.isFinite(delay) || delay > 60000) throw error
      await wait(Math.max(delay, 1000 * 2 ** i + Math.random() * 500))
    }
  }
}

export async function live(db: Client, run?: string): Promise<Load> {
  async function attempt() {
    if (run) await db.query('update import_runs set attempts=attempts+1 where id=$1', [run])
  }
  const meta = await retry(async () => {
    await attempt()
    return catalogue()
  })
  return async (kind) => {
    const { url } = meta.resolve(kind)
    const previous = (
      await db.query(
        "select s.* from snapshots s join import_runs i on i.id=s.run_id where source='canadabuys' and url=$1 and state='published' order by run_id desc limit 1",
        [url],
      )
    ).rows[0]
    return retry(async () => {
      await attempt()
      const res = await request(url, previous?.modified)
      if (res.status === 304) {
        const bytes = gunzipSync(previous.compressed)
        if (digest(bytes) !== previous.checksum) throw new Failure('cache checksum')
        return { bytes, url, modified: previous.modified }
      }
      const modified = res.headers.get('last-modified') ?? ''
      if (previous && Date.parse(modified) < Date.parse(previous.modified))
        throw new Failure('older snapshot')
      if (!res.body) throw new Failure('missing body')
      const pieces: Buffer[] = []
      let size = 0
      for await (const chunk of res.body) {
        size += chunk.byteLength
        if (size > (kind === 'history' ? 350 : 50) * 1024 * 1024) throw new Failure('size limit')
        pieces.push(Buffer.from(chunk))
      }
      return {
        bytes: Buffer.concat(pieces),
        url,
        modified: Number.isFinite(Date.parse(modified)) ? modified : undefined,
      }
    })
  }
}

export async function retain(db: Client, run: string, kind: Kind, file: FileData) {
  const hash = digest(file.bytes)
  await db.query(
    'update import_runs set checksums=checksums||jsonb_build_object($2::text,$3::text) where id=$1',
    [run, kind, hash],
  )
  await db.query('insert into snapshots values($1,$2,$3,$4,$5,$6)', [
    run,
    kind,
    file.url,
    file.modified,
    hash,
    gzipSync(file.bytes, { level: 1 }),
  ])
}

export async function validate(
  bytes: Buffer,
  kind: Kind,
  bad: Rejection[],
  info: ReturnType<typeof stats>,
  wanted?: Set<string>,
) {
  const rows = new Map<string, Entry>()
  const reject = (num: number, reason: string) => bad.push({ resource: kind, num, reason })
  // Bound parser chunks even when replaying a retained snapshot.
  function* chunks() {
    for (let pos = 0; pos < bytes.length; pos += 65536) yield bytes.subarray(pos, pos + 65536)
  }
  try {
    for await (const n of parseNotices(Readable.from(chunks()), info, reject) as AsyncGenerator<Entry>) {
      const key = identity(n)
      if (wanted && !wanted.has(key)) continue
      if (
        !Object.hasOwn(statuses, n.status || n.statusFr) ||
        (n.status && n.statusFr && statuses[n.statusFr] && statuses[n.statusFr] !== state(n))
      ) {
        reject(n.rowNumber!, 'unknown or conflicting status')
        continue
      }
      if (n.id.length > 300 || (n.lotId?.length ?? 0) > 128) {
        reject(n.rowNumber!, 'identifier too long')
        continue
      }
      if (Object.values(n).some((v) => typeof v === 'string' && /[\0\ufffd]/.test(v))) {
        reject(n.rowNumber!, 'invalid encoding')
        continue
      }
      const prior = rows.get(key)
      if (!prior) rows.set(key, n)
      else {
        if (
          n.amended === prior.amended &&
          n.amendment === prior.amendment &&
          (n.closes !== prior.closes ||
            state(n) !== state(prior) ||
            n.solicitation !== prior.solicitation ||
            (n.title && prior.title && n.title !== prior.title))
        ) {
          reject(n.rowNumber!, 'conflicting identifier')
          throw new Failure('conflicting identifier')
        }
        const pair = new Map([[n.id, prior]])
        merge(pair, n)
        rows.set(key, pair.get(n.id)!)
      }
    }
  } catch (e) {
    if (e instanceof Failure) throw e
    const reason = (e as Error).message.startsWith('Required header')
      ? 'schema mismatch'
      : !bytes.length || !info.received
        ? 'empty or invalid file'
        : 'invalid CSV'
    reject(0, reason)
    throw new Failure(reason)
  }
  return rows
}

export function stage(n: Entry, origin: Kind) {
  const site = location(n)
  const lots = n.lotId
    ? [n.lotId]
    : [
        ...new Set(
          [...(n.title + ' ' + n.titleFr).matchAll(/\blot\s*#?\s*(\d+[a-z]?)\b/gi)].map((m) =>
            m[1].toUpperCase(),
          ),
        ),
      ]
  const point =
    typeof site === 'string'
      ? { quality: site }
      : {
          quality: 'approximate',
          city: site[0],
          province: site[1],
          lat: site[2],
          lon: site[3],
          km: distance(site),
        }
  const data = { ...n, state: state(n), lots, trades: match(n), ...point }
  const normalized = Object.entries(n)
    .filter(([k]) => !['rowNumber', 'id', 'lotId'].includes(k))
    .map(
      ([k, v]) => [k, typeof v === 'string' ? v.normalize('NFC').replaceAll('\r\n', '\n') : v] as const,
    )
    .sort(([a], [b]) => a.localeCompare(b))
  const hash = digest(JSON.stringify(normalized))
  return { ref: n.id, lot: n.lotId ?? '', data, hash, origin }
}
