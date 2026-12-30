# Ottawa contractor supply audit

**Live CanadaBuys check** · 2026-12-30T18:05:58.393Z · Ottawa date 2026-12-30. Federal data only. See [sources and field mapping](sources.md) and [query and field review](method.md).

**0 confirmed open within 75 km, 0 in Ottawa.** These are screened work sites. Eligibility and actual award volume are unknown.

Reproduce from the project root with `npm ci --ignore-scripts` then `npm run audit`. Add `-- --write` to replace this report from live data.

## Open tender notices

963 distinct records after identity checks. 0 ambiguous deadlines and 63 elapsed deadlines excluded. Open status and a future deadline are both required.

| Trade | Canada | Ontario | Ottawa | ≤75 km | Region only | Uncertain | Foreign |
|---|---:|---:|---:|---:|---:|---:|---:|
| Snow removal | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| Landscaping | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| Commercial cleaning | 6 | 1 | 0 | 0 | 0 | 0 | 1 |
| Distinct union | 9 | 1 | 0 | 0 | 0 | 0 | 1 |

## Open plus same-day New notices

| Trade | Canada | Ontario | Ottawa | ≤75 km | Region only | Uncertain | Foreign |
|---|---:|---:|---:|---:|---:|---:|---:|
| Snow removal | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| Landscaping | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| Commercial cleaning | 7 | 1 | 0 | 0 | 0 | 0 | 1 |
| Distinct union | 10 | 1 | 0 | 0 | 0 | 0 | 1 |

New matches absent from Open

- cb-292-94236279 · 2026-12-30 · Open · Commercial cleaning · Charlottetown PE (~970 km)

### Screened candidates by work location

- cb-460-46147642 · 2026-12-24 · Open · Commercial cleaning · foreign
- cb-494-86608318 · 2026-12-24 · Open · Commercial cleaning · Sept-Îles QC (~879 km)
- WS6003620718-Doc6005470542 · 2026-12-10 · Open · Snow removal + Landscaping · Dundurn SK (~2365 km)
- cb-254-69191977 · 2026-12-11 · Open · Landscaping · Québec City QC (~375 km)
- cb-89-5144298 · 2026-11-09 · Open · Commercial cleaning · Toronto ON (~356 km)
- cb-468-42611451 · 2026-12-11 · Open · Landscaping · Québec City QC (~375 km)
- cb-26-23007556 · 2026-11-25 · Open · Commercial cleaning · Saskatoon SK (~2381 km)
- cb-231-38982712 · 2026-11-23 · Open · Commercial cleaning · North Vancouver BC (~3547 km)
- cb-716-11252793 · 2026-11-23 · Open · Commercial cleaning · Delta BC (~3552 km)
- MX-243101035882 · 2026-12-23 · Open · Commercial cleaning · CFB Shilo MB (~1860 km)
- cb-292-94236279 · 2026-12-30 · Open · Commercial cleaning · Charlottetown PE (~970 km)

The 75 km circle spans Ontario and Québec. We use approximate locality points and straight-line distance from the Ottawa city point, never buyer addresses. Region-only, uncertain and foreign rows do not enter geographic totals. One tender may appear in two trades. The union counts it once.

## New unique postings by publication date

Inclusive Ottawa calendar dates through the check, including today. The all-notices archive is supplemented by Open and New for publication lag. Expired and cancelled postings count as historical demand only. No history rows enter the live counts.

### 30 days · 2026-12-01 through 2026-12-30

| Trade | Canada | Ontario | Ottawa | ≤75 km | Region only | Uncertain | Foreign |
|---|---:|---:|---:|---:|---:|---:|---:|
| Snow removal | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| Landscaping | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| Commercial cleaning | 3 | 0 | 0 | 0 | 0 | 0 | 1 |
| Distinct union | 7 | 0 | 0 | 0 | 0 | 0 | 1 |

### 90 days · 2026-10-02 through 2026-12-30

| Trade | Canada | Ontario | Ottawa | ≤75 km | Region only | Uncertain | Foreign |
|---|---:|---:|---:|---:|---:|---:|---:|
| Snow removal | 7 | 2 | 0 | 0 | 0 | 0 | 0 |
| Landscaping | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| Commercial cleaning | 14 | 4 | 2 | 2 | 0 | 0 | 4 |
| Distinct union | 23 | 6 | 2 | 2 | 0 | 0 | 4 |

### Historical reconciliation by reference, first publication, status, scope and approximate site

- WS5914998944-Doc5915139920 · 2026-10-02 · Expired · Commercial cleaning · St. John's NL (~1763 km)
- cb-4-54243300 · 2026-10-06 · Expired · Commercial cleaning · foreign
- cb-622-93850600 · 2026-10-07 · Expired · Snow removal · Saint-Hyacinthe QC (~207 km)
- WS5916589753-Doc5921893944 · 2026-10-07 · Cancelled · Snow removal · Borden ON (~361 km)
- cb-928-91943805 · 2026-10-08 · Expired · Commercial cleaning · foreign
- WS5790373623-Doc5918368152 · 2026-10-08 · Expired · Commercial cleaning · Valcartier QC (~360 km)
- cb-654-87110711 · 2026-10-13 · Expired · Commercial cleaning · Petawawa Research Forest ON (~159 km)
- cb-128-39660965 · 2026-10-16 · Expired · Snow removal · St. John's NL (~1763 km)
- cb-125-20151357 · 2026-10-29 · Expired · Commercial cleaning · Esquimalt BC (~3592 km)
- cb-653-41609590 · 2026-10-30 · Expired · Snow removal · Saint John NB (~745 km)
- cb-413-66935042 · 2026-11-03 · Expired · Snow removal · Sioux Lookout ON (~1329 km)
- cb-766-22260430 · 2026-11-05 · Expired · Commercial cleaning · foreign
- cb-936-66068078 · 2026-11-06 · Expired · Commercial cleaning · Jasper AB (~3155 km)
- cb-89-5144298 · 2026-11-09 · Open · Commercial cleaning · Toronto ON (~356 km)
- cb-214-99145608 · 2026-11-10 · Expired · Commercial cleaning · Ottawa ON (city proxy)
- WS5616302123-Doc5670963856 · 2026-11-10 · Expired · Commercial cleaning · Ottawa ON (city proxy)
- cb-716-11252793 · 2026-11-23 · Open · Commercial cleaning · Delta BC (~3552 km)
- cb-231-38982712 · 2026-11-23 · Open · Commercial cleaning · North Vancouver BC (~3547 km)
- cb-26-23007556 · 2026-11-25 · Open · Commercial cleaning · Saskatoon SK (~2381 km)
- cb-71-49022512 · 2026-12-04 · Expired · Snow removal · Dartmouth NS (~947 km)
- WS6003620718-Doc6005470542 · 2026-12-10 · Open · Snow removal + Landscaping · Dundurn SK (~2365 km)
- cb-254-69191977 · 2026-12-11 · Open · Landscaping · Québec City QC (~375 km)
- cb-468-42611451 · 2026-12-11 · Open · Landscaping · Québec City QC (~375 km)
- MX-243101035882 · 2026-12-23 · Open · Commercial cleaning · CFB Shilo MB (~1860 km)
- cb-460-46147642 · 2026-12-24 · Open · Commercial cleaning · foreign
- cb-494-86608318 · 2026-12-24 · Open · Commercial cleaning · Sept-Îles QC (~879 km)
- cb-292-94236279 · 2026-12-30 · Open · Commercial cleaning · Charlottetown PE (~970 km)

## Pilot decision from the December 30, 2026 field review

Test commercial cleaning with a small Ottawa group. No local trade had a verified open match. Both local postings in 90 days were cleaning jobs published November 10, and both expired. The last 30 days added none. Toronto is outside the radius. Nationally, Dundurn accounts for the sole snow match and one landscaping match. It requires operated equipment and broader work. There is no dedicated live snow contract in this screen.

Before charging for coverage, measure a full seasonal cycle, local eligibility, site-visit cutoffs and non-federal supply. Investigate [City of Ottawa procurement via MERX](https://ottawa.ca/en/business/procurement/bidding-opportunities) next, subject to access and reuse permission. No municipal data is counted.

## Notice review · closing times in fixed UTC−05:00

Review notes refer to the 2026-12-30 sample. 15 original pages checked against solicitation and closing date.

| Official notice and solicitation | Buyer | Close | Trade | Decision basis |
|---|---|---|---|---|
| [Housekeeping and Janitorial Services for the CN Tower](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-89-5144298) · CNT-2026P05 | Canada Lands Company Limited (CLC) | 2027-01-25 14:00 | Cleaning | Include · Open file · Toronto CN Tower housekeeping. Only Ontario site in the live matches. |
| [Janitorial Services for the Sept-Îles Airport](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-494-86608318) · T3200-260012 | Department of Transport (TC) | 2027-02-01 12:00 | Cleaning | Include · Open file · Airport janitorial. Confirm attendance by Jan 4 at 17:00 EST for mandatory Jan 6 visit at 10:00 EST. |
| [Janitorial Services for Saskatoon](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-26-23007556) · 26-58180 | National Research Council of Canada (NRC) | 2027-01-11 14:00 | Cleaning | Include · Open file · NRC building cleaning in Saskatoon. |
| [Janitorial services for the Pacific Environmental Science Centre, North Vancouver, BC](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-231-38982712) · 5000096387 | Department of the Environment (ECCC ) | 2027-01-05 17:10 | Cleaning | Include · Open file · North Vancouver laboratory and building cleaning. |
| [Janitorial services for the Pacific Wildlife Research Centre, Delta, BC](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-716-11252793) · 5000096388 | Department of the Environment (ECCC ) | 2027-01-06 17:00 | Cleaning | Include · Open file · Separate Delta wildlife centre and separate solicitation. |
| [Janitorial Services - CFB Shilo, Manitoba.](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/mx-243101035882) · SLSO2796_SC87700 | Defence Construction Canada - Western Region | 2027-02-10 14:00 | Cleaning | Include · Open file · Shilo base cleaning. The title locates the work despite blank delivery region. |
| [Lawn maintenance - Cartier-Brébeuf](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-254-69191977) · 5P300-26-0204/A | Parks Canada Agency (PC) | 2027-01-14 14:00 | Landscaping | Include · Open file · Lawn maintenance at Cartier-Brébeuf. December visit was optional. |
| [Exterior Maintenance in Old Quebec](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-468-42611451) · 5P300-26-0228/A | Parks Canada Agency (PC) | 2027-01-18 14:00 | Landscaping | Include · Open file · French scope specifies grounds upkeep in Old Québec. Broad exterior duties, mowing alone unconfirmed. |
| [W690D-271384 Heavy Equipment with Operator - DND Dundurn](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/ws6003620718-doc6005470542) · WS6003620718 | Department of Public Works and Government Services (PSPC) | 2027-01-08 14:00 | Snow + landscaping | Include · Open file · Dundurn standing offer includes operators, snow clearing and landscaping. Bundled call-ups, no guaranteed volume. |
| [Janitorial Services – Charlottetown Laboratory](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-292-94236279) · 2026-00453 | Canadian Food Inspection Agency (CFIA) | 2027-01-29 14:00 | Cleaning | Include · New only · Charlottetown laboratory. Check the New feed separately for publication lag. |
| [Supply and Delivery of Ride-On Snowblower with Snow Blower Attachment](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-115-17898632) · W0117-270164 | Department of National Defence (DND) | 2027-01-08 14:00 | Snow | Exclude · Open file · Buy a ride-on blower, no clearing crew. |
| [Laundry Services – Rental and Cleaning (QC)](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-305-77645305) · 2026-00137A | Canadian Food Inspection Agency (CFIA) | 2027-01-08 14:00 | Cleaning | Exclude · Open file · Protective clothing laundry and rental, no premises cleaning. |
| [Request for Offers for the provision of Cleaning Services for the Embassy of Canada to Haiti, in Port-au-Prince.](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-460-46147642) · 27-324126 | Department of Foreign Affairs, Trade and Development (GAC) | 2027-01-25 14:00 | Cleaning | Exclude · Open file · Embassy cleaning in Haiti, outside Canada. |
| [W684H-240211 - Grass Cutting Supply Arrangement - CFB Halifax](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/ws4737881591-doc4800315803) · WS4737881591 | Department of Public Works and Government Services (PSPC) | 2050-09-30 10:00 | Landscaping | Exclude · Open file · Halifax supply arrangement qualifies suppliers for future grass cutting. |
| [W6890-260085 Snow and Ice Control Services CFB North Bay](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/ws5357559463-doc5367064519) · WS5357559463 | Department of Public Works and Government Services (PSPC) | 2025-10-10 14:00 | Snow | Exclude · Open file · North Bay deadline elapsed despite Open status. |

## Evidence

- [Open tender notices](https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv) — 963 rows, 67 columns, 0 invalid identity/title/publication rows. Catalogue 2026-12-29T00:00:00, HTTP Last-Modified Wed, 30 Dec 2026 11:20:24 GMT. SHA-256 37e3a2e077fa66341d7932a5602157448073b0c9968a9a4303a6c2be7184d8f0
- [New tender notices](https://canadabuys.canada.ca/opendata/pub/newTenderNotice-nouvelAvisAppelOffres.csv) — 3 rows, 67 columns, 0 invalid identity/title/publication rows. Catalogue 2026-12-30T00:00:00, HTTP Last-Modified Wed, 30 Dec 2026 17:15:09 GMT. SHA-256 2e9afcfcc3d89223d28d5494ba166990a909feb1eba82d072b7fa427978a0a2d
- [All CanadaBuys tender notices, 2022-08-08 onwards](https://canadabuys.canada.ca/opendata/pub/tenderNoticeComplete-avisAppelOffresComplet.csv) — 32370 rows, 67 columns, 0 invalid identity/title/publication rows. Catalogue 2026-12-29T00:00:00, HTTP Last-Modified Wed, 30 Dec 2026 11:47:28 GMT. SHA-256 0439d0b3c08ede0c5bd5350298538dc141c30676466eeb9b3bb044d371e62827

[Dictionary](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/achatscanada-canadabuys-dd.xml) validated at retrieval.

Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).
