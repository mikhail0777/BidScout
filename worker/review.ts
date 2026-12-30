import { request, type Notice } from './canadabuys.ts'

// Paths copied from the CanadaBuys search results for each solicitation.
// Never generate a URL from a CSV reference, or request a URL embedded in CSV.
export const reviews: [string, string, string][] = [
  ['cb-89-5144298', 'Cleaning', 'Toronto CN Tower housekeeping. Only Ontario site in the live matches.'],
  [
    'cb-494-86608318',
    'Cleaning',
    'Airport janitorial. Confirm attendance by Jan 4 at 17:00 EST for mandatory Jan 6 visit at 10:00 EST.',
  ],
  ['cb-26-23007556', 'Cleaning', 'NRC building cleaning in Saskatoon.'],
  ['cb-231-38982712', 'Cleaning', 'North Vancouver laboratory and building cleaning.'],
  ['cb-716-11252793', 'Cleaning', 'Separate Delta wildlife centre and separate solicitation.'],
  [
    'mx-243101035882',
    'Cleaning',
    'Shilo base cleaning. The title locates the work despite blank delivery region.',
  ],
  [
    'cb-254-69191977',
    'Landscaping',
    'Lawn maintenance at Cartier-Brébeuf. December visit was optional.',
  ],
  [
    'cb-468-42611451',
    'Landscaping',
    'French scope specifies grounds upkeep in Old Québec. Broad exterior duties, mowing alone unconfirmed.',
  ],
  [
    'ws6003620718-doc6005470542',
    'Snow + landscaping',
    'Dundurn standing offer includes operators, snow clearing and landscaping. Bundled call-ups, no guaranteed volume.',
  ],
  [
    'cb-292-94236279',
    'Cleaning',
    'Charlottetown laboratory. Check the New feed separately for publication lag.',
  ],
  ['cb-115-17898632', 'Snow', 'Buy a ride-on blower, no clearing crew.'],
  ['cb-305-77645305', 'Cleaning', 'Protective clothing laundry and rental, no premises cleaning.'],
  ['cb-460-46147642', 'Cleaning', 'Embassy cleaning in Haiti, outside Canada.'],
  [
    'ws4737881591-doc4800315803',
    'Landscaping',
    'Halifax supply arrangement qualifies suppliers for future grass cutting.',
  ],
  ['ws5357559463-doc5367064519', 'Snow', 'North Bay deadline elapsed despite Open status.'],
]
export const official = 'https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/'
export async function examples(open: Notice[], fresh: Notice[], offline: boolean, included: string[]) {
  const output: string[] = []
  const lookup = new Map([...fresh, ...open].map((n) => [n.id.toLowerCase(), n]))
  for (const [path, trade, reason] of reviews) {
    const row = lookup.get(path)
    if (!row) continue
    const url = official + path
    if (!offline) {
      const page = await (await request(url)).text()
      const date = page.match(/class="dateclass">\s*([0-9/]+)/)?.[1]
      if (
        !page.includes(row.solicitation) ||
        !row.solicitation ||
        date !== row.closes.slice(0, 10).replaceAll('-', '/')
      )
        throw Error('Official notice mismatch for ' + path)
    }
    const label =
      (included.includes(row.id) ? 'Include' : 'Exclude') +
      (open.includes(row) ? ' · Open file' : ' · New only')
    const clean = (s: string) => s.replace(/[|[\]<>\r\n]/g, ' ')
    output.push(
      '| [' +
        clean(row.title) +
        '](' +
        url +
        ') · ' +
        clean(row.solicitation) +
        ' | ' +
        clean(row.buyer) +
        ' | ' +
        row.closes.slice(0, 16).replace('T', ' ') +
        ' | ' +
        trade +
        ' | ' +
        label +
        ' · ' +
        reason +
        ' |',
    )
  }
  return output
}
