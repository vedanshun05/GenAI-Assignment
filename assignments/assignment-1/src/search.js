import { z } from "zod";
import { loggedTool } from "./agents.js";
import { text, UpstreamError } from "./http.js";

export const searchName = "search_web";

export function makeSearchTool(search, log) {
  return loggedTool({
    name: searchName,
    description: "Search the public web via Tavily for recent evidence. Use a focused query containing relevant role, location or product details. Exclude personal information.",
    schema: z.object({ query: text(350) }),
    log,
    async run({ query }, signal) {
      if (!search) return { status: "unavailable", results: [] };
      try {
        const payload = await search.invoke({ query }, { signal });
        const data = typeof payload === "string" ? JSON.parse(payload) : payload;
        if (!Array.isArray(data?.results)) {
          // TavilySearch converts an empty result list into a tool-level error.
          const empty = data?.error?.startsWith?.("No search results found for ");
          return { status: empty ? "empty" : "unavailable", results: [] };
        }
        const results = data.results.flatMap((entry) => {
          const url = publicLink(entry?.url);
          if (!url || typeof entry.content !== "string" || !entry.content.trim()) return [];
          return [{
            url,
            title: String(entry.title ?? "").slice(0, 240),
            excerpt: entry.content.slice(0, 850)
          }];
        });
        return { status: results.length ? "ok" : "empty", results };
      } catch {
        return { status: "unavailable", results: [] };
      }
    }
  });
}

function publicLink(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function citeSearch({ answer, toolMessages }, { required = false } = {}) {
  const searches = toolMessages.filter((message) => message.name === searchName);
  if (!searches.length && required) {
    throw new UpstreamError("The assistant could not verify current market information.");
  }
  const outcomes = searches.map((message) => {
    if (message.status === "error") return { status: "unavailable", results: [] };
    return JSON.parse(message.text);
  });
  const urls = [...new Set(outcomes.flatMap(({ results }) => results.map(({ url }) => url)))];
  if (!urls.length && outcomes.some(({ status }) => status === "unavailable")) {
    throw new UpstreamError("Web search is unavailable. Current market information could not be verified.");
  }
  if (!urls.length && searches.length) {
    return "Web search returned insufficient evidence. Current market information could not be verified.";
  }

  // The server publishes source links directly from tool results.
  const verified = new Set(urls);
  const safeAnswer = answer.replace(/https?:\/\/[^\s<>\])}"']+/gi, (candidate) => {
    const url = candidate.replace(/[.,;!?]+$/, "");
    return verified.has(publicLink(url)) ? candidate : "[unverified link removed]";
  });
  if (!searches.length) return safeAnswer;
  const caveat = outcomes.some(({ status }) => status === "unavailable")
    ? "\n\nSome searches failed. The findings use the available results."
    : "";
  return `${safeAnswer}${caveat}\n\nRetrieved sources\n${urls.map((url) => `- ${url}`).join("\n")}`;
}
