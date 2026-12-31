# Local work, partner imports and private conversations

[Source and permission register](local-sources.md) · [Public tender pipeline](pipeline.md) · [Local authentication](accounts.md)

## Local operation

Use Windows x64, Node 26.13, Chrome, the existing PostgreSQL cluster and local Supabase Auth with Mailpit. Run these from the project root. Start Auth in a separate terminal as described in the account guide. Keep the web server on 127.0.0.1.

```powershell
npm.cmd run db:start
npm.cmd run jobs -- coverage
npm.cmd run build
npm.cmd run start
```

Open [private jobs](http://127.0.0.1:3000/jobs), [post](http://127.0.0.1:3000/post), [my posts](http://127.0.0.1:3000/my-posts) or [inbox](http://127.0.0.1:3000/inbox). Visitors can browse approved listings. A verified email is required for posting or responding. No identity documents are requested. A listing belongs to the individual account, so sharing an organization grants no access to another person's inbox.

- Save a preview with a trade, role, job type, approximate area, CAD budget or rate, price unit, work dates, response deadline and scope. Hours, tools, qualifications and up to three photos can be added. Use only content you control.
- Submitting queues a review. A separately authorized moderator checks the rights, photos, personal information, duplicates, dates and suitability at [review](http://127.0.0.1:3000/review). A reviewer cannot approve their own listing. Return an unsuitable listing with feedback. Test jobs belong only in the disposable test database.
- Search by keywords, trade, province, town, type or unit. Today links to matching private jobs and displays up to three exact town and trade matches by earliest deadline. These are separate from the CanadaBuys fit scores and tender alert worker. A town match is approximate. It does not assert a travel distance.
- Express interest with price basis, availability and a private introduction. Edit the single response from Inbox. Each conversation has two participants. Shortlist, reply, decline or hire from the poster account. Hiring marks the post filled. No payment, payroll or contract is executed.
- Paused, closed, filled, expired and pending jobs leave public search. The database checks current status on each response. To relist, edit and submit again. Editing withdraws the previous version immediately. Existing conversations retain the last approved title during review.
- Report a job or participant from the relevant detail screen. Blocking stops sends in both directions. Moderators see the report, not private correspondence. Suspensions block marketplace activity, remove open posts and appear in the decision log. Reinstatement leaves affected work subject to review.

## Trusted operator setup

The application has no self-service staff or partner role. Use the local database operator only after the owner identifies the moderator or confirms a written partner agreement. The account UUID is the verified user's ID, available to an owner in their private account export under members. Keep it private. The CLI takes an agreement reference without spaces and a future UTC expiry for partner access. No account received a permanent grant during development.

```powershell
npm.cmd run jobs -- moderator <verified-user-uuid>
npm.cmd run jobs -- remove-moderator <verified-user-uuid>
npm.cmd run jobs -- partner <verified-user-uuid> <agreement-reference> <YYYY-MM-DDTHH:mmZ>
npm.cmd run jobs -- remove-partner <verified-user-uuid>
```

Replace all bracketed parameters before use. Permission expiry or removal immediately excludes partner listings. Changing an agreement reference requires new approval under the new agreement. The province allowlist in `jobs.hourly` is empty. Keep it empty pending the owner's jurisdiction-specific business review. With a grant, the Hourly type requires an hourly rate and hours and only works in the approved province. There is no public control for that flag.

## Partner CSV

[Download the UTF-8 header template](http://127.0.0.1:3000/job-action?template=1). The importer appears under My posts for permitted accounts. Upload 1–10 rows, up to 80 KB per batch. The exact column order is below.

```text
reference,role,kind,trade,title,scope,area,province,amount,unit,hours,start,end,deadline,tools,qualifications
```

- Use stable references of 2–50 letters, digits, underscores or hyphens. Use the form's exact role, trade and job type names. Prices are positive decimal CAD amounts with up to two decimal places, stored in cents. Standard units are Fixed, Per visit, Per month and Per season.
- Use a town or district and a two-letter province or territory. Use YYYY-MM-DD for work dates and YYYY-MM-DDTHH:mm for the Ottawa response time, within 180 days and no later than the start date. Repeated and skipped local hours are rejected. Keep optional columns even when blank.
- Validation precedes a transactional draft import. Invalid batches publish nothing. Review each preview and submit it individually. A repeated partner reference cannot create another record for that poster. Edit the original to correct it.
- Possible conflicts use shared reference or normalized title, area, province and start date on unexpired jobs. The check also compares the current federal catalogue by reference, solicitation or normalized title and locality. Approval repeats the check under a lock. Resolve a warning by correcting the record or withdrawing a duplicate. Different spellings and scopes can still require manual comparison. This is a conservative duplicate screen, not entity resolution.
- The verified partner must own or control the work and be authorized to receive replies. No links or scraped invitations are imported. Partner delivery is manual. The operator must obtain timely corrections and cancellations under the agreement.

## Data boundaries and verification

Migration 007 isolates the jobs schema. The web role can read a limited public view and authorized rows. Database functions derive the actor from the active session, check role, permission and state, and lock the affected job. A revision check prevents stale approval. The database limits successful marketplace writes to 30 per account per minute. Private photo requests repeat the visibility check and disable caching. JPEG, PNG and WebP inputs are decoded with a 16-megapixel limit, reoriented, resized and encoded as new JPEGs. Original bytes and filenames are discarded. This does not detect text in pictures or every way of disguising an address. Review photos and text manually. There is no dedicated malware scanner or hosted storage service.

Deleting an account through the app removes its jobs, images, interests, dependent conversations, reports and grants. Moderation audit rows retain identifiers and timestamps without message bodies. Closed jobs and threads persist for the account until deletion. Define production retention and appeal procedures before launch.

Run `npm.cmd run test:jobs` with port 3000 free after building. The test starts a local server pointed at a uniquely named disposable job database. Four temporary users verify through local Auth and Mailpit. Only their IDs and session references are mirrored into that database. The reviewer check runs before the first draft. The test removes temporary accounts, the test organization and the isolated database afterward. Other checks are listed in [build status](../BUILD_STATUS.md).

**Fictional evidence only.** Screens below come from the isolated browser test. No partner submitted a listing and no real contractor answered an interview.

[Desktop form](screenshots/jobs-form-1440.png) · [Phone form](screenshots/jobs-form-390.png) · [Search results](screenshots/jobs-search.png) · [Private thread](screenshots/jobs-inbox.png)
