# BidScout | 12 build prompts

**Progress at handover: 3 of 12 stages passed.** Start with Prompt 04 when ready. Check [BUILD_STATUS.md](../BUILD_STATUS.md) for the latest result.

Prompts 01–03 preserve the user's supplied wording. The nine remaining stage names and their order came from the user. **Prompts 04–12 are new drafts derived from the master.** Their wording and allocation of overlapping work are proposed. This document records instructions for future use. Reading or storing it does not authorize another stage.

## Standing instructions for every stage

Use the following block with one numbered prompt at a time.

```text
Read BUILD_STATUS.md, docs/BidScout_Master_Prompt.md and docs/DESIGN_SYSTEM.md. Inspect existing code, instructions and uncommitted changes. Use the master as the permanent product specification, including safety limits, evidence rules and tests. This 12-stage sequence replaces its automatic start, automatic continuation and five-stage order. Implement only the stage explicitly requested by the user. Never start a subsequent stage without its numbered message.

Preserve working features. Build working code, keep unfinished controls hidden and use isolated development services. Avoid public deployment, real charges, actual email delivery, tender submissions and real sensitive data in fixtures, logs or screenshots. Never substitute fictional supply for live opportunities. Keep fixture, sandbox, live and disabled integrations distinct. Use reversible or recoverable migrations. Validate inputs, enforce permissions on the server and test denial paths.

Run the relevant checks, fix failures and rerun. For UI work inspect screenshots at 360, 390, 768 and 1440 px, keyboard access and reduced motion. A mock proves simulated behaviour only. For live feed claims record retrieval time, row counts and three verified original links. Update BUILD_STATUS.md with PASS, PARTIAL or BLOCKED, commands and results, files changed, decisions, manual checks, limitations and dependencies. If externally blocked, complete independent tasks within this stage and record the smallest missing input. Never mark unmet acceptance criteria passed.

Commit the completed work and push to https://github.com/mikhail0777/BidScout.git. Preserve remote history and exclude secrets, data directories, downloads and generated output. Verify the remote commit. Report the result and stop.
```

## 01 Federal data and supply audit

Original prompt · PASS

```text
Implement stage 01 only. Read BUILD_STATUS.md and master sections 04, 08 and 11. The first deliverable is a reproducible answer to “What could an Ottawa contractor actually bid on today?”

Set up the minimum compatible project tooling. Build a reusable command-line CanadaBuys adapter using the master’s official dataset, Open tender notices resource and data dictionary. Inspect the actual resource metadata and headers, confirm permitted use and attribution, resolve the current download, record check time, and map fields with source examples. Add a local file option for offline development. Do not guess a CSV URL, closing time zone or notice URL.

Produce docs/supply-audit.md. Count distinct open opportunities across Canada, Ontario, Ottawa and a 75 km Ottawa radius for snow removal, landscaping and commercial cleaning. Count actual work locations only. Separate broad regions and uncertain locations. Distinguish purchasing equipment from buying services. Explain overlap between trades. Where available, use historical notices to count new unique postings over 30 and 90 days, deduplicating revisions and translations. Keep historical results out of live counts. Mark unavailable measures unknown. Record exact query definitions, date boundaries and location method.

Inspect up to ten relevant notices and five rejected near-matches. Include title, buyer, original link, closing date, trade and reason for inclusion or exclusion. Verify links against official pages. Report zero where appropriate. Assess which trade to pilot and what evidence is missing. If supply is sparse, identify the next local source to investigate. Never expand geography silently.

Pass when a documented command reproduces the audit against live data and parsing tests cover accents, quoted multiline descriptions, bilingual duplicates, missing prices and date ambiguity. If live access fails, deliver the tested importer and label the supply audit BLOCKED. Report the evidence and stop.
```

## 02 Data pipeline and source health

Original prompt · PASS

```text
Implement stage 02 only. Read the master, status and supply audit. Reuse the stage 01 adapter. Build the database and worker needed for public notices, source records, lots, versions, locations, deadlines, documents, import runs and rejected rows. Provide reversible or safely recoverable migrations, indexes and a documented local startup command.

Implement fetch → validate → stage → reconcile → publish. Lock per source, retry transient failures with limits, record checksums, quarantine malformed rows and keep the last good dataset on failure. Make anomaly thresholds configurable and document the defaults. Keep source identity separate from content version. Preserve French and English text, lots and original dates. Avoid merging similar titles without reliable identifiers. Add scheduled refresh respecting publisher limits, manual retry and source freshness indicators. Restrict manual controls to authorized operators.

Automate this sequence with a fixed clock: import A twice, amend its deadline, omit it from one snapshot, then provide a confirmed cancellation. Verify one canonical record, correct version history, no duplicate change events, no guessed cancellation and no active listing after confirmed cancellation. Also test an empty file, column rename, interrupted worker and reopening. Reconcile database counts with the audit for the same snapshot. Show the commands, status and results. Stop.
```

## 03 Search and opportunity details

Original prompt · PASS

```text
Implement stage 03 only. Read the master’s design and screen requirements and prior status. Build the reusable design system, responsive shell, public /discover and shareable /opportunities/[id] against persisted listings. Use master colours, type, spacing, keyboard support and mobile sizing. Make deadline, trade, buyer, location quality and source easy to scan. Use a working search page as the initial entry point. Defer marketing pages.

Implement full-text search including accented French, structured filters, exclusion terms, radius, date, source, value, unknowns, stable sort, pagination and URL state. Display applied filters and clear-all. On desktop show list and detail side by side. On mobile preserve scroll and filters when returning. Show source freshness and amendment history, original language, date and zone, requirement evidence where available and a prominent official link. Show no invented budgets or commute distances. Provide useful loading, empty, error, stale and closed states. Hide unfinished actions.

Pass when a visitor can search Ottawa, filter a trade, share a URL, reopen the same results and reach an official notice on phone and desktop. Test unknown-region and undated notices, browser back, expired status and sorting ties. Inspect screenshots at 360, 390, 768 and 1440px. Report any live data gaps separately from fixture tests. Stop.


and make the whole website look high level
```

## 04 Accounts and contractor profiles

Proposed draft · Next

```text
Implement Stage 04 only. Read master sections 02, 03, 08, 09 and 11 and the existing local setup. Preserve anonymous discovery and the pipeline. Implement Supabase Auth with isolated development configuration and a captured inbox. Document how the existing PostgreSQL database and authentication identities connect. Preserve existing notice IDs and data.

Build /signup, /login, /reset, /onboarding, /app/settings and /app/team. Support email verification, secure sessions, sign-out, resets and revocation. Let users find work, post work or do both. Support organizations, switching, expiring invitations and owner, manager, member and viewer permissions as defined in master section 08. Keep platform moderation privileges separate. Require the last owner to transfer ownership or close the organization before leaving.

Persist trades, specialty and excluded keywords, service areas and radius, remote work, equipment, crew, availability, insurance, certifications and expiry, preferred value, languages, alert preference and time zone. Permit skipping and unknowns. Support editing, export and deletion with ownership safeguards. Show a real filtered opportunity preview without a paywall. Leave scored matching to Stage 05.

Add generated types, validation, tenant constraints and row-level security. Test two organizations and a nonmember, direct API and database reads, mutation denial, invitation replay, revoked access, owner transfer, verification, reset and cross-session persistence. Pass when a new user can verify in the captured inbox, onboard, edit, sign out, return and see the correct organization without any cross-tenant access. Report and stop.
```

## 05 Matching and relevance evaluation

Proposed draft

```text
Implement Stage 05 only. Read master sections 03–05, 08 and 11. Connect persisted profiles to deterministic, bilingual opportunity matching. Build /app/today and a prepayment match preview. Recompute matches after relevant profile and source changes.

Use editable synonyms, structured codes and work-site geography. Distinguish services from equipment purchases. Respect explicit exclusions and closed, cancelled or out-of-area records. Keep exact keyword browsing available. Show broad regions separately for review. Distinguish known mandatory conflicts from missing evidence and never certify eligibility.

Use master weights of trade 40, location 25, capacity 15, budget 10 and schedule 10. Document each fit scale. Omit unknown dimensions from the denominator, display evidence coverage separately and version the formula. Show the strongest reasons and gaps. Top picks require known trade and location, coverage of at least 75%, fit of at least 80 and no unresolved mandatory checks. Link counts to exact result sets. Explain empty results and offer one explicit filter change.

Test a labelled bilingual evaluation set, including the 50 km Ottawa cleaner, a region-only notice, Toronto exclusion, French snow clearing, equipment negatives and incomplete evidence. Verify that exact trade and location alone give 100 fit with 65% coverage and no top pick. Report ranking quality, errors, sample sizes and live supply separately. Pass when scores and reasons are reproducible, isolated per organization and immediately updated on edits. Stop.
```

## 06 Saved bids and alerts

Proposed draft

```text
Implement Stage 06 only. Read master sections 03, 04, 08, 09 and 11. Add persistent saved opportunities, saved searches, dismiss with reason, undo and incorrect-information reports. Build /app/bids as accessible board and list views with the master stages, owners, private notes, tasks, deadlines, reminders, calendar export and formula-safe CSV. Only the user can confirm actual submission and enter its date and reference. Keep buyer status independent.

Build /app/alerts and settings with consent records, digest preview, in-app alerts, quiet hours, local time zones, pause, unsubscribe and all master notification cadences. Use the durable Postgres queue and transactional outbox. Deduplicate by recipient, opportunity, version and event type. Recheck permission, membership, status, deadline and suppression before delivery. Capture test email locally. Update Today with saved deadlines, changes, visits and questions due.

Pass when a saved bid persists on another device, nonmembers cannot access notes, and deadline changes replace reminders exactly once. Test omission, cancellation, reopening, duplicate events, repeated workers, quiet hours, daylight saving changes, consent withdrawal and unsubscribe with queued messages. Demonstrate the captured digest and exports with synthetic private data. Stop.
```

## 07 Additional supply and private jobs

Proposed draft

```text
Implement Stage 07 only. Read master sections 01, 03, 04, 06, 08 and 11. Investigate the City of Ottawa procurement channel first given the federal audit. Maintain a source permissions register covering Ontario Tenders Portal, Ottawa, MERX, bids&tenders, schools, universities, property managers and general contractors. Record actual geography, permission, attribution, identifiers, cadence, access costs and evidence. Use verified authorized integrations, allowed imports or direct submissions. Where unavailable, show only a verified external search option with clear coverage limits. Never bypass restrictions or use invented supply.

Preserve lots, versions and provenance. Test cross-source duplicates conservatively and route uncertain merges for review. Measure net new unique 30- and 90-day local supply by trade and report unknown measures.

Implement verified posters, drafts, preview, publishing, pause, edit, renew, close and expiry. Separate public tenders, private projects, subcontract requests and hourly labour gigs in search, compensation units and response flows. Apply master field, privacy, image metadata, upload and moderation rules. Keep exact addresses and contact details private. Gate hourly gigs by jurisdiction pending review.

Provide one editable expression of interest per contractor, participant-only messaging, shortlist, reply, decline, filled state, blocking, reporting, spam throttling and moderation. No deposits, payroll, escrow or automated hiring. Test private posting and response end to end with isolated fictional users, including forbidden access, abusive content, scans, expiry and blocking. Report source activation independently from private workflow tests. Stop.
```

## 08 Bid analysis and proposal tools

Proposed draft

```text
Implement Stage 08 only. Read master sections 03, 07, 08 and 11. Use permitted source text and authorized private PDFs. Add private storage, validation, scanning, page-aware extraction, optional OCR, incomplete-coverage warnings, document versions and amendment reconciliation. Treat every source as untrusted. Keep model calls server-side with explicit private-processing disclosure, no external actions, no credentials or tools available to the model, configurable provider, validated output, timeouts, quotas, cost ceilings and privacy-scoped caching.

Display summary, deliverables, mandatory and rated criteria, visits, question deadlines, submission channel, forms, bonding, insurance and uncertainties. Each extracted fact needs a verifiable excerpt and section or page tied to a document version. Reject unsupported claims, flag conflicting dates and mark outdated analyses stale. Link originals and support manual entry. Preserve core functionality without AI.

Build editable compliance checklists, proposal revisions using approved facts, explicit missing-input markers, human review and PDF/DOCX export. Implement itemized cost calculations and target-margin pricing with separate buyer budget and contractor estimates. Never submit a bid.

Test scans, contradictions, instruction injection, fabricated evidence, missing qualifications, stale amendments, cross-tenant access, missing provider credentials and export integrity. Verify $7,000 plus $1,000 costs at 20% margin suggests $10,000 and reject margins at or above 100%. Report live provider proof separately from simulations. Stop.
```

## 09 Public website and discovery

Proposed draft

```text
Implement Stage 09 only. Read master sections 01–03, 04, 08, 10 and 11. Build the public homepage and navigation using the established design system. Keep /discover and shared notice links working. Use the master headline and supporting copy, a working trade and location search before signup, verified source and date previews or clearly labelled examples, three steps, a requirement checklist, real coverage and refresh information, pricing, posting, FAQ and sign-in routes.

Provide contact, accessibility, privacy, terms, attribution and source coverage pages. Mark legal copy for owner review. Explain official submission, cancellations, coverage gaps, data use and account requirements. Avoid affiliation claims, invented counts, unsupported promises or testimonials. Treat prices as configurable hypotheses. No live checkout. Add appropriate titles, metadata, canonical handling and indexing controls that protect private and restricted content.

Pass when a visitor can reach actual filtered opportunities from the homepage, inspect a source, understand coverage and enter the correct account or posting flow. Test unknown locations, sparse supply, expired and unavailable data, keyboard access, narrow layouts, reduced motion, links and privacy boundaries. Verify the production build locally and stop.
```

## 10 Subscriptions and entitlements

Proposed draft

```text
Implement Stage 10 only. Read master sections 03, 07–11 and the current pricing and coverage evidence. Implement configurable Free, Pro, Business and Enterprise entitlements using the master’s CAD pricing, seat and usage assumptions. Keep private posting initially free. Preserve prepayment match previews, official links and critical updates on saved items. Show usage, renewal date and cancellation effects. Define reset periods, time zones, seat rules, quota reservation and rollback on failure. Enforce permissions atomically on server APIs and workers. Do not charge twice for retries or cached analyses.

Build /app/billing, Stripe test-mode checkout and customer portal. Verify signed webhooks, persist event IDs and handle retries, duplicates, out-of-order events, trial, active, past-due, cancellation, upgrades, downgrades and seat changes. A success redirect cannot grant access. Retain saved history on downgrade. Keep paid activation disabled until the owner approves pricing and supply quality. No live credentials or charges.

Pass when an isolated test subscription changes access through verified events, duplicate and reordered webhooks are safe, concurrent requests cannot exceed quota, failed jobs restore usage correctly, unauthorized members are denied and downgrade retains prior work. Provide actual test-mode evidence separately from simulated provider tests. Stop.
```

## 11 Administration and operations

Proposed draft

```text
Implement Stage 11 only. Read master sections 04, 06, 08–11. Build a protected /admin area with separate platform privileges and auditable actions. Show actual source freshness, run counts, failures, quarantine reasons, possible duplicates, mapping overrides, controlled retries, moderation, suspensions, job failures, usage and costs. Support safe review of incorrect-information reports. Do not expose private documents, personal contacts or messages through dashboards, logs or analytics.

Instrument the master’s product events, distinguishing official clicks from confirmed outcomes. Provide structured redacted monitoring, alerting to an isolated sink, rate limits, retention rules, queue health, backup and restore instructions, source outage procedures and a support playbook. Review public and private exposure, membership checks, origin validation, file isolation and safe outbound destinations.

Pass when a non-admin is denied via UI and direct requests, an authorized operator can inspect a failed import and safely retry it, a stale source is visible to users, moderation changes are audited and a backup restores into a fresh isolated environment with verified counts. Document observed recovery results, dependencies and limitations. Stop.
```

## 12 Release verification and handover

Proposed draft

```text
Implement Stage 12 only. Read the full master, design system, all prior stage evidence and outstanding issues. Rebuild from a clean checkout with locked dependencies and isolated services. Run migrations, generated-type checks, lint, typecheck, unit, integration and Playwright tests, production build, backup restore and all master section 11 scenarios. Inspect mobile, tablet and desktop layouts, keyboard, reduced motion, contrast and loading, empty, error, stale and offline states.

Verify public onboarding, private posting and responses, tenant isolation and revocation, import replay and outage recovery, matching quality, saved bids, deadline changes, suppression, uploads, grounded analysis, exports, quota concurrency, test billing and administration. Benchmark warm indexed search on 10,000 labelled synthetic records, report p95 and environment, and address the 500 ms target. Recheck actual live supply, permissions, attribution and three original links per live feed claim.

Deliver CI, environment example without secrets, local setup, service ownership and credentials checklist, deployment and rollback instructions, DNS and email setup, webhook configuration, scheduling, costs, source and dependency licences, retention and deletion policy, support, monitoring, screenshots and a final feature-by-feature evidence matrix. Separate live, sandbox, fixture-only, blocked and disabled integrations. Include exact commands, URLs, unresolved risks and launch prerequisites.

Pass only with evidence for all required criteria. Keep public deployment, actual delivery, real charges and submissions disabled. Commit and push the handover, verify the remote revision and stop for the owner’s release decision.
```
