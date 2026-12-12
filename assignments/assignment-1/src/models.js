import { GoogleGenAI } from "@google/genai";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { z } from "zod";

const settings = z.object({
  GEMINI_API_KEY: z.string().trim().min(1).refine((key) => key !== "your_gemini_api_key"),
  GEMINI_MODEL: z.string().trim().min(1),
  TAVILY_API_KEY: z.string().trim().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000)
});

export function readSettings(env) {
  const parsed = settings.safeParse(env);
  if (!parsed.success) {
    const names = parsed.error.issues.map(({ path }) => path.join("."));
    throw new Error(`Missing or invalid environment settings: ${names.join(", ")}`);
  }
  return parsed.data;
}

export function createServices({ GEMINI_API_KEY, GEMINI_MODEL, TAVILY_API_KEY }) {
  const tavilyKey = TAVILY_API_KEY === "your_tavily_api_key" ? undefined : TAVILY_API_KEY;
  return {
    gemini: new GoogleGenAI({ apiKey: GEMINI_API_KEY }),
    modelName: GEMINI_MODEL,
    chatModel: new ChatGoogle({
      apiKey: GEMINI_API_KEY,
      platformType: "gai",
      model: GEMINI_MODEL,
      maxRetries: 0
    }),
    search: tavilyKey ? new TavilySearch({
      tavilyApiKey: tavilyKey,
      maxResults: 4,
      searchDepth: "basic",
      includeAnswer: false,
      includeRawContent: false
    }) : null
  };
}
