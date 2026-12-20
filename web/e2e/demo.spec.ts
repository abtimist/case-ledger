import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Case } from "../src/data";

async function noOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

async function accessibility(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
}

async function openPreview(page: Page) {
  const open = page.getByRole("button", { name: "Preview handoff" });
  await expect(open).toBeEnabled();
  await open.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Handoff preview" });
  const region = dialog.getByRole("region", { name: "Markdown snapshot" });
  await expect(region).toBeVisible();
  const dark =
    (await page.locator("html").getAttribute("data-theme")) === "dark";
  await expect(region).toHaveCSS("font-family", /monospace$/);
  await expect(region).toHaveCSS(
    "background-color",
    dark ? "rgb(16, 14, 14)" : "rgb(32, 29, 29)",
  );
  await expect(region).toHaveCSS("color", "rgb(253, 252, 252)");
  await expect(dialog.getByLabel("Close preview")).toBeFocused();
  expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
    true,
  );
  expect(
    await region.evaluate(
      (e) => e.scrollWidth <= e.clientWidth && e.clientHeight > 0,
    ),
  ).toBe(true);
  return (await region.textContent())!;
}

async function exactDownload(page: Page, preview: string) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Markdown" }).press("Enter");
  const file = await pending;
  expect(file.suggestedFilename()).toBe(
    new URL(page.url()).hash.slice(1) + "-handoff.md",
  );
  const bytes = await readFile(await file.path());
  expect(bytes.equals(Buffer.from(preview, "utf8"))).toBe(true);
  return bytes.toString("utf8");
}

for (const [width, id, first, second] of [
  [1440, "CL-2048", "E101", "E104"],
  [390, "CL-2047", "E202", "E204"],
] as const) {
  test(
    "Cite two events, reload and export the handoff at " + width + "px",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 850 });
      await page.goto("/");
      await expect(page.getByRole("navigation").getByRole("link")).toHaveCount(
        5,
      );
      await noOverflow(page);
      await page.getByRole("link", { name: new RegExp(id) }).press("Enter");
      await expect(page).toHaveURL("/#" + id);
      await expect(
        page.getByRole("button", { name: /Add correction/ }),
      ).toHaveCount(0);
      const preview = page.getByRole("button", { name: "Preview handoff" });
      await expect(preview).toBeDisabled();
      const filter = page.getByLabel("Filter by source");
      await filter.selectOption(id === "CL-2048" ? "API" : "Worker");
      await expect(page.getByRole("checkbox")).toHaveCount(2);
      await page.getByLabel("Cite " + first).press("Space");
      await page.getByLabel("Cite " + second).check();
      await noOverflow(page);
      await accessibility(page);
      await page
        .getByRole("button", { name: "Add finding (2)" })
        .press("Enter");
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      const save = dialog.getByRole("button", { name: "Save finding" });
      await expect(save).toBeDisabled();
      await dialog.getByRole("button", { name: "Hypothesis" }).click();
      const note =
        id === "CL-2048"
          ? "The retry may account for the second alert."
          : "The batch may still be waiting for a retry.";
      await dialog.getByLabel(/What might/).fill(note);
      await dialog.getByLabel(/Next step/).fill("Check the final status.");
      await noOverflow(page);
      await accessibility(page);
      await save.click();
      await expect(page.getByText(note)).toBeVisible();
      await expect(page.getByText("Hypothesis · Unverified")).toBeVisible();
      await expect(page.getByText("Finding saved")).toBeInViewport();
      await expect(preview).toBeInViewport({ ratio: 1 });
      await page.reload();
      await expect(page.getByText(note)).toBeVisible();
      await page.getByLabel("Filter by source").selectOption("Gateway");
      await page.getByRole("button", { name: "Show " + first }).click();
      await expect(page.locator("#" + first)).toBeFocused();
      await noOverflow(page);
      const snapshot = await openPreview(page);
      await accessibility(page);
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("region", { name: "Markdown snapshot" }),
      ).toBeFocused();
      const contents = await exactDownload(page, snapshot);
      for (const text of [
        note,
        "Hypothesis (unverified)",
        "Check the final status.",
        "[" + first + "](#" + first.toLowerCase() + ")",
        "### " + second,
      ])
        expect(contents).toContain(text);
      expect(errors).toEqual([]);
    },
  );
}

test("Empty search, retry failed load, recover draft and cancel by keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route("**/api/cases", (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  await page.goto("/");
  await page.getByText("Try again").click();
  await page.getByLabel("Search cases").fill("absent");
  await expect(page.getByText("No matching cases")).toBeVisible();
  await page.getByText("Clear search").click();
  await page.getByRole("link", { name: /CL-2046/ }).click();
  await noOverflow(page);
  await page.getByRole("button", { name: "Add finding" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/What did/).fill("The upload receipt is absent.");
  const save = dialog.getByText("Save finding");
  await expect(save).toBeDisabled();
  await dialog.getByLabel("Cite E303").check();
  await page.route("**/findings", (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  await save.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByLabel(/What did/)).toHaveValue(
    "The upload receipt is absent.",
  );
  await noOverflow(page);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("Preview handoff")).toBeDisabled();
  await page.getByRole("link", { name: "Inbox" }).click();
  await expect(page.getByLabel("Search cases")).toBeVisible();
});

test("Follow a trace across sources, group events and keep citations in the editor", async ({
  page,
}) => {
  await page.goto("/#CL-2048");
  const filter = page.getByLabel("Filter by source");
  await filter.selectOption("API");
  await page.getByLabel("Cite E104").check();
  await page.getByRole("button", { name: "Follow req-71a from E101" }).click();
  await expect(page.getByText("3 linked")).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(3);
  await expect(page.getByText("First charge authorized")).toBeVisible();
  await expect(page.getByText("Second charge authorized")).toHaveCount(0);
  await page.getByLabel("Cite E102").check();
  await page.getByLabel("Clear trace filter").click();
  await page.getByRole("button", { name: "Group by source" }).click();
  const payments = page.getByRole("list", { name: /Payments/ });
  await expect(payments.getByRole("listitem")).toHaveCount(2);
  await expect(payments.getByRole("listitem").first()).toContainText("E102");
  await expect(payments.getByRole("listitem").last()).toContainText("E105");
  await page.setViewportSize({ width: 320, height: 700 });
  await noOverflow(page);
  await page.getByRole("button", { name: "Add finding (2)" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Cite E104")).toBeChecked();
  await expect(dialog.getByLabel("Cite E102")).toBeChecked();
});

test("Preserve cited disagreement in the workspace and downloaded handoff", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/#CL-2044");
  const question = page.getByRole("button", {
    name: /Assess Did the stock update/,
  });
  for (const [stance, note, ref] of [
    ["Leans no", "Storefront still shows the old count.", "E504"],
    ["Leans yes", "Catalog recorded 32 units.", "E502"],
  ]) {
    await question.click();
    const editor = page.getByRole("dialog");
    await editor.getByLabel("Assessment").selectOption(stance);
    await editor.getByLabel(/What did/).fill(note);
    await expect(editor.getByText("Save finding")).toBeDisabled();
    await editor.getByLabel("Cite " + ref).check();
    await noOverflow(page);
    await editor.getByText("Save finding").click();
    await expect(page.getByText(note)).toBeVisible();
  }
  await page.reload();
  await expect(question).toContainText("Mixed evidence");
  await expect(page.getByRole("article")).toHaveCount(2);
  const markdown = await exactDownload(page, await openPreview(page));
  expect(markdown).toContain(
    "Did the stock update reach the catalog? **Mixed evidence**",
  );
  expect(markdown).toContain("[E504](#e504)");
  expect(markdown).toContain("[E502](#e502)");
});

test("Keep appearance across reload and navigate the dialog by keyboard at tablet width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/#CL-2045");
  await page
    .getByRole("button", { name: "Switch to dark mode" })
    .press("Enter");
  await page.reload();
  await expect(page.getByLabel("Switch to light mode")).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.getByLabel("Cite E402").check();
  await accessibility(page);
  const add = page.getByRole("button", { name: /Add finding/ });
  await add.press("Enter");
  await expect(page.getByRole("dialog").getByLabel("Cancel")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Observation" })).toBeFocused();
  await accessibility(page);
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  for (const width of [1280, 1024, 820, 760, 390, 375, 320]) {
    await page.setViewportSize({ width, height: 700 });
    await expect(page.getByLabel("Switch to light mode")).toBeVisible();
    await noOverflow(page);
  }
  await page.getByLabel("Switch to light mode").click();
  await page.getByRole("link", { name: "Inbox" }).click();
  await expect(page.getByLabel("Switch to dark mode")).toBeVisible();
});

test("Retry after a lost acknowledgment without duplicating a finding", async ({
  page,
}) => {
  await page.goto("/#CL-2045");
  await page.getByLabel("Cite E403").check();
  await page.getByRole("button", { name: /Add finding/ }).click();
  const note = "The first delivery attempt started after a wait.";
  await page.getByLabel(/What did/).fill(note);
  const keys: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/findings"))
      keys.push(request.headers()["idempotency-key"]);
  });
  await page.route(
    "**/findings",
    async (route) => {
      const committed = await route.fetch();
      expect(committed.status()).toBe(201);
      await route.abort("failed");
    },
    { times: 1 },
  );
  await page.getByText("Save finding").click();
  await expect(page.getByRole("alert")).toContainText("Retry the same finding");
  await page.getByText("Save finding").click();
  await expect(page.getByText(note)).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[0]).toBe(keys[1]);
  await page.reload();
  await expect(page.getByText(note)).toHaveCount(1);
});

function evidenceDraft(page: Page) {
  return page
    .getByRole("dialog")
    .locator("form")
    .evaluate((form) =>
      Object.fromEntries(new FormData(form as HTMLFormElement)),
    );
}

async function retryEvidence(page: Page, ref: string) {
  const url = page.url();
  const trace = "batch-4";
  const citation = page.getByLabel("Cite " + ref);
  await citation.press("Space");
  await page
    .getByRole("button", { name: "Follow " + trace + " from " + ref })
    .press("Enter");
  const filter = page.getByLabel("Filter by source");
  await filter.selectOption("Ticket");
  await page.getByRole("button", { name: "Add evidence" }).press("Enter");
  const dialog = page.getByRole("dialog");
  const title = "Request acknowledged";
  await dialog.getByLabel("Event title").fill(title);
  await dialog.getByLabel("Source").selectOption("Ticket");
  await dialog.getByLabel("Event time (UTC)").fill("2026-05-12T10:25:41");
  await dialog.getByLabel("Evidence text").fill("  Batch 4\nAcknowledged.");
  await dialog.getByLabel(/Trace ID/).fill(trace);
  const values = await evidenceDraft(page);
  const keys: string[] = [];
  let savedId = "";
  await page.route("**/events", async (route) => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length === 1) {
      // Commit the real entry, then drop the response before it reaches the UI.
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      savedId = (await response.json()).event_id;
      await route.abort();
    } else await route.continue();
  });
  const save = dialog.getByRole("button", { name: "Save evidence" });
  await page.keyboard.press("Tab");
  await expect(save).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("alert")).toContainText(
    "Retry without changing",
  );
  await expect(save).toBeFocused();
  expect(await evidenceDraft(page)).toEqual(values);
  const replay = page.waitForResponse("**/events");
  await page.keyboard.press("Enter");
  expect((await replay).status()).toBe(200);
  await expect(dialog).toBeHidden();
  expect(keys[0]).toBeTruthy();
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
  expect(page.url()).toBe(url);
  await expect(page.locator("#" + savedId)).toBeFocused();
  await expect(filter).toHaveValue("Ticket");
  await expect(page.locator(".related code")).toHaveText(trace);
  await expect(citation).toBeChecked();
  await expect(page.locator(".event")).toHaveCount(2);
  await page.getByRole("button", { name: "Show " + ref }).press("Enter");
  await expect(page.locator("#" + ref)).toBeFocused();
  await expect(citation).toBeChecked();
  await page.reload();
  await expect(page.locator(".event")).toHaveCount(3);
  await expect(page.getByRole("heading", { name: title })).toHaveCount(1);
  await expect(page.locator("#" + savedId)).toContainText(title);
}

for (const width of [1440, 320]) {
  test(
    "Start a local case, retry manual evidence and keep citations at " +
      width +
      "px",
    async ({ page }) => {
      const external: string[] = [];
      page.on("request", (r) => {
        if (
          r.url().startsWith("http") &&
          new URL(r.url()).hostname !== "127.0.0.1"
        )
          external.push(r.url());
      });
      await page.setViewportSize({ width, height: width === 320 ? 690 : 900 });
      await page.goto("/");
      await expect(page.getByText("Demo cases")).toBeVisible();
      await page.getByRole("button", { name: "New case" }).press("Enter");
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByLabel("Case title")).toBeFocused();
      await dialog.getByLabel("Case title").fill("Report late " + width);
      await dialog
        .getByLabel("Summary")
        .fill("No download after five minutes.");
      await dialog
        .getByLabel(/Question to check/)
        .fill("Did the worker finish?");
      await accessibility(page);
      await dialog.getByText("Create case").click();
      await expect(page).toHaveURL(/#CL-\d+/);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      await expect(page.getByText("Start the evidence timeline")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Add finding" }),
      ).toHaveCount(0);
      await page.getByText("Add evidence").click();
      const time = dialog.getByLabel("Event time (UTC)");
      await time.fill("2026-05-12T10:21");
      await dialog.getByLabel("Event title").fill("Run started");
      const text = dialog.getByLabel("Evidence text");
      const raw = "  worker 42 · résumé Δ\n<tag>\n" + "a".repeat(160);
      await text.fill(raw);
      const trace = dialog.getByLabel(/Trace ID/);
      const save = dialog.getByRole("button", { name: "Save evidence" });
      await trace.fill("batch 4");
      const invalid = await evidenceDraft(page);
      await save.press("Enter");
      await expect(trace).toBeFocused();
      expect(await evidenceDraft(page)).toEqual(invalid);
      expect(
        await trace.evaluate(
          (el) => (el as HTMLInputElement).validity.patternMismatch,
        ),
      ).toBe(true);
      const footer = await dialog.locator("footer").boundingBox();
      for (const part of [trace, dialog.locator("#trace-tip")]) {
        const box = await part.boundingBox();
        expect(box!.y + box!.height).toBeLessThanOrEqual(footer!.y);
      }
      await expect(trace).toHaveAccessibleDescription(/hyphens/);
      await trace.fill("batch-4");
      // A pasted pair of spreadsheet cells passes native validation, but
      // the API requires a single title without tab separators.
      const titleField = dialog.getByLabel("Event title");
      await titleField.fill("Run\tstarted");
      const pasted = await evidenceDraft(page);
      const rejected = page.waitForResponse("**/events");
      await save.press("Enter");
      const response = await rejected;
      expect(response.status()).toBe(422);
      expect(response.headers()["cache-control"]).toBe("no-store");
      const { detail } = await response.json();
      expect(detail).toEqual([
        {
          loc: ["body", "title"],
          msg: expect.stringMatching(/tabs/),
          type: "value_error",
        },
      ]);
      await expect(dialog.getByRole("alert")).toHaveText(detail[0].msg);
      await expect(titleField).toBeFocused();
      expect(await evidenceDraft(page)).toEqual(pasted);
      await titleField.fill("Run started");
      await expect(dialog.getByRole("alert")).toHaveCount(0);
      const valid = await evidenceDraft(page);
      await accessibility(page);
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await page.route("**/events", (route) => route.fulfill({ status: 503 }), {
        times: 1,
      });
      await save.press("Enter");
      await expect(dialog.getByRole("alert")).toContainText("Retry");
      await expect(save).toBeFocused();
      expect(await evidenceDraft(page)).toEqual(valid);
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", { name: "Run started" }),
      ).toBeVisible();
      await expect(page.locator(".event-body p")).toHaveText(raw);
      await expect(page.locator(".event-body tag")).toHaveCount(0);
      await page.getByText("Add evidence").click();
      await dialog.getByLabel("Event title").fill("Report requested");
      await dialog.getByLabel("Source").selectOption("Ticket");
      await dialog.getByLabel("Evidence text").fill("Queue accepted the job.");
      await time.fill("2026-05-12T10:20:33");
      await dialog.getByLabel(/Trace ID/).fill("batch-4");
      await dialog.getByText("Save evidence").click();
      await expect(page.locator(".event").first()).toContainText(
        "Report requested",
      );
      await expect(
        page.getByRole("button", { name: /Follow batch-4/ }),
      ).toHaveCount(2);
      await noOverflow(page);
      const ref = (await page.locator(".event").first().getAttribute("id"))!;
      await page.getByRole("checkbox").first().check();
      await page.getByRole("button", { name: /Add finding/ }).click();
      const noteField = dialog.getByLabel(/What did/);
      await noteField.fill("Request entered the queue.");
      const next = dialog.getByLabel(/Next step/);
      await next.fill("Check\treceipt");
      await dialog.getByText("Save finding").click();
      await expect(dialog.getByRole("alert")).toContainText("tabs");
      await expect(next).toBeFocused();
      await expect(next).toHaveValue("Check\treceipt");
      await expect(noteField).toHaveValue("Request entered the queue.");
      await expect(dialog.getByLabel("Cite " + ref)).toBeChecked();
      await next.fill("Check receipt");
      await expect(dialog.getByRole("alert")).toHaveCount(0);
      await dialog.getByText("Save finding").click();
      await expect(page.getByRole("article")).toContainText(
        "Request entered the queue.",
      );
      await page.reload();
      await expect(page.locator(".event")).toHaveCount(2);
      await noOverflow(page);
      await page.getByLabel("Filter by source").selectOption("Ticket");
      const snapshot = await openPreview(page);
      await expect(page.getByRole("dialog").locator("tag")).toHaveCount(0);
      const markdown = await exactDownload(page, snapshot);
      expect(markdown).toContain("Request entered the queue.");
      expect(markdown).toContain("Check receipt");
      expect(markdown).toContain("[" + ref + "](#" + ref.toLowerCase() + ")");
      expect(markdown).toContain("### " + ref);
      expect(markdown).toContain("Entered manually");
      expect(markdown).toContain("  worker 42 · résumé Δ");
      expect(markdown).toContain("    <tag>");
      expect(markdown).toContain("2026-05-12T10:20:33Z");
      expect(markdown).not.toContain("Synthetic investigation");
      await page.keyboard.press("Escape");
      await retryEvidence(page, ref);
      expect(external).toEqual([]);
    },
  );
}

test("Download the reviewed bytes after a second tab adds a finding", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#CL-2046");
  await page.getByLabel("Cite E301").check();
  await page.getByRole("button", { name: /Add finding/ }).click();
  await page
    .getByLabel(/What did/)
    .fill("Report requested before the deadline.");
  await page.getByText("Save finding").click();
  await expect(page.getByText("Finding saved")).toBeInViewport();
  let reads = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/handoff.md")) reads++;
  });
  const reviewed = await openPreview(page);
  expect(reviewed).toContain("Report requested before the deadline.");
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByLabel("Cite E303").check();
  await other.getByRole("button", { name: /Add finding/ }).click();
  // Repeated runs share the seeded case. Identify this tab's new finding.
  const update =
    "Worker stopped after the deadline on run " +
    (test.info().repeatEachIndex + 1) +
    ".";
  await other.getByLabel(/What did/).fill(update);
  await other.getByText("Save finding").click();
  await expect(other.getByText(update)).toBeVisible();
  await other.close();
  await page.bringToFront();
  await expect(
    page.getByRole("region", { name: "Markdown snapshot" }),
  ).not.toContainText(update);
  const downloaded = await exactDownload(page, reviewed);
  expect(downloaded).not.toContain(update);
  expect(reads).toBe(1);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Preview handoff" }),
  ).toBeFocused();
  const fresh = await openPreview(page);
  expect(fresh).toContain(update);
  expect(fresh).toContain("Report requested before the deadline.");
  await exactDownload(page, fresh);
  expect(reads).toBe(2);
});

test("Handle a slow or failed preview and retry without offering a stale download", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#CL-2045");
  await page.getByLabel("Cite E402").check();
  await page.getByRole("button", { name: /Add finding/ }).click();
  await page.getByLabel(/What did/).fill("Waiting messages observed.");
  await page.getByText("Save finding").click();
  await expect(page.getByText("Finding saved")).toBeInViewport();
  await page.getByLabel("Switch to dark mode").click();
  const preview = page.getByRole("button", { name: "Preview handoff" });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/handoff.md",
    async (route) => {
      await gate;
      await route.fulfill({ status: 503 });
    },
    { times: 1 },
  );
  await preview.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("status")).toContainText("Preparing Markdown");
  await expect(dialog.getByText("Download Markdown")).toHaveCount(0);
  release();
  await expect(dialog.getByRole("alert")).toContainText("Couldn’t load");
  await expect(dialog.getByText("Download Markdown")).toHaveCount(0);
  await dialog.getByText("Try again").press("Enter");
  const region = dialog.getByRole("region", { name: "Markdown snapshot" });
  await expect(region).toContainText("Waiting messages observed.");
  await expect(dialog.getByLabel("Close preview")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(region).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect
    .poll(() => region.evaluate((e) => e.scrollTop))
    .toBeGreaterThan(0);
  await page.keyboard.press("Tab");
  await expect(dialog.getByText("Download Markdown")).toBeFocused();
  await expect(dialog.getByText("Download Markdown")).toBeInViewport({
    ratio: 1,
  });
  await accessibility(page);
  await page.setViewportSize({ width: 690, height: 320 });
  expect(await region.evaluate((e) => e.clientHeight)).toBeGreaterThan(90);
  await expect(dialog.getByText("Download Markdown")).toBeInViewport({
    ratio: 1,
  });
  await dialog.getByText("Back to case").press("Enter");
  await expect(preview).toBeFocused();
  for (const invalid of [
    { status: 206, contentType: "text/markdown", body: "# Partial" },
    { status: 200, contentType: "text/html", body: "<h1>Unavailable</h1>" },
    { status: 200, contentType: "text/markdown", body: "" },
  ]) {
    await page.route("**/handoff.md", (route) => route.fulfill(invalid), {
      times: 1,
    });
    await preview.press("Enter");
    await expect(dialog.getByRole("alert")).toContainText("Couldn’t load");
    await expect(dialog.getByText("Download Markdown")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(preview).toBeFocused();
  }
});

for (const width of [320, 1440]) {
  test(
    "Correct cited evidence without altering a reviewed handoff at " +
      width +
      "px",
    async ({ page, context, browser }) => {
      const viewport = { width, height: width === 320 ? 690 : 900 };
      await page.setViewportSize(viewport);
      await page.goto("/");
      await page.getByRole("button", { name: "New case" }).press("Enter");
      const form = page.getByRole("dialog");
      await form.getByLabel("Case title").fill("Shipment missed pickup");
      await form.getByLabel("Summary").fill("Dispatch cutoff was 09:30 UTC.");
      const question = "Did the carrier receive the order before cutoff?";
      await form.getByLabel(/Question to check/).fill(question);
      await form.getByText("Create case").click();
      await page.getByText("Add evidence").click();
      await form.getByLabel("Event title").fill("Carrier accepted the order");
      await form.getByLabel("Event time (UTC)").fill("2026-05-12T09:14:00");
      const original = "Order 27 · carrier receipt at 09:14 UTC.";
      await form.getByLabel("Evidence text").fill(original);
      await form.getByText("Save evidence").click();
      const event = page.locator(".event");
      await expect(event).toContainText(original);
      const id = (await event.getAttribute("id"))!;
      const link = "[" + id + "](#" + id.toLowerCase() + ")";
      await page.getByLabel("Cite " + id).press("Space");
      await page
        .getByRole("button", { name: /Assess Did the carrier/ })
        .press("Enter");
      await form.getByLabel("Assessment").selectOption("Leans yes");
      const finding = "The carrier received the order before cutoff.";
      await form.getByLabel(/What did/).fill(finding);
      await form.getByText("Save finding").click();
      await expect(page.getByText("Finding saved")).toBeInViewport();
      const reviewed = await openPreview(page);
      expect(reviewed).toContain(link);
      expect(reviewed).not.toContain("Latest correction");

      const other = await context.newPage();
      await other.setViewportSize(viewport);
      await other.goto(page.url());
      if (width === 320)
        await other.getByLabel("Switch to dark mode").press("Enter");
      const filter = other.getByLabel("Filter by source");
      await filter.selectOption("Log");
      const add = other.getByRole("button", {
        name: "Add correction to " + id,
      });
      await add.press("Enter");
      const editor = other.getByRole("dialog");
      const field = editor.getByLabel("Correction note");
      await expect(field).toBeFocused();
      await other.keyboard.press("Shift+Tab");
      await expect(
        editor.getByText("Original evidence", { exact: true }),
      ).toBeFocused();
      await other.keyboard.press("Enter");
      await expect(editor.getByText(original)).toBeVisible();
      await other.keyboard.press("Escape");
      await expect(add).toBeFocused();
      await add.press("Enter");
      await expect(field).toBeFocused();
      await accessibility(other);
      expect(await editor.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
        true,
      );
      const save = editor.getByRole("button", { name: "Save correction" });
      await field.fill("   ");
      await save.press("Enter");
      await expect(field).toBeFocused();
      const correction =
        "Carrier receipt shows 09:41 UTC, after cutoff. I transposed the minutes.\n<receipt>";
      await field.fill(correction);
      await other.route(
        "**/corrections",
        async (route) => {
          const saved = await route.fetch();
          expect(saved.status()).toBe(201);
          await route.abort();
        },
        { times: 1 },
      );
      await other.keyboard.press("Tab");
      await expect(save).toBeFocused();
      await other.keyboard.press("Enter");
      await expect(editor.getByRole("alert")).toContainText("Retry");
      await expect(field).toHaveValue(correction);
      await expect(save).toBeFocused();
      await other.keyboard.press("Enter");
      await expect(
        other.locator(".event-tools").getByRole("status"),
      ).toContainText("Correction saved for " + id);
      await expect(filter).toHaveValue("Log");
      const source = other.locator("#" + id);
      await expect(source).toBeFocused();
      await expect(source.getByText("Latest correction")).toBeInViewport();
      await expect(source).toContainText(correction);
      await expect(source).toContainText(original);
      await expect(source.locator("receipt, details")).toHaveCount(0);
      await expect(other.getByRole("article")).toContainText(finding);
      await expect(
        other.getByRole("button", { name: /Assess Did the carrier/ }),
      ).toContainText("Review corrected evidence");
      const citation = other.getByRole("button", {
        name: "Show " + id + " · Latest correction after this finding",
      });
      await citation.press("Enter");
      await expect(source).toBeFocused();
      await expect(source.getByText("Latest correction")).toBeInViewport();
      await noOverflow(other);
      await accessibility(other);

      await page.bringToFront();
      expect(await exactDownload(page, reviewed)).not.toContain("09:41 UTC");
      await page.keyboard.press("Escape");
      const updated = await exactDownload(page, await openPreview(page));
      const older =
        link + " **(latest correction recorded after this finding)**";
      expect(updated).toContain(older);
      expect(updated).toContain(
        question + " **Leans yes** · Review corrected evidence " + link,
      );
      expect(updated).toContain("    <receipt>");
      expect(updated).toContain("    " + original);
      expect(updated).toContain(finding);
      expect(updated).toContain("09:41 UTC");
      expect(updated).not.toContain("Earlier correction");
      await other.bringToFront();
      await expect(source).toContainText(correction);
      await other.getByRole("button", { name: /Add finding/ }).press("Enter");
      await expect(editor).toContainText(correction);
      await other.keyboard.press("Escape");
      await add.press("Enter");
      await expect(editor).toContainText(correction);
      await expect(other.locator('.event-tools [role="status"]')).toBeEmpty();
      const newer = "Confirmed 09:41 UTC with dispatch log. " + "Z".repeat(150);
      await field.fill(newer);
      await save.press("Enter");
      await expect(
        other.locator(".event-tools").getByRole("status"),
      ).toHaveText("Correction saved for " + id);
      await other.reload();
      await expect(source.getByText(newer)).toBeVisible();
      await expect(source.getByText(correction)).toBeHidden();
      await source.getByText("Earlier corrections (1)").press("Enter");
      await expect(source.getByText(correction)).toBeVisible();
      await noOverflow(other);
      await other.getByLabel("Cite " + id).press("Space");
      await other.getByRole("button", { name: /Add finding/ }).press("Enter");
      const revised = "The carrier received the order after cutoff.";
      await editor.getByLabel(/What did/).fill(revised);
      await editor.getByText("Save finding").press("Enter");
      await expect(other.getByRole("article").getByText(revised)).toBeVisible();
      await other.reload();
      const final = await exactDownload(other, await openPreview(other));
      expect(final).toContain(finding + "\n  - Evidence — " + older);
      expect(final).toContain(
        revised +
          "\n  - Evidence — " +
          link +
          " **(latest correction recorded before this finding)**",
      );
      expect(final.indexOf(newer)).toBeLessThan(
        final.indexOf("Earlier correction"),
      );
      expect(final).toContain(newer);
      expect(final).toContain("I transposed the minutes.");
      await other.close();

      // A second reader starts in the inbox with no case URL or stored view.
      const reader = await browser.newPage({ viewport });
      try {
        const caseId = new URL(page.url()).hash.slice(1);
        await reader.goto(new URL("/", page.url()).href);
        await reader
          .getByRole("link", { name: new RegExp(caseId) })
          .press("Enter");
        for (const [note, when] of [
          [revised, "before"],
          [finding, "after"],
        ]) {
          const article = reader.getByRole("article").filter({ hasText: note });
          const label = "Latest correction " + when + " this finding";
          const ref = article.getByRole("button", {
            name: "Show " + id + " · " + label,
          });
          await expect(ref).toContainText(label);
          await ref.press("Enter");
          await expect(reader.locator("#" + id)).toBeFocused();
          await expect(reader.getByText(newer)).toBeVisible();
          await reader.keyboard.press("Escape");
          await expect(ref).toBeFocused();
        }
        await noOverflow(reader);

        // Simulate a millisecond tie across the two tables. Never guess order.
        await reader.route("**/api/cases/" + caseId, async (route) => {
          const item: Case = await (await route.fetch()).json();
          item.findings[0].recorded_at =
            item.events[0].corrections[0].recorded_at;
          await route.fulfill({ json: item });
        });
        await reader.reload();
        await expect(
          reader
            .getByRole("article")
            .filter({ hasText: revised })
            .getByRole("button", { name: "Show " + id + " · See correction" }),
        ).toBeVisible();
      } finally {
        await reader.close();
      }
    },
  );
}

test("Exact trace lookup distinguishes case search, empty, failed and superseded requests", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const inbox = page.getByRole("navigation");
  const search = inbox.getByRole("searchbox", { name: /exact trace ID/ });
  const results = inbox.getByRole("link");
  for (const q of ["cl-2047", "missing from CRM", "Fieldstone Labs"]) {
    await search.fill(q);
    await expect(results).toHaveCount(1);
    await expect(results).toContainText("CL-2047");
  }
  for (const q of ["batch-1", "BATCH-19"]) {
    await search.fill(q);
    await expect(inbox.getByRole("status")).toHaveText("No matching cases");
    await expect(results).toHaveCount(0);
  }
  await inbox.getByText("Clear search").press("Enter");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await page.route(
    "**/api/trace-matches",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await search.fill("CL-2047");
  await expect(inbox.getByRole("alert")).toContainText("Trace lookup failed");
  await expect(results).toContainText("CL-2047");
  await inbox.getByText("Retry lookup").press("Enter");
  await expect(search).toBeFocused();
  await expect(inbox.getByRole("status")).toBeEmpty();
  await expect(inbox.getByRole("alert")).toHaveCount(0);

  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/trace-matches",
    async (route) => {
      await blocked;
      await route.fulfill({ json: { "CL-2047": 5 } });
    },
    { times: 1 },
  );
  const slow = page.waitForRequest("**/api/trace-matches");
  await search.fill("batch-19");
  await slow;
  await expect(inbox.getByRole("status")).toContainText("Checking");
  await search.fill("  req-72b  ");
  await expect(results).toContainText("Trace req-72b · 2 events");
  release();
  await expect(results).toHaveCount(1);
  await expect(results).toContainText("CL-2048");
  await page.keyboard.press("Tab");
  await expect(results).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.locator(".event")).toHaveCount(2);
  await expect(page.locator(".event").first()).toHaveAttribute("id", "E104");
  await page.getByLabel("Cite E104").press("Space");
  await page.getByLabel("Clear trace filter").press("Enter");
  await expect(page.locator(".event")).toHaveCount(6);
  await results.press("Enter");
  await expect(page.locator(".event")).toHaveCount(2);
  await expect(page.getByLabel("Cite E104")).toBeChecked();
  await expect(page).toHaveURL("/#CL-2048");
  await noOverflow(page);
});

test("Reused trace IDs open separate cases with scoped evidence and complete handoffs at 320px", async ({
  page,
  request,
}) => {
  const post = async (path: string, data: object) => {
    const response = await request.post("/api/cases" + path, {
      data,
      headers: { "Idempotency-Key": crypto.randomUUID() },
    });
    expect(response.status()).toBe(201);
    return response.json();
  };
  const { id } = await post("", {
    title: "Outbound queue",
    summary: "Synthetic queue",
    priority: "P2",
  });
  const long = "T".repeat(64);
  const original = {
    title: "Delivery started",
    source: "Log",
    occurred_at: "2026-05-12T11:12:30Z",
    detail: "Synthetic dispatch attempt",
    trace: "req-71a",
  };
  const { event_id } = await post("/" + id + "/events", original);
  await post("/" + id + "/events", {
    ...original,
    title: "Receipt filed",
    trace: long,
  });
  await post("/" + id + "/findings", {
    kind: "Observation",
    note: "Dispatch logged.",
    event_ids: [event_id],
  });
  await post("/" + id + "/corrections", {
    event_id,
    note: "Queue clock corrected to 11:21 UTC.",
  });
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  const inbox = page.getByRole("navigation");
  const search = inbox.getByRole("searchbox");
  await search.fill("req-71a");
  await expect(inbox.getByRole("status")).toContainText(
    "2 cases. Review each separately",
  );
  await expect(inbox.getByRole("link")).toHaveCount(2);
  const local = inbox.getByRole("link", { name: /Outbound queue/ });
  const demo = inbox.getByRole("link", { name: /CL-2048/ });
  await expect(local).toContainText("Trace req-71a · 1 event");
  await expect(demo).toContainText("Trace req-71a · 3 events");
  await expect(inbox).not.toContainText("Synthetic dispatch attempt");
  await expect(inbox).not.toContainText("Queue clock corrected");
  await noOverflow(page);
  await accessibility(page);
  await search.press("Tab");
  await expect(local).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/#" + id);
  await expect(page.locator(".event")).toHaveCount(1);
  await expect(page.locator(".event")).toContainText("Queue clock corrected");
  await expect(page.locator(".event")).toHaveAttribute("id", event_id);
  await expect(page.locator(".event")).toContainText(
    "Synthetic dispatch attempt",
  );
  const snapshot = await openPreview(page);
  const content = await exactDownload(page, snapshot);
  expect(content).toContain("Queue clock corrected");
  expect(content).toContain("Receipt filed");
  expect(content).not.toContain("Northwind Supply");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Inbox" }).press("Enter");
  await expect(search).toHaveValue("req-71a");
  await demo.press("Enter");
  await expect(page.locator(".event")).toHaveCount(3);
  await expect(page.locator(".event").first()).toHaveAttribute("id", "E101");
  await expect(page.getByRole("main")).not.toContainText(
    "Synthetic dispatch attempt",
  );
  await page.getByRole("link", { name: "Inbox" }).press("Enter");
  await search.fill(long);
  await expect(local).toContainText(long);
  await noOverflow(page);
  await local.press("Enter");
  await expect(page.locator(".event")).toHaveCount(1);
  await expect(page.locator(".event")).toContainText("Receipt filed");
  await noOverflow(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(local).toContainText("1 event");
  await page.getByRole("button", { name: "Add evidence" }).click();
  const editor = page.getByRole("dialog");
  await editor.getByLabel("Event title").fill("Dispatch complete");
  await editor.getByLabel("Evidence text").fill("Queue cleared.");
  await editor.getByLabel(/Trace ID/).fill(long);
  await editor.getByText("Save evidence").click();
  await expect(local).toContainText("2 events");
  await local.press("Enter");
  await expect(page.locator(".event")).toHaveCount(2);
  await expect(page.getByText("Dispatch complete")).toBeVisible();
  expect(
    urls.filter((url) => url.includes("req-71a") || url.includes(long)),
  ).toEqual([]);
});
