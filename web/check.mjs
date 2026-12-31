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
    const url = (await readFile(join(dir, f), "utf8"))
      .trim()
      .split("\n")
      .at(-1);
    if (url.startsWith(base + "/#/" + kind + "?token=")) return url;
  }
  throw Error("Missing local preview");
}
const browser = await chromium.launch();
let step = "start";
try {
  for (const width of [390, 1360, 320, 768]) {
    step = "registration layout " + width;
    const p = await browser.newPage({
      viewport: { width, height: 890 },
      deviceScaleFactor: width > 800 ? 0.7 : 1,
    });
    p.setDefaultTimeout(6500);
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(new URL(r.url()).pathname, r.status());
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
    await p.goto(base + "/#/events/1");
    await click("Book seat");
    await p.getByRole("heading", { name: "Welcome back" }).waitFor();
    await capture("login");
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
    if (width === 390) {
      step = "create";
      await field("password", pass);
      await field("confirmPassword", pass);
      await click("Create account");
      await p.getByRole("status").waitFor();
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
      await p.getByText("Profile", { exact: true }).click();
      await p.getByText("Email verified", { exact: true }).waitFor();
      await capture("profile");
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
