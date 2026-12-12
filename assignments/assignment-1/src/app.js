import express from "express";
import { supportReply } from "../01-customer-support/index.js";
import { interviewEvaluate } from "../02-interview-evaluator/index.js";
import { careerAnalyze } from "../03-career-research/index.js";
import { helpdeskChat } from "../04-university-helpdesk/index.js";
import { expensesChat } from "../05-expense-assistant/index.js";
import { shoppingChat } from "../06-shopping-advisor/index.js";
import { makeSearchTool } from "./search.js";

export function createApp(services, { log = (entry) => console.info(JSON.stringify(entry)) } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "24kb" }));
  const dependencies = { ...services, log, searchTool: makeSearchTool(services.search, log) };

  app.post("/support/reply", supportReply(dependencies));
  app.post("/interview/evaluate", interviewEvaluate(dependencies));
  app.post("/career/analyze", careerAnalyze(dependencies));
  app.post("/helpdesk/chat", helpdeskChat(dependencies));
  app.post("/expenses/chat", expensesChat(dependencies));
  app.post("/shopping/chat", shoppingChat(dependencies));
  app.use((_req, res) => res.status(404).json({ error: "Endpoint not found." }));
  app.use((error, _req, res, _next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON body." });
    }
    if (error.type === "entity.too.large") {
      return res.status(400).json({ error: "Request body exceeds 24 KB." });
    }
    if (error.status >= 400 && error.status < 500) {
      return res.status(400).json({ error: "Request body could not be read." });
    }
    return res.status(500).json({ error: "The server could not process the request." });
  });
  return app;
}
