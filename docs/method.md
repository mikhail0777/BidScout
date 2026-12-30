# Reproduce the Stage 01 audit

From the repository root with Node 26.13.0 and npm 11.20.0, the versions used for this review, run the following commands. The CLI runs TypeScript using [Node's native support](https://nodejs.org/api/typescript.html). No database, keys, account or scheduled service is required.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run typecheck
npm.cmd test
npm.cmd run audit
npm.cmd run audit -- --write
```

The first audit prints Markdown. The second refreshes [supply-audit.md](supply-audit.md) after successful input and link checks. They fetch the same resources, so choose one to avoid redundant downloads. The Complete CSV alone was about 197 MB. The execution timestamp is the cutoff. Live results will change. The embedded December 30 field review and hand-selected examples are dated analyst notes. Refresh them manually for a new decision.

For a private, offline operator run, supply local copies of the official files. No network requests occur. Omit either optional file to mark the corresponding measure unknown. Offline input cannot overwrite the live report.

```powershell
npm.cmd run audit -- --file .audit/open.csv --new .audit/new.csv --history .audit/complete.csv
```

## Counting rules

1. Use the Ottawa calendar day of execution. Ignore future publications. Count an Open row only if the English status is Open (or French Ouvert when English is blank) and its documented fixed-offset closing instant is strictly later than the check. Report Open alone first. Then union with eligible New rows and deduplicate. The New file supplied the Charlottetown laboratory absent from Open on December 30. No historical row can supply a live opportunity.
2. For historical demand, include today and the preceding 29 or 89 calendar dates. Count first publication across Complete, supplementing recent records from Open and New. Include expired and cancelled solicitations because they were posted. Excluding the cancelled Borden solicitation removes one Ontario snow posting from the 90-day total. Awarded work, re-publications and amendment dates do not measure new supply.
3. Merge translations and revisions sharing a reference number, prefer the latest amendment date then numeric-aware revision, and preserve the earliest publication. Across references require the same buyer, solicitation and normalized title. Fold case and accents, collapse punctuation, strip numbered amendment markers and letter revisions of procurement codes. Preserve numbered lots. Missing buyer or solicitation falls back to the reference. Unrelated phases can share a WS number. For example, Woodstock snow project WS5715391550 first appeared June 10 and the roadway project WS5809914474 first appeared August 27. Their October reissues add zero. Changed titles or identifiers can still split reissues. This is a conservative estimate.
4. Apply the exact [trade expressions and locality table](../worker/scope.ts) to both languages. Accept SRV or CNST, excluding information, advance, qualification, expression-of-interest, rental, laundry and supply-arrangement screens. Goods-only machines do not qualify. An actual standing offer for performed work can qualify. Buying machines and qualifying to bid later are excluded. No estimate of guaranteed volume.
5. Snow covers snow clearing, plowing, removal, ice control, salting and winter maintenance. Landscaping covers lawns, mowing, landscaping and grounds upkeep. Cleaning covers commercial premises, janitorial, housekeeping and custodial work. Use titles as the primary evidence. For operated equipment also check the scope for snow and landscaping. For exterior maintenance require grounds language in the scope, and for generic cleaning and maintenance require janitorial work. Codes support manual review, never automatically identify a service. This deliberately omits forestry and brush clearance, highway reconstruction, equipment-only supply, garment care and incidental duties. A broad text and code check during review caught the Old Québec French grounds clause and the Dundurn bundle. Other work buried in generic titles or attachments can be missed.

## Work location

Use work sites named by the title or specific scope phrases reviewed in this snapshot. Never use contact, headquarters, bid receipt or regions of opportunity. An unmatched delivery tag stays in the region-only review bucket even if it names Ontario, Canada or the National Capital Region. Missing or conflicting site evidence is uncertain. Foreign embassy work was checked against scope and separated. New places and multi-site notices need further review. The small reviewed vocabulary is not a general geocoder.

Canada counts identified Canadian sites. Ontario counts the ON subset. Ottawa requires a named Ottawa work site. The 75 km circle uses the [Natural Resources Canada Ottawa city point](https://geonames.nrcan.gc.ca/search-place-names/unique?id=FEVNT&wbdisable=true) at 45.33339, −75.58429 and includes Québec. Use Haversine distance, Earth radius 6,371 km, inclusive at 75 before rounding. Locality points in the code are coarse analyst estimates for screening. Ottawa sites use the same city point, not measured distances to buildings. No routing or postal-code geocoding was performed. All reviewed non-Ottawa domestic candidates were well outside the circle. The nearest in the historical screen was Petawawa Research Forest at roughly 159 km.

Two historical NCR rows have explicit Ottawa work sites. [Canadian Conservation Institute](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-214-99145608) names Innes Road and closed December 7. [Admiral Building](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/ws5616302123-doc5670963856) names Walkley Road and closed December 22. Both were first published November 10. Neither can be bid now. This small sample supports testing cleaning first, with no evidence yet of a steady local pipeline.
