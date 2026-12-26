import { Router } from "express";
import { z } from "zod";
import { serve } from "./http.js";
import { HttpError } from "./llm.js";
import { respond } from "../01-memory-enabled-tutor/tutor.js";
import { mapHistory } from "../01-memory-enabled-tutor/history.js";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const chat = z.object({ conversationId: id, prompt: z.string().trim().min(1).max(10000) });

function valid(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400, "Invalid conversation ID or prompt.");
  return result.data;
}

export function createApp(model, store = mapHistory()) {
  const router = Router();
  const pending = new Set();
  async function exclusive(key, work) {
    if (pending.has(key)) throw new HttpError(409, "This conversation is busy.");
    pending.add(key);
    try { return await work(); } finally { pending.delete(key); }
  }

  router.get("/mode", (req, res) => res.json({ persistent: Boolean(store.list) }));
  router.post("/tutor/chat", async (req, res) => {
    const { conversationId, prompt } = valid(chat, req.body);
    const response = await exclusive(conversationId, () => respond(model, store, conversationId, prompt));
    res.json({ conversationId, response });
  });
  router.delete("/tutor/conversations/:id", async (req, res) => {
    const key = valid(id, req.params.id);
    await exclusive(key, () => store.clear(key));
    res.sendStatus(204);
  });
  if (store.list) {
    router.get("/conversations", async (req, res) => res.json(await store.list()));
    router.get("/conversations/:id/messages", async (req, res) => {
      const conversationId = valid(id, req.params.id);
      if (!await store.exists(conversationId)) throw new HttpError(404, "Conversation not found.");
      res.json({ conversationId, messages: await store.read(conversationId) });
    });
  }
  return serve(router);
}
