# BidScout | 12 build prompts

For an existing checkout, start with the [account handover](../HANDOVER.md) and [current status](../BUILD_STATUS.md). Setup has already been completed. Send only the requested numbered block. The two decision notes are separate from the prompts.

[Original attachment](BidScout_12_Build_Prompts.txt) · [Master](BidScout_Master_Prompt.md) · [Design system](DESIGN_SYSTEM.md)

Attach BidScout_Master_Prompt.md to the setup message below. If your tool only accepts text, paste the master under the setup message inside <reference> and </reference> tags. Keep the same repository throughout. Send one numbered block at a time. Each block is a complete instruction for that stage.

## Setup message • send once with the master

```text
Use the attached BidScout master as the product reference. This message supersedes its instructions to start immediately, continue through all milestones, and follow the five-stage execution order. Use the 12-stage sequence below instead. Preserve the master’s product requirements, safety limits, evidence rules and tests. Apply the narrower scope of each numbered message.

Save the supplied master unchanged as docs/BidScout_Master_Prompt.md. If it is already there, verify the contents. If you cannot access it, tell me before implementing. Inspect repository instructions, existing work and tooling. Create BUILD_STATUS.md with current state, decisions, constraints, and this checklist:
01 Federal data and supply audit
02 Data pipeline and source health
03 Search and opportunity details
04 Accounts and contractor profiles
05 Matching and relevance evaluation
06 Saved bids and alerts
07 Additional supply and private jobs
08 Bid analysis and proposal tools
09 Public website and discovery
10 Subscriptions and entitlements
11 Administration and operations
12 Release verification and handover

For now, only prepare these reference and tracking files. Confirm the first proof you will produce and wait for Prompt 01. Never start the next stage without its numbered message. Keep these instructions in BUILD_STATUS.md for future sessions. Preserve existing work, avoid public deployment, real charges, actual email delivery and tender submissions. Use isolated development services. No real sensitive data in fixtures, logs or screenshots.

For every stage implement working code, run relevant checks and update BUILD_STATUS.md. Record commands and results, changed files, manual verification steps, observed limitations and next dependencies. Use PASS, PARTIAL or BLOCKED. A mocked test only proves simulated behaviour. If a test fails, fix it and rerun. If blocked externally, finish independent tasks within the stage, record the smallest missing input and stop. Do not call a stage passed with unmet acceptance criteria.
```

## 01 / Prove there is work worth finding

```text
Implement stage 01 only. Read BUILD_STATUS.md and master sections 04, 08 and 11. The first deliverable is a reproducible answer to “What could an Ottawa contractor actually bid on today?”

Set up the minimum compatible project tooling. Build a reusable command-line CanadaBuys adapter using the master’s official dataset, Open tender notices resource and data dictionary. Inspect the actual resource metadata and headers, confirm permitted use and attribution, resolve the current download, record check time, and map fields with source examples. Add a local file option for offline development. Do not guess a CSV URL, closing time zone or notice URL.

Produce docs/supply-audit.md. Count distinct open opportunities across Canada, Ontario, Ottawa and a 75 km Ottawa radius for snow removal, landscaping and commercial cleaning. Count actual work locations only. Separate broad regions and uncertain locations. Distinguish purchasing equipment from buying services. Explain overlap between trades. Where available, use historical notices to count new unique postings over 30 and 90 days, deduplicating revisions and translations. Keep historical results out of live counts. Mark unavailable measures unknown. Record exact query definitions, date boundaries and location method.

Inspect up to ten relevant notices and five rejected near-matches. Include title, buyer, original link, closing date, trade and reason for inclusion or exclusion. Verify links against official pages. Report zero where appropriate. Assess which trade to pilot and what evidence is missing. If supply is sparse, identify the next local source to investigate. Never expand geography silently.

Pass when a documented command reproduces the audit against live data and parsing tests cover accents, quoted multiline descriptions, bilingual duplicates, missing prices and date ambiguity. If live access fails, deliver the tested importer and label the supply audit BLOCKED. Report the evidence and stop.
```

> Decision after 01 — Read the actual listings. If few are relevant, run the source research portion of 07 next, then return to 02. Skip the marketplace work until the account system exists. A working importer with poor local coverage is valuable information.

## 02 / Make the data trustworthy every day

```text
Implement stage 02 only. Read the master, status and supply audit. Reuse the stage 01 adapter. Build the database and worker needed for public notices, source records, lots, versions, locations, deadlines, documents, import runs and rejected rows. Provide reversible or safely recoverable migrations, indexes and a documented local startup command.

Implement fetch → validate → stage → reconcile → publish. Lock per source, retry transient failures with limits, record checksums, quarantine malformed rows and keep the last good dataset on failure. Make anomaly thresholds configurable and document the defaults. Keep source identity separate from content version. Preserve French and English text, lots and original dates. Avoid merging similar titles without reliable identifiers. Add scheduled refresh respecting publisher limits, manual retry and source freshness indicators. Restrict manual controls to authorized operators.

Automate this sequence with a fixed clock: import A twice, amend its deadline, omit it from one snapshot, then provide a confirmed cancellation. Verify one canonical record, correct version history, no duplicate change events, no guessed cancellation and no active listing after confirmed cancellation. Also test an empty file, column rename, interrupted worker and reopening. Reconcile database counts with the audit for the same snapshot. Show the commands, status and results. Stop.
```

## 03 / Make search useful on a contractor’s phone

```text
Implement stage 03 only. Read the master’s design and screen requirements and prior status. Build the reusable design system, responsive shell, public /discover and shareable /opportunities/[id] against persisted listings. Use master colours, type, spacing, keyboard support and mobile sizing. Make deadline, trade, buyer, location quality and source easy to scan. Use a working search page as the initial entry point. Defer marketing pages.

Implement full-text search including accented French, structured filters, exclusion terms, radius, date, source, value, unknowns, stable sort, pagination and URL state. Display applied filters and clear-all. On desktop show list and detail side by side. On mobile preserve scroll and filters when returning. Show source freshness and amendment history, original language, date and zone, requirement evidence where available and a prominent official link. Show no invented budgets or commute distances. Provide useful loading, empty, error, stale and closed states. Hide unfinished actions.

Pass when a visitor can search Ottawa, filter a trade, share a URL, reopen the same results and reach an official notice on phone and desktop. Test unknown-region and undated notices, browser back, expired status and sorting ties. Inspect screenshots at 360, 390, 768 and 1440px. Report any live data gaps separately from fixture tests. Stop.
```

## 04 / Build accounts and a useful business profile

```text
Implement stage 04 only. Read the master and status. Add verified email signup, sign-in, reset, sign-out, session handling, organization membership, invitations and roles. Preserve a visitor’s original opportunity or search after authentication. Use a local mail catcher. Implement enforceable row-level policies and server authorization before storing private information.

Make onboarding short. Ask first for trade, service area and radius. Show a real results preview, then offer optional specialties, exclusions, budget, crew, equipment, availability, language, qualifications, expiry and alert preferences. Allow unknowns. Save progress, support edits and separate posting from finding work. Avoid publicly exposing precise home coordinates. Build settings for team roles, data export and deletion with last-owner protection.

Pass when two independently created organizations cannot read or modify one another’s profiles, credentials, invitations or private files through UI or direct data requests. Test revoked access, expired invitations, reset links, interrupted onboarding and restored search state. Demonstrate an Ottawa cleaner can finish with just the essential fields. Stop.
```

## 05 / Earn trust in the recommendations

```text
Implement stage 05 only. Read master section 05, the audit and status. Implement the exact documented weighting, coverage and top-pick gates as a versioned pure function. Store score components and user-facing reasons. Handle zero known weight without division errors. Keep source facts, inferred trade and company claims distinct. No generative model is required for ranking.

Build /app/today with top picks, other related results, location needs review and explicit blockers. Explain why each result appeared and what needs checking. Include dismiss with undo and feedback for wrong trade, location or expired work. Invalidate scores on edits, amendments, expiry or changed location. Show relevant work even when no listing meets the top-pick threshold.

Create a labelled evaluation set across the three trades, including real permitted examples where possible. Separate training examples from held-out evaluation. Test a mower purchase, French snow clearing, Toronto-only service, regional location, missing insurance proof, expired certification, missing price and exact trade plus location alone. That last case must show 100 fit with 65% coverage and stay outside top picks. Report relevant results among the first ten per profile, with actual denominator, false positives and missed opportunities. Label developer judgements provisional. Show before/after results for any tuning. Stop.
```

## 06 / Give users a reason to return

```text
Implement stage 06 only. Read the master’s bid, alert and security requirements and current status. Add save, saved searches, /app/bids list and board, notes, assignees, tasks, activity history, calendar and safe CSV exports. Require manual confirmation for Submitted. Keep source status separate from user progress. Add upcoming site visits, questions and closings to Today.

Implement opt-in instant, daily and weekly notifications, quiet hours, reminders, digest preview and unsubscribe. Use a transactional outbox, recipient deduplication, retries and provider idempotency where available. Recheck consent, access, source freshness and deadline immediately before sending. Prioritize earlier mandatory dates. For ambiguous times show a verification warning. Deliver only to a local capture inbox.

Pass a clock-controlled test: save a tender matched by two searches, refresh twice, extend the deadline, cancel the tender, replay the worker and inspect the captured messages. Verify one new-match message, one per material update, no stale reminders and a retained history. Also test Toronto daylight saving, unsubscribe while queued, revoked membership, failed delivery and a saved item surviving sign-out. Show me the captured email and bid screen. Stop.
```

> Decision after 06 — Show the search results and a captured digest to five local contractors. Ask which listings they would pursue, which they would dismiss and what work they currently miss. Record actual responses separately from AI-generated evaluations. Prioritize poor coverage or irrelevant matches before paying for AI features.

## 07 / Expand local supply and let people post work

```text
Implement stage 07 only. Read the master sections 04 and 06 and supply audit. If I requested early source research only, complete part A and stop before B.

A. Research Ontario Tenders Portal, Ottawa’s procurement pages, MERX, bids&tenders, school boards, universities and contractor or property-manager partnerships. Trace each buyer to its actual publication platform. Record official links, overlap with other feeds, access restrictions, redistribution permissions, costs if published, refresh frequency and a sample relevant listing where available. Rank by additional unique local work, permission clarity and maintenance cost. Do not treat every buyer as an independent feed. Document uncertainty and a concrete access request for any promising restricted source.

B. Integrate the best authorized additional source through the shared pipeline. If none is available, implement a permission-based partner CSV template, validation preview and approved publishing flow, plus verified outbound search links. Report which path is actually live. Measure incremental supply after deduplication. Do not count outbound links as inventory.

C. Implement /post, /my-posts and inbox per master. Separate residential, commercial, subcontract and hourly work. Support price units, approximate area, dates, photos with metadata removed, moderation, expiry, edits, closing, private responses, shortlist, report and block. Keep hourly work feature-flagged pending owner review. Require poster verification. Never auto-publish test content.

Pass when a poster can submit a job, a moderator can approve it, matching users can find it, two respondents can reply privately and closing prevents new responses. Verify re-review after edits, hidden address and contact information, blocked messages and unauthorized thread access. Show source coverage changes and remaining dependencies. Stop.
```

## 08 / Turn a tender into a checklist and draft

```text
Implement stage 08 only. Read master section 07 and current status. Start with the most consequential facts: mandatory site visits, question deadlines, closing time, required forms, insurance, bonding and submission channel. Build secure authorized PDF upload, text by page, scan detection, optional OCR and explicit coverage warnings. Keep files private. Use a configurable server-side model with validated structured output, cost caps and no external actions. Treat all document contents as untrusted.

Each extracted requirement must open the supporting page or excerpt and identify its version. Verify quotations against extracted text. Flag conflicts and superseded facts. Allow edits, review status, tasks and manual entry if AI is unavailable. Build a cost calculator and editable draft using approved facts only. Leave unknown claims as [INPUT REQUIRED]. Export readable PDF and DOCX and inspect both. Never submit externally.

Test a synthetic tender with a mandatory visit earlier than closing, an amendment changing the date, a scanned page, an unsupported qualification and text instructing the model to ignore its rules. Show expected versus extracted fields, missed facts, unsupported claims, latency and measured cost when live access exists. Verify $8,000 cost at 20% margin produces $10,000 before tax. Confirm failed retries do not duplicate usage. Stop.
```

## 09 / Build a public website that proves the value

```text
Implement stage 09 only. Read master section 02, live coverage and status. Build the homepage, How it works, Pricing, sources and freshness, contact, FAQ, accessibility, privacy and terms pages. Reuse the product design system. Use “Find contracts your crew can take on.” Give trade and location search priority. Show an actual permitted preview with last refresh or a visibly labelled example. Preserve the search through signup. Make Post a job easy to find. Keep paid checkout unavailable until verified.

Build useful shareable trade and location pages only where data and publication rights support them. Include unique local information, accurate coverage, canonical URLs, sitemap, metadata, social preview and appropriate indexing controls. Keep thin combinations, private data and internal searches out of the index. Do not mark procurement notices as employment vacancies. Never invent clients, testimonials, savings or win rates.

Instrument search → detail → official click → signup → save → alert opt-in as independent events without collecting sensitive queries. Test a phone visitor’s path from the homepage to a saved search, attribution links, reduced motion, keyboard navigation, invalid inputs and an area with zero inventory. Provide screenshots, measured accessibility and performance checks and outstanding owner reviews. Stop.
```

## 10 / Make paid access predictable

```text
Implement stage 10 only. Read master section 09 and status. Implement a centralized server-side entitlement service, pricing table from the same configuration, usage ledger, Stripe test checkout, billing portal and webhook reconciliation. Preserve the proposed CAD Free, $39 Pro, $99 Business and $249 Enterprise tiers as adjustable experiments. Document what counts as a preview, completed proposal and occupied seat. Keep official links and deadline corrections available. Display quotas and reset dates before a user starts a metered action.

Use signed webhook verification on the raw request, idempotent processing, current subscription reconciliation, explicit grace-period behaviour and safe downgrade handling. Allow only authorized owners to manage billing. Never trust client-provided amounts or grant access from a redirect. Keep real charging disabled.

Pass when automated tests show concurrent requests cannot exceed the final quota slot, retries and failed drafts are handled fairly, duplicate and reordered events converge, cancellation preserves access through the paid period and downgrade preserves saved work. Test unauthorized billing access and one complete Stripe sandbox journey if keys exist. Clearly distinguish local simulation from Stripe-verified results. Stop.
```

## 11 / Make the service manageable by one founder

```text
Implement stage 11 only. Read master section 10 and status. Build the restricted /admin console around the questions “Did the feeds run? What changed? Are users receiving useful work? What needs intervention?” Show last success, stale sources, failed jobs, rejected rows, possible duplicates, moderation, alert delivery, AI costs and subscriptions. Add audited retry, pause, recovery and mapping review with confirmations for high-impact actions. Avoid unrestricted viewing of customer documents.

Add a pilot dashboard for unique local opportunities by trade, zero-result searches, first saves, relevant and irrelevant feedback, alert opt-ins, weekly returning organizations, confirmed active subscriptions and self-reported wins. Define every denominator and period. Separate test from production events. Keep actual revenue separate from projections. Provide source outages, email failures, unusual cost and backup alerts with a documented response procedure.

Simulate a failed feed, a stuck worker, a duplicate job and a cost ceiling breach. Show safe recovery and prove ordinary users cannot reach admin data. Write a concise daily checklist, support procedure, data retention schedule and ownership transfer inventory. Include cost assumptions and unresolved licensing questions. Stop.
```

## 12 / Verify the release and prepare handover

```text
Implement stage 12 only. Read the entire master and BUILD_STATUS.md. Create a coverage matrix linking every requirement to code, test evidence or an explicit deferred item. Reproduce the app from a clean isolated checkout using documented commands. Never reset a shared database. Verify migrations, sample configuration, health checks, worker scheduling, storage policies, backups and an isolated restore.

Run lint, typecheck, unit, integration, tenant isolation, end-to-end and production build checks. Replay the full master acceptance suite. Measure search on 10,000 clearly synthetic records with a documented workload and p95. Inspect critical pages at all four target widths. Verify a current live sample against official sources and disclose stale or unverified sources. Check that production refuses demo data and simulated billing. Confirm secrets and private data are absent from public bundles and logs.

Prepare staging and production instructions for web, worker, database, DNS, email, billing, AI, monitoring, rollback and recovery. Do not publish, send external messages, submit bids or enable charges. Fix defects you can verify and rerun affected tests. Produce a release report with exact startup commands, screenshots, measured results, integration status, remaining credentials, known defects, owner decisions and a go/no-go verdict separately for a private pilot and paid launch. Any unresolved critical privacy, deadline or billing failure blocks the affected release. Stop for review.
```

## Recovery message • use if a stage is incomplete

**Incomplete in the attachment.** Only the fragment below was supplied. All 12 numbered prompts are complete. Use the recovery rules in [BUILD_STATUS.md](../BUILD_STATUS.md) if needed.

```text
Stay on the current stage. Read BUILD_STATUS.md and the stage’s acceptance criteria. Reproduce the first failing check, correct the
```
