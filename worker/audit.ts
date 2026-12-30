import { parseArgs } from 'node:util'
import { writeFile } from 'node:fs/promises'
import { catalogue, feed, stats, type Notice } from './canadabuys.ts'
import { trades, eligible, counts, classify, type Classified, distance, key, unique } from './scope.ts'
import { examples } from './review.ts'

function table(rows: Classified) {
  const lines = [
    '| Trade | Canada | Ontario | Ottawa | ≤75 km | Region only | Uncertain | Foreign |',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
  ]
  for (const t of [...trades, 'Distinct union'] as const) {
    const selected = t === 'Distinct union' ? rows : rows.filter((r) => r.trades.includes(t))
    lines.push('| ' + t + ' | ' + counts(selected).join(' | ') + ' |')
  }
  return lines.join('\n')
}

function evidence(rows: Classified) {
  return (
    rows
      .map(({ n, trades, site }) =>
        [
          n.id,
          n.published,
          n.status,
          trades.join(' + '),
          typeof site === 'string'
            ? site
            : site[0] +
              ' ' +
              site[1] +
              (site[0] === 'Ottawa' ? ' (city proxy)' : ' (~' + Math.round(distance(site)) + ' km)'),
        ].join(' · '),
      )
      .map((s) => '- ' + s)
      .join('\n') || 'None.'
  )
}

async function run() {
  const { values } = parseArgs({
    options: {
      file: { type: 'string' },
      history: { type: 'string' },
      new: { type: 'string' },
      write: { type: 'boolean' },
    },
  })
  const offline = values.file !== undefined
  if ((offline && values.write) || (!offline && (values.history || values.new)))
    throw Error('Use --file for offline inputs. Only a live audit can use --write.')
  const now = new Date().toISOString()
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(now))
  const start = (days: number) =>
    new Date(Date.parse(day) - (days - 1) * 86400000).toISOString().slice(0, 10)
  const meta = offline ? null : await catalogue()
  const details: string[] = []
  async function read(kind: 'open' | 'history' | 'new') {
    const file = kind === 'open' ? values.file : values[kind]
    const source = meta?.resolve(kind)
    if (!file && !source) return null
    const info = stats()
    const list: Notice[] = []
    const first = new Map<string, string>()
    const firstId = new Map<string, string>()
    for await (const n of feed(file ?? source!.url, info, offline)) {
      if (n.published > day) continue
      if (kind === 'history') {
        for (const [map, id] of [
          [first, key(n)],
          [firstId, n.id],
        ] as const) {
          if ((map.get(id) ?? '9999') > n.published) map.set(id, n.published)
        }
        if (n.published < start(90)) continue
      }
      list.push(n)
    }
    details.push(
      '- ' +
        (source ? '[' + source.name + '](' + source.url + ')' : 'Offline ' + kind) +
        ' — ' +
        info.received +
        ' rows, ' +
        info.headers.length +
        ' columns, ' +
        info.rejected +
        ' invalid identity/title/publication rows. ' +
        (source
          ? 'Catalogue ' +
            (source.last_modified ?? 'unknown') +
            ', HTTP Last-Modified ' +
            info.modified +
            '. '
          : '') +
        'SHA-256 ' +
        info.hash,
    )
    const rows = unique(list)
    if (kind === 'history') {
      for (const n of rows) n.published = [first.get(key(n))!, firstId.get(n.id)!].sort()[0]
    }
    return rows
  }
  const open = (await read('open'))!
  const recent = await read('new')
  const history = await read('history')
  const live = (rows: Notice[]) => classify(rows.filter((n) => eligible(n, now)))
  const primary = live(open)
  const combined = unique([...open, ...(recent ?? [])])
  const all = live(combined)
  const extra = all.filter((r) => !primary.some((p) => key(p.n) === key(r.n)))
  const samples = await examples(
    open,
    recent ?? [],
    offline,
    all.filter((r) => typeof r.site !== 'string').map((r) => r.n.id),
  )
  const output = [
    '# Ottawa contractor supply audit',
    (offline
      ? '**OFFLINE · local inputs only. No official links checked.**'
      : '**Live CanadaBuys check**') +
      ' · ' +
      now +
      ' · Ottawa date ' +
      day +
      '. Federal data only. See [sources and field mapping](sources.md) and [query and field review](method.md).',
    '**' +
      counts(all)[3] +
      ' confirmed open within 75 km, ' +
      counts(all)[2] +
      ' in Ottawa.** These are screened work sites. Eligibility and actual award volume are unknown.',
    'Reproduce from the project root with `npm ci --ignore-scripts` then `npm run audit`. Add `-- --write` to replace this report from live data.',
    '## Open tender notices',
    open.length +
      ' distinct records after identity checks. ' +
      open.filter((n) => !n.closingUTC).length +
      ' ambiguous deadlines and ' +
      open.filter((n) => n.closingUTC && n.closingUTC <= now).length +
      ' elapsed deadlines excluded. Open status and a future deadline are both required.',
    table(primary),
    '## Open plus same-day New notices',
    recent ? table(all) : 'Unknown. New file unavailable.',
    recent ? 'New matches absent from Open\n\n' + evidence(extra) : '',
    '### Screened candidates by work location',
    evidence(all),
    'The 75 km circle spans Ontario and Québec. We use approximate locality points and straight-line distance from the Ottawa city point, never buyer addresses. Region-only, uncertain and foreign rows do not enter geographic totals. One tender may appear in two trades. The union counts it once.',
    '## New unique postings by publication date',
    'Inclusive Ottawa calendar dates through the check, including today. The all-notices archive is supplemented by Open and New for publication lag. Expired and cancelled postings count as historical demand only. No history rows enter the live counts.',
  ]
  if (history) {
    const past = classify(unique([...history, ...combined]).filter((n) => n.published >= start(90)))
    for (const size of [30, 90]) {
      output.push(
        '### ' + size + ' days · ' + start(size) + ' through ' + day,
        table(past.filter((r) => r.n.published >= start(size))),
      )
    }
    output.push(
      '### Historical reconciliation by reference, first publication, status, scope and approximate site',
      evidence(past.sort((a, b) => a.n.published.localeCompare(b.n.published))),
    )
  } else output.push('30 and 90 days unknown. History file unavailable.')
  if (!offline)
    output.push(
      '## Pilot decision from the December 30, 2026 field review',
      'Test commercial cleaning with a small Ottawa group. No local trade had a verified open match. Both local postings in 90 days were cleaning jobs published November 10, and both expired. The last 30 days added none. Toronto is outside the radius. Nationally, Dundurn accounts for the sole snow match and one landscaping match. It requires operated equipment and broader work. There is no dedicated live snow contract in this screen.',
      'Before charging for coverage, measure a full seasonal cycle, local eligibility, site-visit cutoffs and non-federal supply. Investigate [City of Ottawa procurement via MERX](https://ottawa.ca/en/business/procurement/bidding-opportunities) next, subject to access and reuse permission. No municipal data is counted.',
    )
  output.push(
    '## Notice review · closing times in fixed UTC−05:00',
    'Review notes refer to the 2026-12-30 sample. ' +
      (offline
        ? 'Unverified offline.'
        : samples.length + ' original pages checked against solicitation and closing date.'),
    [
      '| Official notice and solicitation | Buyer | Close | Trade | Decision basis |',
      '|---|---|---|---|---|',
      ...samples,
    ].join('\n'),
    '## Evidence',
    details.join('\n'),
    meta
      ? '[Dictionary](' + meta.dictionary.url + ') validated at retrieval.'
      : 'Local CSV with the same required headers.',
    'Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).',
  )
  const report = output.filter(Boolean).join('\n\n') + '\n'
  if (values.write) await writeFile('docs/supply-audit.md', report)
  else process.stdout.write(report)
}
run().catch((err: unknown) => {
  const e = err as { code?: string; message?: string }
  console.error(
    'BLOCKED:',
    e.code ||
      (e.message?.startsWith('Official')
        ? e.message
        : 'Check input, metadata, required headers and connectivity.'),
  )
  process.exitCode = 1
})
