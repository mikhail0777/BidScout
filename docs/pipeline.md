# Stage 02 | CanadaBuys worker

## Local startup

Use Windows x64 PowerShell at the project root. Tested with Node 26.13.0 and npm 11.20.0. The local launcher uses PostgreSQL 17.12 and PostGIS 3.7.0 on 127.0.0.1 port 55439. No Docker, public listener, hosted project or API key is required.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run db:start
npm.cmd run worker -- tick
npm.cmd run worker -- status
```

The first start copies the locked Windows PostgreSQL binaries into the ignored private `.local` directory. It downloads the [OSGeo PostGIS bundle](https://download.osgeo.org/postgis/windows/pg17/) and checks the SHA-256 pinned in [local.ts](../worker/local.ts). It creates a cluster with SCRAM authentication and separate generated owner and worker passwords, then runs the migrations. The npm package has a beta distribution suffix. The server reported PostgreSQL 17.12. This is a development cluster. Supabase and production deployment were not exercised.

The operator is the local Windows user who initialized the private directory. Keep the directory, snapshots and backups private. The startup command restricts access to that Windows SID. The owner provisions the schema. The CLI connects as the dedicated non-superuser `bid_operator`, checks both the session and current role, and has no anonymous API. Database grants exclude public users from the entire bid schema. Only trusted operators should have local database credentials. The operator can stage and publish, but cannot delete version or event history. See [PostgreSQL authentication](https://www.postgresql.org/docs/17/app-initdb.html).

## Operations

| Command after startup | Effect |
|---|---|
| `npm.cmd run worker -- status` | Show source freshness, pending verification count, last success, publisher modification, next due time, failures, recent runs and active count |
| `npm.cmd run worker -- tick` | Perform one due check. The first run is immediately due. Skip if already scheduled for later |
| `npm.cmd run worker -- schedule` | Run in the foreground until Ctrl+C. Poll the database every minute and fetch only when due. Restart after a reboot |
| `npm.cmd run worker -- retry` | Request a manual live run, including after a failure. One minute minimum between starts. Check status first |
| `npm.cmd run worker -- import .audit/example.csv` | Operator-only import of an existing local CSV into the offline source. Same validation and reconciliation. Never adds it to public listings |
| `npm.cmd run worker -- reconcile` | Compare the current publication with the [Stage 01 report](supply-audit.md) using its exact cutoff and file hashes. Requires internet and downloads Complete. Use only for verification |
| `npm.cmd run db:migrate` | Apply pending SQL transactions to a running local cluster |
| `npm.cmd run db:stop` | Stop only this cluster after stopping the scheduler |

The scheduled job persists its due time in PostgreSQL. It runs daily at 13:45 UTC, after the publisher's stated 07:00–08:30 UTC−05:00 refresh. The faster New resource is sampled at that same cadence, so same-day additions can lag. No operating system task is installed. A failed check leaves the last publication intact and the next scheduled slot remains available. Manual retry is appropriate after correcting the cause. See [publisher schedule and permission register](sources.md).

## Processing and recovery

1. Acquire a [session advisory lock](https://www.postgresql.org/docs/17/functions-admin.html#FUNCTIONS-ADVISORY-LOCKS) per source. The next owner marks abandoned fetching or staged runs interrupted and clears their uncommitted staging rows. A second worker cannot publish concurrently for the same source.
2. Resolve metadata and validate the licence and dictionary through the Stage 01 adapter. Use HTTPS with approved origins, no redirects, a 120-second timeout per request and If-Modified-Since where available. Validate cached bytes on 304. Transient failures get at most three attempts per operation with 1 and 2 second exponential delays plus up to 500 ms jitter. Honor Retry-After up to 60 seconds. Longer delays end the run. Attempts count catalogue and file operations including retries.
3. Save SHA-256 checksums and gzip snapshots in private database tables. Retain the last three snapshots per source and resource, including failures. Run metadata and version history remain. Source files may contain contact information. Never paste raw records into logs, fixtures or screenshots. Normalized rows omit contact columns. Raw descriptions and links remain private. Documents are URL metadata only.
4. Parse UTF-8 CSV in chunks. A structural error, empty or wholly unusable input, missing required or duplicate header, or conflicting identity aborts publication. Quarantine malformed rows by run, resource, one-based data record and reason. Zero identifies file errors. Inspect the private snapshot by logical CSV record, because quoted descriptions span lines. Unknown closing times remain null and cannot be active.
5. Stage valid records in batches of 100. Use the exact source, reference and explicit lot identifier, never title similarity. CanadaBuys has no separate structured lot field in the audited header. An optional operator CSV extension `bidscoutLotId` can identify distinct lots. Explicit numbered title labels are preserved as evidence only. The title and description retain unstructured lot text. Duplicate translations share the notice identity. Open has precedence over overlapping New references. Complete can confirm a terminal state for a previously open missing reference. Historical rows cannot create new live notices.
6. Compare normalized SHA-256 content to the current version. A single [database transaction](https://node-postgres.com/features/transactions) appends changed versions, deadlines, documents, work locations, lots and one event per revision, advances current pointers, updates freshness and clears staging. Events reference old and new revisions. A move from New to Open alone does not create a change. An omitted reference remains open in history with a pending flag and is suppressed from active results until verified. A confirmed cancellation, expiry, withdrawal or reopening creates a new revision. Elapsed time alone removes eligibility without writing a fake cancellation.
7. The active view excludes offline, pending, future, expired and ambiguous records. The source health view exposes stale status separately so the previous publication remains usable after failures. No notification sender or UI runs in this stage.

### Thresholds

Set these environment variables in the worker process before starting. Values are fractions from 0 through 1. Limits are recorded per run and only values strictly above them block publication.

| Setting | Default | Denominator |
|---|---:|---|
| BID_MAX_DROP | 0.25 | Previous successful Open file's distinct valid size |
| BID_MAX_MISSING | 0.25 | Previously seen Open identities with no pending flag, before historical confirmation |
| BID_MAX_REJECTED | 0.02 | Received rows in each individual file |

The stale interval defaults to 30 hours since either the last success or the Open file modification time. A failed run immediately marks previously published data stale. Before first success, health reads “never published”. File size limits are 50 MiB for Open, New and offline, and 350 MiB for Complete. Files are buffered for checksum and snapshot retention before chunked parsing. Allow memory for the compressed and decompressed archive. An unusually large legitimate change needs operator review and a deliberate threshold adjustment. A threshold override cannot bypass structural validation.

### Migration recovery

The [migration runner](../worker/db.ts) checks SQL hashes and holds a transaction lock. Both migrations and their ledger changes commit together. If application fails, correct the dependency or restore the original migration text, then rerun `npm.cmd run db:migrate`. Never edit the checksum ledger to bypass drift. For later changes use a new numbered migration. Before changing a populated cluster, stop the worker and database, make a private cold copy of the entire .local directory including credentials and runtime, and verify its ACL. To restore, stop the cluster, preserve the failed directory separately, restore the complete cold copy at the same path with the original code revision and run db:start and status. Do not copy a running data directory. Cold restore was not exercised in this stage.

## Proof on December 30, 2026

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:db
npm.cmd run worker -- reconcile
```

The integration suite creates a random test database, runs migrations twice and removes only that database on completion. The fixed clock is 18:05:58.393 UTC. A synthetic notice A produced revisions 1 created, 2 deadline, 3 cancelled, 4 reopened. Duplicate snapshots and one omitted snapshot produced no extra events. The one-record omission case uses a replacement notice B and explicit 100% missing and drop limits to isolate lifecycle behaviour. Separate tests exercise default drop protection, bad files, lots, quarantine, role denial, source contention, a terminated PostgreSQL backend before commit and recovery. Retry errors are simulated.

Live run 1 at 18:17:54.692 UTC received 963 Open plus 3 New rows. One shared ID left 965 canonical notices. Live run 2 at 18:21:15.701 UTC reported 965 unchanged, zero inserted, changed, missing or rejected. After restart the database contained 965 notices, versions, creation events, locations and deadlines, 3,051 attachment entries and zero staging rows. The 902 active records cover all trades. No separate numbered lots were detected in this batch.

All three source digests matched the Stage 01 evidence. Reconciliation at its original 18:05:58.393 UTC cutoff matched all 112 cells, including all seven geography/review columns for three trades and the distinct union across four screens. The SQL open counts use persisted rows. The historical comparison uses Stage 01 grouping and a temporary SQL table that is rolled back. This verifies reproducibility of the same screen, not completeness of its vocabulary. Subsequent snapshots with different hashes fail this comparison deliberately. Re-run the audit at a matching time if establishing a new baseline and preserve the old report first.

| Distinct domestic work | Canada | Ontario | Ottawa | Within 75 km |
|---|---:|---:|---:|---:|
| Open | 9 | 1 | 0 | 0 |
| Open plus New | 10 | 1 | 0 | 0 |
| Published over 30 days | 7 | 0 | 0 | 0 |
| Published over 90 days | 23 | 6 | 2 | 2 |

All 15 review pages matched their solicitation and closing day, including [CN Tower](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-89-5144298), [Sept-Îles airport](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-494-86608318) and [Dundurn](https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/ws6003620718-doc6005470542). Distances remain approximate. Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).
