import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

// Run separately on the test server's fresh database so a single saved
// investigation appears in every screenshot. Keep recording outside the sample.
test("Capture the checkout walkthrough and measure citation jumps", async ({
  browser,
  baseURL,
}, info) => {
  const compare = process.env.LEDGER_COMPARE_CUE === "1";
  test.setTimeout(compare ? 240000 : 120000);
  console.log(browser.version());
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 700],
  ] as const) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: "no-preference",
    });
    page.setDefaultTimeout(5000);
    const btn = (name: string | RegExp) => page.getByRole("button", { name });
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(200);
      await page.screenshot({
        path: info.outputPath(width + "-" + name + ".png"),
      });
    };
    await page.goto(baseURL!);
    const ticket = page
      .getByRole("navigation")
      .getByRole("link", { name: /CL-2048/ });
    await ticket.waitFor();
    await shot("initial");
    await ticket.press("Enter");
    await btn("Follow req-71a from E101").click();
    await page.getByText("3 linked").waitFor();
    await btn("Clear trace filter").click();
    if (width === 1440) {
      await page.getByLabel("Filter by source").selectOption("API");
      for (const id of ["E101", "E104"])
        await page.getByLabel("Cite " + id).check();
      await btn(/Assess Did the retry/).click();
      await page.getByLabel("Assessment").selectOption("Leans no");
      await page
        .getByLabel(/What did/)
        .fill("The retry used a different payment key for the same order.");
      await page
        .getByLabel(/Next step/)
        .fill("Check settlement for both authorizations.");
      await page.getByText("Save finding").click();
      await page.getByText("Finding saved").waitFor();
      await page.getByLabel("Filter by source").selectOption("");
    }
    for (const theme of ["dark", "light"]) {
      if (await btn("Switch to " + theme + " mode").isVisible())
        await btn("Switch to " + theme + " mode").click();
      await page.evaluate(() => {
        (document.activeElement as HTMLElement)?.blur();
        window.scrollTo(0, 0);
      });
      await shot(theme);
      await btn("Follow req-71a from E101").click();
      await page.getByText("3 linked").waitFor();
      await page.evaluate(() => {
        (document.activeElement as HTMLElement)?.blur();
        window.scrollTo(0, 0);
      });
      await shot(theme + "-trace");
      await btn("Clear trace filter").click();
      if (width < 760) {
        await btn(/Findings \(/).click();
        await shot(theme + "-finding");
      }
      await btn("Preview handoff").click();
      const snapshot = await page
        .getByRole("region", { name: "Markdown snapshot" })
        .textContent();
      await shot(theme + "-handoff");
      const pending = page.waitForEvent("download");
      await btn("Download Markdown").click();
      const bytes = await readFile(await (await pending).path());
      expect(bytes.equals(Buffer.from(snapshot!))).toBe(true);
      await page.keyboard.press("Escape");
    }
    console.log(width, "matched both handoffs");
    await btn("Switch to dark mode").click();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    // Rotate starting position on the same loaded page. Keep this historical
    // CSS in the opt-in lab only, after the real screenshots and downloads.
    const conditions = compare
      ? ["cue", "static", "reduce"]
      : ["static", "reduce"];
    const rounds = compare ? conditions.length : 1;
    for (let round = 0; round < rounds; round++) {
      for (const mode of conditions
        .slice(round)
        .concat(conditions.slice(0, round))) {
        await page.emulateMedia({
          reducedMotion: mode === "reduce" ? "reduce" : "no-preference",
        });
        const override = compare
          ? await page.addStyleTag({
              content:
                mode === "static"
                  ? ".event.highlight .node { animation: none !important }"
                  : `@media (prefers-reduced-motion: no-preference) {
            .event.highlight .node { animation: locate 180ms cubic-bezier(0.2, 0.8, 0.2, 1) }
          }
          @keyframes locate { from { transform: scale(1.22) } to { transform: scale(1) } }`,
            })
          : null;
        const citation = btn("Show E101");
        await citation.focus();
        await page.waitForTimeout(300);
        const report = await page.evaluateHandle(() => {
          const gaps: number[] = [],
            shifts: number[] = [],
            animations: string[] = [],
            focusDelays: number[] = [];
          let pressed = 0;
          const onKey = (e: KeyboardEvent) => {
            if (e.key === "Enter") pressed = performance.now();
          };
          const onFocus = (e: FocusEvent) => {
            if ((e.target as HTMLElement).id === "E101")
              focusDelays.push(+(performance.now() - pressed).toFixed(1));
          };
          document.addEventListener("keydown", onKey, true);
          document.addEventListener("focus", onFocus, true);
          let previous: number, id: number;
          const observer = new PerformanceObserver((list) => {
            for (const s of list.getEntries())
              shifts.push((s as PerformanceEntry & { value: number }).value);
          });
          observer.observe({ type: "layout-shift" });
          const onstart = (e: AnimationEvent) =>
            animations.push(e.animationName);
          document.addEventListener("animationstart", onstart);
          function frame(t: number) {
            if (previous) gaps.push(t - previous);
            previous = t;
            id = requestAnimationFrame(frame);
          }
          id = requestAnimationFrame(frame);
          return () => {
            cancelAnimationFrame(id);
            observer.disconnect();
            document.removeEventListener("keydown", onKey, true);
            document.removeEventListener("focus", onFocus, true);
            document.removeEventListener("animationstart", onstart);
            gaps.sort((a, b) => a - b);
            return {
              frames: gaps.length,
              p95: +gaps[Math.ceil(gaps.length * 0.95) - 1].toFixed(1),
              max: +gaps.at(-1)!.toFixed(1),
              above50: gaps.filter((g) => g > 50).length,
              shifts,
              animations,
              focusDelays,
            };
          };
        });
        for (let i = 0; i < 5; i++) {
          await citation.press("Enter");
          expect(await page.evaluate(() => document.activeElement?.id)).toBe(
            "E101",
          );
          await page.waitForTimeout(350);
          await citation.focus();
          await page.waitForTimeout(150);
        }
        const sample = await report.evaluate((f) => f());
        console.log(width, mode, JSON.stringify(sample));
        expect(sample.focusDelays).toHaveLength(5);
        expect(sample.animations).toEqual(
          mode === "cue" ? Array(5).fill("locate") : [],
        );
        await override?.evaluate((el) => el.parentNode?.removeChild(el));
        await report.dispose();
      }
    }
    await page.context().close();
  }
});
