import { HttpError } from "../src/llm.js";
import { ask } from "../src/service.js";
import { planner } from "./prompt.js";

const utcDay = date => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

export function budget({ deadline, hoursPerDay }, now = new Date()) {
  const days = (utcDay(deadline) - utcDay(now)) / 86400000 + 1;
  if (days < 1 || days > 30) throw new HttpError(400, "Choose a deadline from today through day 30 (UTC).");
  return { days, availableHours: Number((days * hoursPerDay).toFixed(8)) };
}

export function generateStudyPlan(model, goal, time) {
  const { subject, topics, proficiency, deadline, hoursPerDay } = goal;
  return ask(model, planner, {
    subject, topics, proficiency, deadline: deadline.toISOString().slice(0, 10),
    hoursPerDay, minutesPerDay: hoursPerDay * 60, ...time
  });
}
