import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
const base = "http://127.0.0.1:18082";
assert.equal(
  process.env.PHASE2_ISOLATED,
  "yes",
  "Run tests/isolated.ps1 -Browser",
);
assert.equal(process.env.CAMPUS_URL, base);
async function link(kind) {
  const dir = process.env.CAMPUS_PREVIEW;
  for (const f of await readdir(dir)) {
    const file = await readFile(join(dir, f), "utf8");
    if (!file.startsWith("demo390@example.edu")) continue;
    const url = file.trim().split("\n").at(-1);
    if (url.startsWith(base + "/#/" + kind + "?token=")) return url;
  }
  throw Error("Missing local preview");
}
const browser = await chromium.launch();
let step = "start";
try {
  const widths = [390, 320, 375, 430, 768, 1024, 1366, 1440, 1920];
  for (const width of widths) {
    step = "registration layout " + width;
    const p = await browser.newPage({
      viewport: { width, height: 890 },
      reducedMotion: width === 375 ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(6500);
    p.on("response", (r) => {
      if (r.status() >= 400 && r.status() !== 401)
        errors.push(new URL(r.url()).pathname + " " + r.status());
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.name));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const field = (name, value) =>
      p.locator('[name="' + name + '"]').fill(value);
    async function capture(name) {
      await p.waitForTimeout(390);
      await p.screenshot({
        path: "../target/" + name + width + ".jpg",
        fullPage: true,
      });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    const fit = async () => {
      const faults = await p.evaluate(() => {
        const issues = [];
        if (document.documentElement.scrollWidth > innerWidth)
          issues.push("page overflow");
        for (const el of document.querySelectorAll(
          "h1,h2,h3,nav,button,form,article,dialog[open],.pass-face,.panel,.hero,.brand,.filters",
        )) {
          const box = el.getBoundingClientRect();
          if (!box.width) continue;
          if (
            box.x < -1 ||
            box.right > innerWidth + 1 ||
            el.scrollWidth > el.clientWidth + 2
          )
            issues.push(el.className || el.tagName);
        }
        return issues;
      });
      assert.deepEqual(
        faults,
        [],
        step + " " + p.viewportSize().width + " " + faults.join(","),
      );
    };
    step = "discovery " + width;
    await p.goto(base);
    await p.locator(".event-card").first().waitFor();
    await p.waitForTimeout(540);
    await fit();
    await capture("discover");
    await click("Next featured event");
    await p
      .locator(".spotlight")
      .getByText("Build After Hours", { exact: false })
      .waitFor();
    await click("Previous featured event");
    await click("Use dark theme");
    await p.reload();
    await p.getByLabel("Use light theme").waitFor();
    await click("Use light theme");
    if (width < 800) {
      await click("Open menu");
      await p.keyboard.press("Escape");
      await click("Open menu");
    }
    await p
      .getByRole("navigation")
      .getByText("Events", { exact: true })
      .click();
    await p.locator(".catalogue").waitFor();
    await click("Film");
    await p.getByRole("switch").click();
    await p.waitForTimeout(420);
    assert.equal(await p.locator(".event-card").count(), 1);
    assert.ok(
      await p.locator(".event-card").getByText("The Last Frame").isVisible(),
    );
    await p.getByLabel("Search events", { exact: true }).fill("nonexistent");
    await click("Clear filters");
    await p.locator(".brand").first().click();
    await p.locator("form[role=search] input").fill("midnight");
    await p.locator("form[role=search] input").press("Enter");
    await p.locator(".catalogue").waitFor();
    await p.locator(".event-card").click();
    await p.waitForTimeout(530);
    step = "event details " + width;
    await fit();
    await capture("event");
    await click("Book seat");
    await p.getByRole("heading", { name: "Welcome back" }).waitFor();
    await capture("login");
    await fit();
    const back = p.url();
    await p.getByText("Create account", { exact: true }).click();
    await p.getByText("Join Campus Pass").waitFor();
    const email = "demo" + width + "@example.edu",
      pass = randomUUID();
    await field("email", email);
    await field("rollNumber", "demo" + width);
    await click("Continue");
    await field("fullName", "Demo Student");
    await field("department", "Engineering");
    await field("branch", "CSE");
    await field("graduationYear", "2030");
    if (width === 320) await click("Use dark theme");
    await capture("signup");
    await fit();
    if (width === 390) {
      await click("Back to identity");
      await click("Continue");
      assert.equal(await p.locator("[name=branch]").inputValue(), "CSE");
      await click("Show password");
      assert.equal(
        await p.locator("[name=password]").getAttribute("type"),
        "text",
      );
      await click("Hide password");
    }
    if (width === 390) {
      step = "create";
      await field("password", pass);
      await field("confirmPassword", pass);
      await click("Create account");
      await p.getByRole("status").first().waitFor();
      step = "verify";
      await p.goto(await link("verify"));
      await click("Verify email");
      await p.getByText("Email verified.", { exact: false }).waitFor();
      step = "login";
      await p.goto(back);
      await p.getByText("Welcome back").waitFor();
      await field("email", email);
      await field("password", pass);
      await click("Sign in");
      step = "return to selected event";
      await click("Book seat");
      await click("Confirm booking");
      await p.locator("dialog a").click();
      step = "ticket reload";
      await p.reload();
      await p.getByText("Cancel ticket", { exact: true }).waitFor();
      await click("Ticket details");
      await p.getByText("Booking reference").waitFor();
      step = "pass details";
      for (const size of widths) {
        await p.setViewportSize({ width: size, height: 870 });
        await p.waitForTimeout(330);
        await fit();
      }
      await p.setViewportSize({ width, height: 840 });
      await p
        .getByRole("link", { name: /Profile/i })
        .first()
        .click();
      await p.getByText("Email verified", { exact: true }).waitFor();
      await capture("profile");
      step = "profile";
      for (const size of widths) {
        await p.setViewportSize({ width: size, height: 870 });
        await p.waitForTimeout(330);
        await fit();
      }
      await p.setViewportSize({ width, height: 840 });
      step = "edit";
      await p.getByText("Account settings", { exact: true }).click();
      await field("branch", "Computer science");
      await click("Save changes");
      await p.getByText("Computer science", { exact: true }).waitFor();
      step = "cancel";
      await click("Cancel ticket");
      await click("Confirm cancellation");
      await p.getByText("Ticket cancelled", { exact: true }).waitFor();
      await click("Close");
      await p.getByRole("button", { name: /Booking history/ }).click();
      await p.getByText("Cancelled", { exact: true }).waitFor();
      await click("Sign out");
      await p.getByText("Sign in", { exact: true }).waitFor();
      step = "forgot";
      await p.goto(base + "/#/forgot");
      await p.getByText("Recover your account").waitFor();
      await field("email", email);
      await click("Send reset link");
      await p.getByText("If this address", { exact: false }).waitFor();
      step = "reset";
      await p.goto(await link("reset"));
      await p.getByText("Set a new password").waitFor();
      const newPass = randomUUID();
      await field("password", newPass);
      await field("confirmPassword", newPass);
      await click("Update password");
      await p.getByText("Password updated.", { exact: false }).waitFor();
      await p.getByRole("main").getByText("Sign in", { exact: true }).click();
      await field("email", email);
      await field("password", newPass);
      await click("Sign in");
      await p.getByText("Computer science", { exact: true }).waitFor();
      console.log("Account and booking workflow passed");
    }
    assert.deepEqual(errors, []);
    await p.close();
    console.log("Layout passed", width);
  }
} catch (e) {
  console.error(
    "Browser check failed at",
    step,
    e.name,
    e.stack?.match(/check.mjs:\d+/)?.[0],
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
