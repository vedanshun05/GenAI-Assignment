import { z } from "zod";
import StudyGoal from "./models/StudyGoal.js";
import StudyPlan from "./models/StudyPlan.js";
import { budget, generateStudyPlan } from "./planner.js";
import { id, level, lookup, parse, text, topics } from "../src/validation.js";
import { HttpError } from "../src/llm.js";

const fields = z.object({
  subject: text(), topics, proficiency: level,
  hoursPerDay: z.number().min(0.5).max(24),
  deadline: z.iso.date().transform(value => new Date(value))
});

export function plans(router, model) {
  router.get("/goals", async (req, res) => res.json(await StudyGoal.find().sort({ updatedAt: -1 })));
  router.post("/goals", async (req, res) => {
    res.status(201).json(await StudyGoal.create(parse(fields, req.body)));
  });
  router.patch("/goals/:id", async (req, res) => {
    const goal = await StudyGoal.findByIdAndUpdate(parse(id, req.params.id),
      parse(fields.partial().refine(data => Object.keys(data).length), req.body),
      { new: true, runValidators: true });
    if (!goal) throw new HttpError(404, "Goal not found.");
    res.json(goal);
  });
  router.get("/goals/:id/plans", async (req, res) => {
    const goal = await lookup(StudyGoal, req.params.id);
    res.json(await StudyPlan.find({ goalId: goal._id }).sort({ createdAt: -1 }));
  });
  router.post("/plans/preview", async (req, res) => {
    const { goalId } = parse(z.object({ goalId: id }), req.body);
    const goal = await lookup(StudyGoal, goalId);
    const time = budget(goal);
    const generatedPlan = await generateStudyPlan(model, goal, time);
    res.json({ goalId, ...time, goalVersion: goal.updatedAt.toISOString(), generatedPlan });
  });
  router.post("/plans/confirm", async (req, res) => {
    const { goalId, goalVersion, generatedPlan } = parse(z.object({
      goalId: id, goalVersion: z.iso.datetime(),
      generatedPlan: z.string().max(50000).trim().min(1)
    }), req.body);
    const goal = await lookup(StudyGoal, goalId);
    if (goalVersion !== goal.updatedAt.toISOString()) throw new HttpError(409, "Goal changed. Generate a fresh preview.");
    budget(goal);
    res.status(201).json(await StudyPlan.create({
      goalId, title: goal.subject, source: "ai", generatedPlan
    }));
  });
}
