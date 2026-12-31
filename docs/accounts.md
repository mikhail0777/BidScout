# Stage 04 | Local accounts

Use Windows x64, Chrome and the [existing local database](pipeline.md). Keep the web app, Mailpit and Auth on this computer. This setup is for a trusted developer with fictional accounts. Anyone with local inbox access can read verification and password recovery links. Do not expose these ports or use real personal details.

## Start

Use Node 26.13.0 and npm 11.20.0. On this machine, prepend the project-local tools in each PowerShell terminal. A machine with the correct Node version can skip the path change.

```powershell
$env:Path="$PWD\.audit\runtime\node_modules\node-win-x64\bin;$PWD\.audit\runtime\node_modules\.bin;$env:Path"
```

On first installation run `npm.cmd ci --ignore-scripts` and `powershell.exe -NoProfile -File worker/install-auth.ps1`. Git, curl, tar and internet access are needed. This downloads pinned Go 1.27.5 and Mailpit 1.35.1 archives, verifies their hashes and builds Supabase Auth v2.201.0 at the pinned revision. The local Windows build uses Go's default listener because the upstream server enables a Unix-only socket option. No provider authentication code changes. The installer skips existing executables in .audit. Keep this directory trusted.

Back up an existing cluster before migration as described in the pipeline guide. The launcher creates a separate application login. Migration 004 is additive. Auth bootstraps its own schema in the same local database on startup.

```powershell
npm.cmd run db:start
npm.cmd run worker -- status
npm.cmd run auth
```

Leave the last command running. Check [Auth health](http://127.0.0.1:9999/health) and [Mailpit](http://127.0.0.1:8025). In another terminal, run the following. Use the worker tick on a fresh setup to populate notices.

```powershell
npm.cmd run worker -- tick
npm.cmd run build
npm.cmd run start
```

Use [Discover](http://127.0.0.1:3000/discover) via 127.0.0.1 on port 3000. The application checks this origin for form submissions. Stop web and Auth with Ctrl+C before stopping the database. Mailpit holds local messages in memory. A restart clears them. No relay is configured.

## Verify with two browser profiles

1. Filter Discover or open a notice. Choose Sign in and Create an account. Use a fictional address ending in @example.test. Open its Mailpit confirmation in the same browser profile, confirm and compare the restored URL.
2. Open Account. Select Find work, Commercial cleaning, Ottawa and 50 km. Save, reload the preview and finish without entering anything else. The preview queries the published catalogue and separates unmapped regional notices. Optional values remain blank. [Phone preview](screenshots/account-preview.png) and [desktop onboarding](screenshots/account-onboarding.png) use a synthetic account.
3. Add a fictional business name and qualification. Upload a UTF-8 .txt qualification note under 64 KiB. Export the active organization's authorized data as JSON and download the note separately.
4. Repeat signup and onboarding independently in another browser profile. Compare the settings, export and team list. A copied private download URL should return HTTP 403. Invite the second address from Team. Open the invitation as the invited user and accept. Check the organization switcher. Demote the manager to viewer and retry the note download. Remove the viewer and retry the organization export.
5. Sign out, request a reset and use the new link once. Confirm that replay fails. Deletion requires the current password and DELETE. Transfer ownership or explicitly close an organization before deleting its last owner. Closing deletes that organization's data for every member.

Run `npm.cmd run test:accounts` for the account journey or `npm.cmd run test:web` for all Chrome scenarios. Both need local Auth, Mailpit, persisted notices, a build and the local test database operator. Playwright starts the web server if needed. Tests create random synthetic accounts, expire one invitation using the local operator, and remove only their test organizations and identities.

## Boundaries

- The web server exchanges credentials with local Supabase Auth, checks the signed-in user with the provider and sets a one-hour HTTP-only SameSite cookie. Sign in again after expiry. Verification and recovery require an explicit POST. Same-browser return state is limited to local discovery, opportunity or invitation paths. Development request logging is disabled.
- The restricted bid_app role has no direct Auth table access. Each transaction resolves the validated session through auth.sessions. PostgreSQL row policies and server membership checks protect the team schema. The discovery reader and import worker retain separate privileges. Keep database credentials private.
- Owners alone manage members, invitations and closure. Managers can edit business details and qualifications. Members and viewers can see the shared profile. Credentials and text notes require owner or manager access. Invitations have a random single-use code, a stored SHA-256 digest, a verified address check and a seven-day expiry. Membership changes lock the organization for the last-owner check.
- Data persists at Save and continue and Save profile. Unsaved keystrokes are not retained. Town centres are approximate. The radius preview uses Stage 03 filters. Alert cadence and posting intent are preferences only. No personalized ranking, alert delivery or marketplace actions are enabled.
- This is a Windows development integration. Hosted services, production HTTPS cookies, external mail, private object storage and broader file formats have not been exercised. Account deletion removes the local Auth identity and memberships. It does not scrub local backups or previously captured inbox messages.
