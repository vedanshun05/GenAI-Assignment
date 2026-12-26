import { writeFile } from "node:fs/promises";
import { createApp } from "../src/app.js";
import { createModel } from "../src/llm.js";
import { connect } from "../src/database.js";
import { seed } from "../src/seed.js";
import { listen } from "./harness.js";
import StudyPlan from "../01-personalized-study-plan/models/StudyPlan.js";
import { PracticeSet, AnswerReview } from "../02-ai-interview-preparation/models.js";
import { Review } from "../03-ai-project-reviewer/models.js";

const model = createModel(process.env);
const close = await connect(null, { temporary: true });
const server = await listen(createApp(model));
const { request } = server;
try {
  await seed();
  const [{ _id: goalId }] = await request("/goals");
  const [{ _id: profileId }] = await request("/profiles");
  const [submission] = await request("/submissions");
  console.log("Generating plan");
  const preview = await request("/plans/preview", { goalId });
  const beforeConfirm = await StudyPlan.countDocuments();
  const plan = await request("/plans/confirm", preview, 201);
  console.log("Generating questions");
  const set = await request("/practice/generate", { profileId, questionCount: 5 }, 201);
  const review = await request("/practice/review", { profileId, question: "Explain a JavaScript closure.",
    answer: "A function keeps access to variables from its lexical scope after the outer function returns." }, 201);
  console.log("Generating project review");
  const draft = await request("/submissions/" + submission._id + "/reviews", {}, 201);
  const records = { model: process.env.GEMINI_MODEL, preview, beforeConfirm, plan, set, review, submission, draft,
    counts: { plans: await StudyPlan.countDocuments(), sets: await PracticeSet.countDocuments(),
      feedback: await AnswerReview.countDocuments(), drafts: await Review.countDocuments() } };
  await writeFile("evidence/live.json", JSON.stringify(records, null, 2) + "\n");
} finally {
  await server.close();
  await close();
}
