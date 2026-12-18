# Case Ledger interface review

A support engineer needs to establish which request ran, what happened next and what the evidence supports. In CL-2048 the two requests have different payment keys. Two authorizations still leave settlement open. Keep those facts, the interpretation and the next check distinct.

## Matched screens

Chromium captured the production app with the same fictional checkout case, finding and assessment in both builds. The baseline is [8474610](https://github.com/abtimist/case-ledger/tree/84746101d5a8f4b0e782d996ebba2e9ff8184464). The full-width view includes both cited requests. The phone trace deliberately shows only the first request’s three events.

| State | Before | After |
| --- | --- | --- |
| 1440 × 900 · light · full chronology | [Previous workspace](audit/ledger-before-1440.png) | [Current workspace](workspace.png) |
| 390 × 844 · dark · req-71a | [Previous trace](audit/ledger-before-390.png) | [Current trace](phone-trace.png) |
| 320 × 700 · light · case identity | [Previous toolbar](audit/ledger-before-320.png) | [Current toolbar](audit/ledger-after-320.png) |

[Dark workspace](workspace-dark.png) · [Phone inbox](phone-inbox.png) · [Phone handoff](phone-handoff.png)

## Observed issues

- At 320 px the toolbar hid the active case number. It measured zero pixels wide. The back link now keeps its accessible name and drops its visible text at the narrowest sizes. CL-2048 remains visible.
- Keyboard navigation to Findings moved focus to an element with its outline suppressed. The heading and destination event now show a persistent keyboard ring. The selected checkbox retains a checkmark.
- The disabled handoff label measured 3.22:1 on the old light toolbar and 4.84:1 on dark. Disabled controls are exempt from the WCAG text contrast minimum. The new design keeps the label readable and distinguishes it with a dashed border.
- Each checkbox had an accessible name but no visible explanation of its role. A **Cite** heading now aligns with the column. The old assessment field displayed “Evidence” while its accessible name was “Assessment”. Both now say “Assessment”.

## Design hypotheses

A ruled chronology should make two timestamps easier to compare. At larger widths, times and event IDs line up in the margin. Within 510 px of timeline space, source, UTC time and ID share a compact line above the evidence. A correction still places the newest note ahead of the original entry and its original time. The ID keeps the same citation target.

The ledger symbol and Source Serif 4 headings identify a case record. Inter carries controls and evidence, with tabular monospace for UTC times, IDs and traces. Pine marks actions and current context on warm paper in daylight. The night palette retains the hierarchy with lighter accents. Priority, review stance and correction state have text labels. An engineer can follow a reference by matching the ID under **Cites** to its row. A single prominent action follows the task, from **Add finding** to **Save finding** in the editor and **Download Markdown** in the preview.

These are design decisions. Whether they reduce errors or help a reader distinguish a payment authorization from settlement needs a human test. The [unaided synthetic exercise](PRODUCT.md#repeat-the-exercise-without-a-walkthrough) remains open.

## Sources and tradeoffs

The workspace had no installed frontend design skill or repository template. The starting brief came from the [product log](PRODUCT.md), existing components and seeded walkthrough. The following sources were read directly. No external skill launcher, template, registry installer or animation package ran.

| Reference | Decision |
| --- | --- |
| [Impeccable 4.13.16](https://github.com/pbakaus/impeccable/blob/e27f603ee6259fd7a7bc1429b9006a1bb3f16bca/.agents/skills/impeccable/SKILL.md) · [Operate](https://github.com/pbakaus/impeccable/blob/e27f603ee6259fd7a7bc1429b9006a1bb3f16bca/.agents/skills/impeccable/reference/operate.md) · [Apache 2.0](https://github.com/pbakaus/impeccable/blob/e27f603ee6259fd7a7bc1429b9006a1bb3f16bca/LICENSE) | Separate critique from measurable audit findings. Use its craft, layout, type, color and copy checks to group controls and label the task. Adaptation and polish exposed wrapping in the 1024 px sidebar. Its motion and optimization guidance led to measuring citation jumps before adding a cue. |
| [shadcn/ui themes](https://ui.shadcn.com/docs/theming) and [skills](https://ui.shadcn.com/docs/skills) · [MIT](https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/LICENSE.md) | Pair action, ink, selection, control and focus colors by purpose. The [Dialog](https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/registry/new-york-v4/ui/dialog.tsx) and [Empty](https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/registry/new-york-v4/ui/empty.tsx) sources assume a component stack absent here. Native dialogs already support Escape, focus restoration and protected preview state. Keep them and give an empty inbox and a missed search different recovery instructions. |
| [React Bits Fade Content](https://reactbits.dev/animations/fade-content) · [source](https://github.com/DavidHDev/react-bits/blob/b00cef80adb56762db207caf80dece9e4768de61/src/ts-default/Animations/FadeContent/FadeContent.tsx) · [MIT with Commons Clause](https://github.com/DavidHDev/react-bits/blob/b00cef80adb56762db207caf80dece9e4768de61/LICENSE.md) | Use one brief visual cue to orient a reader. Skip GSAP, ScrollTrigger, opacity reveals and blur. Only the target’s source icon settles from 1.22× to its normal size in 180 ms. Evidence is fully readable throughout. Reduced motion leaves the static outline, focused row and highlighted marker. |
| [Zendesk ticket history](https://support.zendesk.com/hc/en-us/articles/4408829602970-Viewing-all-events-for-ticket-updates) and [Sentry breadcrumbs](https://docs.sentry.io/product/issues/issue-details/breadcrumbs/) | Zendesk traces changes through ticket history. Sentry puts time and category next to an event. Keep chronological order, source icons and names, explicit UTC and stable IDs, even when following one trace. |
| [GOV.UK styles](https://design-system.service.gov.uk/styles/), [functional colour](https://design-system.service.gov.uk/styles/colour/) and [buttons](https://design-system.service.gov.uk/components/button/) | Separate intentional type levels, make state understandable without hue and reserve the strongest button for the next action. |
| [Carbon motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview), [web.dev](https://web.dev/articles/animations-and-performance/), W3C [focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) and [interaction motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) | Use a transform on the marker, no animated scrolling or input delay. Keyboard focus persists after motion finishes. |

The ledger symbol is original SVG. Lucide React 1.94.0 supplies the line icons. Inter and Source Serif 4 use Fontsource Variable 5.3.2 under OFL 1.1. Vite includes the third-party notices in `licenses.md` in the production build. The browser loads all assets locally.

## Keyboard, reflow and contrast

The first container run exposed a race. Clearing the filter queued focus for the next animation frame. Quickly returning to the inbox result could send Enter to the Evidence heading, leaving six rows visible instead of two. The [regression test](../web/e2e/appearance.spec.ts) pauses the browser clock, moves focus before the next frame, then advances 50 ms. It reproduced the lost focus. The heading persists across changes so focus can move immediately. After that change both the regression and the original exact search test passed three consecutive runs each.

A separate late case response could move focus from the theme button to the case heading before Enter. A controlled response reproduced the interruption. The heading now respects focus on another control, with a dedicated check for title focus after case creation. Both race checks and the original tablet and trace tests passed three consecutive runs each during diagnosis.

Both themes were exercised at widths of 320, 390, 768, 1024, 1280 and 1440 CSS pixels with a selected event and a synthetic 64-character trace. The checks compare the viewport and content widths, verify keyboard focus and sample rendered foreground and background colors using WCAG relative luminance. The browser also ran axe checks on the selected timeline at 320 and 1440. Controlled responses exercised loading, HTTP 503, retry, an empty inbox and no matches.

| Sample at 320 px | Light | Dark |
| --- | ---: | ---: |
| Disabled preview label | 7.61:1 | 10.52:1 |
| Source name on selected evidence | 5.08:1 | 5.79:1 |
| Selected ID | 6.23:1 | 7.77:1 |
| UTC time | 7.95:1 | 7.93:1 |
| Primary action | 7.52:1 | 10.07:1 |
| Checkbox focus ring | 5.55:1 | 8.22:1 |
| Unchecked control border | 4.47:1 | 5.81:1 |

These are sampled, computed colors in Chromium. They do not establish full accessibility conformance. The earlier disabled label values include the old button’s group opacity over its toolbar.

## Repeat the review

With the Python environment active and browser dependencies installed, run from `web`

```sh
npm run build
npm test
LEDGER_REVIEW=1 npm test
```

Set `CHROMIUM_PATH` for a system Chromium. The final command runs the [separate review script](../web/review/ledger.spec.ts) with a fresh database via `tests.serve` on loopback. It writes viewport PNGs under `web/test-results/`. Copy any needed images before running the next suite. For the baseline, build the original checkout at `8474610` with its own lockfile, then copy only the current `web/playwright.config.ts` and `web/review/` harness into that disposable checkout and run the last command.

The review opens CL-2048, follows req-71a, clears it and cites E101 and E104 with **Leans no**. Each size opens the same saved case. At all three viewports in both themes the script checks the downloaded Markdown against the exact preview bytes.

### Citation timing

Chromium 156.0.8078.79 ran headless on Linux with a device scale factor of 1. The sample starts after loading, capture and download checks. In dark mode, apply 4× CPU throttling through the Chromium DevTools Protocol. Focus **Show E101**, wait 300 ms, then press Enter five times with 350 ms on the destination and 150 ms back on the citation each time. The test checks focus immediately after each activation. It records successive animation-frame timestamps and every layout-shift entry, including those near input. Repeat with reduced motion. The measurements cover this interaction only.

Two paired runs used the same review script. Each cell shows the largest frame gap in milliseconds for run 1 / run 2. In every sample the 95th percentile was 16.7–16.8 ms. No layout shifts were reported during the sampled windows.

| CSS viewport | Motion | Before · max ms | After · max ms |
| --- | --- | ---: | ---: |
| 1440 × 900 | Standard | 50.0 / 16.8 | 33.4 / 16.8 |
| 1440 × 900 | Reduced | 16.8 / 16.8 | 166.7 / 16.8 |
| 390 × 844 | Standard | 16.8 / 16.8 | 116.7 / 66.6 |
| 390 × 844 | Reduced | 16.8 / 33.3 | 66.7 / 16.8 |
| 320 × 700 | Standard | 33.3 / 16.8 | 116.7 / 16.8 |
| 320 × 700 | Reduced | 16.8 / 16.8 | 100.0 / 66.7 |

**Open performance question.** Gaps strictly above 50 ms rose from 0 of 2,073 intervals to 7 of 2,090. Five occurred in the first run and two in the repeat. Four occurred with reduced motion, where no animation started. Focus reached E101 on every activation. The worst gap was 166.7 ms.

A separate 390 px diagnostic timed keydown to DOM focus for 12 jumps per motion setting under the same throttle. It used a single cited event. Focus arrived within 30.3 ms on the new build. Two long frame intervals began over 250 ms after keydown. A follow-up browser trace also showed some long intervals overlapping input. A short comparison with the marker static, scaling or changing opacity could not consistently reproduce the stalls. These diagnostics do not establish the cause or measure physical device latency. Keep this as a performance follow-up. Profile a longer run on a representative phone before drawing conclusions about smoothness.
