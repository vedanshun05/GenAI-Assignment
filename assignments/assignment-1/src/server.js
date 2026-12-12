import "dotenv/config";
import { createApp } from "./app.js";
import { createServices, readSettings } from "./models.js";

try {
  const settings = readSettings(process.env);
  const app = createApp(createServices(settings));
  const server = app.listen(settings.PORT, "127.0.0.1");
  server.on("listening", () => {
    console.info(`Week 1 APIs listening on http://127.0.0.1:${settings.PORT}`);
  });
  server.on("error", (error) => {
    console.error(`HTTP server failed to start (${error.code ?? "unknown"}).`);
    process.exitCode = 1;
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
