import { existsSync } from "node:fs";
import { connect } from "./database.js";
import { createApp } from "./app.js";
import { createModel } from "./llm.js";
import { mongoHistory } from "../03-persistent-conversation-memory/history.js";

if (existsSync(".env")) process.loadEnvFile();
const model = createModel(process.env);
const mode = process.env.MEMORY || "map";
if (!["map", "mongo"].includes(mode)) throw new Error("Set MEMORY to map or mongo.");
const close = mode === "mongo" ? await connect(process.env.MONGODB_URI) : () => {};
const port = Number(process.env.PORT || 3003);
const server = createApp(model, mode === "mongo" ? mongoHistory : undefined)
  .listen(port, "127.0.0.1", () => console.log(mode, "http://127.0.0.1:" + server.address().port));
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(close));
