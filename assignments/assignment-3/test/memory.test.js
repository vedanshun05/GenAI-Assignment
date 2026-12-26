import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { mapHistory, sharedArray, stateless } from "../01-memory-enabled-tutor/history.js";
import { respond } from "../01-memory-enabled-tutor/tutor.js";

test("a follow-up has no context, leaked context or isolated context depending on the store", async () => {
  const trace = {};
  for (const factory of [stateless, sharedArray, mapHistory]) {
    const store = factory();
    const calls = [];
    const model = { async invoke(messages) { calls.push(messages); return { text: "Example " + calls.length }; } };
    await respond(model, store, "A", "JavaScript please");
    await respond(model, store, "B", "Python please");
    await respond(model, store, "A", "Simplify the example");
    trace[factory.name] = calls;
    assert.equal(calls[1].length, factory === sharedArray ? 4 : 2);
    assert.equal(calls[2].length, factory === stateless ? 2 : factory === sharedArray ? 6 : 4);
  }
  assert.deepEqual(trace.mapHistory[2].map(m => m.role), ["system", "user", "assistant", "user"]);
  assert.equal(trace.mapHistory[2][2].content, "Example 1");
  assert.equal(trace.sharedArray[2][3].content, "Python please");
  if (process.env.RECORD) await writeFile("evidence/model-inputs.json", JSON.stringify(trace, null, 2) + "\n");
});
