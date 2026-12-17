# Case Ledger · product and verification log

**Target task.** Turn a support report into a handoff another engineer can audit. The working branch is `work/case-ledger`. Keep `main` unchanged. The [runbook](../README.md) covers setup, limits and tests.

## Ranked decisions

| Rank | Problem observed | Decision | Check |
| --- | --- | --- | --- |
| 1 | No entry point for a new investigation. Only five preselected cases could reach export. | Allow a local case and manual evidence. Keep demo events fixed. | Done. Create, cite, reload and export on narrow and wide Chromium. |
| 2 | A save moved the phone viewport away from the export button. The only way to inspect the handoff was to download it. | Give a visible save result with a preview action. Download the same snapshot the engineer checked. | Next. Verify keyboard return, stale changes, failed reads and byte equality. |
| 3 | An incorrect manual entry persists. Overwriting cited text could change what a prior finding means. | Evaluate an append-only correction linked to the original. Preserve both records in old and new handoffs. | Test with a mistaken timestamp and a cited event before expanding scope. |
| 4 | Search already covers title, service, priority and ID. Source filtering and trace links already exist. | Defer extra filters until a larger synthetic queue demonstrates a retrieval failure. | Use a known-item task before adding controls. |

## Baseline lab run

On 17 December 2026, Chromium loaded the production UI served by FastAPI at `7d67ad62` with a fresh SQLite database. At each size, open the named demo from the inbox, check both events in the full timeline, click **Add finding**, enter an observation and a next step, then **Save finding**. Measure the handoff button’s top edge with `getBoundingClientRect().top` after focus settles, before any action that could auto-scroll. Both Markdown files contained the expected note and citations.

| Viewport in CSS pixels | Inputs | On opening | After save |
| --- | --- | --- | --- |
| 390 × 844 | CL-2048, E101 and E104 | [Phone](audit/before-390-case.png) | [Phone after save](audit/before-390-saved.png) · export at −984 px, above the viewport |
| 1440 × 900 | CL-2047, E202 and E204 | [Desktop](audit/before-1440-case.png) | [Desktop after save](audit/before-1440-saved.png) · export at 15 px |

Neither baseline viewport overflowed horizontally. The phone saved successfully but gave no explicit save confirmation or nearby handoff action. On both layouts the case body lacked a demo label. The phone hid the only synthetic-data label when the inbox closed. These are repeatable lab observations. No human usability study, competitor performance test or accessibility certification has been conducted.

## What informed the design

| Primary reference | Decision for this task |
| --- | --- |
| [Zendesk ticket updates](https://support.zendesk.com/hc/en-us/articles/4408829602970-Viewing-all-events-for-ticket-updates) | Adopt chronological history. Keep evidence visible when opening an investigation. Omit notification and automation administration. |
| [Sentry breadcrumbs](https://docs.sentry.io/product/issues/issue-details/breadcrumbs/) | Adapt timestamp, category and contextual data into a time, source and optional trace ID. Prefer a fixed UTC timeline for handoffs. Omit SDK ingestion. |
| [PagerDuty incident notes](https://support.pagerduty.com/actions/docs/add-note-to-an-incident) and [note editing](https://support.pagerduty.com/main/changelog/edit-and-delete-incident-notes-is-now-generally-available-for-all-customers) | Adopt short manual notes as a source. Keep interpretation separate from the source. Reject silent edits to cited evidence because a handoff relies on stable references. |
| [Nielsen’s usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | Show save outcomes near the next action. Keep entered text through failures and return focus on cancellation. |
| GOV.UK [colour](https://design-system.service.gov.uk/styles/colour/), [type scale](https://design-system.service.gov.uk/styles/type-scale/), [layout](https://design-system.service.gov.uk/styles/layout/) and [buttons](https://design-system.service.gov.uk/components/button/) | Use one primary action per stage. Pair priority colours with P1–P3 labels. Keep incident titles larger than section headings, with timestamps, traces and raw logs in monospace. Cap narrative line lengths at 72ch. |
| GOV.UK [focus](https://design-system.service.gov.uk/get-started/focus-states/) and [errors](https://design-system.service.gov.uk/components/error-message/), W3C [contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) | Preserve keyboard outlines in both themes. Target invalid fields and keep the draft. Check ordinary text against 4.5 to 1 and reflow at 320 CSS pixels. Respect reduced motion. |

## Resume checkpoint

The first local intake change adds migration 005. It separates local and demo cases, records event time and entry time, and deduplicates retries. The local path passed 41 Python tests and 9 Playwright tests, including 320 and 1440 px intake, literal markup, a failed save, a linked trace and reload. Fresh browser state made no off-origin HTTP requests during the tested intake path.

Next, implement rank 2, then repeat the baseline measurements in a clean database. Run both the Python and browser suites and the image replacement check. Record the new evidence here. Resolve the exact tip with `git ls-remote origin refs/heads/work/case-ledger` and compare to `git rev-parse HEAD` before resuming.
