import { model, Schema } from "mongoose";
const required = { type: String, required: true };
const options = { timestamps: true };
export const Rubric = model("Rubric", new Schema({
  title: required, assignmentInstructions: required,
  criteria: [{ name: required, description: required, _id: false }]
}, options));
export const Submission = model("Submission", new Schema({
  rubricId: { type: Schema.Types.ObjectId, ref: "Rubric", required: true },
  projectName: required, summary: required, codeExcerpt: { type: String, default: "" },
  status: { type: String, enum: ["pending", "reviewed"], default: "pending" }
}, options));
export const Review = model("Review", new Schema({
  submissionId: { type: Schema.Types.ObjectId, ref: "Submission", required: true },
  draftFeedback: required, finalFeedback: String,
  status: { type: String, enum: ["draft", "approved"], default: "draft" }
}, options));
