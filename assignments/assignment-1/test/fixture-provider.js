import assert from "node:assert/strict";

export const fixtureSettings = {
  GEMINI_API_KEY: "test-only-gemini",
  GEMINI_MODEL: "gemini-3.5-flash-lite",
  TAVILY_API_KEY: "test-only-tavily"
};
export const sourceUrl = "https://search-fixtures.example/result";

function geminiResponse(parts) {
  return Response.json({
    candidates: [{ content: { role: "model", parts }, finishReason: "STOP", index: 0 }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 }
  });
}

export function useFixture(example) {
  const originalFetch = globalThis.fetch;
  const trace = { modelCalls: 0, searchCalls: 0, toolResults: [] };

  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === "127.0.0.1") return originalFetch(input, init);

    const request = new Request(input, init);
    const body = await request.json();
    if (url.hostname === "api.tavily.com") {
      trace.searchCalls++;
      assert.equal(request.headers.get("authorization"), "Bearer test-only-tavily");
      assert.equal(body.max_results, 4);
      assert.ok(body.query);
      if (example.searchStatus === "unavailable") throw new Error("Fixture search outage");
      const results = example.searchStatus === "empty" ? [] : [{
        url: sourceUrl,
        title: "Fixture result",
        content: "A synthetic search excerpt for an offline API test."
      }];
      return Response.json({ results });
    }

    assert.equal(url.hostname, "generativelanguage.googleapis.com");
    assert.ok(url.pathname.endsWith(":generateContent"));
    assert.equal(request.headers.get("x-goog-api-key"), "test-only-gemini");
    trace.modelCalls++;
    assert.ok(body.systemInstruction?.parts?.some(({ text }) => text?.trim()));
    if (example.modelStatus === "failed") throw new Error("Fixture Gemini outage");

    const calls = example.calls ?? [];
    if (trace.modelCalls === 1 && calls.length) {
      const declared = body.tools.flatMap((entry) => entry.functionDeclarations ?? []);
      assert.ok(calls.every(({ name }) => declared.some((declaration) => declaration.name === name)));
      return geminiResponse(calls.map(({ name, args }, index) => ({
        functionCall: { name, args },
        ...(index === 0 ? { thoughtSignature: "dGVzdA==" } : {})
      })));
    }
    trace.toolResults = body.contents.flatMap(({ parts }) =>
      parts.flatMap(({ functionResponse }) => functionResponse ? [functionResponse] : [])
    );
    return geminiResponse([{ text: example.fixture ?? "" }]);
  };

  return { trace, restore: () => { globalThis.fetch = originalFetch; } };
}
