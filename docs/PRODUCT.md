# Case Ledger · product and verification log

**Target task.** Turn a support report into a handoff another engineer can audit. The working branch is `work/case-ledger`. Keep `main` unchanged. The [runbook](../README.md) covers setup, limits and tests.

**Current interface.** See the [matched desktop and phone screenshots](DESIGN.md#matched-screens) and [keyboard and contrast checks](DESIGN.md#keyboard-reflow-and-contrast). Earlier images below record the interface at each experiment.

## Ranked decisions

| Rank | Problem observed | Decision | Check |
| --- | --- | --- | --- |
| 1 | No entry point for a new investigation. Only five preselected cases could reach export. | Allow a local case and manual evidence. Keep demo events fixed. | Done. Create, cite, reload and export on narrow and wide Chromium. |
| 2 | A save moved the phone viewport away from the export button. The only way to inspect the handoff was to download it. | Confirm the save and keep preview in reach. Download the same snapshot the engineer checked. | Done. Verified keyboard return, concurrent changes, failed reads and byte equality. |
| 3 | A separate correction could disappear under a source filter. The handoff gave no warning beside the citation. | Append a dated note to the manual event. Flag affected citations and assessments while retaining the original. | Done. Checked a transposed time, concurrent preview, retry, migration and restart. |
| 4 | A service name identified one of 20 same-title tickets. A trace alone found no cases. | Use the existing field for an exact trace lookup. Open the relevant events in the chosen case. | Done. Replayed the same 25-case fixture and tested repeated IDs. Human feedback pending. |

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

## Recovering an evidence entry

**Automated browser check, 18 December 2026.** Starting at [d362dce](https://github.com/abtimist/case-ledger/tree/d362dce04a7f00f367f54806b7fd2780be4a3662), create a local dispatch case with a ticket and a worker event on `batch-27` and another worker event on `batch-63`. Save a finding citing the ticket, check the two related events, follow `batch-27`, filter to **Worker** and group by source. Add a worker completion with a title, UTC time including seconds, multiline evidence and a trace ID. Repeat on a fresh SQLite file at 320 × 700 and 1440 × 900.

| Step | Expected | Baseline | Revised |
| --- | --- | --- | --- |
| Enter `batch 27` and submit | Focus the invalid trace, explain the format and send no request | Chromium focused Trace ID and blocked submission. At 320 px the sticky footer covered 21 px of the input. The associated hint omitted the format rules. | The hint lists valid characters and ended 12 px above the footer at 320 px. Zero submissions. |
| Correct to `batch-27`, simulate HTTP 503 before forwarding | Keep the five values and return focus to Save evidence | All five retained. Retry alert visible, three stored events. | Same |
| Forward the retry, then drop the real 201 acknowledgment | Keep the same draft and allow another keyboard retry | All five retained. Save focused, four stored events. | Same |
| Press Enter again | Reuse the request ID and show the stored completion in context | HTTP 200 returned the original event. Both filters cleared, exposing all four events. | Same event and HTTP 200. Both filters stayed active. Only the two matching worker entries appeared. |

The first check exercised native validation. Playwright simulated the two failures on loopback. In both builds, all three valid requests had identical bodies and keys. Each case retained its URL, grouping, existing finding link and both checked citations. Reloading showed four events and the preview matched the download byte for byte. SQLite checks found one completion and one matching receipt per case, with no foreign key violations. No draft storage was added.

With the revised form, Tab and invalid submission kept the input and hint clear of the footer at 320 × 568, 320 × 700, 390 × 844, 667 × 375 and 1440 × 900. At the two main widths, saves matching only the trace, only the source or neither cleared only the incompatible filters. These are Chromium checks with synthetic data. Physical phone keyboards and screen reader speech remain untested. The [browser regressions](../web/e2e/demo.spec.ts) exercise the two failure paths at 320 and 1440 px.

## What informed the design

| Primary reference | Decision for this task |
| --- | --- |
| [Zendesk ticket updates](https://support.zendesk.com/hc/en-us/articles/4408829602970-Viewing-all-events-for-ticket-updates) | Adopt chronological history. Keep evidence visible when opening an investigation. Omit notification and automation administration. |
| [Sentry breadcrumbs](https://docs.sentry.io/product/issues/issue-details/breadcrumbs/) | Adapt timestamp, category and contextual data into a time, source and optional trace ID. Prefer a fixed UTC timeline for handoffs. Omit SDK ingestion. |
| [PagerDuty incident notes](https://support.pagerduty.com/actions/docs/add-note-to-an-incident) and [note editing](https://support.pagerduty.com/main/changelog/edit-and-delete-incident-notes-is-now-generally-available-for-all-customers) | Adopt short manual notes as a source. Keep interpretation separate from the source. Reject silent edits to cited evidence because a handoff relies on stable references. |
| [Nielsen’s usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | Show save outcomes near the next action. Keep entered text through failures and return focus on cancellation. |
| GOV.UK [colour](https://design-system.service.gov.uk/styles/colour/), [type scale](https://design-system.service.gov.uk/styles/type-scale/), [layout](https://design-system.service.gov.uk/styles/layout/) and [buttons](https://design-system.service.gov.uk/components/button/) | Use one primary action per stage. Pair priority colours with P1–P3 labels. Keep incident titles larger than section headings, with timestamps, traces and raw logs in monospace. Cap narrative line lengths at 72ch. |
| GOV.UK [focus](https://design-system.service.gov.uk/get-started/focus-states/) and [errors](https://design-system.service.gov.uk/components/error-message/), W3C [contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) | Preserve keyboard outlines in both themes. Target invalid fields and keep the draft. Check ordinary text against 4.5 to 1 and reflow at 320 CSS pixels. Respect reduced motion. |

## Correcting cited evidence

In a clean Chromium run on 17 December 2026, a synthetic shipment had a 09:30 UTC dispatch cutoff. Enter a Log event at 09:14 UTC, cite it in a finding and assess receipt before cutoff as **Leans yes**. Then read the synthetic receipt again. The time was 09:41 UTC. This reverses the interpretation of the event.

At `b75b60b`, the only action on that event was **Cite E505**. It was possible to create a second event titled “Correction to E505” with source **Note**. Filtering to **Log** hid it. The downloaded file still included the note under E506, but following the finding’s E505 link showed only the original evidence. A reader had to notice and reconcile the separate entry.

| Chromium lab check | Separate note on the baseline | Linked correction |
| --- | --- | --- |
| 390 × 844, full page | [Phone before](audit/correction-before-390.png) | [Phone after](audit/correction-after-390.png) |
| 1440 × 900 | [Desktop before](audit/correction-before-1440.png) | [Desktop after](audit/correction-after-1440.png) |
| Exact downloaded example | [Before](audit/correction-before.md) | [After](audit/correction-after.md) |

**Decision.** Keep the original event and give it an **Add correction** action. As long as the event is visible, its newest note stays visible too. Earlier corrections expand in place. The Markdown lists every note newest first under the same event heading. The event keeps its original time, trace and source, so a correction does not reorder the timeline or reclassify an event. A finding can cite that same ID again. A correction flag means context is available, including on later findings. The engineer decides whether to add a revised assessment. No finding is withdrawn automatically.

**Sources.** [Zendesk ticket comments](https://support.zendesk.com/hc/en-us/articles/4408828489370-Adding-comments-to-tickets) distinguish internal notes from public replies and retain ticket comments. The separate-note experiment showed why a ticket-wide note alone was inadequate here. [GitHub comment history](https://docs.github.com/en/communities/moderating-comments-and-conversations/tracking-changes-in-a-comment) gives readers an edit indicator and access to prior versions. Case Ledger puts an explicit link on the citation and shows the latest correction immediately, preserving earlier entries without introducing editing or redaction. [Nielsen’s recognition and error recovery heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) motivated showing the original in the form and the latest correction in the finding editor. [GOV.UK error guidance](https://design-system.service.gov.uk/components/error-message/) informed keeping the draft on failure and making retry possible with the keyboard.

The [W3C guidance on status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages) informed the save announcement. The existing `role="status"` region names the saved event and clears when another correction starts so even a repeated save for the same ID changes the region. The focus target is the event. An unverified save uses `role="alert"`, keeps the draft and returns keyboard focus to the retry action. Browser checks cover the roles, text and focus. Screen reader speech remains unverified.

## Reading a handoff without the app

**Automated check, 18 December 2026.** No independent reader was available. Before exporting, the test specified the authoritative time, the superseded value, the supported conclusion and citations, and the remaining question. Only the downloaded Markdown went into the reader check. No human comprehension or task time was measured.

At [0040c07](https://github.com/abtimist/case-ledger/tree/0040c07bf45634c574c237014a6147e5a30a0446), the browser created a synthetic pickup case in a fresh local database. It recorded a queue entry, an acceptance receipt and a manifest close. A finding cited the receipt and the close. The operator corrected the receipt time, added a contrary finding with the same citations, then recorded an unverified explanation.

| Reader check | Answer from the file |
| --- | --- |
| What changed? | E506’s corrected receipt R-64 says 09:41 UTC. The original 09:14 receipt time was copied from E505. The queue entry at 09:14 stands. |
| Which finding has support? | E506 places acceptance 11 minutes after the 09:30 close recorded by E507. The earlier before-cutoff finding remains in the record. |
| Which links work? | Five keyboard activations led to E505, E506, E507, E506 and E507 in order. Each destination was a unique heading. |
| What remains open? | Was PX-41 included on a later pickup? Check the 11:00 UTC manifest. The rollover explanation is a hypothesis. |

**Observed ambiguity.** In the [baseline download](audit/reader-before.md), both opposing observations have the identical evidence line, “E506 (see correction), E507”. Reconstructing the order requires comparing the finding timestamps at 11:48:02.281 and 11:48:02.626 with the correction at 11:48:02.472 UTC in the separate timeline. Both observations were saved in the same second.

The [revised download](audit/reader-after.md) came from the same SQLite file after restarting the service. Only the two E506 citation labels differ. Each compares the latest correction’s recording time with that finding’s recording time. A tie keeps the neutral warning. This conveys chronology without declaring either finding invalid or assuming the investigator saw the correction. The investigator still checks the source.

**Repeat the check.** Render each file locally with Pandoc 3.1.11.1 using `pandoc -f gfm -t html5 docs/audit/reader-after.md` or the corresponding baseline file. In offline Chromium, Tab to each link, press Enter and verify its fragment, heading ID and visible destination. Check the same expected answers above against both files. The checks covered this renderer’s heading IDs. Other Markdown readers may generate different anchors.

## Ranked product research

The following reports suggest tasks to investigate. They describe other products. No Case Ledger users have participated and no outreach has taken place. [YC’s Essential Startup Advice](https://www.ycombinator.com/blog/ycs-essential-startup-advice) recommends learning from concrete customer problems and direct feedback. The priority here is to observe the existing workflow before building more controls.

- A [G2 review of Zendesk by Zekeriya K., updated 7 December 2026](https://www.g2.com/products/zendesk-for-customer-service/reviews?qs=pros-and-cons), describes the value of centralized conversations, summaries and similar-ticket suggestions. The support agent also reports friction with speed at high volumes and configuring views and workflows. This is one agent’s experience. It provides no speed comparison with Case Ledger.
- In [Sentry’s issue details discussion, 21 January 2023](https://github.com/getsentry/sentry/discussions/43531), the team shares survey responses valuing familiar organization and useful information. Other respondents found the page crowded and the breadcrumb area too short. The team reports improving breadcrumb visibility. Keep chronological evidence easy to scan and measure whether important context is discoverable.

| Priority | Workflow hypothesis | Baseline and decision rule |
| --- | --- | --- |
| 1 · Interpret a correction | A reader who sees a correction next to the cited event can distinguish the recorded assessment from what the corrected time implies. | A separate note disappeared under the Log filter. The linked note stayed visible. Before extending this design, test whether four of five readers independently identify both times, the missed cutoff and the unchanged finding within two minutes. |
| 2 · Locate a known trace | An engineer starting with a trace ID alone can locate its events through the inbox. | Direct lookup works in the synthetic exercise below. Test whether four of five engineers can identify exactly the three events in 60 seconds without a service name or walkthrough. |
| 3 · Choose among similar tickets | A distinctive service name may be enough to pick the right case without extra filters. | A title search returned 20 cases and a service search returned one. Keep the current search if four of five engineers open the right case first within 30 seconds. |

### Repeat the exercise without a walkthrough

With the development dependencies installed and the production UI built, run `python -m tests.review` from the project root. Open [the loopback inbox](http://127.0.0.1:8131/). The script uses a temporary database. Stop it with Ctrl+C and restart for each participant. Give the engineer only the following prompt.

> Depot 12 reports a missed shipment. Locate the three events for dispatch-27. A second check of the carrier receipt puts acceptance at 09:41 UTC. Dispatch closed at 09:30 UTC. Leave a Markdown handoff so the next engineer can see what was recorded, what changed and whether the shipment met cutoff.

Time case selection and trace identification separately, starting the latter when the case opens. Record wrong cases, event IDs, requests for help and the downloaded file. Give a second reader only that file and ask what they would tell the next shift and which record supports it. Ask both where they hesitated and what evidence they used. Count an assisted step as incomplete. The targets above are proposed decision thresholds. No participant timings or success rates exist yet.

**Automated baseline, 18 December 2026.** Fresh Chromium runs at 390 × 844 and 1440 × 900 used 25 cases, including five demos. Inbox search for `dispatch-27` returned zero results because search covers case metadata. Inside Depot 12, matching events E541, E545 and E550 were at positions 37, 41 and 46. The first trace button’s top edge was 6,321 and 6,352 CSS pixels from the top of the initial viewport respectively. The finding’s E550 citation reached the original receipt. Following its trace isolated all three events. Saving a correction retained that filter, and each exact download included all 48 events and both times. These checks establish that the route works. They cannot establish whether someone would find it unaided.

## Exact trace lookup

Someone starting with just a trace ID had no case to open. [Grafana’s Tempo query guide](https://grafana.com/docs/grafana/latest/datasources/tempo/query-editor/) describes retrieving a trace from an identifier already present in a log or report. Case Ledger uses its existing search field. [W3C Trace Context](https://www.w3.org/TR/trace-context/#uniqueness-of-trace-id) recommends globally unique trace IDs. Manual labels like `dispatch-27` have no such guarantee. Each card shows its own match count. A shared label prompts separate review and establishes no relationship between cases.

**Paired Chromium check, 18 December 2026.** Start `python -m tests.review` on the baseline `e5067c3` and again on this change. In each inbox, search for `Shipment missed pickup`, `Depot 12`, then `dispatch-27`. The first two queries returned 20 and one case respectively in both versions. For the trace query, open the result with Tab and Enter. On the baseline, a zero-result query required a fallback to the service name. The table measures the top edge of the first trace button in CSS pixels from the initial viewport top after opening the case, before scrolling.

| Viewport | Baseline search | Exact lookup | First matching trace in the case |
| --- | --- | --- | --- |
| 390 × 844 | [0 results](audit/trace-before-390.png) | [1 case](audit/trace-after-390.png) | [6,321 px via service → 566 px via trace](audit/trace-after-opened-390.png) |
| 1440 × 900 | [0 results](audit/trace-before-1440.png) | [1 case](audit/trace-after-1440.png) | [6,352 px via service → 543 px via trace](audit/trace-after-opened-1440.png) |

At both widths CL-2060 opened with E541, E545 and E550 visible in the filtered timeline. Both downloaded handoffs matched the preview bytes and retained all 48 entries. In a separate 320 px check, one local event and three demo events used `req-71a`. Each result opened only its own matches. The local export retained its correction and its other event, with no demo evidence. These are automated checks of retrieval and layout. They provide no measure of human speed or comprehension.

The lookup accepts the same 1–64 ASCII letters, digits, dots, hyphens and underscores as a populated trace field. Exact equality preserves case and treats underscores literally. The browser cancels superseded lookups and keeps ordinary case matches available on failure. The search field retains its value when returning to the inbox on a phone. A same-tab evidence save refreshes the result count.

## Investigation workspace review

At 320 px the active case ID disappeared. Keyboard users could land on Findings without a visible focus indicator. Trace clearing and a late case load could also take focus from the next action. The [interface review](DESIGN.md) records both reproductions, the design references and the measured results.

The timeline lines up IDs and UTC timestamps, labels the citation column and keeps the original entry below its correction. A citation jump focuses its destination immediately. The first revision included a brief scale animation with a static alternative for reduced motion.

## Ivory journal

The selected cream and black direction makes the currently open case, primary action and evidence IDs stand out. The [matched screenshots](DESIGN.md#matched-screens) show the change on the same synthetic checkout case. The default is now ivory. Saved theme preferences still apply. Each assessment stays together when its question wraps.

The journal keeps a static destination marker and keyboard outline for everyone. The [interleaved comparison](DESIGN.md#interleaved-comparison) tests whether the scale animation explains the earlier frame gaps. No human test has established that animation helps the reader orient themselves. Intake, exact trace lookup, corrections, assessment rules, schema and Markdown generation stay unchanged.

## Returning from a citation

An investigator following a finding needs to read the cited event even when a filter hides it. The jump now relaxes only filters that exclude that event. **Back to finding** or Escape inside the event restores the previous filters, the exact citation button and both page and findings scroll positions. A deliberate source or trace change starts a new view. No navigation history is stored on disk.

### Crowded timeline check

In a disposable copy of the [review exercise](#repeat-the-exercise-without-a-walkthrough), add 200 events before the 48 events in CL-2060 and 52 after them. Alternate Log and Worker entries titled “Carrier accepted the order” with traces cycling from `dispatch-270` through `dispatch-274`. The original E550 is row 246, a Log entry for order 27 at 09:14:00 UTC on 12 May 2026.

Search the inbox for `dispatch-27`, open CL-2060, check E545, filter to Worker and group by source. From this one-row view activate **Show E550**.

| Headless Chromium, reduced motion | On opening the citation | After Escape |
| --- | --- | --- |
| `bbceb5d` at 390 and 1440 px | E550 focused, both filters lost, 300 rows | Focus stayed on E550. Page scroll stayed at 23,970 and 24,086 px respectively. |
| With return navigation, same widths | E550 focused and fully visible, three rows on the original trace | One Worker row, E545 still checked, grouping and case link intact. Focus returned to **Show E550** at the original scroll offsets of 269 and 0 px. |

At 320, 390 and 1440 px all nine combinations of Escape, clicking **Back to finding** and pressing Tab then Enter restored the starting state. The 320 px run started and ended at 252 px. A separate Playwright regression at 390 and 1440 px uses repeated citations across eight findings and checks an event outside both filters. These are automated navigation checks on synthetic data. They do not measure human task time or physical phone behavior.

## Reopening a case from the inbox

**Automated Chromium check, 18 December 2026.** The setup script entered “Missing payout for batch BX-17” through the normal forms using synthetic data. The expected answers were specified in advance. Each reader session started at the inbox with an empty browser profile and the ticket title. The check used rendered text, focus and citation destinations. No person independently interpreted the case.

| Question | Evidence the reader could check |
| --- | --- |
| Did the gateway accept BX-17 before cutoff? | No. E505 sets a 10:00 UTC cutoff. Receipt G-91 in the correction to E506 records acceptance at 10:07, seven minutes late. The earlier observation used the 09:57 submission time. |
| Did it settle in the 13:00 run? | Unknown. E507 reports 48 items without listing batch IDs. The newest finding is an unverified hypothesis. Check the itemized settlement file for BX-17. |

At `7e929f3`, four Tabs and Enter opened the case at 1440 × 900 and 390 × 844. From the title, 14 Tabs reached the first citation on desktop. On the phone layout, two Tabs, Enter on **Findings**, then one Tab reached it. All five citations opened the intended sources. Both opposing observations linked to “E506 · See correction”. Neither link showed when the correction was recorded relative to the finding. The Markdown preview already distinguished them.

The same keyboard paths now show **Latest correction before this finding** on the observation that the gateway missed the cutoff and **Latest correction after this finding** on the earlier observation. A tie keeps **See correction**. Timing alone cannot show who read a correction. Both notes and next steps remain available. A local case supports one question and has no resolved state.

The original and revised downloads for the same case matched byte for byte. At 320, 390 and 1440 px a separate run filtered to Payments on `payout-17`. Returning from either E506 citation restored the checked E505, filters, focus and scroll. E507 on a different trace also remained reachable. After entering an itemized hold record and restarting the service, all four findings and their links persisted. The new **Leans no** assessment coexisted with the earlier **Unclear** assessment, leaving the combined status **Unclear**.

## Keyboard-only investigation

**Automated Chromium check, 18 December 2026.** The earlier browser tests exercise individual shortcuts and controls, often targeting a field directly. [Three continuous runs](../web/e2e/keyboard.spec.ts) start at the inbox with fresh browser profiles at 1440 × 900, 390 × 844 and 320 × 690. After loading the page, only browser keyboard input drives the workflow. Locators check focus, visibility and content.

1. Tab to **New case** and create a synthetic missing-manifest case. Record the depot receipt question at intake. Leave it open.
2. Open **Add evidence**, press Escape and reopen it. Enter a Worker event. Submit a trace ID with a space, check that focus returns to the invalid field, replace the space with a hyphen and save without retyping the evidence.
3. Filter to Worker and use Space to cite the event. Cancel and reopen **Add finding**. Save an observation and a next step. Follow the citation with Enter and return with Escape.
4. Open **Preview handoff**, page through the snapshot and download the Markdown. Verify the exact preview bytes, question, observation, next step, trace and citation link to the event heading. Escape returns to **Preview handoff**.
5. Go back to the inbox, search for the exact trace and reopen the case. Check the filtered evidence and return to the same result on narrow screens.

**Observed focus loss.** At `cb10412` all three downloads matched their previews. On both narrow layouts, activating **Inbox** removed the focused element and left focus on the document body. At 390 px it took four more Tabs through the theme switch, **New case** and search to reach the only matching case. The desktop inbox stays mounted.

The narrow layout now focuses the returning case link if it is present when the inbox reappears. Both narrow runs needed zero extra Tabs, with the focus outline visible and the trace query preserved. A late search response cannot move focus. This measures one keyboard path in headless Chromium. Human, screen reader and physical phone use remain untested.

## Resume checkpoint

The local intake change at `ec40759` added migration 005. It separates local and demo cases, records event time and entry time, and deduplicates retries. That checkpoint passed 41 Python tests and 9 Playwright tests.

The preview checkpoint passed 41 Python tests, the production build and 11 Playwright tests in Chromium, both locally and against the Docker image. Manual cases at 320 and 1440 px covered a failed save, literal markup, Unicode, linked events, a cited finding, reload, filtering and exact download. The intake flows issued no off-origin HTTP requests. The read-only, non-root container was replaced using the same disposable volume. SHA-256 hashes of the demo and both local handoffs matched across replacement. Podman and other browser engines remain untested.

Migration 006 adds a case-scoped correction history. Verification covers opening a version 5 database with existing citations, preserving the original through restart, rejecting cross-case links and replaying a lost response. Browser tests at 320 and 1440 px exercise the correction form, the original evidence disclosure, retry focus, filters, citation navigation, earlier notes and a second tab downloading its previous snapshot byte for byte.

On 18 December 2026, `python -m pytest -q` passed 50 tests. Ruff, Prettier and `npm run build` passed. `CHROMIUM_PATH=/usr/bin/chromium npm test` passed 13 Playwright tests in the production UI. `CHROMIUM_PATH=/usr/bin/chromium tests/check-image.sh` passed the same 13 against the Docker image. After container replacement the SHA-256 hashes matched for one demo and four local handoffs, including the two with correction histories.

The trace lookup checkpoint passed 59 Python tests, Ruff, Prettier, the production build and 15 Chromium tests locally. The same 15 passed in the read-only Docker container. All six tested handoff hashes matched after container replacement. An additional upgrade check from schema 6 to 7 preserved a cited correction and returned the right case for its trace. SQLite used the `events_by_trace` covering index.

The interface checkpoint on 18 December 2026 passed 59 Python tests, Ruff, Prettier, TypeScript and the production build. All 21 Chromium tests passed locally and again against the read-only, non-root Docker image. Checksums for all six handoffs matched after container replacement. Two additional runs of the [screenshot review](DESIGN.md#repeat-the-review) matched preview and download bytes across both themes and three widths. The [timing comparison](DESIGN.md#citation-timing) records intermittent long frames under 4× CPU throttling. Their cause remains open.

The ivory journal passed 59 Python tests, Ruff, Prettier, TypeScript and the production build. All 21 browser scenarios passed locally and again in the read-only Docker image. All six handoff hashes survived replacement. The browser checked contrast at widths from 320 to 1440 px, both themes, reload behavior, focus and reduced motion. See the [interface review](DESIGN.md) for the test boundaries.

The [Markdown reader check](#reading-a-handoff-without-the-app) passed 62 Python tests, Ruff, Prettier, TypeScript and the production build. All 21 Chromium scenarios passed locally and in read-only Docker. They include opposing observations at 320 and 1440 px, exact preview bytes across a second tab’s correction and both timing labels after reload. Six handoff hashes matched after replacing the container. A separate keyboard run recreated PX-41 from scratch at 390 px in Docker. Only recording timestamps differed from the revised example. Human interpretation remains untested.

The [evidence recovery check](#recovering-an-evidence-entry) passed 62 Python tests, Ruff, Prettier, TypeScript and the production build. All 21 Chromium scenarios passed locally and on the read-only Docker image. Six handoff hashes matched across container replacement. Each retried entry appeared exactly once in the two manual evidence handoffs.

The [citation return check](#returning-from-a-citation) passed 62 Python tests, Ruff, Prettier, TypeScript and the production build. All 23 Chromium scenarios passed locally and again in the read-only, non-root Docker container. All six Markdown handoff hashes matched after replacing the container with the same SQLite volume.

The [fresh session check](#reopening-a-case-from-the-inbox) passed 62 Python tests, Ruff, Prettier, TypeScript and the production build. Both updated correction scenarios failed against the original UI, then passed at 320 and 1440 px with the new labels. They include a simulated timestamp tie. All 23 Chromium scenarios passed locally and in the read-only Docker container. The six handoff hashes matched after container replacement.

The [keyboard-only check](#keyboard-only-investigation) added three Chromium scenarios. On the original build the desktop run passed and both narrow runs failed on focus after **Inbox**. After the fix all 26 scenarios passed locally and in the read-only Docker container. Nine handoff hashes matched after container replacement. All 62 Python tests, Ruff, Prettier, TypeScript and the production build passed.

Resolve the exact tip with `git ls-remote origin refs/heads/work/case-ledger` and compare to `git rev-parse HEAD` before resuming. The next open question is whether a reader can interpret a correction without help. Use the exercise above if a participant is available. For the trace-only task, omit the service name and ask which service owns the receipt. Defer further controls until there is evidence of where someone gets stuck.
