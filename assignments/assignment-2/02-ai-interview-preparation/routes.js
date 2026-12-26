import { z } from "zod";
import { AnswerReview, InterviewProfile, PracticeSet } from "./models.js";
import { evaluate, interview } from "./prompts.js";
import { ask } from "../src/service.js";
import { id, level, lookup, parse, text, topics } from "../src/validation.js";

async function context(profileId) {
  const { role, experienceLevel, topics } = await lookup(InterviewProfile, profileId);
  return { role, experienceLevel, topics };
}

export function interviews(router, model) {
  router.post("/profiles", async (req, res) => {
    const profile = parse(z.object({ role: text(), experienceLevel: level, topics }), req.body);
    res.status(201).json(await InterviewProfile.create(profile));
  });
  router.get("/profiles", async (req, res) => res.json(await InterviewProfile.find()));
  router.post("/practice/generate", async (req, res) => {
    const { profileId, questionCount } = parse(z.object({
      profileId: id, questionCount: z.number().int().min(1).max(10)
    }), req.body);
    const questionsText = await ask(model, interview, { ...await context(profileId), questionCount });
    res.status(201).json(await PracticeSet.create({ profileId, questionsText }));
  });
  router.post("/practice/review", async (req, res) => {
    const { profileId, question, answer } = parse(z.object({
      profileId: id, question: text(2000), answer: text(10000)
    }), req.body);
    const feedback = await ask(model, evaluate, { ...await context(profileId), question, answer });
    res.status(201).json(await AnswerReview.create({ profileId, question, answer, feedback }));
  });
  for (const [path, Model] of [["reviews", AnswerReview], ["sets", PracticeSet]]) {
    router.get("/profiles/:id/" + path, async (req, res) => {
      const profile = await lookup(InterviewProfile, req.params.id);
      res.json(await Model.find({ profileId: profile._id }).sort({ createdAt: -1 }));
    });
  }
}
