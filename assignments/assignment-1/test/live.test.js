import "dotenv/config";
import { test } from "node:test";
import { readSettings } from "../src/models.js";
import { selectedExercises, startHarness, verify } from "./run-cases.js";

test("Week 1 provider acceptance cases", async (suite) => {
  const settings = readSettings(process.env);
  const harness = await startHarness(settings, {
    log: (entry) => console.info(JSON.stringify(entry)),
    geminiInterval: Number(process.env.LIVE_GEMINI_INTERVAL_MS ?? 0)
  });
  suite.after(harness.close);

  for (const exercise of selectedExercises()) {
    for (const example of exercise.cases) {
      await suite.test(exercise.slug + " / " + example.name, async () => {
        verify(example, await harness.request(exercise.path, example));
      });
    }
  }
});
