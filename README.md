# Case Ledger

Trace a support ticket from the first report to a cited finding and a Markdown handoff. Case Ledger runs locally with SQLite and five fictional incidents. It needs no external connections, account setup or API keys at runtime.

![CL-2048 with aligned traces. The finding cites E101 and E104 for different payment keys. E102 and E105 show two authorizations. Settlement remains open.](docs/workspace.png)

[View the desktop in dark mode](docs/workspace-dark.png) · [Read the example Markdown handoff](docs/example-handoff.md) · [Run the seeded walkthrough](#try-the-seeded-walkthrough)

The same investigation on a phone, from inbox to export

| Choose a case | Follow a trace | Review the handoff |
| --- | --- | --- |
| [![Demo inbox with five cases](docs/phone-inbox.png)](docs/phone-inbox.png) | [![Three events linked by req-71a with UTC times and citation controls](docs/phone-trace.png)](docs/phone-trace.png) | [![Markdown preview showing the finding and both citations](docs/phone-handoff.png)](docs/phone-handoff.png) |

These Chromium screenshots show the same synthetic case at 1440 and 390 CSS pixels. The walkthrough adds one finding to a fresh database. [See the phone trace in dark mode](docs/phone-trace-dark.png) or [compare the previous and current designs](docs/DESIGN.md#matched-screens).

## Find a case by trace ID

Type `req-71a` into the inbox search field. The matching row shows the trace and its event count. Press Tab and Enter to open CL-2048 with three matching events. Choose **Clear** beside the trace to see the full timeline. The handoff always includes the whole case.

Case ID, title, service and priority accept partial, case-insensitive searches. Trace IDs use the complete, case-sensitive value with surrounding whitespace ignored. The same ID can occur in separate cases. Check the service and case ID on each row before opening it. The trace filter stays in the current tab. Opening a case link in a new tab loads its full timeline. Reload the inbox for changes made elsewhere.

## Start a local investigation

Choose **New case** from the inbox. Enter a title, impact summary and priority. Optionally name the service and ask a yes/no question. Select **Add evidence**, enter the event time in UTC and paste up to 2,000 characters of plain text. Reuse a trace ID to connect related events across sources. Select at least one event and save an observation or unverified hypothesis.

If the app can’t verify a save, leave the form open and choose **Save evidence** again without editing. The retry uses the same request ID, so a missing acknowledgment won’t create a second event. Closing the form or reloading discards the draft. After a save, each filter stays active if the new event matches it. Checked citations stay selected.

When **Finding saved** appears, choose **Preview handoff** in the top bar. Inspect the Markdown, including the evidence behind each citation. **Download Markdown** saves the exact file you reviewed, even if a second tab has since added a finding. To include later changes, close the preview and open it again. Reload the workspace to refresh the timeline and findings from another tab.

The **Local cases** and **Demo cases** sections share one server-side SQLite database. A local case is visible to anyone who can reach that instance. There is no sign-in, encryption provided by the app, redaction or deletion workflow. Use a private loopback instance and **synthetic, non-sensitive text only**. Saved evidence is append-only. Exports include every event, even if the timeline is filtered. Review entries before saving or sharing a file.

Keep the host port bound to loopback. The app accepts requests named `127.0.0.1`, `localhost` or `[::1]`. A Host check cannot authenticate the caller or make a shared deployment private. See the [security review and remaining limits](docs/SECURITY.md) and the [product decisions and verification log](docs/PRODUCT.md).

### Correct a cited event

[Follow the one-minute PX-41 payment handoff](docs/PX-41.md) to compare the original download with the one saved after a late gateway receipt changed the conclusion. See the corrected evidence on [desktop](docs/audit/px41-focus-1440.png) or [a narrow phone](docs/audit/px41-focus-320.png).

For a local event, choose **Add correction**. Expand **Original evidence** to check the source, then describe the mistake, the corrected value and how you verified it. Use up to 600 characters of synthetic text. Choose **Save correction**. If the response is lost, retry the same entry in the open form.

For example, a carrier receipt at 09:41 UTC was entered as 09:14 UTC. The difference changes whether the shipment met a 09:30 cutoff. The timeline keeps the original time and position. A dated note appears above the entry, with any earlier corrections available underneath the newest one. Source and trace filters still use the original fields.

When [reopening a case](docs/PRODUCT.md#reopening-a-case-from-the-inbox), check the citation beside each finding. It says whether the latest correction was recorded before or after that finding. **See correction** means the timestamps tied. Select the citation to check the correction against the original entry. Questions keep their assessments and flag corrected evidence. If the interpretation changes, add a new cited finding.

Reopen **Preview handoff** to export the latest context. The same event anchor includes all correction notes and the original entry. Earlier downloads and open previews keep their original contents. Demo evidence stays fixed.

In the [example handoff](docs/audit/reader-after.md), two observations disagree about the cutoff. The note beside E506 tells you whether the latest correction was recorded before or after each finding. A timestamp tie keeps **(see correction)**. Follow the link to check the receipt against E507. Timing alone cannot tell you whether the author considered the correction.

[Read the handoff audit](docs/PRODUCT.md#reading-a-handoff-without-the-app) or [try a 48-event investigation](docs/PRODUCT.md#repeat-the-exercise-without-a-walkthrough) with a disposable synthetic database.

## Try the seeded walkthrough

1. Open **CL-2048 · Duplicate charges after checkout**. The first case is open by default on desktop. On a phone, choose it in the inbox.
2. Follow `req-71a` from **E101** to see the first request, authorization and timeout. Clear the trace. Filter **All sources** to **API**, compare the payment keys and check **E101** and **E104** under **Cite**.
3. Under **Questions to check**, choose **Did the retry reuse the original payment key?** Set **Assessment** to **Leans no** and record the observation “The retry used a different payment key for the same order.” Add “Check settlement for both authorizations.” as the next step. Save. Clear the source filter to see both requests in context.
4. Follow a citation to its event. Choose **Back to finding** or press Escape within that event to return to the same citation, filters and scroll position. Reload the page and choose **Preview handoff**. The Markdown includes the original ticket, findings, questions and a UTC timeline with stable event anchors.
5. Check the E101 and E104 references, then choose **Download Markdown** to save `CL-2048-handoff.md`. Use **Back to case** or Escape to return. With a keyboard, Tab from the close button to the Markdown, use Page Down to read, then Tab to the download button.

**Follow the request.** Click the underlined `req-71a` to isolate the original API, payment and gateway events. Clear the trace and toggle **Group by source** to compare the two payment authorizations. Selected citations survive both view changes. The export always includes the entire case timeline.

The journal opens in cream and ink by default. Choose `[dark]` or `[light]` to switch themes. The browser remembers the choice when storage is available. On narrow phones, `<-` returns to the inbox. Under **Cite**, `[ ]` marks an available event and `[x]` marks a selected one.

The authorizations alone do not establish two settled charges. Record possible explanations as **Hypothesis**. They stay explicitly unverified in both the workspace and the export.

**Compare explanations.** Choose a question in the Investigation panel and attach an assessment to a finding. For example, the two payment keys suggest **Leans no** for reuse. Choose **Unclear** for settlement. Each assessment needs a note and at least one citation. Opposing directions show **Mixed evidence** regardless of the number of votes. An unclear review keeps a one-sided assessment uncertain. The handoff retains every assessment and reference.

## Run in one container

Build locally with Docker BuildKit. A named volume keeps the SQLite file across replacements. The application runs as UID 10001 with a read-only root filesystem.

```sh
docker build -t case-ledger:local .
docker run --rm --read-only -p 127.0.0.1:8000:8000 -v case-ledger-data:/data case-ledger:local
```

Open [localhost:8000](http://127.0.0.1:8000). No separate database or UI server is required. The Dockerfile also targets Podman with support for build secret mounts. For a build network with a private certificate authority, add `--secret id=build_ca,src=/etc/ssl/certs/ca-certificates.crt` to the build command, pointing to the trusted public CA bundle. The build reads this file during dependency installation only.

### Back up and restore a stopped database

Stop the app first. Use the same image for both steps. A snapshot includes **all cases**, findings, corrections and request receipts. Keep it private and outside the checkout. It is unencrypted and stays on the Docker host. Record the image and volume IDs. Docker volume pruning can remove unused snapshots.

The following shell function creates a fresh Docker volume on every call. Only the setup command runs as root, with just the new empty volume mounted. The copy runs as UID 10001 with the input mounted read-only and Docker copy-up disabled.

```sh
copy_ledger_volume() (
  docker volume inspect "$1" >/dev/null || exit 1
  target=$(docker volume create) || exit 1
  echo "New volume $target" >&2
  docker run --rm --read-only --network none --user 0:0 \
    --mount "type=volume,src=$target,dst=/data,volume-nocopy" case-ledger:local \
    python -c 'import os
if os.listdir("/data"): raise SystemExit("Expected an empty volume")
os.chown("/data", 10001, 10001)
os.chmod("/data", 0o700)' || exit 1
  docker run --rm --read-only --network none \
    --mount "type=volume,src=$1,dst=/source,readonly,volume-nocopy" \
    --mount "type=volume,src=$target,dst=/data,volume-nocopy" case-ledger:local \
    python -m ledger.snapshot /source/ledger.sqlite /data/ledger.sqlite >&2 || exit 1
  echo "$target"
)

backup=$(copy_ledger_volume case-ledger-data) && echo "Backup $backup"
```

To restore, use the saved backup ID as `$backup`. Start the app on the new copy only after the command succeeds.

```sh
restored=$(copy_ledger_volume "$backup") &&
  docker run --rm --read-only -p 127.0.0.1:8000:8000 \
    --mount "type=volume,src=$restored,dst=/data,volume-nocopy" case-ledger:local
```

Open [localhost:8000](http://127.0.0.1:8000), search for a known trace, confirm the case ID and follow the citations. Compare a new Markdown download with the one saved before backup. Keep the original and snapshot until you have verified recovery.

The Docker rehearsal used Python 3.12.16, SQLite 3.40.1, schema version 7 and `DELETE` journal mode. It covered a stopped writer on the same build. Upgrades, downgrades, other journal modes and power loss remain untested.

For local files, run `python -m ledger.snapshot SOURCE NEW_FILE` once to back up and again with the backup as input to restore. SQLite’s backup API stages the copy in the destination directory. The command checks the schema, integrity and foreign keys before publishing with a hard link on a compatible local filesystem. It refuses existing files or destination journals. After ten busy or locked retries at 100 ms intervals, it stops. Close any remaining writers and retry in a quiet window with a fresh destination.

## Run without a container

Use Python 3.12 and Node 24 with npm. From the repository root on Linux or macOS, run

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
cd web
npm ci
npm run build
cd ..
python -m uvicorn ledger.app:app --host 127.0.0.1 --port 8000 --log-config ledger/logging.json
```

Open [localhost:8000](http://127.0.0.1:8000). For hot reload during UI work, keep the API running and use `npm run dev` inside `web`. Vite proxies `/api` to port 8000.

Keep `--log-config ledger/logging.json` in the command. The container uses it too. Look for `"event": "ready"` at startup. [Server diagnostics](docs/SECURITY.md#diagnostic-output) retain the event, severity and recognized HTTP method and status. Running Uvicorn with its default logging can print request paths and exception details.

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

For system Chromium, skip the browser install and run `CHROMIUM_PATH=/usr/bin/chromium npm test`. Playwright starts a fresh FastAPI process on loopback port 8110 with a temporary database. It opens the production UI, records findings, reloads and compares the UTF-8 bytes of the preview text with the downloaded files for demo and manual cases. A second tab changes a case between preview and download. Checks include keyboard navigation, automated accessibility scans, empty search, failed requests, 320 px width and 320 px landscape height.

To repeat the [keyboard-only investigation](docs/PRODUCT.md#keyboard-only-investigation), run `npm test -- keyboard.spec` from `web` with the same Chromium setup. On narrow screens, follow **Inbox** to return to the case link. Shift+Tab takes you back to search from the first result.

For the [separate visual review](docs/DESIGN.md#repeat-the-review), run `LEDGER_REVIEW=1 npm test` from `web` with the same Chromium setup. This writes viewport screenshots to `web/test-results/`, checks six downloads against their previews and prints frame measurements. The [motion comparison](docs/DESIGN.md#citation-timing) explains how to repeat the test with the old animation as a control.

To exercise the image after building it and installing the browser dependencies, run `tests/check-image.sh` at the repository root. Set `CHROMIUM_PATH` as above if using a system browser. The script runs the browser suite on loopback port 8110, stops the writer, takes a SQLite snapshot and restores it to a third disposable volume. It compares SHA-256 hashes of demo and manual handoffs after restore and again after restart. Set `CONTAINER_ENGINE=podman` to select Podman.

## Design

- React and TypeScript keep the case view and editor together. FastAPI serves the Vite build and a same-origin JSON API. The [interface](docs/DESIGN.md#applying-the-opencode-reference) uses local monospace fonts, text controls and an original Case Ledger wordmark. Vite writes dependency notices to `web/dist/licenses.md`.
- Each preview fetches the full Markdown once with caching disabled. The browser displays the file as plain text and uses the same in-memory Blob for downloads. Failed reads offer a retry. Reopening requests a fresh export. No server-side archive of previous exports is kept.
- At startup, ordered SQL migrations advance SQLite’s `user_version` in one transaction. A local case can start empty, with one optional investigation question. Migration 005 labels existing cases as demos. Manual events retain UTC occurrence and recording times. The intake forms use unique request IDs so a retry does not add a second case or event. An optional review links a finding to one same-case question. Its status is derived from the whole review history. A finding cites one or more events through `citations`. Composite foreign keys prevent links across cases. Findings and their citations commit together. Read transactions give the export a consistent snapshot.
- Each open editor sends a UUID in the `Idempotency-Key` header. A receipt in `finding_requests` commits with the finding. Retrying after a lost response returns the case without duplicating a note. Reusing that key with different content returns HTTP 409. A new editor starts a new submission.
- Migration 006 adds `corrections` with a composite foreign key to the original case and event. The app only appends notes. SQLite assigns each note a sequence number and a UTC recording time. The note and its `intake_requests` receipt commit together. The original finding and assessment stay intact. Anyone with direct database access can still change the file.
- Migration 007 indexes events by trace and case ID. After a short pause in typing, a valid trace candidate goes to the same local server in a read-only `POST /api/trace-matches` request. The body keeps the query out of URLs. The response contains only matching case IDs and per-case counts. No evidence text is searched or returned by this endpoint.
- SQLite suits a local investigation with one writer. Input is manual. The app has no network targets, file uploads, automated root cause detection or remote ticket integration. A citation proves which event was referenced. The investigator evaluates whether it supports a claim.
- [Zendesk ticket events](https://support.zendesk.com/hc/en-us/articles/4408829602970-Viewing-all-events-for-ticket-updates) informed the chronological view. [Sentry issue details](https://docs.sentry.io/product/issues/issue-details/) informed source filtering and event context.
