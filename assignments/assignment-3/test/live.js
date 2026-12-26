import { fork } from "node:child_process";
import { once } from "node:events";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
let worker, url;
async function start() {
  worker = fork("src/server.js", [], {
    env: { ...process.env, MEMORY: "mongo", PORT: "0", MONGODB_URI: db.getUri("restart") },
    execArgv: [], silent: true
  });
  const [output] = await Promise.race([once(worker.stdout, "data"), once(worker, "exit")]);
  url = String(output).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  assert.ok(url, "Server did not start");
}
async function stop() {
  if (worker?.exitCode === null && !worker.signalCode) {
    const stopped = once(worker, "exit");
    worker.kill();
    await stopped;
  }
}
async function request(path, data) {
  const res = await fetch(url + "/api" + path, {
    method: data ? "POST" : "GET", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data)
  });
  assert.equal(res.status, 200);
  return res.json();
}
try {
  await start();
  const a = { conversationId: "lesson-A", prompt: "My preferred language is JavaScript. Acknowledge in one sentence." };
  const b = { conversationId: "lesson-B", prompt: "My preferred language is Python. Acknowledge in one sentence." };
  await request("/tutor/chat", a);
  await request("/tutor/chat", b);
  await stop();
  await start();
  const afterRestart = await request("/tutor/chat", { conversationId: a.conversationId,
    prompt: "What is my preferred language? Reply with just the language." });
  assert.match(afterRestart.response, /JavaScript/i);
  const history = await request("/conversations/lesson-A/messages");
  const other = await request("/conversations/lesson-B/messages");
  assert.equal(history.messages.length, 4);
  assert.equal(other.messages.length, 2);
  await writeFile("evidence/live-restart.json", JSON.stringify({
    model: process.env.GEMINI_MODEL, beforeRestart: [a, b], afterRestart,
    list: await request("/conversations"), history, other
  }, null, 2) + "\n");
} finally {
  await stop();
  await db.stop();
}
