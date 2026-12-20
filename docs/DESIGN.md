# Case Ledger interface review

A support engineer needs to establish which request ran, what happened next and what the evidence supports. In CL-2048 the two requests have different payment keys. Two authorizations still leave settlement open. Keep those facts, the interpretation and the next check distinct.

## Applying the OpenCode reference

| Principle | Case Ledger decision |
| --- | --- |
| One monospaced family throughout | Use local monospace for the inbox, case, editors, feedback and export. Prefer JetBrains Mono, IBM Plex Mono or Noto Sans Mono when installed. No commercial font or font download is required. |
| Type hierarchy | Use a 38 px case title on wide screens, 16 px headings and prose, and 14 px captions and compact controls. Reduce the title on phones. Keep UTC stamps and evidence IDs aligned. |
| ASCII identity and navigation | An original Case Ledger letter grid, bracketed actions, text checkboxes and disclosure markers share a vocabulary. Keep native form controls, keyboard behavior and accessible labels. In the narrowest timeline, **Group** uses a bold underline for its selected state so the filter and count can stay together. |
| Cream, ink and functional color | Use warm cream `#fdfcfc` and ink `#201d1d`, with the existing dark preference. Reserve accent colors for focus, priority, warnings and errors. Pair states with text or symbols. |
| Flat structure and spacing | Use thin rules, square panels, 4 px controls, a 56 px toolbar and 4–32 px working intervals. A 96 px marketing section gap would separate evidence from its citations. |
| One dark terminal panel | The handoff preview displays the actual Markdown file on ink, with a deeper background in dark mode. Opening, reviewing and downloading it remain separate actions. |
| Component equivalents | Apply list rows to cases and events, tabs to finding type, expandable rows to correction history and inline links to traces. Keep the single-user storage note as the footer. |
| Outside the workflow | Marketing navigation, install snippets, testimonials, news badges, chart tiles and a simulated product hero have no investigation task. The app keeps its dark theme, mobile layouts, error states and static focus cues. |

## Matched screens

Chromium captured the production app with the same fictional checkout case, finding and assessment. Compare the [previous journal](https://github.com/abtimist/case-ledger/blob/d9072b5dbb12cb9791ca730c1242d10d54a93e34/docs/workspace.png) with the current workspace. The full-width view includes both cited requests and their authorizations. The phone trace shows only the first request’s three events.

| State | 8474610 | 2363ec4 | 6f103e5 | d9072b5 | Current |
| --- | --- | --- | --- | --- | --- |
| 1440 × 900 · light · full chronology | [Original](audit/ledger-before-1440.png) | [Pine](audit/pine-1440.png) | [Ivory](https://github.com/abtimist/case-ledger/blob/6f103e5038d3cf6c67a67173c1c2f71f1d0095ae/docs/workspace.png) | [Prior](https://github.com/abtimist/case-ledger/blob/d9072b5dbb12cb9791ca730c1242d10d54a93e34/docs/workspace.png) | [Workspace](workspace.png) |
| 390 × 844 · light · req-71a | — | [Pine](audit/pine-light-390.png) | [Ivory](https://github.com/abtimist/case-ledger/blob/6f103e5038d3cf6c67a67173c1c2f71f1d0095ae/docs/phone-trace.png) | [Prior](https://github.com/abtimist/case-ledger/blob/d9072b5dbb12cb9791ca730c1242d10d54a93e34/docs/phone-trace.png) | [Trace](phone-trace.png) |
| 390 × 844 · dark · req-71a | [Original](audit/ledger-before-390.png) | [Pine](audit/pine-390.png) | [Charcoal](https://github.com/abtimist/case-ledger/blob/6f103e5038d3cf6c67a67173c1c2f71f1d0095ae/docs/phone-trace-dark.png) | [Prior](https://github.com/abtimist/case-ledger/blob/d9072b5dbb12cb9791ca730c1242d10d54a93e34/docs/phone-trace-dark.png) | [Trace](phone-trace-dark.png) |
| 320 × 700 · light · case identity | [Original](audit/ledger-before-320.png) | [Pine](audit/ledger-after-320.png) | [Ivory](audit/ivory-320.png) | [Prior](https://github.com/abtimist/case-ledger/blob/d9072b5dbb12cb9791ca730c1242d10d54a93e34/docs/audit/ledger-320.png) | [Case](audit/ledger-320.png) |

[Dark workspace](workspace-dark.png) · [Phone inbox](phone-inbox.png) · [Phone handoff](phone-handoff.png)

## Comparing traces and citations

In CL-2048, compare the payment keys on E101 and E104. Then look for each request’s authorization. At 1440 × 900, the ivory layout showed four complete events. Both `d9072b5` and this revision show five, through E105. The reader can see both authorizations together. Whether either payment settled remains open.

Thin rules and `+` markers connect the events. The same monospace stack aligns UTC times, source labels and traces. Brackets identify the same event in the timeline, finding editor and saved citation. The outlined citation is a button. Focus moves directly to the row, with a stationary outline around the destination. Below 511 px of timeline space, the trace moves below the evidence so long IDs can wrap without crowding the timestamp.

The [appearance checks](../web/e2e/appearance.spec.ts) compare trace positions on consecutive rows at 1440 px and check the narrow layout at 320 and 390 px in both themes. For [PX-41](PX-41.md), follow E506 from the earlier finding. The [desktop view](audit/px41-focus-1440.png) and [320 px view](audit/px41-focus-320.png) show the latest correction and original entry at the same citation target. The browser created the case, entered all three events, saved an earlier finding, downloaded the handoff and added a correction, a new observation and a hypothesis. After reload, all five citations reached their event and Escape returned to each initiating button. The original 1,007-byte file stayed unchanged. It and the fresh 1,779-byte file each matched their respective previews. Excluding recording times, both matched the linked example files.

Reopening PX-41 with reduced motion at 320, 390 and 1440 px in both themes exercised E506 again, the correction form and a focused Markdown preview. All six downloads matched both the visible preview text encoded as UTF-8 and the saved fresh file. These checks used a separate local browser rehearsal with synthetic data. The [PX-41 steps](PX-41.md) reproduce the scenario.

In an early version of the all-monospace layout, five of six event IDs broke across lines in the 320 px finding editor. The editor now lets the title wrap while keeping each ID intact. The [narrow editor regression](../web/e2e/appearance.spec.ts) checks all six IDs and the return to **Add finding (2)**. At this width, the case ID and both filter controls also stay on their respective lines.

## Ivory and black

The earlier Ayscrim Studios reference informed the warm paper, heavy headings and restrained controls. The [ivory version](https://github.com/abtimist/case-ledger/tree/6f103e5038d3cf6c67a67173c1c2f71f1d0095ae) used Source Serif 4 for the journal name, Inter for prose and a solid ink row for the active case. The current version uses a monospace wordmark, a leading rule, a `>` marker and `aria-current`. The question assessment stays together, and the [timing comparison](#citation-timing) informed the decision to keep focus stationary.

Whether these decisions help a reader tell authorization from settlement needs a human test. The [unaided synthetic exercise](PRODUCT.md#repeat-the-exercise-without-a-walkthrough) remains open.

## Observed issues in the first audit

- At 320 px the toolbar hid the active case number. It measured zero pixels wide. The back link now keeps its accessible name and drops its visible text at the narrowest sizes. CL-2048 remains visible.
- Keyboard navigation to Findings moved focus to an element with its outline suppressed. The heading and destination event now show a persistent keyboard ring. The selected checkbox retains a checkmark.
- The disabled handoff label measured 3.22:1 on the old light toolbar and 4.84:1 on dark. Disabled controls are exempt from the WCAG text contrast minimum. The first revision used a dashed border. The current control has a muted label and a filled background.
- Each checkbox had an accessible name but no visible explanation of its role. A **Cite** heading now aligns with the column. The old assessment field displayed “Evidence” while its accessible name was “Assessment”. Both now say “Assessment”.

## First workspace revision

A ruled chronology should make two timestamps easier to compare. At larger widths, times and event IDs line up in the margin. Within 510 px of timeline space, source, UTC time and ID share a compact line above the evidence. A correction still places the newest note ahead of the original entry and its original time. The ID keeps the same citation target.

At `2363ec4`, Source Serif 4 headings and pine accents identified a case record and marked the current context. The journal retains the action hierarchy from that revision. A single prominent action follows the task, from **Add finding** to **Save finding** in the editor and **Download Markdown** in the preview.

## Sources and tradeoffs

The workspace had no installed frontend design skill or repository template. The starting brief came from the [product log](PRODUCT.md), existing components and seeded walkthrough. The following sources were read directly. No external skill launcher, template, registry installer or animation package ran.

| Reference | Decision |
| --- | --- |
| [Impeccable 4.13.16](https://github.com/pbakaus/impeccable/blob/e27f603ee6259fd7a7bc1429b9006a1bb3f16bca/.agents/skills/impeccable/SKILL.md) · [Operate](https://github.com/pbakaus/impeccable/blob/e27f603ee6259fd7a7bc1429b9006a1bb3f16bca/.agents/skills/impeccable/reference/operate.md) · [Apache 2.0](https://github.com/pbakaus/impeccable/blob/e27f603ee6259fd7a7bc1429b9006a1bb3f16bca/LICENSE) | Separate critique from measurable audit findings. Use its craft, layout, type, color and copy checks to group controls and label the task. Adaptation and polish exposed wrapping in the 1024 px sidebar. Its motion and optimization guidance led to measuring citation jumps before adding a cue. |
| [shadcn/ui themes](https://ui.shadcn.com/docs/theming) and [skills](https://ui.shadcn.com/docs/skills) · [MIT](https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/LICENSE.md) | Pair action, ink, selection, control and focus colors by purpose. The [Dialog](https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/registry/new-york-v4/ui/dialog.tsx) and [Empty](https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/registry/new-york-v4/ui/empty.tsx) sources assume a component stack absent here. Native dialogs already support Escape, focus restoration and protected preview state. Keep them and give an empty inbox and a missed search different recovery instructions. |
| [React Bits Fade Content](https://reactbits.dev/animations/fade-content) · [source](https://github.com/DavidHDev/react-bits/blob/b00cef80adb56762db207caf80dece9e4768de61/src/ts-default/Animations/FadeContent/FadeContent.tsx) · [MIT with Commons Clause](https://github.com/DavidHDev/react-bits/blob/b00cef80adb56762db207caf80dece9e4768de61/LICENSE.md) | Skip GSAP, ScrollTrigger, opacity reveals and blur. The pine revision used a 180 ms scale on the source icon. In the journal, keyboard focus and a static highlight identify the destination in both motion settings. |
| [Zendesk ticket history](https://support.zendesk.com/hc/en-us/articles/4408829602970-Viewing-all-events-for-ticket-updates) and [Sentry breadcrumbs](https://docs.sentry.io/product/issues/issue-details/breadcrumbs/) | Zendesk traces changes through ticket history. Sentry puts time and category next to an event. Keep chronological order, source icons and names, explicit UTC and stable IDs, even when following one trace. |
| [GOV.UK styles](https://design-system.service.gov.uk/styles/), [functional colour](https://design-system.service.gov.uk/styles/colour/) and [buttons](https://design-system.service.gov.uk/components/button/) | Separate intentional type levels, make state understandable without hue and reserve the strongest button for the next action. |
| [Carbon motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview), [web.dev](https://web.dev/articles/animations-and-performance/), W3C [focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) and [interaction motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) | Test the transform against a static marker. Preserve immediate focus, visible outlines and unanimated scrolling. |

The new letter grid and text cues replace the SVG symbol and Lucide icons. The build no longer depends on Lucide or either Fontsource package. The system monospace fallback varies by platform. Vite includes the third-party notices in `licenses.md` in the production build. The browser loads all assets locally.

## Keyboard, reflow and contrast

The first container run exposed a race. Clearing the filter queued focus for the next animation frame. Quickly returning to the inbox result could send Enter to the Evidence heading, leaving six rows visible instead of two. The [regression test](../web/e2e/appearance.spec.ts) pauses the browser clock, moves focus before the next frame, then advances 50 ms. It reproduced the lost focus. The heading persists across changes so focus can move immediately. After that change both the regression and the original exact search test passed three consecutive runs each.

A separate late case response could move focus from the theme button to the case heading before Enter. A controlled response reproduced the interruption. The heading now respects focus on another control, with a dedicated check for title focus after case creation. Both race checks and the original tablet and trace tests passed three consecutive runs each during diagnosis.

Both themes were exercised at widths of 320, 390, 768, 1024, 1280 and 1440 CSS pixels with a selected event and a synthetic 64-character trace. The checks compare the viewport and content widths, verify keyboard focus and sample rendered foreground and background colors using WCAG relative luminance. The browser also ran axe checks on the selected timeline at 320 and 1440. Controlled responses exercised loading, HTTP 503, retry, an empty inbox and no matches.

| Sample | Pine light | Pine dark | Ivory | Charcoal | Current light | Current dark |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Disabled preview label | 7.61:1 | 10.52:1 | 6.52:1 | 8.51:1 | 5.25:1 | 7.12:1 |
| Source and UTC time on selected evidence | 5.08:1 and 7.95:1 | 5.79:1 and 7.93:1 | 11.34:1 | 9.44:1 | 8.68:1 | 10.64:1 |
| Selected ID | 6.23:1 | 7.77:1 | 17.26:1 | 12.60:1 | 14.51:1 | 12.54:1 |
| Primary action | 7.52:1 | 10.07:1 | 20.58:1 | 20.58:1 | 16.34:1 | 16.34:1 |
| Checkbox focus ring | 5.55:1 | 8.22:1 | 6.25:1 | 7.93:1 | 6.10:1 | 7.06:1 |
| Unchecked control | 4.47:1 | 5.81:1 | 5.38:1 | 7.40:1 | 4.95:1 | 7.03:1 |
| Selected case title · desktop | — | — | 20.58:1 | 20.58:1 | 14.51:1 | 12.54:1 |
| Selected case priority · desktop | — | — | 20.58:1 | 20.58:1 | 6.98:1 | 6.83:1 |

The earlier reviews measured the unchecked border. The current check samples the visible `[ ]` glyph. Values matched at 320 and 1440 px for controls shared by both widths. The inbox is separate on phones. All current samples met the checks of 4.5:1 for text and 3:1 for control indicators and focus. This automated Chromium review cannot establish full accessibility, physical-device behavior or human review time.

## Repeat the review

With the Python environment active and browser dependencies installed, run from `web`

```sh
npm run build
npm test
LEDGER_REVIEW=1 npm test
```

Set `CHROMIUM_PATH` for a system Chromium. The final command runs the [separate review script](../web/review/ledger.spec.ts) with a fresh database via `tests.serve` on loopback. It writes viewport PNGs under `web/test-results/`. Copy any needed images before running the next suite.

The review opens CL-2048, follows req-71a, clears it and cites E101 and E104 with **Leans no**. Each size opens the same saved case. At all three viewports in both themes the script checks the downloaded Markdown against the exact preview bytes.

### Citation timing

Chromium 156.0.8078.79 ran headless on Linux with a device scale factor of 1. The sample starts after loading, capture and download checks. In dark mode, apply 4× CPU throttling through the Chromium DevTools Protocol. Focus **Show E101**, wait 300 ms, then press Enter five times with 350 ms on the destination and 150 ms back on the citation each time. The test checks focus immediately after each activation. It records successive animation-frame timestamps and every layout-shift entry, including those near input. Repeat with reduced motion. The measurements cover this interaction only.

**Current review.** All 30 activations focused E101. Chromium recorded zero animation starts or layout shifts during these samples. Two of 1,055 frame intervals exceeded 50 ms, both at 1440 px (66.7 ms with the standard preference and 66.6 ms with reduced motion). At 390 and 320 px no interval exceeded 50 ms. For comparison, [the prior run](https://github.com/abtimist/case-ledger/blob/d9072b5dbb12cb9791ca730c1242d10d54a93e34/docs/DESIGN.md#comparing-traces-and-citations) recorded one such gap in 1,120 intervals. These separate runs cannot attribute occasional gaps to the design or predict smoothness on another device.

#### Interleaved comparison

Run `LEDGER_REVIEW=1 LEDGER_COMPARE_CUE=1 npm test` from `web`. To repeat on `2363ec4`, build that revision in a disposable checkout, copy only the current `web/review/ledger.spec.ts` into it and run the same command. Each build runs separately. After the real captures and downloads, the harness rotates three conditions on the loaded page at each size.

1. **Cue** uses the previous 180 ms transform from 1.22× to normal size on the event marker.
2. **Static** forces animation off with the browser set to no motion preference.
3. **Reduced** leaves the cue behind its original media query and requests reduced motion.

The three rounds start with cue, static and reduced respectively, with the other conditions following in cyclic order. Each condition gets nine windows and 45 jumps per build. The application serves no marker animation. Only this opt-in comparison injects CSS.

| Build | Marker | Gaps > 50 ms / intervals | Max gap (ms) | Keydown to DOM focus, median / p95 (ms) |
| --- | --- | ---: | ---: | ---: |
| Pine · 2363ec4 | Cue | 0 / 1,578 | 33.4 | 11.4 / 20.0 |
| Pine · 2363ec4 | Static | 1 / 1,568 | 66.6 | 8.8 / 14.5 |
| Pine · 2363ec4 | Reduced | 1 / 1,576 | 50.1 | 8.7 / 16.5 |
| Journal | Cue | 4 / 1,578 | 116.7 | 11.2 / 27.1 |
| Journal | Static | 4 / 1,568 | 83.4 | 7.4 / 18.2 |
| Journal | Reduced | 3 / 1,575 | 83.3 | 9.7 / 17.4 |

All 270 activations focused E101. Each build produced 45 animation starts in the cue condition, zero elsewhere. Chromium reported no layout shifts. The highest within-window p95 frame interval was 16.8 ms. Input timing measures the interval between the document’s keydown and focus events. It excludes hardware delay and time to paint.

**Decision.** Retire the scale animation. The static marker preserved orientation cues and had a lower median time to focus in both runs. The original seven long gaps cannot be attributed to the animation. The journal had more long intervals overall than the pine build in these two separate runs, including in the controls. Four of the journal’s long gaps with motion occurred at desktop width. Three of its four static gaps came from one 320 px window. This sample cannot separate browser or host variability from rendering costs. A representative phone trace would be needed to assess device performance.

**Previous ivory journal.** Two additional runs with no injected CSS exercised the production journal. The standard preference had 1 gap above 50 ms in 1,037 intervals. Reduced motion had 2 in 1,037. The largest was 83.4 ms. All 60 jumps reached the target, with zero animation starts and zero reported layout shifts. Both runs matched all six handoff downloads to their previews.

#### Earlier comparison · 8474610 to 2363ec4

Two paired runs used the original review script from `2363ec4`. For `8474610`, copy the Playwright configuration and review script from `2363ec4` into the disposable earlier checkout. Each cell shows the largest frame gap in milliseconds for run 1 / run 2. In every sample the 95th percentile was 16.7–16.8 ms. No layout shifts were reported during the sampled windows.

| CSS viewport | Motion | Before · max ms | After · max ms |
| --- | --- | ---: | ---: |
| 1440 × 900 | Standard | 50.0 / 16.8 | 33.4 / 16.8 |
| 1440 × 900 | Reduced | 16.8 / 16.8 | 166.7 / 16.8 |
| 390 × 844 | Standard | 16.8 / 16.8 | 116.7 / 66.6 |
| 390 × 844 | Reduced | 16.8 / 33.3 | 66.7 / 16.8 |
| 320 × 700 | Standard | 33.3 / 16.8 | 116.7 / 16.8 |
| 320 × 700 | Reduced | 16.8 / 16.8 | 100.0 / 66.7 |

**Reason for the follow-up.** Gaps strictly above 50 ms rose from 0 of 2,073 intervals to 7 of 2,090. Five occurred in the first run and two in the repeat. Four occurred with reduced motion, where no animation started. Focus reached E101 on every activation. The worst gap was 166.7 ms.

A separate 390 px diagnostic timed keydown to DOM focus for 12 jumps per motion setting under the same throttle. It used a single cited event. Focus arrived within 30.3 ms on the pine build. Two long frame intervals began over 250 ms after keydown. A follow-up browser trace also showed some long intervals overlapping input. A short comparison with the marker static, scaling or changing opacity could not consistently reproduce the stalls. That led to the longer interleaved comparison above.
