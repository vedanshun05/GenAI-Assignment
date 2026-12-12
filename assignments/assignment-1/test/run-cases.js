import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout } from "node:timers/promises";
import { createApp } from "../src/app.js";
import { createServices } from "../src/models.js";
import { useFixture } from "./fixture-provider.js";
import { exercises } from "./cases.js";

function paceGemini(interval) {
  const originalFetch = globalThis.fetch;
  let nextRequestAt = 0;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname !== "generativelanguage.googleapis.com") return originalFetch(input, init);

    const signal = input instanceof Request ? input.signal : init?.signal;
    const startAt = Math.max(Date.now(), nextRequestAt);
    nextRequestAt = startAt + interval;
    const wait = startAt - Date.now();
    if (wait > 0) await setTimeout(wait, undefined, { signal });
    return originalFetch(input, init);
  };
  return () => { globalThis.fetch = originalFetch; };
}

export async function startHarness(settings, { log = () => {}, geminiInterval = 0 } = {}) {
  if (!Number.isInteger(geminiInterval) || geminiInterval < 0) {
    throw new Error("LIVE_GEMINI_INTERVAL_MS must be a non-negative number of milliseconds.");
  }
  const entries = [];
  const app = createApp(createServices(settings), {
    log: (entry) => {
      entries.push(entry);
      log(entry);
    }
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const restoreFetch = geminiInterval ? paceGemini(geminiInterval) : () => {};

  return {
    async request(path, example, { fixture = false } = {}) {
      entries.length = 0;
      const provider = fixture ? useFixture(example) : null;
      try {
        const result = await fetch(url + path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: example.rawBody ?? JSON.stringify(example.request)
        });
        return {
          status: result.status,
          body: await result.json(),
          tools: entries.slice(),
          trace: provider?.trace
        };
      } finally {
        provider?.restore();
      }
    },
    close: () => new Promise((resolve, reject) => {
      restoreFetch();
      server.close((error) => error ? reject(error) : resolve());
    })
  };
}

export function verify(example, result, { fixture = false } = {}) {
  assert.equal(result.status, example.status, JSON.stringify(result.body));
  if (result.status === 200) {
    assert.deepEqual(Object.keys(result.body), ["response"]);
    assert.ok(result.body.response.trim());
    for (const pattern of example.checks ?? []) assert.match(result.body.response, pattern);
  } else {
    assert.equal(typeof result.body.error, "string");
  }

  const expectedTools = (example.calls ?? []).map(({ name }) => name).sort();
  const actualTools = result.tools.map(({ tool }) => tool).sort();
  if (fixture) {
    assert.deepEqual(actualTools, expectedTools);
    assert.deepEqual(result.trace.toolResults.map(({ name }) => name).sort(), expectedTools);
    assert.equal(result.trace.searchCalls, expectedTools.filter((tool) => tool === "search_web").length);
    if (example.status === 400) assert.equal(result.trace.modelCalls, 0);
  } else if (example.status === 200) {
    // Valid agent strategies can use different tools to retrieve equivalent internal facts.
    if (expectedTools.includes("search_web")) assert.ok(actualTools.includes("search_web"));
    else assert.ok(!actualTools.includes("search_web"));
    if (expectedTools.some((tool) => tool !== "search_web")) {
      assert.ok(actualTools.some((tool) => tool !== "search_web"));
    }
    if (expectedTools.filter((name) => name === "get_university_information").length > 1) {
      assert.ok(actualTools.filter((name) => name === "get_university_information").length > 1);
    }
    if (expectedTools.includes("price_bundle")) assert.ok(actualTools.includes("price_bundle"));
  }
}

export function selectedExercises() {
  if (!process.env.EXERCISE) return exercises;
  const requested = process.env.EXERCISE.split(",").map((entry) => entry.trim());
  const matching = requested.map((entry) => entry && exercises.find(({ slug }) => slug === entry || slug.startsWith(entry + "-")));
  if (matching.some((exercise) => !exercise)) {
    throw new Error("EXERCISE must contain exercise numbers (such as 03) or folder names, separated by commas.");
  }
  return [...new Set(matching)];
}
