import "dotenv/config";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readSettings } from "../src/models.js";
import { fixtureSettings } from "./fixture-provider.js";
import { selectedExercises, startHarness, verify } from "./run-cases.js";

const live = process.argv.includes("--live");
const mode = live ? "live" : "fixture";
const settings = live ? readSettings(process.env) : fixtureSettings;
const caseName = process.env.CASE?.trim();
const caseSuffix = caseName ? "-" + caseName.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "";
const exercises = selectedExercises().map((exercise) => ({
  ...exercise,
  cases: caseName ? exercise.cases.filter(({ name }) => name === caseName) : exercise.cases
})).filter(({ cases }) => cases.length);
if (!exercises.length) throw new Error("CASE must match a case name in the selected exercises.");
const screenshotDir = resolve("evidence", mode);
const escape = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function evidencePage(exercise, records) {
  const cards = records.map(({ example, body, status, tools, passed }) => `
    <article>
      <header><h2>${escape(example.name)}</h2><strong class="${passed ? "pass" : "fail"}">HTTP ${status} · ${passed ? "Pass" : "Fail"}</strong></header>
      <h3>Request</h3>
      <pre>${escape(JSON.stringify(example.request))}</pre>
      <h3>Response</h3>
      <pre>${escape(body.response ?? JSON.stringify(body, null, 2))}</pre>
      ${tools.length ? `<footer>Tools executed: ${escape(tools.map(({ tool, status }) => tool + " (" + status + ")").join(", "))}</footer>` : ""}
    </article>`).join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8">
  <title>${escape(exercise.title)} — API evidence</title>
  <style>
    * { box-sizing: border-box; }
    body { font: 16px system-ui, sans-serif; color: #152838; background: #f0f4f8; margin: 0; padding: 28px 36px; }
    main { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    h1 { font-size: 28px; margin: 0; }
    p { margin: 8px 0 18px; color: #465e71; }
    article { border: 1px solid #cfdae4; background: #fff; border-radius: 10px; padding: 13px 16px; align-self: start; }
    header { display: flex; justify-content: space-between; gap: 12px; align-items: center; }
    h2 { font-size: 16px; margin: 0; }
    h3 { font-size: 12px; margin: 7px 0 3px; text-transform: uppercase; color: #465e71; letter-spacing: .06em; }
    strong { font-size: 13px; white-space: nowrap; }
    .pass { color: #106344; }
    .fail { color: #9b202f; }
    pre { font: 13px/1.35 ui-monospace, monospace; white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; padding: 7px 9px; background: #f4f7fa; border-radius: 5px; }
    footer { margin-top: 6px; font: 12px ui-monospace, monospace; color: #234b80; overflow-wrap: anywhere; }
  </style>
  <h1>${escape(exercise.title)}</h1>
  <p>POST ${escape(exercise.path)} · ${live ? "Live " + escape(settings.GEMINI_MODEL) + " with Tavily where applicable" : "Local Express responses with simulated Gemini and Tavily"} · ${records.length} requests</p>
  <main>${cards}</main></html>`;
}

function capture(input, output, height, browserProfile) {
  const browserEnv = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => ["PATH", "LANG", "LC_ALL", "DISPLAY", "WAYLAND_DISPLAY", "XDG_RUNTIME_DIR"].includes(key)));
  const browser = spawnSync(process.env.CHROMIUM_BIN || "chromium", [
    "--headless", "--no-sandbox", "--disable-dev-shm-usage", "--disable-background-networking",
    "--no-first-run", "--no-default-browser-check", "--no-proxy-server",
    "--user-data-dir=" + browserProfile, "--hide-scrollbars", "--window-size=1440," + height,
    "--screenshot=" + output, pathToFileURL(input).href
  ], { encoding: "utf8", timeout: 30_000, env: browserEnv });
  if (browser.error || browser.status !== 0) {
    throw new Error("Chromium failed to capture " + basename(output) + ". Set CHROMIUM_BIN if needed.");
  }
}

function pageHeight(records) {
  const estimate = (record) => {
    const wrapCount = (value) => value.split("\n")
      .reduce((count, line) => count + Math.max(1, Math.ceil(line.length / 76)), 0);
    const response = record.body.response ?? JSON.stringify(record.body, null, 2);
    return 133 + 18 * (wrapCount(JSON.stringify(record.example.request)) + wrapCount(response));
  };
  let height = 190;
  for (let index = 0; index < records.length; index += 2) {
    const row = records.slice(index, index + 2);
    height += Math.max(...row.map(estimate));
  }
  return height;
}

const workspace = await mkdtemp(join(tmpdir(), "genai-evidence-"));
const geminiInterval = live ? Number(process.env.LIVE_GEMINI_INTERVAL_MS ?? 0) : 0;
const harness = await startHarness(settings, { geminiInterval });
let failures = 0;
const trace = ["Week 1 tool trace — " + (live ? settings.GEMINI_MODEL + " and Tavily where applicable" : "fixture providers"), ""];

try {
  await mkdir(screenshotDir, { recursive: true });
  for (const exercise of exercises) {
    const records = [];
    for (const example of exercise.cases) {
      const result = await harness.request(exercise.path, example, { fixture: !live });
      let passed = true;
      try {
        verify(example, result, { fixture: !live });
      } catch {
        failures++;
        passed = false;
      }
      const heading = exercise.slug + " / " + example.name + " → HTTP " + result.status;
      console.info((passed ? "PASS " : "FAIL ") + heading);
      if (result.tools.length) {
        trace.push(heading, ...result.tools.map((entry) => JSON.stringify(entry)), "");
      }
      records.push({ ...result, example, passed });
    }
    const html = join(workspace, exercise.slug + ".html");
    await writeFile(html, evidencePage(exercise, records));
    capture(html, join(screenshotDir, exercise.slug + caseSuffix + ".png"), pageHeight(records), join(workspace, "chromium"));
  }
  if (trace.length > 2) {
    const tracePrefix = exercises.length === 1 ? exercises[0].slug + caseSuffix + "-" : "";
    await writeFile(join(screenshotDir, tracePrefix + "tool-trace.txt"), trace.join("\n"));
  }
  if (failures) {
    console.error(failures + " acceptance case(s) failed. Review the captured responses.");
    process.exitCode = 1;
  }
} finally {
  await harness.close();
  await rm(workspace, { recursive: true, force: true });
}
