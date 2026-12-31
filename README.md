# BidScout

BidScout helps Canadian contractors find public tenders, check deadlines and open the official notice. The local application currently searches CanadaBuys in English and French. The broader product plan covers contractor matching, bid tracking, private work and proposal preparation.

**8 of 12 stages passed** as of December 30, 2026. Stage 09 awaits its numbered instruction. The application runs locally and has no public deployment.

[Resume with another Codex account](HANDOVER.md) · [Master specification](docs/BidScout_Master_Prompt.md) · [12 build prompts](docs/BidScout_12_Build_Prompts.md) · [Detailed build status](BUILD_STATUS.md) · [Design system](docs/DESIGN_SYSTEM.md)

## What contractors can use today

Search by trade, place, radius, keywords, exclusions, dates, source and value. Share the filtered URL, compare tenders side by side on desktop or open a full notice on mobile. Each detail page shows available source text, deadlines, documents, observed changes and a route to CanadaBuys. Signed-in teams can save bids, assign tasks and review upcoming dates on Today. Personal saved searches and opt-in alerts use the local Mailpit inbox. Owners and managers can open [Checklist & draft](docs/preparation.md) from any saved bid to review tender evidence, estimate costs and export a proposal. Official submissions happen outside BidScout. Browse [private jobs](http://127.0.0.1:3000/jobs) separately, submit an original job for moderation and manage private replies in Inbox.

![Desktop search results and selected tender in BidScout](docs/screenshots/discover-1440.png)

[Mobile search](docs/screenshots/discover-390.png) · [Mobile notice](docs/screenshots/detail-390.png) · [Verification steps and all screen sizes](docs/discovery.md)

## Coverage and evidence

The [December 30 supply audit](docs/supply-audit.md) found **zero confirmed open opportunities within 75 km of Ottawa** across snow removal, landscaping and commercial cleaning. Across Canada, nine distinct opportunities met the screening criteria in the Open file and ten when supplemented by the New file. The one qualifying Ontario opportunity was in Toronto. Two Ottawa cleaning notices in the 90-day history had already closed. The audit recommends investigating City of Ottawa procurement before making claims about paid local coverage.

The [pipeline report](docs/pipeline.md) records 966 input rows, 965 distinct notices and 902 active notices across **all categories** at the recorded check. Only 32 active notices had approximate work sites. Another 752 supplied broad regions. Five mapped sites fell within 75 km of Ottawa across all trades. No structured budgets were available. Counts change with refreshes and deadlines. See [source permissions and field mapping](docs/sources.md) and the [audit method](docs/method.md).

The [local source review](docs/local-sources.md) maps eight buyers and entry points to their publication systems. Additional open inventory was zero at the Stage 07 check. Direct submissions and permission-based partner CSV imports are enabled locally. No licensed commercial syndication feed has been connected.

## Progress against the master

| Stage | Status | Delivered or planned work |
| --- | --- | --- |
| 01 Federal data and supply audit | PASS | Reusable CanadaBuys importer, offline CSV input, dated trade counts and official notice checks |
| 02 Data pipeline and source health | PASS | PostgreSQL and PostGIS, scheduled refresh worker, version history, quarantine, recovery and freshness checks |
| 03 Search and opportunity details | PASS | Responsive discovery, shareable filters and detail pages, bilingual search and source evidence |
| 04 Accounts and contractor profiles | PASS | Sign-in, organizations, roles, onboarding and editable profiles |
| 05 Matching and relevance evaluation | PASS | [Today, fit scores, coverage and provisional evaluation](docs/matching.md) |
| 06 Saved bids and alerts | PASS | [Bid board, saved searches, reminders and captured mail](docs/bids.md) |
| 07 Additional supply and private jobs | PASS | [Buyer registry and permissions](docs/local-sources.md), [partner imports, moderated work and inbox](docs/jobs.md) |
| 08 Bid analysis and proposal tools | PASS | [Cited requirements, estimates, editable drafts and exports](docs/preparation.md) |
| 09 Public website and discovery | Next | Homepage, coverage, pricing information and public information pages |
| 10 Subscriptions and entitlements | Pending | Test-mode billing, seats and usage limits |
| 11 Administration and operations | Pending | Restricted administration, moderation, monitoring and recovery |
| 12 Release verification and handover | Pending | End-to-end acceptance, restore verification and deployment documentation |

All 12 numbered blocks come from the [owner’s original attachment](docs/BidScout_12_Build_Prompts.txt). The [Markdown edition](docs/BidScout_12_Build_Prompts.md) includes the setup message and the decision notes after 01 and 06. Only the separate recovery note is incomplete. Each stage requires its own numbered instruction.

## Run locally

For accounts and browser tests, follow the [local Supabase Auth and Mailpit instructions](docs/accounts.md). The commands below start public discovery alone.

The verified setup uses Windows x64, Node.js 26 and Chrome. From the repository root run the following in PowerShell. The first setup needs network access for dependencies, database tools and the public feed.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run db:start
python -m venv .local/documents
.local/documents/Scripts/python.exe -m pip install --only-binary=:all: -r worker/requirements.txt
npm.cmd run worker -- tick
npm.cmd run build
npm.cmd run start
```

Open [Discover](http://127.0.0.1:3000/discover) or try [Ottawa security opportunities](http://127.0.0.1:3000/discover?place=Ottawa&trade=Security). Results depend on the current feed. Run `npm.cmd run worker -- schedule` in a separate terminal for ongoing refreshes. See the [pipeline guide](docs/pipeline.md) for operator controls and shutdown.

## Verification

The [stage evidence](BUILD_STATUS.md) records 46 passing results across the adapter, matching and job validation (19), database pipeline (10), synthetic search and invalidation cases (7), alert checks (2) and browser scenarios (8). Type checking, lint and the production build passed. The local warm search benchmark measured 53.2 ms at p95 over 20 queries against 10,000 synthetic records. Browser checks used Chrome at resized viewports. Physical phones and a hosted production environment remain unverified.

Local credentials, database files, downloaded feeds, dependencies and build artifacts stay outside Git. No live billing, real email delivery or tender submission is enabled.
