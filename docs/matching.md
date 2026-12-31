# Stage 05 | Why this work appeared

Open [Today](http://127.0.0.1:3000/app/today) with a verified owner or manager account. Follow [local accounts](accounts.md) for startup. Sign in, save a Find work or Both profile and select Today. These results use private team information. Members, viewers and posting-only profiles can still browse Discover.

## Formula fit-1.2

[The scorer](../lib/matching.ts) takes a profile, an offer and an explicit instant. All weights total 100. Each known dimension contributes its weight times a binary fit of 1 or 0. Unknowns contribute neither points nor weight. Coverage is the known weight as a percentage. Fit is rounded 100 × earned / known, or null with zero coverage. A perfect trade and location with nothing else known earns 65 out of 65 points. The card says 100 fit, 65% coverage and Limited information.

| Dimension | Weight | Evidence used |
| --- | ---: | --- |
| Trade | 40 | A matching service phrase, existing trade inference or mapped code gives 1. A missing profile trade is unknown. A different classification gives 0 and drops out. |
| Location | 25 | Inside or on the saved radius gives 1. A mapped site outside or a foreign site gives 0 and drops out. Missing centre or unmapped site means unknown. Distances use PostGIS between approximate locality points. |
| Capacity | 15 | Reported crew size at or above an explicit minimum gives 1. Below gives 0 and a blocker. Either value missing means unknown. |
| Budget | 10 | A published non-hourly CAD amount inside the inclusive user bounds gives 1, outside gives 0. One bound suffices. Unknown price or no preference means unknown. |
| Schedule | 10 | Availability in YYYY-MM-DD format on or before a recognized ISO work start gives 1. Later gives 0. Unstructured availability or missing start means unknown. The closing date is never substituted. |

Only confirmed open future notices enter the shortlist. The query uses indexed bilingual text, existing classification and numeric service codes. A separate service vocabulary in the scorer covers the three pilot trades. Other categories use the discovery classification. The scorer screens goods-only purchases, equipment-only wording, procurement information requests, training and explicit profile exclusions. Exclusions are individual normalized words in titles and descriptions. These rules do not change public keyword browsing.

A confirmed crew shortfall, explicit lack of mandatory insurance or an expired named required certification takes priority as **Requirements not met**. Expiry is evaluated by Ottawa calendar day. Missing proof, nonmatching credentials and detected mandatory wording prompt **Check requirement**. Only explicit text patterns are recognized. Always review the original and amendments. Text in attachments is outside this stage.

Unresolved sites go to **Location needs review**. **Top picks** require known trade and location, at least 75% coverage, fit of at least 80 and no identified unresolved mandatory checks or blockers. Other eligible candidates go to **Other related results**. Within groups, sort by fit, coverage, earliest closing time and ID. Up to two positive reasons are shown in weight order. A number measures profile alignment, never eligibility or likelihood of winning.

## Persistence and privacy

The published source, work location, buyer and deadline remain separate from trade inference and self-reported claims. Each authorized Today request recomputes against published versions and replaces that organization's score snapshot transactionally. The result includes the formula, dimension values, reasons, checks and gaps. Row-level policies limit private scores and feedback to the organization's owners and managers.

Profile and credential writes invalidate team scores. Revision, missing-status, deadline and location changes invalidate affected notice scores. Reads expire at the earlier of the notice deadline and next Ottawa midnight. Reload Today to recompute. A page already open does not update in real time. Dismissal feedback is team-wide, applies to one notice revision and can be undone from the confirmation or the dismissed section. A new revision gets another review. Feedback never changes a public source record.

## Provisional developer evaluation

Run `npm.cmd test` to reproduce the final lists. [Labels and splits](../tests/relevance.ts) and [evaluation code](../tests/matching.test.ts) are separate from the scoring function. The evaluation clock is December 30, 2026 at 17:00 UTC. Three fictional Ottawa profiles use a 50 km radius and no optional claims. The label means worth reviewing, including possible leads needing a work-site check. Each denominator is the actual number returned up to ten, including location-review candidates and excluding blockers. A miss is a labelled positive absent from those results.

The six development examples are sanity checks. The 30-case validation set includes six [audited CanadaBuys examples](supply-audit.md) and 24 synthetic cases. It served as the first evaluation and became tuning data after inspection. Version 1.1 added workshop, seminar and training exclusions plus building sanitation, parking lot plowing and tree pruning vocabulary.

| Validation profile | Before | False positive | Miss | After |
| --- | ---: | --- | --- | ---: |
| Cleaning | 5/6 | C7 seminar | C5 building sanitation | 6/6 |
| Snow | 4/5 | S5 training | S4 parking lot plowing | 5/5 |
| Landscaping | 5/6 | L6 workshop | L5 tree pruning | 6/6 |

On the persisted catalogue, the Ottawa cleaner also surfaced two advance procurement notices, MX-243100840462 and MX-444158422563. Version 1.2 excluded these two preliminary notices, leaving zero. A regression test kept a genuine RFP against a supply arrangement visible while screening requests to establish one. Insurance checks now use sentence-level evidence. The validation and separate held-out counts were unchanged by these corrections.

The final 28-case holdout contains four different audited notices and 24 synthetic cases. No vocabulary changes were based on its errors.

| Held-out profile | Relevant / returned | Returned IDs in order | False positives | Misses |
| --- | ---: | --- | --- | --- |
| Commercial cleaning | 5/5 | H01, H02, H04, H08, H03 | None | H06 nightly washroom cleaning |
| Snow removal | 4/5 | H09, H10, H15, H16, H11 | H16 winter maintenance equipment lease | H14 snow hauling |
| Landscaping | 6/6 | H15, H17, H18, H20, H24, H19 | None | H21 hedge trimming |

H15 legitimately spans two trades. Audited examples use selected titles, scope facts and approximate distances from the dated audit with fixture defaults for omitted fields. They are geographic or scope negatives for Ottawa. Separate positive controls place synthetic profiles at the work localities of CN Tower, Dundurn and Cartier-Brébeuf. They move from out-of-area to related with 65% coverage. No evaluation examples are published as inventory. This small, mostly synthetic set cannot establish real-world relevance or local supply. No contractors rated it.

## Manual verification

1. Save an Ottawa commercial cleaning profile at 50 km. Confirm sparse supply is explained without expanding the radius. Compare [the local empty state](screenshots/today-cleaning.png).
2. Switch to Security with the same area. At this snapshot the Ottawa Research Centre listing demonstrates 100 fit and 65% coverage outside top picks. Expand the breakdown. Check [desktop](screenshots/today-1440.png) and [mobile](screenshots/today-390.png). Source listings can expire.
3. Dismiss a card for wrong location, reload and undo. Repeat with wrong trade or expired work. Compare a different organization. Verify the original is still searchable.
4. Edit the profile and return to Today. Use `npm.cmd run test:search` for controlled location, expiry, credential, profile and revision mutations in a disposable database. Use `npm.cmd run test:web` with the production build and isolated Auth and Mailpit services running for the browser journey.

Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).
