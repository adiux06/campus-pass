import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const browser = await chromium.launch();
const base = process.env.UI_URL || "http://127.0.0.1:8080";
try {
  for (const width of [1360, 390, 768, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      deviceScaleFactor: width > 800 ? 0.65 : 1,
    });
    page.setDefaultTimeout(5500);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(base);
    await page.locator(".card").first().waitFor();
    await page.waitForTimeout(850);
    await page.screenshot({
      path: "../target/home" + width + ".jpg",
      fullPage: true,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByRole("button", { name: "Film", exact: true }).click();
    await page.locator(".card").getByText("The Last Frame").waitFor();
    await page.locator(".card").nth(1).waitFor({ state: "detached" });
    await page.getByLabel("Use dark theme").click();
    await page.getByLabel("Next featured event").click();
    await page.getByLabel("Search events").fill("midnight");
    await page.getByLabel("Search events").press("Enter");
    await page.locator(".search").waitFor();
    await page.locator(".card").click();
    await page.getByText("Book seat", { exact: true }).waitFor();
    await page.screenshot({ path: "../target/event" + width + ".jpg" });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("Layout and search OK", width);
    if (width === 390 && process.env.BOOK === "1") {
      const api = "http://127.0.0.1:8080/api";
      const seats = async () =>
        (await (await fetch(api + "/events")).json()).find((e) => e.id === 1)
          .remaining;
      const before = await seats();
      await page.getByText("Book seat", { exact: true }).click();
      await page
        .locator("input[type=email]")
        .fill(randomUUID() + "@example.org");
      const response = page.waitForResponse(
        (r) => r.url().endsWith("/events/1/tickets") && r.status() === 201,
      );
      await page.getByText("Confirm booking").click();
      const ticket = await (await response).json();
      try {
        await page.locator("dialog a").click();
        await page.reload();
        await page.getByText("Cancel ticket", { exact: true }).click();
        await page.getByText("Confirm cancellation").click();
        await page.getByText("Ticket cancelled", { exact: true }).waitFor();
        assert.equal(await seats(), before);
        console.log("Booked, refreshed, cancelled and restored");
      } finally {
        await fetch(api + "/tickets/" + ticket.id, { method: "DELETE" });
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
