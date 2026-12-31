import type { PoolClient } from 'pg'
import { transaction, membership, type Account } from './accounts'
import { read } from './database'
import { uuid } from './filters'
import {
  categories,
  conflicts,
  compose,
  fingerprint,
  extract,
  calendarFields,
  type Source,
  type Fact,
  type Estimate,
  type Proposal,
  type Citation,
} from './preparation'
import { chunks, classify, validate, settings, keyFor, reserve, finish } from './tender-model'
export type Target = { user: Account; org: string; id: string }
type Run = {
  version: number
  cache_key: string
  state: string
  attempts: number
  elapsed_ms: number
  expired: boolean
}
export async function access<T>({ user, org, id }: Target, fn: (db: PoolClient) => Promise<T>) {
  if (!uuid.test(org) || !uuid.test(id)) throw Error()
  return transaction(user, async (db) => {
    if (
      !['Owner', 'Manager'].includes(await membership(db, user, org)) ||
      !(await db.query('select 1 from team.bids where org=$1 and notice=$2 for update', [org, id]))
        .rowCount
    )
      throw Error()
    return fn(db)
  })
}
export async function loadPreparation(db: PoolClient, { org, id }: Target) {
  const pair = [org, id]
  const source = await read(
    async (c) =>
      (
        await c.query(
          "select l.revision,l.source,l.ref,coalesce(nullif(l.title,''),l.title_fr) title,l.state,l.closes,concat_ws(E'\\n',d.body,d.body_fr) body from bid.listings l join bid.detail_text d using(id) where l.id=$1",
          [id],
        )
      ).rows[0],
  )
  const notice = source.data
  if (!notice) throw Error()
  const docs = (
    await db.query<Source>(
      'select version,label,amendment,revision,pages,digest from team.documents where org=$1 and notice=$2 order by version desc',
      pair,
    )
  ).rows
  const facts = (
    await db.query<Fact>(
      'select * from team.requirements where org=$1 and notice=$2 order by version desc,created,id',
      pair,
    )
  ).rows
  const quote = (
    await db.query<Estimate>('select * from team.estimates where org=$1 and notice=$2', pair)
  ).rows[0]
  const draft = (
    await db.query<Proposal>(
      'select number,basis,sections from team.proposals where org=$1 and notice=$2 order by number desc limit 1',
      pair,
    )
  ).rows[0]
  const runs = (
    await db.query<Run>(
      "select version,cache_key,state,attempts,elapsed_ms,started<now()-interval '2 minutes' expired from team.analysis where org=$1 and notice=$2",
      pair,
    )
  ).rows
  const revision = Number(notice.revision)
  const basis = fingerprint([revision, docs.map((d) => d.digest), facts, quote])
  const token = fingerprint([basis, draft?.number])
  const order = (f: Fact) =>
    categories.includes(f.category) ? categories.indexOf(f.category) : categories.length
  facts.sort((a, b) => order(a) - order(b))
  const stale = facts.some((f) => f.state === 'Approved' && f.reviewed_revision !== revision)
  return {
    notice,
    revision,
    health: source.health,
    docs,
    facts,
    quote,
    draft,
    runs,
    basis,
    token,
    stale,
    conflicts: conflicts(facts),
    generated: compose(facts, revision, quote),
  }
}
export async function cite(
  db: PoolClient,
  target: Target,
  doc: Source,
  rows: Citation[],
  method: 'Rules' | 'Model',
) {
  for (const row of rows) {
    if (!doc.pages[row.page - 1]?.text.includes(row.quote) || !categories.includes(row.category))
      throw Error()
    await db.query(
      'insert into team.requirements(org,notice,version,page,category,quote,entry,method) values($1,$2,$3,$4,$5,$6,$6,$7) on conflict do nothing',
      [target.org, target.id, doc.version, row.page, row.category, row.quote, method],
    )
  }
}
export async function addDocument(db: PoolClient, target: Target, doc: Source, body?: Buffer) {
  const pair = [target.org, target.id]
  await db.query(
    'insert into team.documents(org,notice,version,revision,label,amendment,digest,pages,body) values($1,$2,$3,$4,$5,$6,$7,$8,$9)',
    [
      ...pair,
      doc.version,
      doc.revision,
      doc.label,
      doc.amendment,
      doc.digest,
      JSON.stringify(doc.pages),
      body,
    ],
  )
  const results = extract(doc.pages)
  // A new document invalidates previous approvals. Retain the evidence and edits.
  await db.query(
    "update team.requirements set state='Review' where org=$1 and notice=$2 and state='Approved'",
    pair,
  )
  if (doc.amendment) {
    for (const category of calendarFields) {
      const changed = results.filter((r) => r.category === category && /\d/.test(r.quote))
      if (
        changed.length === 1 &&
        /changed to|rescheduled|revised|extended|replaced|reportée?|modifiée?/i.test(
          changed[0].quote,
        )
      )
        await db.query(
          "update team.requirements set state='Superseded' where org=$1 and notice=$2 and version is not null and state='Review' and quote in (select quote from team.requirements where org=$1 and notice=$2 and category=$3 and state='Review' and version is not null and quote<>$4 and quote ~ '[0-9]')",
          [...pair, category, changed[0].quote],
        )
    }
  }
  await cite(db, target, doc, results, 'Rules')
}
export async function analyze(target: Target, doc: Source, signal: AbortSignal) {
  const config = settings()
  const group = chunks(doc)
  const params: [string, string, number, string] = [
    target.org,
    target.id,
    doc.version,
    keyFor(doc, config.model),
  ]
  const attempt = await access(target, (db) => reserve(db, params, config, group.length))
  if (!attempt) return
  const start = Date.now()
  const timer = AbortSignal.any([signal, AbortSignal.timeout(90000)])
  try {
    const rows: Citation[] = []
    for (const chunk of group) {
      const live = await access(
        target,
        async (db) =>
          (
            await db.query(
              "select 1 from team.analysis where org=$1 and notice=$2 and version=$3 and cache_key=$4 and attempts=$5 and state='Running'",
              [...params, attempt],
            )
          ).rowCount,
      )
      if (!live) throw Error()
      rows.push(
        ...validate(await classify(config.model, chunk.lines, timer), chunk.lines, chunk.page),
      )
      if (rows.length > 150) throw Error()
    }
    timer.throwIfAborted()
    await access(target, async (db) => {
      if (!(await finish(db, params, attempt, 'Complete', Date.now() - start))) throw Error()
      await cite(db, target, doc, rows, 'Model')
    })
  } catch {
    await access(target, (db) =>
      finish(db, params, attempt, signal.aborted ? 'Cancelled' : 'Failed', Date.now() - start),
    )
    throw Error()
  }
}
