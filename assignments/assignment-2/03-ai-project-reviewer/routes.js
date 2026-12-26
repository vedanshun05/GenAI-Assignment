import mongoose from "mongoose";
import { z } from "zod";
import { Review, Rubric, Submission } from "./models.js";
import { reviewer } from "./prompt.js";
import { ask } from "../src/service.js";
import { id, lookup, parse, text } from "../src/validation.js";
import { HttpError } from "../src/llm.js";

export function projects(router, model) {
  router.post("/rubrics", async (req, res) => {
    const data = parse(z.object({
      title: text(), assignmentInstructions: text(5000),
      criteria: z.array(z.object({ name: text(), description: text(1000) })).min(1).max(20)
    }), req.body);
    res.status(201).json(await Rubric.create(data));
  });
  router.get("/rubrics", async (req, res) => res.json(await Rubric.find()));
  router.post("/submissions", async (req, res) => {
    const data = parse(z.object({
      rubricId: id, projectName: text(), summary: text(5000), codeExcerpt: z.string().trim().max(20000).optional()
    }), req.body);
    await lookup(Rubric, data.rubricId);
    res.status(201).json(await Submission.create(data));
  });
  router.get("/submissions", async (req, res) => res.json(await Submission.find()));
  router.post("/submissions/:id/reviews", async (req, res) => {
    const { _id, rubricId, projectName, summary, codeExcerpt } = await lookup(Submission, req.params.id);
    const rubric = await lookup(Rubric, rubricId.toString());
    const draftFeedback = await ask(model, reviewer(rubric), { projectName, summary, codeExcerpt });
    res.status(201).json(await Review.create({ submissionId: _id, draftFeedback }));
  });
  router.get("/submissions/:id/reviews", async (req, res) => {
    const submission = await lookup(Submission, req.params.id);
    res.json(await Review.find({ submissionId: submission._id }).sort({ createdAt: -1 }));
  });
  router.patch("/reviews/:id/approve", async (req, res) => {
    const _id = parse(id, req.params.id);
    const { finalFeedback } = parse(z.object({ finalFeedback: text(50000) }), req.body);
    const approved = await mongoose.connection.transaction(async session => {
      const review = await Review.findById(_id).session(session);
      if (!review) throw new HttpError(404, "Review not found.");
      if (review.status !== "draft") throw new HttpError(409, "Already approved.");
      const result = await Submission.updateOne({ _id: review.submissionId }, { status: "reviewed" }, { session });
      if (!result.matchedCount) throw new HttpError(404, "Submission not found.");
      review.set({ finalFeedback, status: "approved" });
      return review.save({ session });
    });
    res.json(approved);
  });
}
