# Case Ledger security and production hygiene

20 December 2026 · Initial review from `153371831bcbb6639779e6560a4c1e06294b73fb` with the two changes below. The cache follow-up started from `6f603b2`. This is a source review and a set of local functional checks. [OWASP ASVS 5.0.0](https://owasp.org/projects/asvs/) supplies the chapter map. No certification or production readiness is implied.

**Use one private loopback instance, one user and fictional, non-sensitive data.** Anyone who can reach the service can read and change investigations. Preserve the loopback binding in [both launch methods](../README.md#run-in-one-container). The Docker listener uses all interfaces inside the container. Never publish its port on all host interfaces. Use a private data directory and restrict access to exports and all-case backups.

## What changed

- **P1 · Hostname check.** The default in-process test client received 200 for both the UI and inbox before the change. The application now applies FastAPI's trusted-host middleware to both, with redirects disabled. Its default test hostname receives 400. The inbox still works with `127.0.0.1`, `localhost` and `[::1]` with ports. This checks the requested name. It does not verify the peer address. Custom hostnames and forwarded public URLs are outside the supported setup.
- **P1 · HTTP dependency.** Both lockfiles pinned Starlette 1.10.0. It fell in the affected ranges of four maintainer notices. Patched releases begin at [1.11.0](https://github.com/Kludex/starlette/security/advisories/GHSA-g2cf-gvmv-xqv6), [1.11.1](https://github.com/Kludex/starlette/security/advisories/GHSA-r9ph-x68w-rx5r) and 1.11.2 ([first notice](https://github.com/Kludex/starlette/security/advisories/GHSA-c375-xmjr-3hg8), [second notice](https://github.com/Kludex/starlette/security/advisories/GHSA-x93w-7jmp-whwp)). Both pins now use [1.11.2](https://pypi.org/project/starlette/1.11.2/). This is a version comparison. Applicability to individual code paths was not tested.

## Evidence matrix

**Shared deployment is outside scope.** Identity, role and record-level authorization, encrypted storage, a TLS boundary and an attributable audit trail are absent from the app. No operational controls for these have been verified.

Pass means the named narrow check held. Fail identifies an absent control or concrete gap. N/A means not applicable to this local design. Unverified marks outstanding assurance work. P1 concerns the current data or request boundary, P2 covers reliability or a release prerequisite, P3 covers maintainability. A shared deployment would require a separate review.

Paths below use `ledger/` for Python application files, `ledger/migrations/` for numbered SQL, `web/src/` for UI files and `tests/` for Python tests. Line references describe the reviewed change.

### 1. Constants, configuration and time · V13, V15

| Check | Result | Priority | Evidence and limits |
|---|---|---|---|
| Hardcoded incidents and dates | Pass | P3 | 002_demo.sql:1–26 identifies fictional records. tests/review.py:24–51 fixes a separate practice timeline. No fixed calendar dates found in application Python or UI TypeScript. |
| UTC consistency | Pass | P2 | Intake.tsx:60,89–98,214–217 uses UTC and appends Z. intake.py:56–64 requires seconds and a real calendar date. Timeline.tsx:33,73,134 uses UTC. 001_ledger.sql:35 and 006_evidence_corrections.sql:7 record UTC milliseconds. handoff.py:19–24 labels ties without inventing order. |
| URLs, ports, paths | Pass | P1 | README.md:71,129,134 binds 127.0.0.1 and describes LEDGER_DB. app.py:240–242,316 resolves the static directory and local database. Dockerfile:12,23–26 uses /data and 8000. web/vite.config.ts:4 targets the local API. tests/serve.py:13–16 and tests/review.py:67–71 isolate test ports 8110 and 8131. |
| Duplicated limits | Fail | P2 | app.py:29–31 caps citations at 50. Investigation.tsx:166–203,283 mirrors text bounds but permits more selections. The server explains the limit on rejection. The editor does not prevent exceeding it. |
| UI defaults and examples | Pass | P3 | Intake.tsx:21–52,68–107 keeps field hints separate from submitted values. data.ts:86–112 sets a 180 ms delay before lookup and 8 s timeout. main.tsx:374–399 uses a 760 px breakpoint for navigation. These values affect presentation and retry behavior. |

### 2. Data and access boundaries · V1–V4, V6–V8, V13–V16

| Check | Result | Priority | Evidence and limits |
|---|---|---|---|
| Recorded credentials and bundle | Pass | P1 | Local text review of 169 unique UTF-8 blobs reachable from the 19 baseline commits, the proposed files and four text build outputs. No confirmed private-key markers, common credential prefixes, credential URLs, literal secret assignments or Vite environment references. One broad match in minified JS at line 8 was an unquoted expression. No tracked environment files, databases, key files or built source maps found. Binary content, other refs and unknown formats remain unverified. |
| Hostname boundary | Pass | P1 | app.py:103–109,241 and test_hosts.py:9–23 apply the same allowlist to API and static UI. Five in-process checks. The container still requires the explicit loopback publication above. |
| Identity, ownership, roles, frontend gates | N/A | P1 | README.md:31–33 and app.py:110–238. No authentication, user ownership, sessions, per-user API checks or roles. No frontend-only login or permission claims. Each route is available to any reachable caller. This rules out shared or public use. |
| Server-side business checks | Pass | P1 | intake.py:14–69,90–97,121–130 restricts fields, source, event ownership and demo edits. app.py:20–39,199–205 requires unique citations and same-case reviews. 001_ledger.sql:39–46 and 003_question_reviews.sql:2–9 add foreign keys. test_ledger.py:77–80,90–100,135–139 covers rollback and scope. |
| SQL and rendering | Pass | P1 | app.py:54–81,129–131,188–222 and intake.py:74–85,101–129 bind values. db.py:22–41 executes bundled migrations and interpolates only the internal migration index. Timeline.tsx:245 and Handoff.tsx:100–102 display text. handoff.py:5–12,27–29,82–108 escapes prose and indents local evidence. No application raw-HTML insertion found. External Markdown viewers may interpret text differently. |
| CORS | Pass | P1 | app.py:103–111 has no cross-origin grant. data.ts:42–55,95–104 uses relative paths. The Vite proxy is development-only. Browser origin restrictions do not authorize callers. |
| Request limits | Fail | P2 | app.py:27–39 and intake.py:36–69 limit parsed fields. No whole-body cap, request rate limit or length cap on individual finding reference strings was found. No load tests were run. |
| Case-data cache policy | Pass | P1 | app.py:243–257 sets `Cache-Control: no-store` on /api/ responses, including validation errors and application-generated 500s. test_cache.py:23–82 covers case work, export, errors and exclusions. |
| Browser headers only · 2.8 | Pass | P2 | app.py response_policy sets a same-origin CSP with framing and objects disabled, nosniff and no-referrer. test_cache.py checks local responses including export and errors. Vite serves its own development HTML. Rate limiting remains open under 2.8. |
| Validation response privacy | Pass | P1 | app.py:260–313 replaces FastAPI's default draft echo on 422. Only the field location, fixed guidance and required error type are returned. Unknown field names are omitted. test_validation.py checks nested fields, indices, missing fields, header errors and no-store. Intake.tsx:237–249 and Investigation.tsx:79–88 keep the draft and identify the field to correct. |
| Logging and diagnostics | Pass | P2 | [Diagnostic output](#diagnostic-output) covers the configured local and container launches and snapshot command. diagnostics.py:7–37 writes only approved fields. snapshot.py:63–81 returns fixed messages. Other launchers and external log collectors remain unverified. |
| Storage and export | Pass | P1 | snapshot.py:24–60 stages a 0600 file, checks schema, integrity and foreign keys, then publishes without replacing an existing file. Handoff.tsx:35–54 downloads the reviewed blob. README.md:31,78–80 documents plaintext, whole-case exports and all-case archives. The database inherits OS permissions. Browser download permissions and retention are outside application control. |

### 3. Failure handling and state · V2, V4, V16

| Check | Result | Priority | Evidence and limits |
|---|---|---|---|
| Error visibility | Pass | P2 | main.tsx:34–51 deliberately tolerates disabled theme storage. Lines 78–82,164–189 distinguish failure, loading and empty results. Intake.tsx:238–264 keeps the form available and Handoff.tsx:75–94 blocks download until a preview loads. |
| External calls and retries | N/A | P1 | No external integration in ledger Python or web/src. Dockerfile:24–25 checks only loopback with a three-second timeout. The Chromium walkthrough observed zero off-origin page requests. Builds still fetch packages. |
| Local reads and retries | Fail | P2 | data.ts:51–65 cancels obsolete requests but sets no deadline on inbox or detail reads. Trace lookup has an 8 s limit. Intake.tsx:228–235, Investigation.tsx:62–68 and Handoff.tsx:22–27 use 15 s. Retry is manual. |
| Empty and nested data | Pass | P2 | app.py:42–51,61–94 initializes empty collections, optional reviews and open questions. Lines 229–230 prevent a finding-free export. test_ledger.py:23–35,101–124 covers empty handoff and conflicting evidence. |
| Duplicate writes and races | Pass | P1 | db.py:8–17 serializes writers. intake.py:133–165 and app.py:175–223 compare request fingerprints. test_ledger.py:163–196 checks restart, conflict and concurrent submissions. The UI supplies an ID per open form. Direct finding submissions without the optional key have no deduplication guarantee. |
| Refresh and drafts | Pass | P2 | README.md:27–31, Intake.tsx:169–179, Investigation.tsx:39–48. Unsaved drafts and retry IDs live only in the open editor. Reload discards them. If a response is lost, retry unchanged before closing or check saved findings before re-entering. Saved findings survived reload in Chromium. |

### 4. Data volume and lifecycle · V2, V13, V15

| Check | Result | Priority | Evidence and limits |
|---|---|---|---|
| Bounded reads | Fail | P2 | app.py:53–94,110–132 loads whole lists and case histories. main.tsx:121–128 filters in memory. intake.py:74–76,101–103 uses maximum numeric suffixes for new IDs. No pagination or case-size guarantee. Keep complete handoffs if paging the UI later. |
| Query count | Pass | P2 | One synthetic CL-2048 snapshot used seven SELECTs in SQLite's trace callback. app.py:53–94 collects rows by case and joins them in memory. No per-event SQL loop. A finding write reads the case twice at lines 183 and 223. |
| Index coverage | Fail | P2 | 001_ledger.sql:27, 006_evidence_corrections.sql:11 and 007_trace_lookup.sql:2 index timeline, corrections and trace lookup. SQLite 3.53.1 reported table scans for case-only filters on citations and reviews. Their primary keys start with finding_id. Measure larger fixtures before adding indexes. |
| Cleanup | Pass | P2 | db.py:14–17 closes connections even on failure. Handoff.tsx:43–54 cancels loads and revokes blob URLs. main.tsx:387–394 removes listeners. snapshot.py:29–60 uses temporary staging and closed connections. |
| Version and migration integrity | Pass | P1 | db.py:20–41 checks sequence and newer versions, applies complete statements in a transaction. test_ledger.py:141–160 preserves earlier citations. test_snapshot.py:12–68 exercises an independent file. Fresh schema 7 returned integrity ok and zero foreign-key violations. Startup does not verify historical migration checksums. |

### 5. Product and code scope · V4, V15

| Check | Result | Priority | Evidence and limits |
|---|---|---|---|
| Demo and real persistence | Pass | P2 | main.tsx:280,368,443 reads the same API for both origins. 005_local_cases.sql:2–6 records provenance. intake.py:90–97 fixes demo evidence while app.py:175–223 permits cited findings. The built JS contained neither the fixture account nor the example trace literal. |
| Routes and tables | Pass | P3 | The eight business routes at app.py:110–238 have callers in main.tsx:280,368, data.ts:95, Intake.tsx:223–228, Investigation.tsx:62 and Handoff.tsx:22. The nine tables in migrations 001–006 participate in case assembly or write receipts. FastAPI schema generation remains enabled at app.py:103 despite disabled documentation UIs. Confirm whether the schema endpoint is needed before distribution. |
| Patch size and complexity | Pass | P3 | The initial review added one middleware registration in app.py:10,105–109 and two matching version pins. tests/client.py:8–9 gives in-process tests the documented base URL. No new service, runtime dependency family, auth layer or export rewrite. |
| Inconsistent patterns | Fail | P3 | intake.py:133–165 and app.py:185–198,218–222 use separate receipt stores with different key scope and optionality. Document their distinct guarantees before consolidating. The client and server citation limits also diverge as noted above. |

### 6. Build, maintenance and supply chain · V13, V15

| Check | Result | Priority | Evidence and limits |
|---|---|---|---|
| Dead imports and comments | Pass | P3 | Ruff passed on ledger and tests. web/tsconfig.json:8–12 enforces strict typing and unused locals and parameters. No TODO, FIXME, XXX or HACK markers found in application Python or TypeScript. Comments at db.py:32 and Handoff.tsx:48 explain actual constraints. |
| Dead exports and type coverage | Unverified | P3 | No complete reachability analysis for exported components or functions. No explicit TypeScript any or suppression directives found in app source. data.ts:58–59,106–107 trusts decoded JSON. Investigation.tsx:264 assumes the parent aside exists. app.py:53 returns a bare dict. Library checks are skipped and browser tests lie outside the src typecheck. |
| Dependency pins | Pass | P1 | requirements.txt:11,23,38 and requirements-dev.txt:44 agree with the tested environment. uv checked 23 installed packages. web/package.json:10–25 pins 12 direct packages. All 78 non-root lock entries had registry URLs and integrity metadata. See the Starlette correction above. |
| Full advisory coverage | Unverified | P1 | The [FastAPI range checked](https://github.com/fastapi/fastapi/security/advisories/GHSA-f56c-v883-vx8r) excludes 0.168.1. The [Vite beta](https://github.com/vitejs/vite/security/advisories/GHSA-qppr-rxr4-jjq2) and [earlier stable ranges](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7) exclude 8.4.4. The [React server packages](https://github.com/facebook/react/security/advisories/GHSA-xqc2-xf4c-x3h3) were absent from the lock. [Uvicorn's project page](https://github.com/Kludex/uvicorn/security/advisories) listed no advisories at review. These samples do not cover every direct or transitive dependency, native library or image. |
| Reproducibility | Fail | P2 | Dockerfile:1,11 uses moving base tags. Python requirements pin versions without distribution hashes. Record image digests and use verified package hashes before a distribution build. |
| Build context and ignores | Fail | P2 | .dockerignore:1–16 allows only selected inputs, including the whole web/src subtree. Dockerfile:4–8,15–22 uses temporary CA mounts, copies the UI build and runs as 10001. .gitignore:1–12 covers .env, SQLite and build output but misses .env variants and arbitrary exported Markdown. Keep private files and exports outside the tree. |

## Repeat the focused checks

After [local setup](../README.md#run-without-a-container), activate the virtual environment and use the documented Chromium configuration. From the repository root run

```sh
ruff check ledger tests
ruff format --check ledger tests
python -m pytest -q tests/test_hosts.py tests/test_ledger.py tests/test_intake.py::test_invalid_case_is_not_created tests/test_snapshot.py::test_restore_to_independent_file_preserves_investigation -k 'not markdown_preserves_plain_notes'
cd web
npm run build
npm test -- -g 'Cite two events|Download the reviewed bytes|Correct cited evidence|Keyboard only from inbox|Exact trace lookup|Reused trace IDs'
```

The focused run passed 34 Python checks and 10 Chromium scenarios across 320, 390 and 1440 px. A separate README launch with a new LEDGER_DB followed E101/E104 for key reuse and E102/E105 for authorizations. All four citations returned focus. Settlement stayed **Unclear** and the 1,775-byte download matched its preview. The practice launcher at tests/review.py:64–71 also loaded 25 cases, with 48 events and three trace matches in CL-2060.

## Case-data cache follow-up

On the earlier build only successful trace lookups and handoffs explicitly opted out of caching. Inbox and case reads, finding creation, a missing case (404), an export without a finding (409) and ordinary validation errors (422) omitted that instruction.

Run `python -m pytest -q tests/test_cache.py tests/test_hosts.py` at the repository root. The cache tests cover all eight business routes, a simulated application failure and non-API exclusions. The generic 500 response is handled separately because Starlette generates it outside normal middleware. The application does not control responses generated by a proxy or network failure.

The local production and Vite development walkthroughs each saved two findings on CL-2048, followed four citations and downloaded exactly the previewed bytes. The development server retained its own HTML cache policy. An isolated container returned the same JavaScript ETag with 200 and then 304 on revalidation. The inbox health check remained successful.

The follow-up passed all 84 Python tests and 26 Chromium tests locally. To stay offline, the Docker check used the cached Case Ledger runtime with a fresh copy of the application, the production UI build and the pinned Starlette package. All 14 runtime versions matched requirements.txt. The same 26 browser tests passed against that image. The image check used its temporary ID and verified nine handoff hashes across independent restore and restart. A clean rebuild of the repository Dockerfile was outside this check.

The directive concerns HTTP caches. It cannot erase an earlier download or change a preview already held by the browser. Close and reopen the preview to include a new correction. Keep exported files private. No live security scanning, exploit testing, customer data or human study was involved.

## Diagnostic output

This follow-up starts at `02076f8`. The row numbers follow the original 35-item checklist, in order. The baseline evidence comes from source and configuration inspection.

| Checklist row | Before | Change and evidence | Residual status |
| --- | --- | --- | --- |
| 14 · 2.9 · Sensitive data in logs or errors | Gap. The earlier 422 fix protected response bodies. The documented Uvicorn launch still formatted the peer, request path and query, and could print exception details. Snapshot output included filenames. | [The handler](../ledger/diagnostics.py) constructs a new record from an allowlist. [The logging configuration](../ledger/logging.json) is used in README.md:131, Dockerfile:26 and both test launchers. The snapshot CLI uses fixed outcomes for success, usage and expected failures. [Four checks](../tests/test_diagnostics.py) verify the output, including a synthetic exception with stack information. | Pass for the documented diagnostics. Keep the launch option and use only fictional data. |
| 16 · 3.2 · Stack traces or local paths in API errors | Pass for the reviewed API responses. app.py:252–264 already returned a generic 500 and safe 422 guidance. | Retained without changes. test_cache.py:65–78 checks a simulated interruption. test_validation.py checks the allowed response fields. A rejected finding kept its draft and citation, focused the next-step field and saved once after correction. | Pass for the tested responses. The logging change has no effect on the response contract. |

Each line contains a fixed event and severity. A recognized request can add the method and numeric status. Diagnosing a failure now requires the action and status, since request identifiers, paths, free text and tracebacks are intentionally omitted. The config covers the server process after logging starts. A custom launcher, startup errors before configuration, shell history, browser tooling and external collectors are outside this check. Loopback access still provides no identity or ownership checks.

**Repeat locally** with the virtual environment active and `CHROMIUM_PATH` set if needed.

```sh
ruff check ledger tests
ruff format --check ledger tests
python -m pytest -q
(cd web && npm run build && npm test)
```

Use the [local command](../README.md#run-without-a-container) with a fresh `LEDGER_DB`, then follow [PX-41](PX-41.md). On CL-2048, cite E101, choose **Add finding**, enter an observation and paste two tab-separated words into **Next step**. Submit, replace the tab with a space and retry. Expect a 422 followed by a 201, with no submitted text in the error or diagnostic output.

**Local results.** 97 Python tests and 27 Chromium tests passed. In the separate PX-41 and form walkthrough, all 59 server lines matched the field allowlist. The original 1,007-byte handoff stayed unchanged. The fresh 1,779-byte version included the late correction. Both matched their previews and all five citation visits returned focus. Reopening the corrected case at 320, 390 and 1440 px in both themes with reduced motion produced six matching downloads.

**Container check.** A read-only container ran the Dockerfile command as UID/GID 10001 with networking disabled except internal loopback. The cached runtime used a read-only mount of the candidate code, UI build and pinned Starlette package. All 14 runtime pins matched. UI, inbox, validation, corrected save and handoff passed, and all 13 server lines matched the allowlist. This check did not rebuild the Dockerfile from scratch.
