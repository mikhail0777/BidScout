# Stage 03 | Public discovery

## Run locally

Use Windows x64 with Node 26 and Chrome. From the project root on an initial setup run the following commands. The [database guide](pipeline.md) explains the private local cluster. If the database is already populated, the due check skips an early fetch.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run db:start
npm.cmd run worker -- tick
npm.cmd run build
npm.cmd run start
```

Visit [Discover](http://127.0.0.1:3000/discover). The root redirects here. Use `npm.cmd run dev` instead of the build and start pair when developing. Keep one server on port 3000. Stop with Ctrl+C in the hosting terminal. The app listens on loopback only. A copied URL requires access to the same application and database. No public deployment was made.

## Verify the visitor flow

1. Open [Ottawa security work](http://127.0.0.1:3000/discover?place=Ottawa&trade=Security), or enter Ottawa in Location, submit and select Security. On a phone use Filters and Apply filters. Share the search, reopen the copied link and compare the ordered results.
2. Open Security Guard Services for Ottawa Research Centre, switch between French and English and inspect the evidence, history and document tabs. Check the [CanadaBuys original](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-93-52772025) for solicitation 2027-01367. The source controls the terms and submission process. BidScout submits nothing.
3. Use the detail share button for a canonical /opportunities/[id] URL. Desktop selection stays beside the list. On mobile, use browser Back or Back to results after scrolling. Then remove a chip or clear all.
4. Compare [accented French](http://127.0.0.1:3000/discover?q=entretien+m%C3%A9nager) with the unaccented spelling. Check the [75 km Ottawa circle](http://127.0.0.1:3000/discover?place=Ottawa&radius=75), [region-only notices](http://127.0.0.1:3000/discover?quality=Region+only), and [closed notices](http://127.0.0.1:3000/discover?status=Closed). The snapshot is time-sensitive. A listing may expire between visits.
5. Keyboard users can tab to search, filters, result links and detail sections. Enter on a desktop result moves focus to the preview. Escape closes dialogs. The mobile source control opens the same source information as desktop.

## What search means

- The application connects as `bid_reader` using local SCRAM authentication and a read-only repeatable-read transaction. [Migration 003](../migrations/003_discovery.sql) exposes restricted views and updates a GIN-indexed tsvector on insert and content change. No web control can run an import. Raw snapshots, contact columns and offline records are excluded.
- Keywords are ANDed after accent removal and case folding. Exact tokens in bilingual titles, IDs and solicitations carry the greatest weight, followed by buyers, locations, trades and classification codes, then description text. Exclusions reject a match on any supplied word, up to 20. No fuzzy spelling or AI classification. With equal text rank, relevance favors approximate sites and specific trades, then newest publication. UUID breaks sorting ties. Multiple trade choices are alternatives. Filters across categories combine.
- Location can match a named work locality, province or a reported delivery region. The listing identifies region-only matches. The radius uses PostGIS geography and the mapped locality as centre. The default centre for radius and distance sort is Ottawa. Only mapped sites can qualify inside a radius. Values are approximate straight-line distances. No routes or travel times are estimated.
- Open requires a future closing instant, confirmed presence and open source status. Closing dates use America/Toronto and inclusive calendar boundaries. A relative closing window runs from now. Source publication dates retain their original day. Unknown times, unconfirmed sightings and ended notices have separate status choices. Undisclosed CAD budgets can be explicitly included, excluded or isolated.
- The original pilot trade rules are retained. Security uses title evidence for security guard, access control or intrusion alarm services. Construction, goods and other services are broad procurement categories. This is a coarse discovery filter. The requirement tab extracts candidate passages from notice text. Mandatory, optional, rated and submission evidence can be incomplete or ambiguous. Check source documents and amendments. History starts with the first local observation.
- Direct official links use the previously verified sample paths, five additional paths checked through CanadaBuys solicitation search, or approved procurement URLs provided by the publisher. With no verified direct URL the interface labels the official search fallback and shows the reference. Document links are source metadata. File contents were not analyzed.

## Evidence from December 30, 2026

The persisted Open and New snapshot was last checked at 18:21:15 UTC. The active view contained 902 notices across all trades. There were 32 approximate sites, 752 region-only rows and no structured price values. Five approximate sites were within the Ottawa circle, including two security listings. The three pilot trades had zero mapped matches in that circle. A keyword match for Ottawa alone is not proof of a local work site.

The [Ottawa security notice](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-93-52772025), [alarm maintenance](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-661-47864322) and [airport operations](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/ws5703372389-doc5965667788) were checked against the official pages. Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

| Check | Outcome |
|---|---|
| `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run typecheck` | PASS |
| `npm.cmd test` and `npm.cmd run test:db` | PASS, 10 adapter and 10 pipeline results |
| `npm.cmd run test:web` | PASS, 6 Chrome scenarios on persisted listings. Official popup verified on phone-sized and desktop viewports. Axe WCAG A/AA checks on the tested views. Browser Back preserved scroll and filters |
| `npm.cmd run test:search` | PASS, 6 results in a disposable database. Synthetic undated, expired, region-only, uncertain, price, exclusion, distance, permission and sorting scenarios |
| Warm 10,000-row synthetic run | 41.3 ms p95 over 20 timed searches after warm-up on local Windows x64, Node 26.13, PostgreSQL 17.12, PostGIS 3.7. Includes search and first detail retrieval. Excludes browser rendering and internet latency |

The browser suite expects the December 30 reference listings, installed Chrome and internet for the official pages. Its results are not a physical-device test or a full accessibility certification. Use a current source example when those listings expire. The separate database suite fabricates no live opportunities.

## Reviewed screens

[360 px](screenshots/discover-360.png) · [390 px](screenshots/discover-390.png) · [768 px](screenshots/discover-768.png) · [1440 px](screenshots/discover-1440.png) · [Phone detail](screenshots/detail-390.png)
