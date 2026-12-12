import assert from "node:assert/strict";
import { test } from "node:test";
import { exercises } from "./cases.js";
import { fixtureSettings, sourceUrl } from "./fixture-provider.js";
import { startHarness, verify } from "./run-cases.js";

test("Week 1 HTTP contracts with fixture upstream providers", async (suite) => {
  const harness = await startHarness(fixtureSettings);
  suite.after(harness.close);

  for (const exercise of exercises) {
    for (const example of exercise.cases) {
      await suite.test(exercise.slug + " / " + example.name, async () => {
        const result = await harness.request(exercise.path, example, { fixture: true });
        verify(example, result, { fixture: true });
      });
    }
  }

  await suite.test("provider failure and blank model output return 502", async () => {
    const { path, cases: [valid] } = exercises[1];
    for (const overrides of [{ modelStatus: "failed" }, { fixture: " " }]) {
      const result = await harness.request(path, { ...valid, ...overrides }, { fixture: true });
      assert.equal(result.status, 502);
      assert.equal(result.body.error, "The AI service could not produce a reply. Please try again.");
    }
  });

  await suite.test("malformed JSON and oversized bodies return 400 before provider calls", async () => {
    for (const rawBody of ["{", JSON.stringify({ prompt: "x".repeat(25_000) })]) {
      const result = await harness.request("/helpdesk/chat", { rawBody }, { fixture: true });
      assert.equal(result.status, 400);
      assert.equal(result.trace.modelCalls, 0);
    }
  });

  await suite.test("career search outage, no evidence, and no tool call have safe responses", async () => {
    const { path, cases: [valid] } = exercises[2];
    for (const [scenario, status, error] of [
      [{ searchStatus: "unavailable" }, 502, /search is unavailable/i],
      [{ searchStatus: "empty" }, 200, /insufficient evidence/i],
      [{ calls: [] }, 502, /could not verify/i]
    ]) {
      const result = await harness.request(path, { ...valid, ...scenario }, { fixture: true });
      assert.equal(result.status, status);
      assert.match(result.body.error ?? result.body.response, error);
      assert.doesNotMatch(result.body.error ?? result.body.response, /https?:\/\//i);
    }
  });

  await suite.test("external links come from the actual search result", async () => {
    const { path, cases: [valid] } = exercises[2];
    const example = { ...valid, fixture: valid.fixture + "\nSee https://invented.example/jobs." };
    const result = await harness.request(path, example, { fixture: true });
    assert.equal(result.status, 200);
    assert.ok(result.body.response.includes(sourceUrl));
    assert.ok(!result.body.response.includes("invented.example"));
  });
});
