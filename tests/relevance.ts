// Fixed before scoring. Provisional developer labels for a 50 km Ottawa service area.
// The label is a potential lead worth reviewing, including genuinely uncertain sites.
import type { Offer } from '../lib/matching.ts'
export const profiles = ['Commercial cleaning', 'Snow removal', 'Landscaping'] as const
const [clean, snow, lawn] = profiles
type Sample = {
  id: string
  title: string
  labels: string[]
  facts: Partial<Offer>
  source: 'synthetic' | 'audit'
}
function sample(
  id: string,
  title: string,
  labels: string[],
  facts: Partial<Offer> = {},
  source: Sample['source'] = 'synthetic',
): Sample {
  return { id, title, labels, facts, source }
}
export const development = [
  sample('D1', 'Janitorial services', [clean]),
  sample('D2', 'Lawn care', [lawn]),
  sample('D3', 'Snow clearing', [snow]),
  sample('D4', 'Supply of lawn mowers', [], { category: '*GD' }),
  sample('D5', 'Housekeeping', [], { km: 355 }),
  sample('D6', 'Snow removal', [], { state: 'Cancelled' }),
]
// Real entries use the dated audit titles or excerpts and approximate site distances.
// Synthetic positives, ambiguous leads and negatives never enter the application.
export const validation = [
  sample(
    'cb-89-5144298',
    'Housekeeping and Janitorial Services for the CN Tower',
    [],
    { km: 356, codes: '*76110000' },
    'audit',
  ),
  sample(
    'cb-254-69191977',
    'Lawn maintenance - Cartier-Brébeuf',
    [],
    { km: 375, codes: '*72102902' },
    'audit',
  ),
  sample(
    'WS6003620718-Doc6005470542',
    'Heavy Equipment with Operator - DND Dundurn',
    [],
    { km: 2365, body: 'Snow clearing and landscaping', trades: [snow, lawn] },
    'audit',
  ),
  sample(
    'cb-115-17898632',
    'Supply and Delivery of Ride-On Snowblower with Snow Blower Attachment',
    [],
    { category: '*GD', km: null },
    'audit',
  ),
  sample('cb-305-77645305', 'Laundry Services – Rental and Cleaning (QC)', [], { km: null }, 'audit'),
  sample(
    'WS5357559463-Doc5367064519',
    'Snow and Ice Control Services CFB North Bay',
    [],
    { km: null, state: 'Expired' },
    'audit',
  ),
  sample('C1', 'Entretien ménager des bureaux', [clean]),
  sample('C2', 'Custodial services at an Ottawa library', [clean], { km: 9 }),
  sample('C3', 'Janitorial services in Ontario', [clean], { km: null, quality: 'region only' }),
  sample('C4', 'Commercial cleaning of a clinic', [clean], {
    body: 'Liability insurance is mandatory.',
  }),
  sample('C5', 'Building sanitation', [clean], { body: 'Clean office floors and washrooms nightly.' }),
  sample('C6', 'Supply of janitorial equipment', [], { category: '*GD' }),
  sample('C7', 'Housekeeping seminar for supervisors', []),
  sample('C8', 'Overnight floor care', [clean], { codes: '76111500' }),
  sample('S1', 'Déneigement des stationnements', [snow]),
  sample('S2', 'Ice control and salting', [snow], { km: 50 }),
  sample('S3', 'Entretien hivernal', [snow], { km: null, quality: 'uncertain' }),
  sample('S4', 'Parking lot plowing', [snow]),
  sample('S5', 'Winter maintenance training', []),
  sample('S6', 'Snow removal in Toronto', [], { km: 356 }),
  sample('S7', 'Snow removal and grounds maintenance', [snow, lawn], { km: 21 }),
  sample('S8', 'Snow plowing', [], { state: 'Expired' }),
  sample('L1', 'Tonte de pelouse', [lawn]),
  sample('L2', 'Grass cutting at city parks', [lawn], { km: 38 }),
  sample('L3', 'Entretien des terrains', [lawn], { km: null, quality: 'region only' }),
  sample('L4', 'Purchase of lawn mowers', []),
  sample('L5', 'Tree pruning for public parks', [lawn]),
  sample('L6', 'Landscaping design workshop', []),
  sample('L7', 'Mowing at two sites', [lawn], { body: 'Minimum crew of 3.' }),
  sample('L8', 'Fourniture de tondeuses', [], { category: '*GD' }),
]
// Fresh holdout. No tuning on these results.
export const heldOut = [
  sample(
    'cb-494-86608318',
    'Janitorial Services for the Sept-Îles Airport',
    [],
    { km: 879, codes: '*76110000 *76111500' },
    'audit',
  ),
  sample(
    'cb-468-42611451',
    'Exterior Maintenance in Old Quebec',
    [],
    { km: 379, body: 'Entretien des terrains', trades: [lawn] },
    'audit',
  ),
  sample(
    'cb-460-46147642',
    'Cleaning Services for the Embassy of Canada to Haiti',
    [],
    { quality: 'foreign', km: null },
    'audit',
  ),
  sample(
    'cb-26-23007556',
    'Janitorial Services for Saskatoon',
    [],
    { km: 2381, codes: '*76110000' },
    'audit',
  ),
  sample('H01', 'Housekeeping for a municipal facility', [clean], { km: 25 }),
  sample('H02', 'Nettoyage de bureaux au centre-ville', [clean]),
  sample('H03', 'Commercial cleaning of schools', [clean], { quality: 'region only', km: null }),
  sample('H04', 'Facility services', [clean], { body: 'The work includes janitorial services.' }),
  sample('H05', 'Cleaning supplies for an office', [], { category: '*GD' }),
  sample('H06', 'Nightly washroom cleaning', [clean]),
  sample('H07', 'Housekeeping for a clinic', [], { state: 'Cancelled' }),
  sample('H08', 'Custodial services for a museum', [clean], { km: 50 }),
  sample('H09', 'Déneigement et déglaçage', [snow], { km: 35 }),
  sample('H10', 'Winter maintenance of municipal sidewalks', [snow]),
  sample('H11', 'Snow and ice control', [snow], { quality: 'region only', km: null }),
  sample('H12', 'Road salt delivery', [], { category: '*GD' }),
  sample('H13', 'Snow clearing', [], { km: 120 }),
  sample('H14', 'Snow hauling from a depot', [snow]),
  sample('H15', 'Salting and grounds maintenance', [snow, lawn], { km: 2 }),
  sample('H16', 'Winter maintenance equipment lease', []),
  sample('H17', 'Entretien des pelouses', [lawn]),
  sample('H18', 'Lawn maintenance at an office complex', [lawn], { km: 49 }),
  sample('H19', 'Mowing on federal land', [lawn], { quality: 'uncertain', km: null }),
  sample('H20', 'Landscaping of a courtyard', [lawn]),
  sample('H21', 'Hedge trimming', [lawn]),
  sample('H22', 'Grass cutting and grounds maintenance', [], { closes: '2026-11-10T12:00:00Z' }),
  sample('H23', 'Grounds maintenance tools', [], { category: '*GD' }),
  sample('H24', 'Tonte des espaces verts', [lawn]),
]
