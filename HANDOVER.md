# Resume BidScout with another Codex account

**Stages 01–08 passed. Stage 09 awaits a numbered request.** This is an existing project. The setup message has already been applied. Keep the same repository and skip setup when resuming.

## 1. Open the project

**Same Windows user and computer** — Finish any active edits in the previous session. Open `C:\GitRepos\BidFlow` in the new Codex session. This keeps the Git checkout and local database in place. Check the current state before reinstalling anything.

**Different computer or Windows user** — Use a fresh directory. The tested local database launcher requires Windows x64. Use Git, Node.js 26.13.0, npm 11.20.0 and Chrome for the verified setup. Authenticate with a GitHub identity that has access to [mikhail0777/BidScout](https://github.com/mikhail0777/BidScout) and write access for future pushes. Use your own Git authentication on that machine. Keep passwords, tokens and session files out of chat.

```powershell
git clone https://github.com/mikhail0777/BidScout.git BidFlow
Set-Location BidFlow
```

**Either path** — Run these checks in the project root. Verify `origin` points to the repository above. If there are local changes or diverging commits, preserve them and reconcile before updating. On a clean, behind-only main branch use `git pull --ff-only origin main`.

```powershell
git status --short --branch
git remote -v
git log -1 --oneline
git ls-remote origin refs/heads/main
```

A source ZIP is useful for review and backup. Use the Git checkout for ongoing commits. The ZIP excludes Git history, credentials, installed packages, build output and the private database. The local cluster is tied to its Windows user. Keep it in place on the original computer if you need historical snapshots. A fresh import retrieves current data and cannot recreate earlier versions.

## 2. Paste this into the new Codex session

```text
Resume the existing BidScout project in this workspace. Read AGENTS.md, HANDOVER.md, BUILD_STATUS.md, docs/BidScout_Master_Prompt.md, docs/BidScout_12_Build_Prompts.md and docs/DESIGN_SYSTEM.md. Inspect Git status, origin and the last commit. The owner’s 12-stage sequence overrides automatic execution in the master. Setup and Stages 01–08 are complete. Preserve existing work, use isolated local services and commit and push future completed work to https://github.com/mikhail0777/BidScout.git. Do not deploy publicly, charge anyone, deliver real email or submit bids. For now only confirm the current state, identify any missing access and wait for my numbered prompt. Do not start development or repeat setup.
```

Then send the **09 / Build a public website that proves the value** block from the [12 build prompts](docs/BidScout_12_Build_Prompts.md#09--build-a-public-website-that-proves-the-value) in a separate message when ready. The decision notes after 01 and 06 remain relevant. The separate recovery note is truncated in the original. If work is interrupted, use the last recorded acceptance evidence in [BUILD_STATUS.md](BUILD_STATUS.md) and stay on the authorized stage.

## 3. Run or verify the local application

Follow [the account setup guide](docs/accounts.md) for project-local Node, Windows Supabase Auth and Mailpit. Run Auth in a separate terminal for signup, login and browser tests. The commands below cover discovery.

For an existing working checkout, check `npm.cmd run worker -- status` and [local discovery](http://127.0.0.1:3000/discover) first. If the database is stopped, run `npm.cmd run db:start`. Avoid a second server on port 3000. On a fresh Windows checkout use the following commands. Internet access is required for setup and public data.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run db:start
python -m venv .local/documents
.local/documents/Scripts/python.exe -m pip install --only-binary=:all: -r worker/requirements.txt
npm.cmd run worker -- tick
npm.cmd run worker -- status
npm.cmd run build
npm.cmd run start
```

Open [Discover](http://127.0.0.1:3000/discover). For development use `npm.cmd run dev` in place of the build and start pair. PostgreSQL with PostGIS runs on loopback port 55439. The optional foreground scheduler uses `npm.cmd run worker -- schedule`. Stop the web server and scheduler with Ctrl+C in their terminals before `npm.cmd run db:stop`.

To check the existing stages with the database running and a production build available, run these in PowerShell. Browser scenarios depend on persisted notices and may change as the feed ages.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run test:db
npm.cmd run test:search
npm.cmd run test:alerts
npm.cmd run test:jobs
npm.cmd run test:web
```

## What carries over

- [README](README.md) summarizes the implementation. [BUILD_STATUS.md](BUILD_STATUS.md) records proof, known limits and the checklist. The original code baseline is `b31aace`. Use the latest main branch for the corrected prompts.
- [Federal audit](docs/supply-audit.md), [source permissions](docs/sources.md), [method](docs/method.md), [pipeline](docs/pipeline.md) and [discovery screenshots](docs/discovery.md) cover Stages 01–03. Ottawa pilot supply was sparse. Counts depend on the check time.
- The design reference video is summarized in [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md). The original video is outside Git. Keep it separately if you want to review the motion examples again.
- [Today and the Stage 05 evaluation](docs/matching.md) cover scoring, private team feedback and known relevance errors. Developer labels are provisional. No contractor outreach occurred.
- [Stage 06 bids and alerts](docs/bids.md) includes the captured fictional digest, screens and worker commands. Actual feedback from five local contractors remains outstanding. No outreach is authorized.
- [Stage 08 bid preparation](docs/preparation.md) requires Python 3.13 x64 for PDF uploads, exports and the full tests. The guide covers optional offline English and French OCR. No live language model has been connected.
- [Stage 07 jobs](docs/jobs.md) uses a trusted operator to grant moderation and partner permissions. Keep port 3000 free for test:jobs. No partner agreements are active and hourly work remains disabled. See the [source review](docs/local-sources.md) before negotiating access.
- No hosted credentials are required for the existing stages. Stage 04 uses local Supabase Auth and Mailpit alongside PostgreSQL. Keep the Auth schema, private files and credentials inside the protected local cluster and directory.
- The [master](docs/BidScout_Master_Prompt.md) has SHA-256 `F0E94519F6D6D151D5A08F93E7E5A07A417EF0829D276F6380FE0C46C84128B5`. The [original prompts](docs/BidScout_12_Build_Prompts.txt) have SHA-256 `7B0ADC44B2A2F613638A5BAEDE563EE3A1D182BD0B1DA25ACA9CB962816560C7`. The Markdown edition adds headings and copyable blocks.
