import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Case } from "../src/data";

// Check solid rendered colors, including disabled controls omitted by axe.
async function contrast(page: Page) {
  const samples = await page.evaluate(() => {
    function style(selector: string, pseudo?: string) {
      return getComputedStyle(document.querySelector(selector)!, pseudo);
    }
    function ratio(foreground: string, background: string) {
      function luminance(color: string) {
        if (!color.startsWith("rgb("))
          throw Error("Expected opaque RGB, received " + color);
        const channels = color
          .match(/\d+/g)!
          .map(Number)
          .map((c) => c / 255)
          .map((x) =>
            x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
          );
        return (
          0.05 +
          channels[0] * 0.2126 +
          channels[1] * 0.7152 +
          channels[2] * 0.0722
        );
      }
      const r = luminance(foreground) / luminance(background);
      return Math.max(r, 1 / r);
    }
    const selected = style("#E101", "::before").backgroundColor;
    const disabled = style(".export");
    const check = style("#E101 .check span");
    const primary = style(innerWidth > 1020 ? ".add" : ".mobile-add");
    const ticket = ".ticket[aria-current]";
    if (disabled.opacity !== "1" || check.outlineStyle === "none")
      throw Error("Missing focus or translucent label");
    return {
      ...(innerWidth > 760 && {
        selectedCase: ratio(
          style(ticket + " strong").color,
          style(ticket).backgroundColor,
        ),
        selectedPriority: ratio(
          style(ticket + " .priority").color,
          style(ticket).backgroundColor,
        ),
      }),
      disabled: ratio(
        disabled.color,
        disabled.backgroundColor === "rgba(0, 0, 0, 0)"
          ? style(".toolbar").backgroundColor
          : disabled.backgroundColor,
      ),
      source: ratio(style("#E101 .source").color, selected),
      id: ratio(style("#E101 code").color, selected),
      time: ratio(style("#E101 time").color, selected),
      primary: ratio(primary.color, primary.backgroundColor),
      focus: ratio(check.outlineColor, selected),
      checkmark: ratio(check.color, check.backgroundColor),
      unchecked: ratio(
        style("#E102 .check span").color,
        style("html").backgroundColor,
      ),
    };
  });
  for (const [name, value] of Object.entries(samples))
    expect(value, name).toBeGreaterThanOrEqual(
      ["focus", "unchecked", "checkmark"].includes(name) ? 3 : 4.5,
    );
  return samples;
}

for (const theme of ["light", "dark"] as const) {
  test(
    theme +
      " inbox distinguishes loading, failure, an empty inbox and no matches",
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      const gate = Promise.withResolvers<void>();
      let reads = 0;
      await page.route("**/api/cases", async (route) => {
        if (++reads === 1) {
          await gate.promise;
          await route.fulfill({ status: 503 });
        } else await route.fulfill({ json: [] });
      });
      await page.goto("/");
      if (theme === "dark")
        await page.getByLabel("Switch to dark mode").press("Enter");
      await expect(page.getByRole("status")).toContainText("Loading the inbox");
      gate.resolve();
      await expect(page.getByRole("alert")).toContainText(
        "Couldn’t load the inbox",
      );
      await page.getByText("Try again").press("Enter");
      await expect(page.getByText("Your inbox is empty")).toBeVisible();
      await expect(page.getByText(/Choose New case/)).toBeVisible();
      const search = page.getByLabel("Search cases");
      await search.fill("no such case");
      await expect(page.getByRole("status")).toHaveText("No matching cases");
      await expect(page.getByText("Your inbox is empty")).toHaveCount(0);
      await page.getByText("Clear search").press("Enter");
      await expect(search).toBeFocused();
      await expect(page.locator(".search")).toHaveCSS("outline-style", "solid");
      await expect(page.getByText("Your inbox is empty")).toBeVisible();
    },
  );
  test(
    theme +
      " ledger keeps long traces, selection, focus and citation targets legible",
    async ({ page }) => {
      const trace = "t".repeat(64);
      // Exercise maximum-length values without altering the shared seed database.
      let reviewed = false;
      await page.route("**/api/cases/CL-2048", async (route) => {
        const item: Case = await (await route.fetch()).json();
        for (const event of item.events)
          if (event.trace === "req-71a") event.trace = trace;
        item.findings = reviewed
          ? [
              {
                id: 1,
                recorded_at: "2026-05-12T10:00:00.000Z",
                kind: "Observation",
                note: "Two requests",
                event_ids: ["E101"],
                review: null,
                next_step: "",
              },
            ]
          : [];
        await route.fulfill({ json: item });
      });
      await page.goto("/#CL-2048");
      if (theme === "dark")
        await page.getByLabel("Switch to dark mode").press("Enter");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const paper = "rgb(253, 252, 252)";
      const ink = "rgb(32, 29, 29)";
      await expect(page.locator("html")).toHaveCSS(
        "background-color",
        theme === "light" ? paper : ink,
      );
      await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
        "color",
        theme === "light" ? ink : paper,
      );
      await page
        .getByRole("button", { name: "Follow " + trace + " from E101" })
        .press("Enter");
      await expect(page.getByText("3 linked")).toBeVisible();
      await expect(page.locator(".export")).toBeDisabled();
      const cite = page.getByLabel("Cite E101");
      await cite.press("Space");
      await expect(cite).toBeChecked();
      await expect(page.locator("#E101")).toHaveClass(/selected/);
      for (const selector of [
        "h1",
        ".event-body p",
        ".filter",
        ".export",
        ".search input",
      ]) {
        await expect(page.locator(selector).first()).toHaveCSS(
          "font-family",
          /monospace$/,
        );
      }
      for (const [id, mark] of [
        ["E101", "[x]"],
        ["E102", "[ ]"],
      ]) {
        const box = page.locator("#" + id + " .check span");
        expect(
          await box.evaluate((el) => getComputedStyle(el, "::before").content),
        ).toContain(mark);
      }
      for (const width of [320, 390, 768, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const code = page.locator(".toolbar code");
        await expect(code).toBeInViewport();
        expect(
          await code.evaluate(
            (el) =>
              el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight),
          ),
        ).toBe(true);
        await expect(page.locator(".related code")).toHaveText(trace);
        if (width > 760) {
          await expect(page.locator(".ticket[aria-current]")).toContainText(
            "CL-2048",
          );
          expect(
            await page
              .locator(".new-case")
              .evaluate((el) => el.getBoundingClientRect().height),
          ).toBeLessThanOrEqual(44);
        }
        await expect(page.getByText("Cite", { exact: true })).toBeVisible();
        // Keep trace IDs aligned for comparison, with room to wrap on phones.
        const row = page.locator("#E101");
        const link = (await row.locator(".trace").boundingBox())!;
        if (width === 1440) {
          const source = (await row.locator(".source").boundingBox())!;
          const second = (await page.locator("#E102 .trace").boundingBox())!;
          expect(link.x).toBeCloseTo(second.x, 0);
          expect(link.y).toBeCloseTo(source.y, 0);
          expect(link.x).toBeGreaterThanOrEqual(source.x + source.width);
        } else if (width <= 390) {
          const body = (await row.locator(".event-body").boundingBox())!;
          expect(link.y).toBeGreaterThanOrEqual(body.y + body.height);
        }
        await cite.focus();
        await expect(cite).toBeFocused();
        expect(
          await page.evaluate(() =>
            [
              document.documentElement,
              ...document.querySelectorAll(
                ".toolbar,.sidebar,.brand,.timeline,.related,.event-body,.trace,.notes",
              ),
            ].every((el) => el.scrollWidth <= el.clientWidth),
          ),
          String(width),
        ).toBe(true);
        const samples = await contrast(page);
        if (width === 320 || width === 1440) {
          console.log(theme, width, samples);
          const result = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
            .analyze();
          expect(
            result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
          ).toEqual([]);
        }
      }
      reviewed = true;
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole("button", { name: /Findings \(/ }).press("Enter");
        await expect(page.locator("#findings")).toBeFocused();
        await expect(page.locator("#findings")).toHaveCSS(
          "outline-style",
          "solid",
        );
        await page.getByLabel("Show E101").press("Enter");
        const event = page.locator("#E101");
        await expect(event).toBeFocused();
        await expect(event).toBeInViewport();
        await expect(event).toHaveCSS("outline-style", "solid");
        await expect(event.locator(".node")).toHaveCSS(
          "animation-name",
          "none",
        );
      }
    },
  );
}

test("Narrow finding editor keeps each bracketed citation on one line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/#CL-2048");
  for (const id of ["E101", "E104"])
    await page.getByLabel("Cite " + id).press("Space");
  const add = page.getByRole("button", { name: "Add finding (2)" });
  await add.press("Enter");
  const ids = page.getByRole("dialog").locator(".option code");
  await expect(ids).toHaveCount(6);
  expect(
    await ids.evaluateAll((nodes) =>
      nodes
        .filter(
          (el) =>
            el.scrollWidth > el.clientWidth ||
            el.clientHeight > parseFloat(getComputedStyle(el).lineHeight),
        )
        .map((el) => el.textContent),
    ),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  expect((await add.boundingBox())!.height).toBeLessThanOrEqual(44);
});

for (const width of [390, 1440]) {
  test(
    "Return to the exact finding and filtered evidence at " + width + "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.route("**/api/cases/CL-2048", async (route) => {
        const item: Case = await (await route.fetch()).json();
        // Several findings cite the same event. The origin can be below the fold.
        item.findings = Array.from({ length: 8 }, (_, id) => ({
          id,
          recorded_at: "2026-05-12T10:00:00.000Z",
          kind: "Observation",
          note: "Checkout review " + id,
          event_ids: ["E101", "E104"],
          review: null,
          next_step: "",
        }));
        await route.fulfill({ json: item });
      });
      await page.goto("/#CL-2048");
      await page.getByLabel("Follow req-71a from E101").press("Enter");
      const checked = page.getByLabel("Cite E102");
      await checked.press("Space");
      const source = page.getByLabel("Filter by source");
      await source.selectOption("Payments");
      const group = page.getByLabel("Group by source");
      await group.press("Enter");
      const position = () =>
        page.evaluate(() => [
          window.scrollY,
          document.querySelector(".notes")!.scrollTop,
        ]);
      for (const id of ["E101", "E104"]) {
        const origin = page.getByLabel("Show " + id).last();
        await origin.focus();
        const before = await position();
        await page.keyboard.press("Enter");
        const target = page.locator("#" + id);
        await expect(target).toBeFocused();
        await expect(target).toBeInViewport();
        if (id === "E101") {
          await expect(page.locator(".related code")).toHaveText("req-71a");
          await page.keyboard.press("Escape");
        } else {
          // E104 is outside both the selected source and trace.
          await expect(page.locator(".related")).toHaveCount(0);
          await page.keyboard.press("Tab");
          await expect(
            page.getByRole("button", { name: "Back to finding" }),
          ).toBeFocused();
          await page.keyboard.press("Enter");
        }
        await expect(origin).toBeFocused();
        await expect(origin).toBeInViewport();
        await expect(source).toHaveValue("Payments");
        await expect(page.locator(".related code")).toHaveText("req-71a");
        await expect(group).toHaveAttribute("aria-pressed", "true");
        await expect(checked).toBeChecked();
        await expect(page.locator(".event")).toHaveCount(1);
        expect(await position()).toEqual(before);
      }
    },
  );
}

test("Clearing a trace cannot steal the next keyboard focus on a later frame", async ({
  page,
}) => {
  const start = Date.UTC(2026, 4, 12);
  await page.clock.install({ time: start });
  await page.goto("/#CL-2048");
  await page
    .getByRole("button", { name: "Follow req-71a from E101" })
    .press("Enter");
  const clear = page.getByLabel("Clear trace filter");
  await expect(clear).toBeVisible();
  // Take the next keyboard action before the browser paints another frame.
  await page.clock.pauseAt(start + 60000);
  await clear.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Evidence", exact: true }),
  ).toBeFocused();
  const ticket = page.getByRole("link", { name: /CL-2048/ });
  await ticket.focus();
  await page.clock.runFor(50);
  await expect(ticket).toBeFocused();
});

test("A late case response respects a keyboard action already in progress", async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  await page.route("**/api/cases/CL-2045", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("/#CL-2045");
  await expect(page.getByText("Loading the case…")).toBeVisible();
  const theme = page.getByLabel("Switch to dark mode");
  await theme.focus();
  gate.resolve();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Switch to light mode")).toBeFocused();
});
