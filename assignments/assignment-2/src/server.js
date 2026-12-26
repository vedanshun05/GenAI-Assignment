import { existsSync } from "node:fs";
import { connect } from "./database.js";
import { createApp } from "./app.js";
import { createModel } from "./llm.js";
import { seed } from "./seed.js";

if (existsSync(".env")) process.loadEnvFile();
const model = createModel(process.env);
const close = await connect(process.env.MONGODB_URI);
await seed();
const port = Number(process.env.PORT || 3002);
const server = createApp(model).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(close));
