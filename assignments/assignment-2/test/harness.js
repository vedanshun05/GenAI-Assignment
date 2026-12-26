import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";

export async function listen(app) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  return {
    url,
    close: () => new Promise(resolve => server.close(resolve)),
    async request(path, data, expected = 200, method = data ? "POST" : "GET") {
      const result = await fetch(url + "/api" + path, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data)
      });
      const body = result.status === 204 ? null : await result.json();
      assert.equal(result.status, expected, method + " " + path + " " + JSON.stringify(body));
      return body;
    }
  };
}

export function browser() {
  return chromium.launch({ executablePath: process.env.CHROMIUM_BIN || "/usr/bin/chromium" });
}
