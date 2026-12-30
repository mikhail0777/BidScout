import type { Client } from 'pg'
import { readFile } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { parseNotices, type Notice } from './canadabuys.ts'
import { trades, unique, key } from './scope.ts'
import { Failure, live, stage } from './inputs.ts'
import { digest } from './db.ts'
import { examples } from './review.ts'

const totals = (source: string) =>
  "select count(*) filter(where quality='approximate')::int as canada, " +
  "count(*) filter(where province='ON')::int as ontario, count(*) filter(where locality='Ottawa')::int as ottawa," +
  "count(*) filter(where km<=75)::int as radius,count(*) filter(where quality='region only')::int as region," +
  "count(*) filter(where quality='uncertain')::int as uncertain,count(*) filter(where quality='foreign')::int as foreign from " +
  source

// Compare at the audit's own instant and insist on byte-identical source files.
// Historical work stays in a temporary table and never reaches active_notices.
export async function reconcile(db: Client) {
  const audit = await readFile('docs/supply-audit.md', 'utf8')
  const cutoff = audit.match(/Live CanadaBuys check\*\* · (\S+)/)?.[1]
  const day = audit.match(/Ottawa date ([\d-]+)/)?.[1]
  const hashes = Array.from(audit.matchAll(/SHA-256 ([a-f0-9]{64})/g), (m) => m[1])
  if (!cutoff || !day || hashes.length !== 3) throw new Failure('missing audit evidence')
  const expected = Array.from(
    audit.matchAll(/^\| (?:Snow removal|Landscaping|Commercial cleaning|Distinct union) \| (.+)$/gm),
    (m) => m[1].split('|').slice(0, 7).map(Number),
  )
  const start = (size: number) =>
    new Date(Date.parse(day) - (size - 1) * 86400000).toISOString().slice(0, 10)
  await db.query('begin isolation level repeatable read')
  try {
    const run = (
      await db.query(
        "select id,checksums,started from import_runs where source='canadabuys' and state='published' order by id desc limit 1",
      )
    ).rows[0]
    if (run?.checksums.open !== hashes[0] || run?.checksums.new !== hashes[1])
      throw new Failure('different Open or New snapshot')
    const active =
      "source='canadabuys' and missing_since is null and status='Open' and closes>$1 and published<=$2"
    const current = (
      await db.query(
        "select data from current_notices where source='canadabuys' and missing_since is null and origin in ('open','new')",
      )
    ).rows.map((r) => r.data as Notice)
    const check = (
      await db.query(
        "select count(*)::int as total,count(*) filter(where closes<=$1)::int as elapsed from current_notices where origin='open' and source='canadabuys' and missing_since is null",
        [cutoff],
      )
    ).rows[0]
    if (
      !audit.includes(check.total + ' distinct records') ||
      !audit.includes(check.elapsed + ' elapsed deadlines')
    )
      throw new Failure('row or closing count mismatch')
    const { bytes } = await (await live(db))('history')
    if (digest(bytes) !== hashes[2]) throw new Failure('different Complete snapshot')
    const first = new Map<string, string>()
    const list: Notice[] = []
    function* chunks() {
      for (let i = 0; i < bytes.length; i += 65536) yield bytes.subarray(i, i + 65536)
    }
    for await (const n of parseNotices(Readable.from(chunks()))) {
      if (n.published > day) continue
      for (const id of [key(n), n.id])
        if ((first.get(id) ?? '9999') > n.published) first.set(id, n.published)
      if (n.published >= start(90)) list.push(n)
    }
    const history = unique(list)
    for (const n of history) n.published = [first.get(key(n))!, first.get(n.id)!].sort()[0]
    const inputs = unique([...history, ...current])
      .filter((n) => n.published >= start(90))
      .map((n) => {
        const data = stage(n, 'history').data
        return {
          trades: data.trades,
          quality: data.quality,
          province: data.province,
          locality: data.city,
          km: data.km,
          published: n.published,
        }
      })
    await db.query(
      'create temp table recent on commit drop as select * from jsonb_to_recordset($1) as x(trades text[],quality text,province text,locality text,km float8,published date)',
      [JSON.stringify(inputs)],
    )
    const groups = []
    for (const label of ['open', 'combined', '30', '90']) {
      const isLive = label === 'open' || label === 'combined'
      const where = isLive
        ? active + (label === 'open' ? " and origin='open'" : '')
        : 'published between $1 and $2'
      const sql =
        totals(isLive ? 'current_notices' : 'recent') +
        ' where ' +
        where +
        ' and cardinality(trades)>0 and ($3::text is null or $3=any(trades))'
      for (const trade of [...trades, null]) {
        const result = (await db.query(sql, [isLive ? cutoff : start(Number(label)), day, trade]))
          .rows[0]
        if (JSON.stringify(Object.values(result)) !== JSON.stringify(expected[groups.length]))
          throw new Failure('audit mismatch ' + label + ' ' + trade)
        groups.push({ label, trade: trade ?? 'union', ...result })
      }
    }
    const pages = await examples(current, [], false, [])
    console.table(groups)
    return {
      run: run.id,
      imported: run.started,
      cutoff,
      ...check,
      matchedCells: groups.length * 7,
      verifiedPages: pages.length,
    }
  } finally {
    await db.query('rollback')
  }
}
