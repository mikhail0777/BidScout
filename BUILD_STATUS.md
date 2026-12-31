# BidScout build status

## Current state | Stage 08 PASS | 2026-12-30

Master intake complete. Read the entire [permanent product specification](docs/BidScout_Master_Prompt.md), especially sections 04, 08 and 11. The supplied Downloads/BidScout_Master.md was copied byte for byte. Both SHA-256 values were F0E94519F6D6D151D5A08F93E7E5A07A417EF0829D276F6380FE0C46C84128B5. Preserve the original unchanged.

The [supply audit](docs/supply-audit.md), [local pipeline](docs/pipeline.md) and [public discovery interface](docs/discovery.md) are complete. [Local accounts and contractor profiles](docs/accounts.md) are complete. [Today and the matching evaluation](docs/matching.md) are complete. [Saved bids and opt-in local alerts](docs/bids.md) are complete. [The local source review](docs/local-sources.md) and [private jobs and partner imports](docs/jobs.md) are complete. [Tender checklists and proposal tools](docs/preparation.md) are complete locally. The five-contractor review is outstanding. Wait for a numbered instruction before Stage 09.

The [project summary](README.md) covers the first three stages, committed together in `b31aace`. Use the [account handover](HANDOVER.md) and the [owner’s 12 build prompts](docs/BidScout_12_Build_Prompts.md). They supersede the draft prompt pack in `58d9ebe`. The [original attachment](docs/BidScout_12_Build_Prompts.txt) ends mid-sentence in the optional recovery note. All 12 stage blocks are complete.

## Account handover | 2026-12-30

- The setup message was already applied. The owner’s decision after 01 recommends early 07A research for sparse supply. The audit found no confirmed pilot work within 75 km of Ottawa. Stages 02 and 03 were subsequently requested and passed. The full Stage 07 instruction subsequently authorized A, B and C.
- After 06, record actual feedback from five contractors separately from AI evaluations. No outreach is authorized by this handover.
- At 20:50 UTC, `npm.cmd run worker -- status` showed 897 active notices and a fresh source last checked at 18:21 UTC. The earlier 902 count was time-specific. Local `GET /discover` returned HTTP 200. No fresh import or product stage was run for this handover.
- Reference checks use SHA-256 for the original prompt file and master, plus verbatim comparison of the setup, all numbered blocks and both decision notes. The [handover](HANDOVER.md) records the hashes, startup commands, access requirements and next step.

## Instructions for future sessions

- Commit completed project work and push it to `origin` at [mikhail0777/BidScout](https://github.com/mikhail0777/BidScout.git). The initial `main` commit captures Stages 01–03 together because the workspace had no earlier Git history. Verify the pushed commit and preserve existing remote work. Keep local database files, secrets, downloaded feeds, dependencies and build output out of Git.

- For Steps 03–12, read [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) alongside the unchanged master as a mandatory visual specification. The master and 20 video examples are documented. Separate written premium requirements have not yet been located. Wait for the user's numbered instructions.

- Follow the 12 stages below in order. This supersedes the master's immediate start, automatic continuation and five-stage order. Preserve its product requirements, safety limits, evidence rules and tests. Apply the narrower scope of each numbered message. Never begin a stage without its numbered message. Stop after each stage.
- Inspect instructions, existing work and tooling before changes. Preserve existing work. Use isolated development services. No public deployment, real charges, actual email delivery or tender submissions. Keep real sensitive data out of fixtures, logs and screenshots.
- Implement working code within each authorized stage. Use real integrations where required. Avoid placeholder features and nonfunctional controls. A mocked test proves only simulated behaviour.
- Run relevant checks. Fix failures and rerun. Update this file after each stage with the current state, decisions, constraints, changed files, commands and results, manual verification steps, observed limitations and next dependencies.
- Record PASS only when every acceptance criterion has evidence. Use PARTIAL for incomplete work or BLOCKED for external dependencies. If blocked, finish independent work within the stage, record the smallest missing input and stop. Check off only passed stages.

## Checklist

- [x] 01 Federal data and supply audit
- [x] 02 Data pipeline and source health
- [x] 03 Search and opportunity details
- [x] 04 Accounts and contractor profiles
- [x] 05 Matching and relevance evaluation
- [x] 06 Saved bids and alerts
- [x] 07 Additional supply and private jobs
- [x] 08 Bid analysis and proposal tools
- [ ] 09 Public website and discovery
- [ ] 10 Subscriptions and entitlements
- [ ] 11 Administration and operations
- [ ] 12 Release verification and handover

## Stage 08 evidence | PASS | 2026-12-30

**Implementation.** [Bid preparation guide, synthetic evaluation and screenshots](docs/preparation.md). From an existing saved bid, owners and managers can read permitted notice text, upload authorized private PDFs, verify page excerpts, reconcile amendments, review or enter facts, create team tasks, estimate costs and edit reviewed proposal revisions. Downloads require a current, manually reviewed revision. No external submission. Core features work without model access.

**Changes.** Migration 008 adds five tenant-scoped tables linked to saved bids. Added app/app/prepare, app/prepare, the bid entry point and structured account export, lib/{document-process,preparation,prepare-store,tender-model}.ts, worker/{db.ts,documents.py,requirements.txt,ocr-data.py}, tests/{tender.py,preparation.test.ts,prepare.spec.ts}, Playwright and lint coverage, guides and handover. Tested the migration on a disposable database first. Made a restricted cold backup in .audit/cold-08 before db:start and db:migrate. Auth returned HTTP 200 after restart. No source refresh, public deployment or external delivery.

**Results.** Windows x64, Node 26.13, Python 3.13, Chrome and PostgreSQL 17.12. Passed typecheck, lint, production build, test (22), test:db (10), test:search (7), test:alerts (2), test:jobs (1) and test:web (8). Total 50. Warm 10,000-record search p95 was 40.7 ms across 20 runs. Fixed the isolated process environment type and superseded the duplicate mandatory classification of a replaced site visit. Verified owner access, read and write denial from a second organization, exports, tasks, notice ingestion and axe/layout at 360, 390, 768 and 1440 px.

**Manual verification.** In Bids choose a saved item and open Checklist & draft. Compare the versioned excerpts, check the original documents, approve scope, add verified company details, save a price, review the draft and export it. The synthetic tender moved a mandatory March 4 visit to March 6 before the March 15 close. All 13 categories appeared. The safety instruction missed with OCR off was recovered on page two with real local English/French Tesseract. Example extraction took 192 ms without OCR and 395 ms with OCR. The injected instruction did not trigger a submission. No unsupported qualification entered the draft. Both exports retained [INPUT REQUIRED] and $10,000 before tax for $8,000 at 20% margin. Inspected one-page PDF via Poppler and DOCX via python-docx and Chrome docx-preview.

**Limitations.** Model transport and response tests used simulations. A live local model, live model latency and measured inference cost remain unavailable. The PostgreSQL ledger test recorded zero usage on failure and cancellation, then one successful unit after retry and replay. Compute allowances are internal caps. No charges. OCR needs optional local packages. Review scans, tables, conflicts and existing tasks manually. Windows-only document environment. Native Word pagination, dedicated malware scanning and production isolation remain unverified. No contractor interviews. Stop here pending numbered instruction 09.

## Stage 07 evidence | PASS | 2026-12-30

**Supply.** Reviewed the buyer and platform routes in [the source register](docs/local-sources.md). No additional active feed with verified commercial reuse rights was identified. Used the authorized fallback of a permission-gated CSV template, all-or-nothing validation into previews and separate moderator approval. The measured change at 03:57 UTC on December 31 was 900 federal notices before and after, zero new partner or direct records, zero active permissions. External links do not enter counts. The existing federal publication from 00:07 UTC was preserved. No new live import is claimed.

**Implementation.** Migration 007 and worker/{db,jobs}.ts, lib/{job-input,jobs,accounts}.ts, marketplace components, CSS and routes under app, navigation, Today matches, account deletion and session handling. Added the isolated Playwright configuration and job tests, pinned the installed Sharp dependency, and updated package scripts, TypeScript config, guides, screenshots and handover. Existing migrations were unchanged. The stopped database was backed up with restricted permissions under .audit/cold-07. Applied and replayed migration 007 using db:start and db:migrate.

**Checks.** Windows x64, project Node 26.13, PostgreSQL 17.12 and Chrome. Ran typecheck, lint, build, test, test:db, test:search, test:alerts, test:jobs, test:web and jobs -- coverage. Fixed a reserved SQL identifier, the download link, browser context creation for axe, a test teardown connection race and exposure of edited draft titles in existing threads. Reran affected checks. The 46 results comprise 19 unit, 10 pipeline, 7 search, 2 alerts, 1 marketplace browser lifecycle and 7 account/discovery browser scenarios. Warm search p95 was 53.2 ms over 20 runs on 10,000 synthetic records. Reviewed desktop and phone captures with layout and axe checks on the form at 360, 390, 768 and 1440 px.

**Acceptance.** Four temporary verified accounts used local Auth and Mailpit. Browser and direct requests exercised an isolated job database, private draft photos, stripped EXIF, address rejection, review, search, two respondents, edited interest, shortlisting, blocking, reports, suspension, reinstatement, re-review, closure and expiry. Cross-thread access failed through both HTTP and restricted SQL. A simulated partner agreement enabled a CSV preview and a separate approval. Duplicate screening and permission expiry were verified. No test listing was published to the persistent catalogue. See [manual checks and pictures](docs/jobs.md).

**Remaining dependencies.** The account owner must designate a moderator and secure partner or platform rights. The hourly allowlist is empty pending jurisdiction review. Photos require human review for visible details. Automated contact screening is heuristic. Exact town and trade discovery is separate from tender scoring and digests. No dedicated malware scanner, hosted verification, real contractor feedback or outreach.

## Stage 06 evidence | PASS | 2026-12-30

**Scope.** Saved searches, team bids, list and board with drag and accessible move controls, tasks, assignments, activity, Today deadlines, calendar and protected CSV. Submitted requires explicit confirmation and a date. Buyer status stays separate. Personal alerts include consent history, instant delivery, daily and Monday digests, preview, quiet hours, reminders, retries, pause and unsubscribe.

**Changes.** Added migration 006, worker/alerts.ts, lib/{bids,tracking}.ts, app/{bids,bid-controls}.tsx, bids.css, tracking and unsubscribe routes, tests/alerts.integration.ts and [the Stage 06 guide and screenshots](docs/bids.md). Updated app shell, discovery, detail, Today, workspace, account export, shared search, local role setup and migration list, CLI, package scripts, browser test, README and handover. Took a restricted cold copy before migration. Existing migration files and the local source catalogue were preserved.

**Verification.** Windows x64, Node 26.13 and Chrome. Ran db:start, db:migrate, worker -- alerts, typecheck, lint, build, test, test:db, test:search, test:alerts and test:web. Fixed ambiguous selectors on streamed pages, corrected the unsubscribe header target, added Mailpit receipt lookup and reran after fixes. All 42 tests passed across unit (16), pipeline (10), search (7), alerts (2) and browser (7). Warm 10,000-record synthetic search p95 was 88.4 ms. Chrome checked bid layout and axe at 360, 390, 768 and 1440 pixels. Verified access denial for a second team, both unsubscribe paths, sign-out persistence, board movement, manual submission, Today, CSV and calendar. Follow [the local walkthrough](docs/bids.md) to repeat.

**Delivery proof.** In an isolated test database, two searches and two identical refreshes produced one new match for the primary recipient. Mailpit captured one extension and one cancellation. Replay left three versions, one bid and zero pending reminders. A separate recipient received one daily digest. Clock tests cover Toronto DST, quiet hours, Monday scheduling, earliest mandatory visit, stale data, queued opt-out and revoked membership. Outage, lost receipt and bounce were simulated. Reviewed the rendered [message](docs/screenshots/alert-email.png), [digest](docs/screenshots/alert-digest.png) and [bid screen](docs/screenshots/bid-1440.png). The notification fixture and browser team are fictional.

**Limits.** Local Mailpit only. The foreground worker must run for ongoing delivery. Receipt recovery depends on retained messages and stable batch membership. Automatic site and question dates require explicit timestamps. Verify ambiguous times with the buyer. No hosted or physical-device test, external email, bid submission or contractor outreach. Feedback from five contractors remains pending. Stage 07 has not started.

## Stage 05 evidence | PASS | 2026-12-30

**Scope and decisions.** Deterministic fit-1.2 with weights 40/25/15/10/10 and explicit unknowns, top-pick gates and requirements checks. Owners and managers can open /app/today, inspect fit, coverage, reasons and gaps, and dismiss or restore a notice revision. Protected scores are refreshed when Today loads. Profile, qualification, notice, deadline and work-site changes invalidate stored results. Scores expire by the closing instant or next Ottawa midnight. No automatic submissions, outreach, AI ranking or fixture listings.

**Changes.** Added lib/{matching,today}.ts, app/today.tsx, app/today.css, app/feedback/route.ts, migrations/005_matching.sql, tests/{matching.test,relevance}.ts, docs/matching.md and docs/screenshots/today-*.png. Updated the workspace navigation and route, worker/db.ts migration list, package lint script, browser and search integration tests, README, HANDOVER and this tracker. Backed up the stopped local cluster with restricted permissions in .audit before migration. No historical migrations or import records changed.

**Verification.** npm.cmd run db:stop, db:start, db:migrate and repeat migration succeeded. npm.cmd run typecheck, npm.cmd run lint and npm.cmd run build passed. npm.cmd test passed 16 results, npm.cmd run test:db passed 10, npm.cmd run test:search passed 7 and npm.cmd run test:web passed 7 Chrome scenarios. The 10,000-row synthetic search p95 was 85.3 ms. Corrected a missing synthetic revision in the disposable database test. Fixed a wrapped Dismiss button and duplicate bilingual title presentation. Excluded advance notices, then narrowed a supply arrangement filter after it wrongly removed a genuine Ottawa RFP. Reran the affected checks. A 360 px official-site popup timed out on the final combined run. All six discovery scenarios passed on rerun with npm.cmd run test:web -- tests/discover.spec.ts and unchanged assertions.

**Observed.** Reviewed 360, 390, 768 and 1440 px screenshots with Axe A/AA checks. Fictional organizations used the real local catalogue and captured mail. The Ottawa cleaner had no confirmed work at 50 km. Ottawa Security demonstrated 100 fit at 65% coverage, Limited information and no top pick. Tested persisted scores, tenant denial, profile change, dismissal, reload and undo. Controlled database tests simulated expiry, location changes and amendments. See [manual steps, before/after tuning and evaluation errors](docs/matching.md).

**Limits.** Provisional developer labels only. Held-out cleaning 5/5, snow 4/5 and landscaping 6/6 among returned candidates up to ten each. One equipment lease false positive and three missed descriptions remain. Primarily synthetic cases, sparse federal coverage, approximate distances, text patterns only and no document analysis. Scores update on the next request. No hosted or physical-device verification. Stage 06 requires the owner's numbered instruction.

## Stage 04 evidence | PASS | 2026-12-30

**Scope.** Local Supabase Auth v2.201.0 with Mailpit 1.35.1, verified signup, login, reset, sign-out and one-hour sessions. Search and notice URLs survive authentication. Organization switcher, invitations, roles, editable profiles, town-based preview, private qualification notes, JSON export, closure and account deletion. See the [operator guide and manual checks](docs/accounts.md), [desktop](docs/screenshots/account-onboarding.png) and [phone](docs/screenshots/account-preview.png).

**Changes.** Migration 004 and worker/{db,local,auth}.ts, worker/install-auth.ps1, lib/accounts.ts, app/{[flow],app/[section],account,session}, workspace, layout, shared header and account CSS, Next, TypeScript and Playwright config, package scripts, tests/accounts.spec.ts, screenshots, README, handover and status. Existing migrations unchanged. Made a cold copy under .audit with restricted permissions before migration. No reimport during the stage. The previous computer's history is absent. The fresh local publication at 2026-12-31 00:07:52 UTC had 970 input rows, 969 inserted and 900 active at the status check. The separate earlier audit mismatch for cb-89-5144298 remains outside this stage.

**Verification.** Windows x64, project-local Node 26.13.0 and npm 11.20.0. Ran npm.cmd run db:stop, db:start, db:migrate and auth. Checked loopback Auth health and captured local mail. Applied and replayed migration 004. The Windows Auth build required replacing the Unix-only socket option with Go's default listener. Corrected origin handling on form POSTs, Next.js navigation lint and ambiguous browser locators. Reran after fixes.

- npm.cmd run typecheck, npm.cmd run lint and npm.cmd run build passed. npm.cmd test passed 10 adapter checks. npm.cmd run test:db passed 10 pipeline results. npm.cmd run test:search passed 6 results. Last 10,000-row synthetic benchmark p95 was 196.6 ms with concurrent build activity.
- npm.cmd run test:accounts exercised the development build. npm.cmd run test:web passed 7 Chrome scenarios against the production build, including the expanded account journey. Reviewed onboarding at 360, 390, 768 and 1440 px and ran Axe A/AA checks at those widths. Separate Chrome contexts used synthetic people, actual local Auth, Mailpit and PostgreSQL. No external mail. Ottawa commercial cleaning at 50 km completed with three essential values and zero confirmed local notices. Saved steps survived reload and sign-in. Verified posting-only mode, signup return to search, reset replay rejection and sign-in return to a notice.
- Tested private reads and writes via UI, HTTP and restricted PostgreSQL queries for two separate organizations. Covered business profiles, qualifications, invitations, notes, expired invitation via controlled database timestamp, acceptance, role downgrade, revocation, last-owner denial, explicit closure and account removal. Cleaned up synthetic identities and organizations. No claim of hosted verification.

**Limits.** Local Windows services only. Keep Mailpit private. The installer packages the manual steps used here and has not been run on a second clean computer. Save progress at explicit form submission. Private notes are UTF-8 text up to 64 KiB. Hosted storage, production cookies, external delivery and physical-device verification remain open. Posting and alert choices only record preferences. Stage 05 requires a separate instruction.

## Stage 03 evidence | PASS

**Scope and decisions.** Next.js App Router, strict TypeScript, Tailwind, locally hosted Source Sans 3, original compass and Ottawa illustration. Root redirects to /discover. A 224 px rail and side-by-side detail at desktop widths, full details on smaller screens and a mobile filter dialog with bottom navigation. Hidden future actions. Public reads use a restricted PostgreSQL role. The local server listens on 127.0.0.1:3000. No public deployment.

**Changed files.** package.json, package-lock.json, tsconfig.json, .gitignore, next.config.mjs, postcss.config.mjs, eslint.config.mjs, playwright.config.ts, migrations/003_discovery.sql, worker/{db,local,review,pipeline}.ts, lib/{database,filters,search}.ts, app/ layouts, pages, components, icon and styles, public/ottawa.svg, tests/{discover.spec,search.integration}.ts, docs/discovery.md, docs/screenshots/*.png and BUILD_STATUS.md.

**Checks and fixes.** Applied the read migration with `npm.cmd run db:migrate`. Adjusted TypeScript to 6.0.3 for framework lint compatibility. The npm dry run succeeds with peer warnings from React lint tooling under ESLint 10. Corrected initial CSS and environment type errors, checkbox feedback and immediate clear-then-sort behaviour. The accent test compares ordered notice IDs so the displayed query can retain its original spelling.

- `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build` and loopback `npm.cmd run start` passed.
- `npm.cmd test` and `npm.cmd run test:db` passed all 20 regression results. `npm.cmd run test:search` passed 6 synthetic results including unknown locations, undated and expired records, numeric prices and stable ties. Local warm 10k test p95 was 41.3 ms over 20 timed queries on the final run.
- `npm.cmd run test:web` passed 6 scenarios against persisted records, including link sharing, mobile scroll restoration and official notice navigation. Inspected screenshots at 360, 390, 768 and 1440 px. See [manual verification and screenshots](docs/discovery.md).

**Data limits.** The December 30 import held 902 active notices. No structured budgets, 32 approximate work sites and 752 region-only records. Five mapped sites within 75 km of Ottawa. Zero mapped local pilot-trade results. Security gave a live end-to-end example. Dates use Ottawa time. Fallback links use the official search when the publisher supplies no verified direct URL. Excerpts cover notice text only, history begins at ingestion and distance is approximate. Browser tests used Chrome with resized viewports. No physical-device or hosted deployment claim. Next dependency is numbered Prompt 04.

## Preparation evidence

- Changed only `BUILD_STATUS.md`. No application code, services or Git repository initialized.
- Windows blocked sandbox login with error 1385. Inspection succeeded outside the sandbox.
- `Get-Location` and `Get-ChildItem -Force` showed an empty `C:\Personal\BidFlow`. Searches for AGENTS.md and BidScout files found none in the workspace. No parent AGENTS.md was found.
- `git status --short --branch` exited 1 because the directory is outside a Git repository.
- `Get-Command git,node,npm,python,docker` found Git, Node.js, npm and Python. Docker was unavailable on PATH. No stack selected.
- Initially verified all 12 unchecked entries and recorded the missing master. Resolved during Stage 01.

## Stage 01 evidence | PASS

**Scope and decisions.** Local strict TypeScript CLI only, Node 26.13.0, npm 11.20.0, locked CSV parser and type tooling. No application, database, queues, deployment or outbound business actions. The initial workspace contained only this tracker. No Git repository was present.

**Live proof.** On 2026-12-30 at 18:05:58 UTC, Open returned 963 rows including 63 elapsed deadlines. New returned 3. Complete returned 32,370. All had 67 columns. The audit screened 9 distinct domestic opportunities in Open plus one additional cleaning job in New. Ontario had one in Toronto. Ottawa and the 75 km radius had zero. There were zero new local postings in 30 days and two expired cleaning postings in 90 days. Ten inclusions and five exclusions were checked against original notice pages. Evidence, checksums and field mappings are in the linked report and source register.

**Commands and outcomes**

- `Get-FileHash` on the supplied and saved master matched before and after development.
- `npm.cmd ci --ignore-scripts` succeeded from the lockfile. npm reported zero known vulnerabilities.
- `npm.cmd run typecheck` passed after replacing a test helper incompatible with the ES2023 target.
- `npm.cmd test` passed all 10 synthetic tests, including the offline CLI. These checks only demonstrate simulated behaviour.
- `npm.cmd run audit -- --write` passed against live data. Initial default fetch requests returned HTTP 403. The identified BidScout client using Node HTTPS succeeded. No redirect following. Repeated after formatting and clean installation.
- Read back the report and verified 10 included and 5 excluded examples, 15 official pages checked and distinct totals of 9, 10, 7 and 23 for Open, supplemented, 30-day and 90-day screens respectively.

**Changed files.** BUILD_STATUS.md, .gitignore, package.json, package-lock.json, tsconfig.json, worker/{canadabuys,scope,review,audit}.ts, tests/adapter.test.ts, docs/{BidScout_Master_Prompt,supply-audit,sources,method}.md.

**Manual verification.** Follow [the commands](docs/method.md). Compare UTC timestamps and digests before comparing totals. Open CN Tower, Sept-Îles and Dundurn from the report and compare solicitation, scope, work site and closing date. Confirm Dundurn counts once in the union. Confirm expired North Bay and equipment-only purchases stay excluded. Check both Ottawa historical links and run the local file option with a private CSV to confirm the offline label.

**Limitations and dependencies.** Federal notices only. Results are conservative, based on reviewed locality points and bilingual service patterns. Unknown places require review. Link paths and field observations are dated, and live data can change. No inference about individual eligibility, undisclosed budgets or guaranteed work. Test cleaning first, with too little local evidence to market paid coverage. Investigate City of Ottawa via MERX only in an authorized later stage after verifying reuse permissions.

## Stage 02 evidence | PASS

**Decisions.** Local PostgreSQL 17.12 and PostGIS 3.7 on 127.0.0.1:55439 since Docker, Supabase CLI and a system PostgreSQL install were absent. Windows x64 startup only. The local operator owns the private .local directory. A dedicated SCRAM login controls refreshes. No public endpoint. The worker reuses the CanadaBuys parser, separates offline records, locks by source, validates and stages before atomic publication, and retains three compressed snapshots per source resource. The database stores the next scheduled check. See [operations, default thresholds, migration recovery and evidence](docs/pipeline.md).

**Commands and results**

- `npm.cmd ci --ignore-scripts`, `npm.cmd run db:start`, `npm.cmd run db:migrate` succeeded. A preliminary startup before SQL existed reported ENOENT. Applied both transactional migrations and verified a clean stop, dependency reinstall, restart and replay.
- `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run test:db` passed. 10 adapter tests and 10 pipeline test results. The lifecycle ran with fictional records and a fixed clock on real PostgreSQL. Transient HTTP failures were simulated. No external messages or submissions.
- A twice, extended deadline, omission, confirmed cancellation and reopening yielded one A identity with created, deadline, cancelled and reopened events. No event for an omission. Missing remained pending and cancellation removed active eligibility. Empty input, renamed headers, malformed rows, excessive drop, contention, denied access, migration drift and termination before commit were tested. Recovery preserved the last publication.
- Initial live refresh at 18:17:54.692 UTC received 966 rows and inserted 965 notices. `npm.cmd run worker -- retry` at 18:21:15.701 UTC returned 965 unchanged, no duplicate events. `npm.cmd run worker -- tick` skipped before the persisted due time. `npm.cmd run worker -- status` showed fresh, zero pending and 902 active notices across all trades after restart.
- `npm.cmd run worker -- reconcile` matched all three SHA-256 digests, 112 audit cells and 15 official notice checks before and after restart. Open, supplemented, 30-day and 90-day Canada totals were 9, 10, 7 and 23. The Ottawa totals were 0, 0, 0 and 2. Historical comparisons use temporary SQL data only.

**Changed files.** .gitignore, package.json, package-lock.json, migrations/{001_notices,002_provenance}.sql, worker/{canadabuys,db,local,cli,inputs,pipeline,reconcile}.ts, worker/publish.sql, tests/pipeline.integration.ts, docs/pipeline.md and BUILD_STATUS.md. Local binaries, credentials and database files stay ignored. Master and Stage 01 audit unchanged.

**Manual verification and limitations.** Run db:start, worker status and both test suites as documented. Check no new versions after an unchanged retry, and compare the audit only for matching digests. Active counts change as closing instants pass. The public feed has no structured lot column. Numbered title labels are evidence and optional local IDs were tested separately. No live cancellation was fabricated. The daily foreground scheduler is available via `npm.cmd run worker -- schedule` and was not left running. Local database left running. No OS task, hosted Supabase, production rollout or cold restore tested. Wait for the user's numbered Prompt 03.
