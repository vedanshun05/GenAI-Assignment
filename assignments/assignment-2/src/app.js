import { Router } from "express";
import { serve } from "./http.js";
import { plans } from "../01-personalized-study-plan/routes.js";
import { interviews } from "../02-ai-interview-preparation/routes.js";
import { projects } from "../03-ai-project-reviewer/routes.js";

export function createApp(model) {
  const routes = Router();
  plans(routes, model);
  interviews(routes, model);
  projects(routes, model);
  return serve(routes);
}
