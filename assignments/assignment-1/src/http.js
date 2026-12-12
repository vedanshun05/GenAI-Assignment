import { z } from "zod";

export const text = (max) => z.string().trim().min(1).max(max);
export const chatBody = z.object({ prompt: text(4000) });

export class UpstreamError extends Error {
  constructor(message = "The AI service could not produce a reply. Please try again.") {
    super(message);
  }
}

export function requireText(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new UpstreamError();
  }
  return value.trim();
}

export function endpoint(schema, answer) {
  return async (req, res) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid request body.",
        fields: parsed.error.issues.map(({ path, message }) => ({
          field: path.join(".") || "body",
          message
        }))
      });
    }

    try {
      const signal = AbortSignal.timeout(60_000);
      const response = requireText(await answer(parsed.data, signal));
      return res.status(200).json({ response });
    } catch (error) {
      const message = error instanceof UpstreamError ? error.message : new UpstreamError().message;
      return res.status(502).json({ error: message });
    }
  };
}
