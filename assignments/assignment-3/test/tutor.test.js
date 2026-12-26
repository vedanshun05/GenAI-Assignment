import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createApp } from "../src/app.js";
import { connect } from "../src/database.js";
import { mongoHistory } from "../03-persistent-conversation-memory/history.js";
import Conversation from "../03-persistent-conversation-memory/Conversation.js";
import Message from "../03-persistent-conversation-memory/Message.js";
import { browser, listen } from "./harness.js";

function fixture() {
  return {
    calls: [],
    async invoke(messages) {
      this.calls.push(messages);
      const question = messages.at(-1).content;
      if (question === "Fail") throw new Error("Synthetic outage");
      if (question === "Empty") return { text: " " };
      if (question === "Wait") await new Promise(resolve => { this.release = resolve; setTimeout(resolve, 3000).unref(); });
      const first = messages[1].content;
      return { text: first.includes("Python") ? "Python" : first.includes("JavaScript") ? "JavaScript" : "Which language?" };
    }
  };
}

for (const mode of ["map", "mongo"]) {
  test(mode + " API and React chat", { timeout: 90000 }, async t => {
    const model = fixture();
    const mongo = mode === "mongo";
    const close = mongo ? await connect(null, { temporary: true }) : async () => {};
    const start = () => listen(createApp(model, mongo ? mongoHistory : undefined));
    let server = await start();
    let chrome;
    t.after(async () => { await chrome?.close(); await server.close(); await close(); });
    chrome = await browser();
    const page = await chrome.newPage({ viewport: { width: 1120, height: 760 } });
    page.setDefaultTimeout(5000);
    const evidence = [];
    async function request(path, data, status = 200, method = data ? "POST" : "GET") {
      const result = await page.request.fetch(server.url + "/api" + path, { method, data });
      assert.equal(result.status(), status, path);
      const body = status === 204 ? null : await result.json();
      evidence.push({ method, path, data, status, body });
      return body;
    }
    const send = (conversationId, prompt, status) => request("/tutor/chat", { conversationId, prompt }, status);
    const history = id => "/conversations/" + id + "/messages";

    await t.test("validate IDs and prompts before invoking", async () => {
      for (const invalid of [undefined, "", "bad id", "x".repeat(101)]) await send(invalid, "Hi", 400);
      await send("A", "  ", 400);
      assert.equal(model.calls.length, 0);
    });
    await t.test("different IDs, same ID follow-ups and previous assistant turn", async () => {
      await send("A", "I prefer JavaScript");
      if (mongo) {
        assert.equal(await Conversation.countDocuments(), 1);
        assert.equal(await Message.countDocuments(), 2);
      }
      await send("B", "I prefer Python");
      assert.equal(model.calls[1].length, 2);
      assert.equal((await send("A", "Which language?")).response, "JavaScript");
      assert.deepEqual(model.calls.at(-1).slice(1), [
        { role: "user", content: "I prefer JavaScript" }, { role: "assistant", content: "JavaScript" },
        { role: "user", content: "Which language?" }
      ]);
      if (mongo) {
        assert.equal(await Message.countDocuments({ conversationId: "A" }), 4);
        const count = model.calls.length;
        const list = await request("/conversations");
        assert.deepEqual(list.map(row => row.title), ["I prefer JavaScript", "I prefer Python"]);
        await request(history("missing"), undefined, 404);
        await request(history("bad!"), undefined, 400);
        const { messages } = await request(history("A"));
        assert.deepEqual(messages.map(m => m.role), ["user", "assistant", "user", "assistant"]);
        assert.equal(model.calls.length, count);
        if (process.env.RECORD) await writeFile("evidence/records.json", JSON.stringify({
          conversations: await Conversation.find().lean(),
          messages: await Message.find().sort({ createdAt: 1, _id: 1 }).lean()
        }, null, 2) + "\n");
      }
    });
    await t.test("failure leaves history unchanged", async () => {
      await send("A", "Fail", 502);
      await send("A", "Empty", 502);
      await send("B", "Which language?");
      assert.equal(model.calls.at(-1)[1].content, "I prefer Python");
      await send("A", "Simplify");
      assert.equal(model.calls.at(-1).length, 6);
    });
    await t.test("recreate the server with the same database or a fresh Map", async () => {
      await server.close();
      server = await start();
      assert.equal((await send("A", "Which language?")).response, mongo ? "JavaScript" : "Which language?");
      assert.equal(model.calls.at(-1).length, mongo ? 8 : 2);
    });
    await t.test("clear A only and reuse its ID", async () => {
      await send("B", "Python");
      await request("/tutor/conversations/A", undefined, 204, "DELETE");
      await send("A", "Fresh start");
      assert.equal(model.calls.at(-1).length, 2);
      assert.equal((await send("B", "Remember?")).response, "Python");
    });
    if (mongo) await t.test("a failed message write rolls back metadata and returns 500", async () => {
      const stub = t.mock.method(Message, "insertMany", async () => { throw new Error("DB failure"); });
      try { await send("rollback", "Hello", 500); } finally { stub.mock.restore(); }
      assert.equal(await Conversation.exists({ _id: "rollback" }), null);
      const read = t.mock.method(Message, "find", () => { throw new Error("DB unavailable"); });
      try { await send("A", "Hello", 500); } finally { read.mock.restore(); }
    });

    const network = [];
    page.on("request", req => {
      if (req.url().endsWith("/api/tutor/chat")) network.push(req.postDataJSON());
    });
    const button = name => page.getByRole("button", { name });
    const input = page.getByLabel("Question", { exact: true });
    async function submit(prompt) {
      await input.fill(prompt);
      await button("Send").click();
    }
    const newChat = button("New chat");
    await page.goto(server.url);
    await page.waitForFunction(() => !document.querySelector("aside button").disabled);
    if (mongo) await newChat.click();
    await t.test("blank input stays disabled and first two sends keep the UUID", async () => {
      await input.fill("   ");
      assert.ok(await button("Send").isDisabled());
      await submit("JavaScript basics");
      await page.locator(".assistant").first().waitFor();
      await submit("Which language?");
      await page.locator(".assistant").nth(1).waitFor();
      assert.match(network[0].conversationId, /^[0-9a-f-]{36}$/);
      assert.equal(network[0].conversationId, network[1].conversationId);
    });
    await t.test("New chat is empty, with a fresh ID and no leaked context", async () => {
      await newChat.click();
      assert.equal(await page.locator("article").count(), 0);
      await submit("Which language?");
      await page.locator(".assistant").waitFor();
      assert.notEqual(network[2].conversationId, network[0].conversationId);
      assert.equal(model.calls.at(-1).length, 2);
    });
    await t.test("switch back and block switching during a pending turn", async () => {
      await button("JavaScript basics").click();
      assert.equal(await page.locator("article").count(), 4);
      await submit("Wait");
      await page.getByRole("status").waitFor();
      assert.ok(await newChat.isDisabled());
      assert.ok(await button("Which language?").isDisabled());
      while (!model.release) await new Promise(r => setTimeout(r, 10));
      await send(network[0].conversationId, "Concurrent", 409);
      model.release();
      await page.locator(".assistant").nth(2).waitFor();
      assert.equal(network[3].conversationId, network[0].conversationId);
    });
    await t.test("provider failure leaves transcript intact and error visible", async () => {
      await submit("Fail");
      await page.getByRole("alert").waitFor();
      assert.equal(await page.locator("article").count(), 6);
      if (process.env.RECORD) await page.screenshot({ path: "evidence/" + mode + "-error.png" });
    });
    await t.test("refresh resets Map UI and reopens Mongo chats", async () => {
      await page.reload();
      await page.waitForFunction(() => !document.querySelector("aside button").disabled);
      assert.equal(await page.locator("article").count(), mongo ? 6 : 0);
      if (mongo) {
        await button("Which language?").click();
        await page.locator(".assistant").getByText("Which language?").waitFor();
        await button("JavaScript basics").click();
        await page.locator(".assistant").nth(2).waitFor();
      }
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
      if (process.env.RECORD) await page.screenshot({ path: "evidence/" + mode + "-refresh.png" });
    });
    if (process.env.RECORD) await writeFile("evidence/" + mode + ".json",
      JSON.stringify({ provider: "synthetic fixture", requests: evidence, browserPosts: network }, null, 2) + "\n");
  });
}
