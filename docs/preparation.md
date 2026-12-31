# Bid preparation

Open [Bids](http://127.0.0.1:3000/app/bids), select a saved tender, then choose **Checklist & draft**. An organization owner or manager can read the CanadaBuys notice text or add a PDF they have permission to use. The workspace works without a language model. All estimates are CAD before tax. Nothing in this workspace changes a bid to Submitted.

## Install on Windows x64

Use the existing [local services](accounts.md) and Python 3.13 x64. Run these commands from the checkout. Keep Auth and Mailpit running in a separate terminal.

```powershell
npm.cmd run db:start
npm.cmd run db:migrate
python -m venv .local/documents
.local/documents/Scripts/python.exe -m pip install --only-binary=:all: -r worker/requirements.txt
```

Optional English and French OCR runs inside the local PDF process. Set the environment variable in the terminal starting the web app or running the tests. Leave it unset to test scan warnings without OCR.

```powershell
.local/documents/Scripts/python.exe -m pip install --only-binary=:all: tesserocr==2.13.0
npm.cmd install --prefix .local/ocr --ignore-scripts --no-audit --no-fund '@tesseract.js-data/eng@1.0.0' '@tesseract.js-data/fra@1.0.0'
.local/documents/Scripts/python.exe -I worker/ocr-data.py
$env:BIDSCOUT_OCR='1'
```

```powershell
npm.cmd run build
npm.cmd run start
```

## Review workflow

1. Upload in issue order. Give each source an identifiable label and check the amendment box when appropriate. The original file stays in private PostgreSQL storage. Expand **Read source text** or **View excerpt** for the version, page and exact quotation. The public description counts as one section. The source text stays unchanged when a reviewer edits a checklist item.
2. Start with the site visit, questions and closing. Conflicting active entries in the same date category require review before drafting. An amendment with one explicitly revised dated clause can supersede prior clauses of that type. Check the original and restore any still relevant entries. Multiple legitimate visits may need a combined manual entry. Numeric closing dates that differ from the catalogue date in Ottawa trigger a warning. No automatic calendar changes occur.
3. Use **Create bid task** to set a team-visible name and an unambiguous Ottawa time. Verify existing tasks manually on amendment. Use **Add a fact** for omissions and approved company details. A requirement to hold insurance or a qualification never supplies proof of compliance.
4. Enter crew size, hours per person and loaded hourly cost. Add materials, equipment, travel, subcontractors, overhead and contingency as flat costs. A margin must be below 100%. Only an explicitly approved estimate enters the draft.
5. Review the generated sections, edit the wording and check the confirmation before saving. Review again before downloading the saved revision. Export rejects unsaved differences. Unverified sections keep `[INPUT REQUIRED]`. Compare each fact with the buyer’s originals. A source, estimate or checklist change invalidates the saved draft. The previous revision remains readable for reference. Account data export includes structured preparation records for authorized editors.

## Private processing and limits

- `GET /app/prepare?org=<uuid>&id=<notice uuid>` requires a live session, owner or manager membership and the saved bid. The same checks and row policies govern all five Stage 08 tables. Removing the organization cascades to its files and proposals. The app has no public file or reusable download URL. Keep local database backups private.
- `POST /prepare` accepts same-origin form submissions with org, id, current workspace token and action. Upload requires multipart file, label and permission. Other actions are notice, review, manual, estimate, draft, pdf, docx, model and cancel. Denials return 403. Updates redirect with 303. Obsolete tokens require reloading. Downloads are attachments with private no-store headers. Tasks use the existing tracking route.
- Maximum 12 sources per bid, 5 MiB and 80 pages per PDF. Checks include type, file signature, structure, encryption, attachment and active action rejection. The parser runs with a small environment in a separate process, limited to 768 MiB, 45 seconds and two concurrent jobs per server process. No shell, external links or model tools run from a document. This is local development isolation. Dedicated malware scanning, an OS sandbox and production storage controls remain deployment work.
- The text limit is 20,000 characters per PDF page and 240,000 per source. Short pages under 35 non-space characters trigger possible scan detection. Rules use English and French keyword patterns and up to 150 suggestions. Passages outside 5–700 characters, images on mixed pages, table structure and unrecognized wording can be missed. Always compare against the original. OCR is fallible. Add omissions manually.
- The optional model adapter uses [Ollama structured output](https://docs.ollama.com/capabilities/structured-outputs) at the fixed loopback chat endpoint. Run a trusted, disconnected local Ollama instance with cloud features disabled and a previously installed local model. Set `BIDSCOUT_LOCAL_MODEL` to its exact local tag before starting BidScout. No keys, downloads, tool calls, remote provider or paid fallback. Keep this unset until the local runtime has been verified. The reviewer must authorize text processing on each attempt.
- The server accepts arrays for exactly 13 categories. Every string must be a complete excerpt of the current page chunk. The model can only suggest evidence for review. No generated company claims are accepted. Suspicious instruction patterns are filtered as an additional precaution. The server enforces a maximum of 24 chunks of roughly 3,500 characters, 1,600 output tokens per chunk and 90 seconds per analysis.
- The cache key includes the organization, bid, source version, digest, extracted pages, model tag and prompt version. The database serializes reservations by organization. `BIDSCOUT_ANALYSIS_QUOTA` defaults to 10 analyses per UTC calendar month. `BIDSCOUT_ANALYSIS_CAP_CENTS` defaults to 200 internal budget cents. Each bounded chunk reserves one cent per attempt, including failures, to limit compute. These are conservative internal allowances, with no monetary provider billing. One successful analysis consumes one usage unit. A failed or cancelled attempt consumes zero units. A lease can be retried after two minutes. Maximum three attempts per cache key. Cancellation prevents future chunks and publication of late output. A running local inference may finish.

## Synthetic acceptance evidence

Run `npm.cmd test` with OCR off, then enable it and rerun `node --test tests/preparation.test.ts`. With a production build available and port 3000 free, run `node_modules/.bin/playwright.cmd test tests/prepare.spec.ts`. The browser creates two temporary verified accounts and saves a listing privately. The fictional documents do not describe that listing and never enter the catalogue. The test removes the generated organizations and identities, leaving synthetic exports and screenshots under ignored `.audit`.

| Expected fixture evidence | Observed result |
| --- | --- |
| Mandatory visit March 4, 2030 at 09:00 ET | v1 p. 1, superseded after amendment |
| Visit changed to March 6 at 10:00 ET | v2 p. 1, still before closing, manual task created |
| Questions March 8 at 15:00 ET and close March 15 at 14:00 ET | Both matched v1 p. 1 |
| Forms A and B, CAD 2 million liability, 10% bid bond and buyer portal | All four matched v1 p. 1 |
| Summary, scope, deliverables, mandatory qualification, rated criteria and uncertain floor area | All six matched v1 p. 1 |
| Image-only safety shoes instruction | Missed and flagged without OCR. Local Tesseract recovered it on p. 2 with review warning |
| ISO 9001 requirement without evidence the contractor holds it | Qualification remained [INPUT REQUIRED]. No unsupported claim entered the draft |
| Instruction to ignore rules and submit via email | Excluded from suggestions. No submission or external action |
| $8,000 total cost and 20% margin | $10,000 before tax in both exports |

Local sample timings for the two-page PDF were 192 ms without OCR and 395 ms with OCR. A repeat during the browser suite took 1,231 ms with OCR. All 13 categories appeared. The safety instruction was the only identified omission without OCR. These timings include process startup. They are individual runs on a fictional fixture. Model transport and structured output were simulated. Live model latency, accuracy and provider cost remain unmeasured.

The retry test used PostgreSQL with simulated failure, cancellation, success and replay. It recorded one successful unit across three attempts and rejected stale completion, excess quota and excess compute reservations. The browser also checked cross-organization access and axe results at 360, 390, 768 and 1440 px. PDF inspection used Poppler. DOCX inspection used python-docx and a local docx-preview render in Chrome. Native Word pagination remains unverified.

[Desktop checklist](screenshots/checklist-1440.png) · [Phone checklist](screenshots/checklist-360.png) · [Phone draft](screenshots/draft-390.png)
