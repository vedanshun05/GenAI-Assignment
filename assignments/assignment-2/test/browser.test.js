import { test } from "node:test";
import assert from "node:assert/strict";
import { connect } from "../src/database.js";
import { createApp } from "../src/app.js";
import { seed } from "../src/seed.js";
import { browser, listen } from "./harness.js";
import { fixture } from "./fixture.js";

test("React workflow and saved history after refresh", async t => {
  const close = await connect(null, { temporary: true });
  const server = await listen(createApp(fixture));
  let chrome;
  t.after(async () => { await chrome?.close(); await server.close(); await close(); });
  chrome = await browser();
  await seed();
  const page = await chrome.newPage({ viewport: { width: 1260, height: 920 } });
  page.setDefaultTimeout(5000);
  const click = name => page.getByRole("button", { name, exact: true }).click();
  const shot = async name => {
    await page.waitForSelector("fieldset:enabled");
    assert.equal(await page.getByRole("alert").count(), 0);
    if (process.env.RECORD) await page.screenshot({ fullPage: true, path: "evidence/" + name + ".png" });
  };
  await page.goto(server.url);
  await click("Preview plan");
  await click("Regenerate");
  await shot("01-planner");
  await page.getByLabel("Editable draft").fill("Study hooks and practise examples");
  await click("Confirm and save");
  await page.getByText("Saved plans (1)").waitFor();
  await click("Interview practice");
  await click("Generate questions");
  await page.locator(".question").first().click();
  await page.getByLabel("Your answer").fill("A closure can remember an enclosing variable.");
  await click("Review answer");
  await page.getByText(/retains its lexical/).waitFor();
  await shot("02-practice");
  await click("Project reviews");
  await click("Generate draft");
  await page.getByLabel("Instructor feedback").fill("Test an empty title and return a clear message.");
  await click("Approve feedback");
  await page.getByText("Approved feedback").waitFor();
  await page.reload();
  await click("Project reviews");
  await page.getByText("Approved feedback").waitFor();
  await shot("03-review");
  await click("Interview practice");
  await page.getByText(/retains its lexical/).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tab of ["Study plans", "Interview practice", "Project reviews"]) {
    await click(tab);
    await page.waitForSelector("fieldset:enabled");
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth), tab);
  }
});
