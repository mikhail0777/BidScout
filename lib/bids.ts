export const stages = ['Saved', 'Reviewing', 'Preparing', 'Submitted', 'Won', 'Lost', 'Passed']
export const kinds = ['Task', 'Mandatory site visit', 'Questions due']
export const zones = [
  'America/Toronto',
  'America/Vancouver',
  'America/Edmonton',
  'America/Regina',
  'America/Winnipeg',
  'America/Halifax',
  'America/St_Johns',
  'America/Whitehorse',
  'UTC',
]
export const cadences = ['Instant', 'Daily', 'Weekly']
export const local = 'http://127.0.0.1:3000'
export type Milestone = { label: string; at: Date | null }
export function deadlines(text: string, closes: Date | null) {
  const list: Milestone[] = [{ label: 'Closing', at: closes }]
  for (const sentence of text.split(/\n|(?<=[.!?])\s+/)) {
    const label = /\b(site visit|visite des lieux)\b/i.test(sentence)
      ? /mandatory|obligatoire/i.test(sentence)
        ? kinds[1]
        : 'Site visit'
      : /questions? (due|deadline|must be|avant)|deadline for questions|date limite.*questions/i.test(
            sentence,
          )
        ? kinds[2]
        : null
    if (!label) continue
    const times = sentence.match(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d)?(?:Z|[+-]\d\d:\d\d)/g)
    let at = null
    if (times?.length === 1)
      try {
        at = new Date(Temporal.Instant.from(times[0]).epochMilliseconds)
      } catch {}
    if (!list.some((x) => x.label === label && Number(x.at) === Number(at))) list.push({ label, at })
  }
  return list.sort((a, b) => (a.at?.getTime() ?? Infinity) - (b.at?.getTime() ?? Infinity))
}
export function stamp(date: Date | string, zone = 'America/Toronto') {
  return new Intl.DateTimeFormat('en-CA', {
    dateStyle: 'medium',
    timeStyle: 'long',
    timeZone: zone,
  }).format(new Date(date))
}
export type Timing = {
  zone: string
  cadence: string
  delivery: string
  quiet_from: string
  quiet_to: string
}
export function deliveryTime(start: Date, p: Timing, immediate = false) {
  let t = Temporal.Instant.fromEpochMilliseconds(start.getTime()).toZonedDateTimeISO(p.zone)
  if (!immediate && p.cadence !== 'Instant') {
    const weekly = p.cadence === 'Weekly'
    let next = t.add({ days: weekly ? (8 - t.dayOfWeek) % 7 : 0 }).withPlainTime(p.delivery)
    if (next.epochMilliseconds < t.epochMilliseconds) next = next.add({ days: weekly ? 7 : 1 })
    t = next
  }
  const time = t.toPlainTime().toString().slice(0, 5)
  const from = p.quiet_from.slice(0, 5),
    to = p.quiet_to.slice(0, 5)
  if (from < to ? time >= from && time < to : from > to && (time >= from || time < to))
    t = t.add({ days: time >= to ? 1 : 0 }).withPlainTime(to)
  return new Date(t.epochMilliseconds)
}
export function csv(rows: string[][]) {
  return (
    rows
      .map((row) =>
        row
          .map((value) => {
            const v = /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value
            return '"' + v.replaceAll('"', '""') + '"'
          })
          .join(','),
      )
      .join('\r\n') + '\r\n'
  )
}
export function calendar(events: { id: string; title: string; at: Date }[], now = new Date()) {
  const utc = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d+Z/, 'Z')
  const escape = (s: string) =>
    s
      .replaceAll('\\', '\\\\')
      .replace(/[\r\n]+/g, '\\n')
      .replace(/[,;]/g, '\\$&')
  const fold = (line: string) => {
    let out = '',
      bytes = 0
    for (const c of line) {
      const size = Buffer.byteLength(c)
      if (bytes + size > 75) {
        out += '\r\n '
        bytes = 1
      }
      out += c
      bytes += size
    }
    return out
  }
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BidScout//Bids//EN',
    ...events.flatMap((e) => [
      'BEGIN:VEVENT',
      'UID:' + e.id + '@bidscout.local',
      'DTSTAMP:' + utc(now),
      'DTSTART:' + utc(e.at),
      'SUMMARY:' + escape(e.title),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
