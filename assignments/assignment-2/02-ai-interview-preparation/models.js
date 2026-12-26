import { model, Schema } from "mongoose";
const required = { type: String, required: true };
const profileId = { type: Schema.Types.ObjectId, ref: "InterviewProfile", required: true };
const options = { timestamps: true };
export const InterviewProfile = model("InterviewProfile", new Schema({
  role: required,
  experienceLevel: { ...required, enum: ["Beginner", "Intermediate", "Advanced"] },
  topics: { type: [String], validate: list => list.length > 0 }
}, options));
export const PracticeSet = model("PracticeSet", new Schema({ profileId, questionsText: required }, options));
export const AnswerReview = model("AnswerReview", new Schema({
  profileId, question: required, answer: required, feedback: required
}, options));
