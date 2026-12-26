import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

export function createModel({ GEMINI_API_KEY, GEMINI_MODEL }) {
  if (!GEMINI_API_KEY || !GEMINI_MODEL) throw new Error("Configure GEMINI_API_KEY and GEMINI_MODEL in .env");
  return new ChatGoogleGenerativeAI({
    apiKey: GEMINI_API_KEY, model: GEMINI_MODEL, temperature: 0.3,
    maxRetries: 0, maxOutputTokens: 5000
  });
}

export async function generate(model, messages) {
  try {
    const reply = await model.invoke(messages, { signal: AbortSignal.timeout(90000) });
    const text = reply.text?.trim();
    if (text && text.length <= 50000) return text;
  } catch {
    // Provider errors can contain request details. Keep those out of logs and clients.
  }
  throw new HttpError(502, "No usable model response. Please try again.");
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
