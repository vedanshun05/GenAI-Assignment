import express from "express";
import { HttpError } from "./llm.js";

export function serve(routes) {
  const app = express();
  app.use(express.json({ limit: "512kb" }));
  app.use("/api", routes);
  app.use(express.static("dist"));
  app.use((error, req, res, next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
      return res.status(400).json({ error: "Invalid or oversized JSON." });
    }
    res.status(500).json({ error: "Could not complete the database operation." });
  });
  return app;
}
