# CanadaBuys source register

Checked 2026-12-30. See [the report](supply-audit.md) for the UTC check time, HTTP modification times, row counts and SHA-256 digests. Only federal tender data was imported. The public site also lists other governments.

## Discovery and permitted use

The [dataset](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2) is published by Public Services and Procurement Canada. The [catalogue API](https://open.canada.ca/data/api/3/action/package_show?id=6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2) returned the Open Government Licence – Canada. The adapter resolves resource IDs on each live run, checks format and origin and refuses redirects. It does not search the web for a replacement if metadata changes.

| Resource | Resolved download on December 30 |
|---|---|
| [Open tender notices](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/5870de7c-86fe-4d05-8d73-cd412e12fdeb) | [Open CSV](https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv) |
| [CanadaBuys data dictionary](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/f034c950-a514-4dde-95c6-f9b8e6811c57) | [XML](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/achatscanada-canadabuys-dd.xml) |
| [New tender notices](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/05b804dd-11ec-4271-8d69-d6044e1a5481) | [New CSV](https://canadabuys.canada.ca/opendata/pub/newTenderNotice-nouvelAvisAppelOffres.csv) |
| [All tender notices since August 8, 2022](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/5f1d6ffe-c038-407e-afbf-94b920286b40) | [Complete CSV](https://canadabuys.canada.ca/opendata/pub/tenderNoticeComplete-avisAppelOffresComplet.csv) |

[Publisher documentation](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/soutien-support-eng.html) schedules Open and Complete daily between 07:00 and 08:30, and New every two hours from 06:15 through 22:15, fixed UTC−05:00. Upstream synchronization can lag. Treat these as scheduled windows. The HTTP timestamps in the audit are actual observations. The fiscal 2026–27 file carried a catalogue validation failure and contained only expired and cancelled notices during inspection. The report uses Complete instead. Awards are excluded.

**Attribution**

Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

The licence permits lawful reuse including commercial analysis, adaptation and redistribution with acknowledgement. No separate attribution statement was found in the catalogue description. It excludes personal information, third-party rights and official marks, among other exceptions. Do not imply endorsement. A link does not license downstream bid documents or third-party platforms. The audit stores no raw CSV, contacts or documents.

## Field mapping

All three CSVs had 67 headers, a UTF-8 BOM and bilingual columns. The [adapter](../worker/canadabuys.ts) lists every required header in `fields` and reads by name. A missing mapped header or duplicate column fails the run. Extra fields are ignored. The streaming parser preserves quoted line breaks, trims outer whitespace and keeps identifiers as strings. No contact or address columns are mapped.

Examples use [Cartier-Brébeuf](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-254-69191977) unless identified otherwise. Paired suffixes mean separate columns.

| Source field | Meaning and observed example |
|---|---|
| referenceNumber-numeroReference | Source ID `cb-254-69191977` |
| solicitationNumber-numeroSollicitation | Buyer reference `5P300-26-0204/A` |
| amendmentNumber-numeroModification, amendmentDate-dateModification | Revision `001`, amended 2026-12-14 |
| publicationDate-datePublication | Publication day 2026-12-11. No time inferred |
| tenderClosingDate-appelOffresDateCloture | Raw `2027-01-14T14:00:00` becomes `2027-01-14T19:00:00.000Z` |
| title-titre-eng / -fra | Lawn maintenance - Cartier-Brébeuf and the source spelling “Entretrien des Pelouses Cartier-Brébeuf” |
| tenderDescription-descriptionAppelOffres-eng / -fra | Bilingual scope names the national historic site. Use internally for service and site evidence |
| contractingEntityName-nomEntitContractante-eng / -fra | Parks Canada Agency (PC). Contracting buyer may differ from end user |
| regionsOfDelivery-regionsLivraison-eng / -fra | Canada and Québec on separate starred lines. The actual site comes from the scope |
| tenderStatus-appelOffresStatut-eng / -fra | Open / Ouvert |
| procurementCategory-categorieApprovisionnement, noticeType-avisType-eng / -fra | `*SRV`, Request for Proposal |
| unspsc, gsin-nibs | `*72102902`, blank GSIN. Multi-code fields retained as supplied |
| noticeURL-URLavis-eng / -fra | Empty here. Other rows link to external systems, e.g. Halifax grass cutting points to SAP Ariba |
| attachment-piecesJointes-eng / -fra | Raw attachment list, including `5p300-26-0204a---eng2.pdf`. No download |
| Price and currency | No structured budget or currency headers in these files. Both mapped to null, undisclosed |

The dictionary defines a fixed UTC−05:00 even in summer. The adapter accepts valid ISO days plus T and HH:mm or HH:mm:ss. Invalid, date-only or unexpected zone formats retain the raw string with a null instant. Only full instants enter the open counts.

The [official search](https://canadabuys.canada.ca/en/tender-opportunities) returned the notice links for the reviewed solicitation numbers. [Review paths](../worker/review.ts) are copied from those results. Each live run visits the listed pages still represented in the feeds and checks HTTP success, solicitation and displayed calendar closing date. It does not construct a path from a source ID. Check amendments, visits, exact deadlines and submission instructions directly before acting.
