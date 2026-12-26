import StudyGoal from "../01-personalized-study-plan/models/StudyGoal.js";
import { InterviewProfile } from "../02-ai-interview-preparation/models.js";
import { Rubric, Submission } from "../03-ai-project-reviewer/models.js";

export const dateAfter = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
export async function seed() {
  if (!await StudyGoal.exists({})) await StudyGoal.create({
    subject: "React", topics: ["Hooks", "Routing", "Redux"],
    deadline: dateAfter(4), hoursPerDay: 1.5, proficiency: "Beginner"
  });
  if (!await InterviewProfile.exists({})) await InterviewProfile.insertMany(
    ["Intermediate", "Beginner", "Advanced"].map(experienceLevel => ({
      experienceLevel, role: "Frontend Developer", topics: ["JavaScript", "React", "browser APIs"]
    }))
  );
  if (!await Rubric.exists({})) {
    const rubric = await Rubric.create({
      title: "Express API", assignmentInstructions: "Create a JSON endpoint that saves tasks with a required title.",
      criteria: [
        { name: "Functionality", description: "Save and return the new task." },
        { name: "Validation", description: "Reject missing or blank titles." },
        { name: "Error handling", description: "Use meaningful status codes and safe errors." },
        { name: "Code organization", description: "Separate routing and persistence." }
      ]
    });
    await Submission.create({
      rubricId: rubric._id, projectName: "Task board", summary: "The route checks the title before creating a task.",
      codeExcerpt: 'if (!req.body.title?.trim()) return res.sendStatus(400);\nres.status(201).json(await Task.create({title: req.body.title}));'
    });
  }
}
