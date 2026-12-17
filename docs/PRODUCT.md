# Case Ledger · product and verification log

**Target task.** Turn a support report into a handoff another engineer can audit. The working branch is `work/case-ledger`. Keep `main` unchanged. The [runbook](../README.md) covers setup, limits and tests.

## Ranked decisions

| Rank | Problem observed | Decision | Check |
| --- | --- | --- | --- |
| 1 | No entry point for a new investigation. Only five preselected cases could reach export. | Allow a local case and manual evidence. Keep demo events fixed. | Done. Create, cite, reload and export on narrow and wide Chromium. |
| 2 | A save moved the phone viewport away from the export button. The only way to inspect the handoff was to download it. | Confirm the save and keep preview in reach. Download the same snapshot the engineer checked. | Done. Verified keyboard return, concurrent changes, failed reads and byte equality. |
| 3 | An incorrect manual entry persists. Overwriting cited text could change what a prior finding means. | Evaluate an append-only correction linked to the original. Preserve both records in old and new handoffs. | Test with a mistaken timestamp and a cited event before expanding scope. |
| 4 | Search already covers title, service, priority and ID. Source filtering and trace links already exist. | Defer extra filters until a larger synthetic queue demonstrates a retrieval failure. | Use a known-item task before adding controls. |

## Baseline lab run

On 17 December 2026, Chromium loaded the production UI served by FastAPI at `7d67ad62` with a fresh SQLite database. At each size, open the named demo from the inbox, check both events in the full timeline, click **Add finding**, enter an observation and a next step, then **Save finding**. Measure the handoff button’s top edge with `getBoundingClientRect().top` after focus settles, before any action that could auto-scroll. Both Markdown files contained the expected note and citations.

| Viewport in CSS pixels | Inputs | On opening | After save |
| --- | --- | --- | --- |
| 390 × 844 | CL-2048, E101 and E104 | [Phone](audit/before-390-case.png) | [Phone after save](audit/before-390-saved.png) · export at −984 px, above the viewport |
| 1440 × 900 | CL-2047, E202 and E204 | [Desktop](audit/before-1440-case.png) | [Desktop after save](audit/before-1440-saved.png) · export at 15 px |

Neither baseline viewport overflowed horizontally. The phone saved successfully but gave no explicit save confirmation or nearby handoff action. On both layouts the case body lacked a demo label. The phone hid the only synthetic-data label when the inbox closed. These are repeatable lab observations. No human usability study, competitor performance test or accessibility certification has been conducted.

## Handoff review

The 17 December 2026 follow-up repeated the Chromium test with a fresh database on the preview change based on `ec40759`. To reproduce it, enter “The retry used a different payment key.” for CL-2048 and “The worker scheduled a retry for the batch.” for CL-2047. In both cases enter “Check the final status.” as the next step.

| Viewport in CSS pixels | On opening | After save | Review |
| --- | --- | --- | --- |
| 390 × 844 | [Phone](audit/after-390-case.png) | [Phone after save](audit/after-390-saved.png) · preview at 13 px | [Phone preview](audit/after-390-preview.png) |
| 1440 × 900 | [Desktop](audit/after-1440-case.png) | [Desktop after save](audit/after-1440-saved.png) · preview at 15 px | [Desktop preview](audit/after-1440-preview.png) |

Both runs focused the findings after saving and kept the handoff control fully visible. Neither viewport overflowed horizontally. The phone scrolled 1,024 px to the findings while the toolbar stayed in place. Review adds one action before download. It gives the investigator a chance to see events hidden by a filter and spot an unsupported claim before sharing the file.

The timeline borrows Zendesk’s chronology and Sentry’s source context. Filters help investigate a trace, but a recipient may need an event from another source. The preview therefore names its scope and includes every event. Following Nielsen’s guidance on visible system status, the workspace confirms the save separately from preparing the handoff. Only the review dialog highlights **Download Markdown** as its primary action.

Opening the dialog reads one complete Markdown response. The browser displays the text literally and keeps the original bytes in memory. A second request at download could silently include a later finding from another tab. The two-tab test saves just such a finding on CL-2046, compares the first download byte for byte with the original preview and verifies a single read. Closing and reopening reads once more, includes both findings and again downloads the exact text. This gives a stable review without a new database table. Keep the downloaded file if an earlier version is needed.

Keyboard checks cover opening, scrolling the preview with Page Down, reaching the download by Tab, retrying and returning focus by Escape or **Back to case**. A delayed read shows preparation status. A 503, partial response, empty file or HTML response offers no download. The 320 px light theme check uses reduced motion and rotates to a 690 × 320 viewport. Calculated WCAG contrast for the Markdown text is 16.72 to 1 in dark mode and 16.05 to 1 in light mode. The corresponding error text ratios are 8.22 and 6.46 to 1.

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

The local intake change at `ec40759` added migration 005. It separates local and demo cases, records event time and entry time, and deduplicates retries. That checkpoint passed 41 Python tests and 9 Playwright tests.

The preview checkpoint passed 41 Python tests, the production build and 11 Playwright tests in Chromium, both locally and against the Docker image. Manual cases at 320 and 1440 px covered a failed save, literal markup, Unicode, linked events, a cited finding, reload, filtering and exact download. The intake flows issued no off-origin HTTP requests. The read-only, non-root container was replaced using the same disposable volume. SHA-256 hashes of the demo and both local handoffs matched across replacement. Podman and other browser engines remain untested.

Resolve the exact tip with `git ls-remote origin refs/heads/work/case-ledger` and compare to `git rev-parse HEAD` before resuming. The single-user synthetic walkthrough and manual workflow meet this checkpoint. The next design question is rank 3. Try a cited manual event with the wrong time and determine how to show a correction while retaining the original in the timeline and exported evidence. No edits or deletions are available today.
