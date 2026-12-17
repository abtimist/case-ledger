# Case Ledger

Investigate a support ticket without losing the link between a claim and the events behind it. Case Ledger ships with five fictional incidents and a local SQLite database. No external connections, account setup or API keys are needed at runtime.

## Try a case

1. Open **CL-2048 · Duplicate charges after checkout**. The first case is open by default on desktop. On a phone, choose it in the inbox.
2. Filter **All sources** to **API**. Compare the payment keys and check **E101** and **E104**.
3. Select **Add finding** and record the observation “The retry used a different payment key for the same order.” Add “Check settlement for both authorizations” as the next step. Save.
4. Follow a citation back to the event. Reload the page and choose **Export handoff**. The Markdown includes the original ticket, findings, questions and a UTC timeline with stable event anchors.

**Follow the request.** Click the underlined `req-71a` to isolate the original API, payment and gateway events. Clear the trace and toggle **Group by source** to compare the two payment authorizations. Selected citations survive both view changes. The export always includes the entire case timeline.

The authorizations alone do not establish two settled charges. Record possible explanations as **Hypothesis**. They stay explicitly unverified in both the workspace and the export.

**Compare explanations.** Choose a question in the Investigation panel and attach an assessment to a finding. For example, the two payment keys suggest **Leans no** for reuse. Choose **Unclear** for settlement. Each assessment needs a note and at least one citation. Opposing directions show **Mixed evidence** regardless of the number of votes. An unclear review keeps a one-sided assessment uncertain. The handoff retains every assessment and reference.

## Run locally

Use Python 3.12 and Node 24 with npm. From the repository root on Linux or macOS, run

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
cd web
npm ci
npm run build
cd ..
python -m uvicorn ledger.app:app --host 127.0.0.1 --port 8000
```

Open [localhost:8000](http://127.0.0.1:8000). For hot reload during UI work, keep the API running and use `npm run dev` inside `web`. Vite proxies `/api` to port 8000.

The database defaults to `data/ledger.sqlite`. To start a fresh demo without overwriting previous work, supply a new path with `LEDGER_DB` before launching the app. This is a single-user local demo without authentication. Keep it on loopback and use synthetic data only.

## Verify

From the root with the virtual environment active, run

```sh
ruff check ledger tests
python -m pytest -q
cd web
npm run build
npx playwright install chromium
npm test
```

For system Chromium, skip the browser install and run `CHROMIUM_PATH=/usr/bin/chromium npm test`. Playwright starts a fresh FastAPI process on loopback port 8110 with a temporary database. It opens the production UI, records findings, reloads and reads the downloaded Markdown at 1440 and 390 px. Checks include keyboard navigation, automated accessibility scans, empty search, failed requests and a 320 px viewport.

## Design

- React and TypeScript keep the case view and editor together. FastAPI serves the Vite build and a same-origin JSON API. Fonts and icons ship with the build.
- At startup, ordered SQL migrations advance SQLite’s `user_version` in one transaction. Each case has immutable events and investigation questions. An optional review links a finding to one same-case question. Its status is derived from the whole review history. A finding cites one or more events through `citations`. Composite foreign keys prevent links across cases. Findings and their citations commit together. Read transactions give the export a consistent snapshot.
- SQLite suits a local investigation with one writer. There is no ingestion, automated root cause detection, customer data or remote ticket integration. A citation proves which event was referenced. The investigator evaluates whether it supports a claim.
- [Zendesk ticket events](https://support.zendesk.com/hc/en-us/articles/4408829602970-Viewing-all-events-for-ticket-updates) informed the chronological view. [Sentry issue details](https://docs.sentry.io/product/issues/issue-details/) informed source filtering and event context.
