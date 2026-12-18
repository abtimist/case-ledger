import { readFile } from "node:fs/promises";
import { expect, test, type Locator } from "@playwright/test";

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [320, 690],
]) {
  test(
    "Keyboard only from inbox to handoff and back at " + width + "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      // Only the browser keyboard moves focus. Locators observe the result.
      const key = (k: string) => page.keyboard.press(k);
      const type = (value: string) => page.keyboard.type(value);
      const focused = async (target: Locator) => {
        await expect(target).toBeFocused();
        await expect(target).toBeInViewport();
        expect(
          await target.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            );
          }),
        ).toBe(true);
      };
      const tab = async (target: Locator, reverse = false) => {
        // Native date controls have several internal Tab stops.
        for (let i = 0; i < 32; i++) {
          await key(reverse ? "Shift+Tab" : "Tab");
          if (await target.evaluate((el) => el === document.activeElement))
            break;
        }
        await focused(target);
      };
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const dialog = page.getByRole("dialog");
      const entry = async (name: string, value: string) => {
        await tab(dialog.getByLabel(name));
        await type(value);
      };
      const parcel = "K" + width;
      const title = "Missing manifest for " + parcel;
      const question = "Did " + parcel + " reach the depot?";
      const trace = "depot-" + width;
      const detail =
        "Request entered the queue. Awaiting depot receipt for " + parcel + ".";
      const observation = "Worker queued " + parcel + " for dispatch.";
      const next = "Check the depot receipt for " + parcel + ".";
      await expect(button("New case")).toBeVisible();
      await tab(button("New case"));
      await key("Enter");
      await focused(dialog.getByLabel("Case title"));
      await type(title);
      await entry("Summary", "Missing delivery record for " + parcel + ".");
      await entry("Service or project", "Dispatch");
      await entry("Question to check", question);
      await tab(button("Create case"));
      await key("Enter");
      const heading = page.getByRole("heading", { name: title });
      await focused(heading);
      const caseId = new URL(page.url()).hash.slice(1);

      const add = button("Add evidence");
      await tab(add);
      await key("Enter");
      await focused(dialog.getByLabel("Event title"));
      await key("Escape");
      await focused(add);
      await key("Enter");
      await focused(dialog.getByLabel("Event title"));
      await type("Manifest sent");
      await tab(dialog.getByLabel("Source"));
      await key("w");
      await expect(dialog.getByLabel("Source")).toHaveValue("Worker");
      await entry("Evidence text", detail);
      const field = dialog.getByLabel("Trace ID");
      await entry("Trace ID", "depot " + width);
      await tab(button("Save evidence"));
      await key("Enter");
      await focused(field);
      expect(
        await field.evaluate(
          (el) => (el as HTMLInputElement).validity.patternMismatch,
        ),
      ).toBe(true);
      await expect(dialog.getByLabel("Evidence text")).toHaveValue(detail);
      await key("Control+a");
      await type(trace);
      await tab(button("Save evidence"));
      await key("Enter");
      const event = page.locator(".event");
      await focused(event);
      const id = (await event.getAttribute("id"))!;
      const filter = page.getByLabel("Filter by source");
      await tab(filter, true);
      await key("w");
      await expect(filter).toHaveValue("Worker");
      await expect(event).toContainText(trace);
      await tab(page.getByLabel("Cite " + id));
      await key("Space");
      const record = button("Add finding (1)");
      await tab(record, width < 760);
      await key("Enter");
      await focused(dialog.getByRole("button", { name: "Cancel" }));
      await key("Escape");
      await focused(record);
      await key("Enter");
      await expect(dialog.getByLabel("Cite " + id)).toBeChecked();
      await entry("What did you observe?", observation);
      await entry("Next step", next);
      await tab(button("Save finding"));
      await key("Enter");
      await focused(page.locator("#findings"));
      const ref = button("Show " + id);
      await tab(ref);
      await key("Enter");
      await focused(event);
      await key("Escape");
      await focused(ref);
      await expect(filter).toHaveValue("Worker");

      const preview = button("Preview handoff");
      await tab(preview, true);
      await key("Enter");
      await focused(button("Close preview"));
      const region = page.getByRole("region", { name: "Markdown snapshot" });
      await expect(region).toBeVisible();
      await tab(region);
      await key("PageDown");
      const text = (await region.textContent())!;
      await tab(button("Download Markdown"));
      const pending = page.waitForEvent("download");
      await key("Enter");
      const file = await pending;
      expect(file.suggestedFilename()).toBe(caseId + "-handoff.md");
      expect(
        (await readFile(await file.path())).equals(Buffer.from(text)),
      ).toBe(true);
      for (const line of [
        title,
        observation,
        next,
        question + " **Open**",
        detail,
        trace,
        "[" + id + "](#" + id.toLowerCase() + ")",
        "### " + id + "\n",
      ])
        expect(text).toContain(line);
      await key("Escape");
      await focused(preview);

      const inbox = page.getByRole("link", { name: "Inbox", exact: true });
      const ticket = page.getByRole("link", { name: new RegExp(caseId) });
      const returnToInbox = async () => {
        await tab(inbox, true);
        await key("Enter");
        await focused(ticket);
        await expect(ticket).toHaveCSS("outline-style", "solid");
      };
      if (width < 760) await returnToInbox();
      await tab(page.getByRole("searchbox"), true);
      await type(trace);
      await expect(ticket).toContainText(trace);
      await tab(ticket);
      await key("Enter");
      await focused(heading);
      await expect(page.locator(".related code")).toHaveText(trace);
      await expect(event).toContainText(detail);
      if (width < 760) {
        await returnToInbox();
        await expect(page.getByRole("searchbox")).toHaveValue(trace);
      }
    },
  );
}
