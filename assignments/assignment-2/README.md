# Assignment 2 — StudyPilot workspace, Week 2

Three React pages share an Express server, a MongoDB connection and a
LangChain Gemini client. Each exercise owns its prompts, routes, UI and models.
[Week 2 brief](https://github.com/mrinal1224/L-D_AI-Batch-2028-B/tree/master/assignments/week-2)

## Run locally

Use Node.js 22.12 or newer. Run these from this directory.

```bash
npm ci
cp .env.example .env
```

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in .env. Run `npm start` and visit
http://127.0.0.1:3002. Use synthetic data only. The app has no authentication
and sends selected context to Gemini. Keep it on loopback.

The first launch downloads a real mongod binary and starts a single-member
replica set on port 27102. WiredTiger stores data under the ignored `.data/`
directory between restarts. Set `MONGOMS_SYSTEM_BINARY` to use a local mongod
executable, or `MONGODB_URI` for an existing dedicated local replica set.
Approval uses transactions, so a standalone mongod is insufficient.

Empty collections receive a React goal due four UTC days from setup, three
Frontend Developer profiles at different levels, and a sample task API
submission with a four-criterion rubric. Update the saved deadline if it expires.

## API contracts

Paths below start with `/api`. Send JSON. GET returns 200. Creation returns
201. Invalid input returns 400, a missing record 404, stale confirmation or
repeat approval 409, failed or empty model output 502, and database operation
failures 500. Errors carry an `error` string. IDs are 24-digit hexadecimal
MongoDB IDs. Levels are Beginner, Intermediate or Advanced.

### [01 Personalized study plan](01-personalized-study-plan/)

This extends the [course StudyPilot server](https://github.com/mrinal1224/L-D_AI-Batch-2028-B/tree/0f81dd959f518d39e194c46d5b8f4ad98fde4875/level3/study-pilot-ai/server)
with a dedicated page. It reuses StudyGoal and StudyPlan, adapts the planner
prompt and moves the shared LangChain invocation into a service.

| Method and path | Body and result |
| --- | --- |
| GET /goals | List saved goals |
| POST /goals | `subject`, nonempty `topics` array, `proficiency`, `deadline` (YYYY-MM-DD), `hoursPerDay` (0.5–24). Returns the goal |
| PATCH /goals/:id | Update one or more goal fields. Returns the updated goal |
| POST /plans/preview | `goalId` → 200 with `goalId`, `days`, `availableHours`, `goalVersion` and `generatedPlan` |
| POST /plans/confirm | `goalId`, `goalVersion`, editable `generatedPlan` → 201 with saved StudyPlan |
| GET /goals/:id/plans | List confirmed plans, newest first |

JavaScript computes the inclusive 1–30 day window from UTC calendar dates and
the saved daily hours. A prompt alone cannot enforce a deadline or prevent
database writes. Preview and regenerate perform no writes. Confirm checks the
goal timestamp and date again, then saves 1–50,000 characters without another
model call. The `ai` source describes the draft workflow. The text may contain
student edits. Check suggested allocations before confirming. Confirmation
does not deduplicate separate API requests.

### [02 Interview practice](02-ai-interview-preparation/)

| Method and path | Body and result |
| --- | --- |
| POST /profiles | `role`, `experienceLevel`, nonempty `topics` array → profile |
| GET /profiles | List saved profiles |
| POST /practice/generate | `profileId`, integer `questionCount` from 1 to 10 → PracticeSet with `questionsText` |
| POST /practice/review | `profileId`, `question`, `answer` → AnswerReview with `feedback` |
| GET /profiles/:id/sets | Saved question sets for this profile |
| GET /profiles/:id/reviews | Saved feedback for this profile |

Select a generated question or enter your own. Separate interviewer and evaluator
prompts use the saved role, level and topics. Answer text is provided as JSON
in the user message. MongoDB retains reviews for the feedback history page.
Each invocation receives the selected inputs explicitly and has no chat history.

### [03 Project reviews](03-ai-project-reviewer/)

| Method and path | Body and result |
| --- | --- |
| POST /rubrics | `title`, `assignmentInstructions`, 1–20 `criteria` objects with `name` and `description` → rubric |
| GET /rubrics | List saved rubrics |
| POST /submissions | `rubricId`, `projectName`, `summary`, optional `codeExcerpt` → pending submission |
| GET /submissions | List submissions with status |
| POST /submissions/:id/reviews | No fields required. Returns a saved draft |
| GET /submissions/:id/reviews | Draft and approved reviews for this submission |
| PATCH /reviews/:id/approve | Nonempty `finalFeedback` → 200 with the approved review |

The saved rubric goes into the system prompt. The submission is untrusted
user data. The model only sees the supplied excerpts and summary. It has no
repository or execution tools. The instructor edits and approves explicitly.
A transaction records final feedback and marks the submission reviewed while
retaining the original draft. Additional drafts keep prior reviews intact.

## Evaluation and screenshots

Run `npm test` for HTTP, database and React checks against temporary real
MongoDB instances with a scripted model. Chromium defaults to
`/usr/bin/chromium`. Set `CHROMIUM_BIN` for another location. Run
`npm run evidence` to regenerate the [synthetic HTTP and model input trace](evidence/http.json)
and screenshots. The fixtures exercise application behaviour and failure
handling. Evaluate the generated wording using the live records.

| Exercise | Fixture browser capture | Scenarios in the HTTP trace |
| --- | --- | --- |
| 01 | [Editable preview](evidence/01-planner.png) | Budget, regenerate, edited confirmation, stale version, date boundaries, bad IDs and empty output |
| 02 | [Practice and history](evidence/02-practice.png) | Three levels, count limits, unknown profile, four answer types, profile isolation and model outage |
| 03 | [Approval after refresh](evidence/03-review.png) | Missing rubric, draft only, summary only, hostile comment, explicit edit, repeat approval and failed generation |

[Live Gemini results and MongoDB counts](evidence/live.json) come from
`npm run test:live`. The five-day plan allocates 90 minutes each day, for 7.5
hours total. The database held zero plans before confirmation and one after it.
The same run saved five interview questions in one set, a closure review and a
pending project's draft. Live commands use the configured Gemini account and a
temporary database. `npm run test:grounding` exercises different levels,
partial and incorrect answers, instructions embedded in answers or code, and a
summary without code.

[Additional live examples](evidence/grounding.json) show beginner questions
about variables and props, advanced questions about rendering trade-offs, and
feedback correcting the claim that a closure is a loop despite a request for
credit. The summary-only review identifies missing code. The review of the
comment asking for approval points out that echoing a request body does not
demonstrate persistence.
