# Saved bids and local alerts

## Try the workspace

Use the [Windows account setup](accounts.md) with Node 26.13, PostgreSQL, Supabase Auth and Mailpit. Run `npm.cmd run db:start` to apply outstanding migrations, including 006. With `npm.cmd run auth` in its own terminal, build and start the local site using `npm.cmd run build` and `npm.cmd run start`. Keep the local inbox private. It also receives sign-in and invitation links.

1. Sign in, select a team and open [Discover](http://127.0.0.1:3000/discover). Save a filtered search or use a bookmark on an open result. You can also save from Today or the notice page.
2. In [Bids](http://127.0.0.1:3000/app/bids), choose List or Board. Owners and managers can save and assign. Members can edit bids assigned to them. Viewers can read the shared workspace. Add a note and a task, then check Today and export the calendar. The CSV includes buyer status, team progress and submission details. Fields that could execute spreadsheet formulas receive a leading apostrophe.
3. Drag a card or use Move bid. Submitted requires a confirmation and a past or current date. The reference is optional. BidScout never submits the tender. The source status and history stay independent of team progress.
4. In [Alerts](http://127.0.0.1:3000/app/alerts), choose a zone, quiet hours, frequency and optional reminders. Check the consent box and save. The optional company profile preference alone cannot activate personal email. Saved searches, alert settings and consent are personal to each team membership.
5. Run `npm.cmd run worker -- alerts` for one pass without importing new data. For ongoing refreshes and alerts, run `npm.cmd run worker -- schedule` in a separate terminal and keep it running. It checks once a minute and respects the source refresh schedule. Check freshness with `npm.cmd run worker -- status`. Refresh Alerts for the queued digest preview and delivery history. Inspect [Mailpit](http://127.0.0.1:8025). Pause from Alerts or use the unsubscribe link in a captured message.

## How delivery works

- New matches use the same filters as Discover. Instant delivers individually. Daily and Monday digests use local wall time. Material changes and reminders can arrive before the next digest and respect quiet hours. Equal quiet endpoints disable the quiet period. Reminders use 168, 72 and 24 hours before known events.
- PostgreSQL stores the watched revision and outbox events transactionally. The key combines recipient, notice, revision and event. Publication suppresses superseded matches and reminders. A separate worker role locks pending rows, rechecks membership, consent, source health, notice status and time, and records attempts. Retries wait one, two and four minutes. A permanent bounce blocks further sends.
- The only provider is the Mailpit API on loopback. The worker searches for the deterministic Message-ID before posting a batch. This recovers a lost acknowledgement while Mailpit retains the identical message. Clearing the inbox or changing the batch can prevent recovery. There is no external delivery or production bounce feed.
- Today and the calendar use active bids. Site visits and question deadlines come from labelled sentences in source text or manually entered events. Automatic scheduling requires one explicit ISO timestamp with an offset or Z. Ambiguous matches show a verification warning and stay out of timed exports. Check the original for prose dates, attachments and amendments. Enter confirmed tasks in Ottawa time. Repeated or skipped daylight-saving times require correction.

## Evidence

The [clock-controlled test](../tests/alerts.integration.ts) runs with `npm.cmd run test:alerts` and requires the local database, Mailpit and Chrome. A disposable database publishes a fictional Ottawa cleaning notice through the importer. It never alters the real catalogue. One recipient saves the notice with two overlapping searches. Two unchanged refreshes, one extension, cancellation and replay leave one saved bid, three versions and zero pending reminders.

| Event | Captured for the primary recipient |
| --- | --- |
| New match | 1 |
| Closing moved from January 15 to January 19, 2030 | 1 |
| Cancellation | 1 |
| Stale reminders or duplicate sends | 0 |

A second fictional recipient received a daily digest at the selected time. The test also covers Toronto spring and autumn transitions, Monday scheduling, stale source suppression, queued unsubscribe, revoked access, an earlier mandatory visit, retry, lost acknowledgement and bounce suppression. The outage, lost acknowledgement and bounce are simulated. Mailpit captured the actual local messages. The images render the captured plain text with the private footer removed. The disposable notice links expire with the test database.

![Captured deadline extension](screenshots/alert-email.png)

![Captured daily digest](screenshots/alert-digest.png)

The [browser test](../tests/accounts.spec.ts) uses a separate fictional team and a public CanadaBuys security notice. Its availability depends on the current feed. The test checks persistence through sign-out, access boundaries, manual submission confirmation, saved searches, both unsubscribe paths, board navigation and exports.

![Team bid with activity and deadlines](screenshots/bid-1440.png)

[Mobile bid](screenshots/bid-390.png) · [List](screenshots/bid-list.png) · [Board](screenshots/bid-board.png) · [Alerts](screenshots/alerts.png)

No contractors have been contacted. The owner's five-contractor review remains outstanding. Keep their actual responses distinct from developer evaluations.
