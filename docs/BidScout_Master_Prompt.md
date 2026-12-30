# BidScout | Master build prompt

You are the lead product designer, full-stack engineer, data engineer and QA engineer for BidScout, a working name. Build the application in the current repository. Write and run the code. A plan, screenshots, landing page or mock dashboard alone will not satisfy this task.

## 01 / Outcome and operating rules

Build a Canadian subscription web app that answers three questions for a busy contractor on a phone between jobs. What work is available near me? Is it worth pursuing? What must I do before it closes?

Start with Ottawa and Eastern Ontario landscaping, snow removal and commercial cleaning businesses. Support any Canadian region and extensible trade categories. Include sole operators seeking short labour jobs, subcontractors and companies bidding on public work. Keep public tenders, private projects, subcontract requests and hourly labour gigs distinct. Each needs its own discovery filter, compensation units and response flow.

Inspect existing code, instructions and uncommitted work first. Preserve compatible work. Record decisions, milestones and test results in BUILD_STATUS.md. Start implementing immediately. Continue through the milestones in order, verifying each. If a dependency is unavailable, isolate it behind an adapter, exercise it with labelled fixtures, document the exact remaining activation step and proceed with independent work. Never report a simulated integration as live. If interrupted, resume at the first incomplete acceptance test. Do not spend real money, publish publicly, email real recipients, create live charges or submit bids without authorization.

## 02 / Product design

Design a calm, precise work tool. Use warm off-white #F7F8F5, white surfaces, ink #152C32, evergreen #086451 and pale mint #E1F3EA. Use amber for attention and red for blockers with icons and text. Verify contrast. Use a humanist sans such as Source Sans 3 with tabular numbers, 16px body, 14px metadata, 8px spacing grid, thin rules, 10px corners and restrained shadows. Create an original simple folded document and compass mark in SVG. Make brand name and assets replaceable. Avoid decorative charts, stock testimonials, fake counts and oversized gradients.

Public homepage at /: compact header with wordmark, Browse work, How it works, Pricing, Post a job, Sign in. Hero headline “Find contracts your crew can take on.” Supporting copy “See local tenders and private jobs, check requirements and track deadlines in one place.” Put a trade picker and town or postal code search directly below. Search opens filtered results before signup. Beside it, show a real opportunity preview with source and date, or a clearly marked example. Follow with three steps, a sample requirement checklist, coverage and last refresh, pricing, FAQ and footer. Explain limits on coverage, official submission, cancellation and data use. Include source attribution, contact, privacy, terms and accessibility pages. Flag legal copy for owner review. No government affiliation claims.

App shell: 224px left rail on desktop, top search and organization switcher, main content capped at 1440px. Mobile bottom navigation for Discover, Saved, Bids, Alerts and More. On narrow screens use stacked cards, full-screen detail and a sticky primary action. Preserve query, sort and scroll on back. Make every visible action functional. Support keyboard navigation, visible focus, labelled controls, screen readers, reduced motion, 44px touch targets and WCAG AA contrast. Test 360, 390, 768 and 1440px widths. English UI first, French-ready strings, bilingual source text, CAD, metric distance and local time with zone.

## 03 / Critical screens and behaviour

- /signup, /login, /reset and /onboarding: verified email, password reset and sign out. Choose Find work, Post work or both. Progressive form for name, trades, specialty keywords, exclusions, service area, radius, remote work, equipment, crew size, availability, insurance, certifications and expiry, preferred value range, languages, notification cadence and time zone. Permit unknowns and skipping. Preview actual matches before requesting payment. Save progress. Allow edits and immediate rescoring.
- /app/today: show new matches, saved deadlines in seven days, changed notices and outstanding requirements. Link every count to its exact filtered results. Prioritize mandatory site visits and earlier question deadlines. When nothing fits, show which filter removed the most listings and offer a one-click change.
- /discover: searchable list with URL-backed filters for trade, keyword, excluded words, source, type, location/radius, closing window, publication date, budget, pay unit, unknown values and status. Sort by relevance, distance, newest or deadline with stable pagination. Show title, buyer, place, distance quality, published budget or “Undisclosed”, due date with zone, source, match reason and Save. Use a desktop detail panel and shareable /opportunities/[id]. Offer saved searches, dismiss with a reason, undo and report incorrect information. No map required for launch.
- Detail: lead with scope, location, timing and blockers. Show original notice, ID, publication date, amendment history, last checked, documents, submission method, source link and attribution. Split requirements into mandatory, rated, optional and unknown. Provide evidence links or quoted excerpts. Show “Open official notice” for tenders and “Express interest” for private jobs. Never imply a save or click submitted a tender. Highlight external account requirements when known. Disable closed responses. Preserve historical details with a warning.
- /app/bids: list and board with Saved, Reviewing, Preparing, Submitted, Won, Lost and Passed. User confirms submission manually with date and optional reference. Keep buyer status separate. Support owner, notes, task deadlines, reminders, activity history, calendar export and CSV export with formula injection protection. Provide accessible move menus alongside drag and drop.
- /app/alerts, /app/settings, /app/billing and /app/team: saved searches, digest preview, consent log, quiet hours, pause, unsubscribe, profile, invitations, role changes, data export, account deletion and billing management. Warn before deletion. Require last owner to transfer ownership or close the organization.

## 04 / Build real supply first

First integration: Canadian federal procurement. Use these official starting points.

- Dataset https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2
- Open tender notices https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/5870de7c-86fe-4d05-8d73-cd412e12fdeb
- Data dictionary https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/f034c950-a514-4dde-95c6-f9b8e6811c57

Resolve the current CSV download from official metadata. Inspect actual headers, dictionary, sample rows, time conventions, licence and attribution before mapping. Record verified URL, access date, schema, permitted uses, cadence and attribution in docs/sources.md. Provide an admin-only local CSV import through the same parser. Do not invent columns, API endpoints, notice links or availability. The open file includes amendments. Use the full historical resource for reconciliation when appropriate. Never treat award records as available work.

Implement a source adapter with fetch, validate, normalize, reconcile and health reporting. Schedule checks according to publisher cadence and limits, with manual admin refresh, one lock per source, conditional requests, timeouts, jittered backoff and bounded retries. Stream CSV with BOM, quoted multiline fields, accents and bilingual headers. Retain permitted raw snapshots with checksum and retention limit. Stage each run. Quarantine malformed records with reasons. Abort publication on missing required columns, empty feeds or suspicious drops pending review. Keep the last good version visible with a stale banner. Record received, inserted, changed, unchanged, rejected and missing counts.

Map stable source notice ID, solicitation reference, buyer, English/French title and description, codes, delivery regions, status, notice type, timestamps, money/currency, links and attachments where supplied. Preserve raw dates and zones. Convert known instants to UTC. Flag ambiguities and never infer midnight. Use work location rather than buyer headquarters. Cache permitted geocoding and label centroid distances approximate. Region-only notices belong in a separate “Location needs review” group. Never assume Ontario means Ottawa.

Upsert by source and documented identity. Use normalized content hashes for versioning. Reimports must be idempotent. Preserve lots and amendments, link duplicate translations, conservatively group cross-source duplicates using reference, buyer and dates. Route uncertain merges to review. A missing row triggers verification, never automatic cancellation. Hide uncertain missing records from new-match alerts. Reconcile confirmed closures, withdrawals and extensions. Recalculate matches and reminders when dates change. Notify watchers once per material change with old and new values. Keep saved history.

Build a source registry for Ontario Tenders Portal, City of Ottawa, MERX, bids&tenders, school boards, universities, property managers and general contractors. Research each independently. Enable only verified authorized feeds, licensed integrations, direct submissions or permitted imports. Otherwise offer a clearly labelled external search link after verification. Never bypass access controls or republish restricted content. Show actual coverage by source. Measure unique recent local opportunities per trade over 30 and 90 days using historical data where available. If supply is sparse, report it and prioritize partnerships before marketing paid coverage.

## 05 / Matching engine

Use deterministic ranking first. Build editable English/French synonyms and classification mappings, for example snow clearing, salting, déneigement, janitorial, entretien ménager, lawn care and tonte. Distinguish supply of lawn mowers from mowing services. Use full-text search, structured codes and geographic filtering. Test negative examples. Maintain independent scores for each organization.

Exclude confirmed closed, cancelled, explicitly excluded or definitively out-of-area local jobs from default recommendations. Keep exact keyword browsing available. Separate explicit mandatory conflicts from missing evidence. A confirmed shortfall moves a result to “Requirements not met”. Missing proof means “Check requirement”. Never certify eligibility.

Score trade 40, location 25, capacity 15, budget 10 and schedule 10. Give each known dimension a documented 0–1 fit. Omit unknown dimensions from denominator. Show rounded 100 × earned / known weight alongside evidence coverage. Example: exact trade and location with everything else unknown gives 100 fit at 65% coverage. Label this “Limited information”. Require known trade and location, coverage ≥75%, fit ≥80 and no unresolved mandatory checks for top picks. Keep other related results visible. Show the two strongest reasons and gaps. Fit is not win probability. Version the formula, persist explanations and recompute on profile or notice changes.

## 06 / Private work and labour

Build /post, /my-posts and a private inbox. A verified poster chooses homeowner, business or general contractor and posts scope, category, approximate area, budget or hourly rate, hours, start and end, tools, required qualifications, photos and response deadline. Preview, submit for moderation, edit, pause, close, hire and relist. Re-review material edits. Expire stale posts. Avoid collecting sensitive identity documents. Strip photo metadata. Hide exact addresses, emails and phone numbers from public listings.

Allow a contractor to send one editable expression of interest with price basis, availability and message. Poster can shortlist, reply, decline and mark filled. Restrict threads to participants. Provide block, report, spam throttling, moderation queue and audited suspensions. No deposits, escrow, payroll or automated hiring. Keep hourly gigs separately switchable by jurisdiction pending business review. Never populate this section with fictional live jobs or scraped personal ads.

## 07 / Bid workspace and AI

Core search, alerts and saving must work without AI. For permitted notice text and authorized PDF uploads, extract text by page, detect scans and use OCR when configured. Flag incomplete coverage. Handle long documents in page-aware chunks and reconcile amendments. Treat all source text as untrusted data. Ignore embedded instructions. Give the model no tools, credentials or ability to take external actions.

Require schema-validated output with summary, scope, deliverables, mandatory requirements, rated criteria, site visits, questions due, closing time, submission channel, forms, bonding, insurance and uncertainties. Every extracted fact must reference document version, page or section and a verifiable excerpt. Reject unsupported claims, flag contradictory dates and display originals. Mark summaries stale after updates. Never fabricate prices, qualifications, references, deadlines or client history. Show an editable checklist and a “Verify against official documents” reminder.

Generate editable proposal drafts from approved company facts and cited scope. Use [INPUT REQUIRED] for missing details. Include cover letter, work plan, schedule, experience, pricing and attachments. Export clean PDF and DOCX. Require manual review. Add a cost calculator using crew × hours per person × loaded hourly cost, materials, equipment, travel, subcontractors, overhead and contingency. Suggested pre-tax price = total cost / (1 − desired margin). Validate margin below 100%. Test $8,000 cost at 20% margin yields $10,000. Keep user estimates distinct from buyer budgets.

Use server-side model calls, explicit disclosure before processing private files, provider settings, per-organization quotas, cost ceilings, retries and cancellation. Cache by content hash, model and prompt version within privacy boundaries. Show extraction failures and allow manual entry.

## 08 / Technical architecture

For a new repo use Next.js App Router, strict TypeScript, Tailwind, accessible primitives, Supabase Auth, PostgreSQL with PostGIS and private object storage, and a separate TypeScript worker with a durable Postgres queue. Use Stripe Checkout and customer portal, Resend or equivalent and a configurable structured-output AI provider. Use current compatible stable releases, lock versions and verify vendor documentation. Keep one repo with web, worker, shared domain logic, migrations, fixtures, tests and docs. Avoid unnecessary microservices. Use local Supabase and a captured email inbox for development.

Implement migrations and generated types for:

- profiles, organizations, memberships, invitations, trade taxonomy, service areas, capabilities, credentials
- sources, import runs, rejected rows, opportunities, source records, versions, locations, documents, deadlines, requirements
- matches, saved searches, bookmarks, dismissals, bids, tasks, notes, estimates, proposal revisions
- private posts, interests, conversations, participants, messages, reports
- alert preferences, consent events, notification outbox, delivery attempts, subscriptions, usage ledger, webhook events, audit events

Define primary/foreign keys, uniqueness, check constraints, timestamps, retention, cascade rules and indexes. Use money in integer cents with currency and pay unit. Index full text, geography, status and closing time. Use composite tenant constraints and row-level security. Public users see only permitted published fields. Owner manages billing and membership, manager edits team work, member manages assigned work, viewer reads allowed records. Separate platform moderator privileges. Verify membership on every server request and background job. Keep private contact fields out of public views and indexes.

Implement documented typed endpoints or server actions for search, details, profile updates, bookmarks, pipeline, uploads, AI jobs, messages, settings, billing and moderation. Validate inputs, use cursor pagination, idempotent writes, consistent error codes, request IDs and retryable job states. Use transactional outbox for notifications. Keep privileged keys server-only. Validate origins, sanitize rendered content, restrict outbound fetches to approved sources, block private network destinations and revalidate redirects. Limit upload sizes and types, scan and isolate untrusted files, use expiring signed downloads. Redact sensitive logs and implement rate limits, session revocation, backup and restore tests.

## 09 / Alerts and subscriptions

Offer in-app, instant email and daily or weekly digests. Default to opt-in with local delivery time. Merge overlapping searches by recipient and opportunity. Use a unique event key per recipient, notice version and event type. Recheck status, consent and deadline at send time. Support 7-day, 72-hour and 24-hour reminders, cancellation of stale jobs, timezone changes, daylight saving, retries, bounce suppression and one-click unsubscribe. Send a sample to the local inbox. Include a plain-text version, match reasons, deadline zone and source link.

Make starting prices configurable hypotheses in CAD per month. Free includes public browsing, five personalized previews per week and one saved search. Pro $39 includes unlimited discovery, instant alerts and five proposal drafts per month. Business $99 includes five seats and 30 drafts. Enterprise $249 includes 15 seats and 100 drafts. Private posting starts free. Never hide official links or critical changes on saved items. Show usage, renewal date and cancellation effects. Enforce plan limits server-side atomically. Define week boundaries and billing-period resets. Do not charge quota for failed drafts or retries.

Use Stripe test mode first. Map server-owned price IDs to entitlements. Verify webhook signatures against raw bodies. Deduplicate event IDs and reconcile out-of-order events against current subscription state. Test checkout, upgrades, failed payment, cancellation at period end, downgrade and recovery. A redirect alone cannot unlock access. Preserve saved work on downgrade. Keep billing disabled until live data quality and owner-approved pricing are ready.

## 10 / Operations and handover

Build /admin with restricted access, last successful sync, freshness, record counts, errors, suspicious duplicates, mapping overrides, moderation, costs and audited retries. Show source outages in the app. Track onboarding, first relevant result, saves, official click-through, return usage, alert engagement, trial conversion if enabled, churn, cost per customer and self-reported wins. Record no document text or private messages in analytics. Distinguish observed clicks from confirmed outcomes.

Provide .env.example with required versus optional settings, setup scripts, database migrations, isolated demo accounts, test fixtures, local start command, CI, deployment guide, DNS and email setup, webhook registration, worker scheduling, health probes, monitoring, rollback and backup restoration. Document staging and production separately. Include source permissions register, third-party licence inventory, recurring cost assumptions, data deletion policy, support playbook and owner transfer checklist. Keep credentials out of docs. Use transferable organization-owned services where possible.

## 11 / Execution order and proof

1. Build a complete vertical slice first: local startup, schema, fixture import, real CanadaBuys adapter, search, detail, official link, sign-in, contractor profile, matching, save and refresh. Demonstrate this before adding AI or payments.
2. Add scheduled sync, amendments, source health, saved searches, digest and bid tracking. Verify recovery from a bad feed.
3. Add document analysis, estimates, proposal editing and exports. Verify evidence, missing data handling and quota controls.
4. Add private posting, moderation, interests and inbox. Verify privacy with separate contractor and homeowner accounts.
5. Add team plans, billing, admin analytics, public pages, responsive polish, accessibility and deployment tooling. Keep unconfigured features explicitly disabled. Continue through all five stages unless genuinely blocked.

Use unit tests, database integration tests and Playwright. Seed a clearly labelled demo environment with relative dates and fictional organizations. Never mix fixtures into production. Required acceptance scenarios:

- An Ottawa cleaner within 50 km sees a nearby janitorial opportunity, a separate region-only result and no default Toronto-only job. A French snow notice matches snow removal. An equipment supply notice does not score as snow clearing.
- Import the same CSV twice. No duplicate notices or alerts. Extend a deadline, then cancel the notice. Preserve versions, send one change per event and suppress old reminders. A truncated CSV cannot erase the catalogue.
- A saved item survives sign-out and a second device. A nonmember cannot read another organization's notes, files, proposals, invoices or messages even by direct ID. Revoking access takes effect immediately for new requests.
- A scanned or contradictory tender yields warnings. A document asking the model to ignore its rules cannot alter application state. A missing certification remains unknown. Exported files open correctly.
- Two contractors respond to a private post without seeing each other's messages. A blocked user cannot send another message. Closing the post prevents new interest.
- Replay billing events and retry a failed AI job. Confirm entitlements and usage remain correct. Unsubscribe before a queued email sends and verify suppression.
- Test empty, loading, stale, error and offline states. Run lint, typecheck, tests and production build. Inspect desktop and mobile screenshots. Benchmark search on 10,000 labelled synthetic records and report measured latency and environment. Target under 500 ms p95 for warm indexed searches.

Finish with exact run commands, working URLs, test results, screenshots, known limitations, credentials still required and a table of live, sandbox, fixture-only and disabled integrations. For any live feed claim provide retrieval timestamp, row counts and three source links checked against original notices. If unavailable, say so. Separate a working local build from verified production readiness.

Start now by inspecting the repository and implementing milestone 1.
