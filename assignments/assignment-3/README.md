# Assignment 3 — Conversation memory, Week 3

A local coding tutor with two selectable backends and one React interface.
[Week 3 brief](https://github.com/mrinal1224/L-D_AI-Batch-2028-B/tree/master/assignments/week-3)

## Run locally

Use Node.js 22.12 or newer. Run these commands from this folder.

```bash
npm ci
cp .env.example .env
```

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in the local .env file. The LangChain
client uses the same Gemini integration as the course's
[StudyPilot server](https://github.com/mrinal1224/L-D_AI-Batch-2028-B/tree/0f81dd959f518d39e194c46d5b8f4ad98fde4875/level3/study-pilot-ai/server),
which also supplies the Conversation and Message schemas.

```bash
npm start
```

Visit http://127.0.0.1:3003. Use synthetic examples only. Prompts and the selected
history go to Gemini. Stop the app before switching modes.

| Milestone | How to evaluate it |
| --- | --- |
| [01 Coding tutor](01-memory-enabled-tutor/) | Run `node --test test/memory.test.js` for stateless, shared array and Map input comparisons. Run the default server for the Map API. |
| [02 Multi-chat React UI](02-multi-chat-frontend/) | Leave `MEMORY=map`. Start two chats and switch back. Refresh clears the browser list. |
| [03 Persistent history](03-persistent-conversation-memory/) | Set `MEMORY=mongo` in .env and restart. Refresh or stop and restart the app to reopen saved chats. |

Mongo mode automatically runs a local single-member MongoDB replica set on
port 27103 with WiredTiger files under the ignored `.data/` folder. The first run
downloads a MongoDB binary. Set `MONGOMS_SYSTEM_BINARY` to an existing mongod
path to skip the download, or set `MONGODB_URI` to a dedicated local replica set
database. Transactions require a replica set. Map mode needs no database.

## HTTP API

All paths start with `/api`. Send JSON for POST.

| Method and path | Expected result |
| --- | --- |
| POST `/tutor/chat` | Send `{"conversationId":"chat-1","prompt":"I prefer JavaScript."}`. Receive 200 with the same `conversationId` and a nonempty `response`. |
| DELETE `/tutor/conversations/:id` | 204. Clear only this ID, including stored records in Mongo mode. Reuse starts fresh. |
| GET `/mode` | 200 with `persistent` set to true or false for the UI. |
| GET `/conversations` (Mongo) | 200 with an array of `{id,title,updatedAt}` in descending activity order. |
| GET `/conversations/:id/messages` (Mongo) | 200 with `{conversationId,messages:[{role,content}]}` in chronological order. |

IDs contain 1–100 ASCII letters, digits, underscores or hyphens. Prompts must
have 1–10,000 trimmed characters. Expect 400 for invalid input, 404 for unknown
history, 409 for overlapping writes to the same chat, 502 for unusable model
responses and 500 for database operation failures.

## How memory works

The stateless demo sends just the system message and current prompt. The shared
array demo exposes chat A to B. Both demonstrations are isolated to synthetic
tests. The Map stores a separate array per ID in server RAM. Restarting the
process discards it. React creates a UUID once per chat and holds a separate
list of transcripts. Refreshing the page in Map mode loses the UI's IDs while
the server retains its Map until restart or explicit deletion.

The persistent store selects only matching messages, sorts by `createdAt` and
then `_id` using a compound index, and projects lean role/content objects.
Each Gemini invocation receives the system message, those prior turns and the
new question exactly once. History reads and the sidebar list make no AI calls.

After successful generation, a MongoDB transaction upserts the conversation,
sets the first 100 characters as its title on insertion, and stores the pair.
A failed insert rolls back the metadata change. The model call is outside the
transaction. Mongoose references alone do not enforce foreign keys.

The UI blocks switching while a request is pending and retains failed input for
retry. A process-local guard rejects concurrent turns on a single ID. Multiple
server processes could still read stale history. IDs partition context and
provide no authorization. Anyone with access to the local server can list saved
chats in Mongo mode. Full transcripts grow without a cap and may eventually
exceed memory or the model context window.

## Tests and evidence

`npm test` builds React and runs Node tests, Chromium and a temporary real
MongoDB replica set. Set `CHROMIUM_BIN` if Chromium is outside
`/usr/bin/chromium`. `npm run evidence` repeats the suite and writes the
synthetic traces and screenshots. Neither command needs a Gemini key.

| Evidence | Checks |
| --- | --- |
| [Model inputs](evidence/model-inputs.json) · [Map requests](evidence/map.json) | Three memory strategies, two IDs, prior assistant example, clearing, invalid input and provider failure |
| [Map error](evidence/map-error.png) · [Map refresh](evidence/map-refresh.png) | New Chat, stable UUIDs in browser POSTs, isolated transcripts, pending controls, failed reply and local reset |
| [Mongo requests](evidence/mongo.json) · [Database rows](evidence/records.json) | Message counts, order, preserved titles, list and history, unknown IDs, failed reads and rollback |
| [Saved chat error](evidence/mongo-error.png) · [Reopened chat](evidence/mongo-refresh.png) | Failed send preserves the transcript and refresh restores the selected history |
| [Live Gemini restart](evidence/live-restart.json) | Two IDs, process restart and a follow-up recalling JavaScript in A while B uses Python |

The browser and HTTP tests use a scripted model to exercise failure states
reliably. `npm run test:live` uses three real Gemini calls and a temporary
replica set. It stops the Node child process and starts a new one against the
same database, then checks recall and message counts.
