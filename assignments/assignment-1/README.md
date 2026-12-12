# Assignment 1 — GenAI Engineering, Week 1

Six Express endpoints progress from a single Gemini call to agents that retrieve
internal data and search the web. Each exercise has its own module and shares one
server, dependency lockfile, and test harness. [Week 1 assignment brief](https://github.com/mrinal1224/L-D_AI-Batch-2028-B/tree/master/assignments/week-1)

## Setup

Use Node.js 22 or later. From this folder, install the locked dependencies.

```bash
npm ci
```

Create a local `.env` from `.env.example` and fill in `GEMINI_API_KEY` and
`GEMINI_MODEL`. The example uses `gemini-3.5-flash-lite`. Set
`TAVILY_API_KEY` for career research and external shopping comparisons. The
server supports the other endpoints and store-only shopping with Gemini alone.
[Gemini API keys](https://aistudio.google.com/app/apikey), [Gemini models](https://aistudio.google.com/docs/models), [Tavily API keys](https://app.tavily.com/)

```bash
npm start
```

The server listens on `http://127.0.0.1:3000`. Set `PORT` in `.env` to change
the port. All requests below use `POST` with `Content-Type: application/json`.

## Endpoints

| Exercise | Endpoint | Request fields | Implementation |
| --- | --- | --- | --- |
| [01 Customer support](01-customer-support/) | `/support/reply` | `customerName`, `complaint`, `tone` | Native Gemini SDK with company policy and a separate customer message |
| [02 Interview evaluator](02-interview-evaluator/) | `/interview/evaluate` | `topic`, `difficulty`, `question`, `candidateAnswer` | LangChain `llm.invoke()` with a 10-point rubric and one follow-up |
| [03 Career research](03-career-research/) | `/career/analyze` | `targetRole`, `currentSkills`, `experienceLevel`, `location` | Tavily research, evidence comparison and a four-week roadmap |
| [04 University helpdesk](04-university-helpdesk/) | `/helpdesk/chat` | `prompt` | Agent calls a Zod-validated lookup over fictional university policies |
| [05 Expense assistant](05-expense-assistant/) | `/expenses/chat` | `prompt` | Four read-only ledger tools for totals, categories, breakdown and budget |
| [06 Shopping advisor](06-shopping-advisor/) | `/shopping/chat` | `prompt` | Catalogue, stock and price filters, with a bundle calculator and optional Tavily research |

`tone` accepts `professional`, `friendly` or `apologetic`. `currentSkills` is
a string array, and `[]` is valid. All other listed fields are non-empty strings.
The server validates field types and lengths before invoking an upstream service.

Successful responses have HTTP 200 and a single non-empty `response` string.
Invalid bodies return `400`, with field details when available. Model failures
and empty model replies return `502`. Search failures return `502` when no
results are available from any query. An empty successful search reports the
evidence gap in the response.

## Example requests

### Customer support

```bash
curl -sS http://127.0.0.1:3000/support/reply \
  -H 'Content-Type: application/json' \
  -d '{"customerName":"Sample Customer","complaint":"My order arrived damaged.","tone":"professional"}'
```

The reply should explain that replacement is available after verification.

### Interview evaluator

```bash
curl -sS http://127.0.0.1:3000/interview/evaluate \
  -H 'Content-Type: application/json' \
  -d '{"topic":"JavaScript","difficulty":"beginner","question":"What is a closure?","candidateAnswer":"A closure is a function inside another function."}'
```

Feedback should address lexical scope and retained access to variables. The
score is a practice assessment.

### Career research

```bash
curl -sS http://127.0.0.1:3000/career/analyze \
  -H 'Content-Type: application/json' \
  -d '{"targetRole":"Backend Developer","currentSkills":["Node.js","Express"],"experienceLevel":"Fresher","location":"India"}'
```

The answer should describe observed requirements, existing strengths, skill gaps,
weekly tasks and projects. The server appends URLs from the retrieved evidence.

### University helpdesk

```bash
curl -sS http://127.0.0.1:3000/helpdesk/chat \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"When do exams begin and when are fees due?"}'
```

The agent should retrieve both policies and report December 15 for exams and
December 5 for fees.

### Expense assistant

```bash
curl -sS http://127.0.0.1:3000/expenses/chat \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"Can I spend another INR 8,000 this month?"}'
```

The budget tool should find a shortfall of INR 1,500 from an available balance
of INR 6,500.

### Shopping advisor

```bash
curl -sS http://127.0.0.1:3000/shopping/chat \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"Recommend an in-stock laptop with at least 16GB RAM for INR 60,000 or less."}'
```

The in-stock ASUS Vivobook costs INR 55,000. The INR 60,000 Dell Inspiron meets the
price and RAM filters and is out of stock. An explicit comparison against online
prices also uses Tavily and distinguishes advertised external prices from the
fictional store price.

## Evaluation and screenshots

```bash
npm test
npm run evidence
```

The deterministic suite exercises real HTTP requests, the Gemini and Tavily SDK
request formats, and LangChain tool execution. External provider responses are
simulated. It checks validation before provider calls, rejection of fabricated
source links, search failures, and the policy, budget and catalogue edge cases.
`npm run evidence` also requires Chromium on `PATH` or `CHROMIUM_BIN`.

| Exercise | Fixture HTTP evidence | Live HTTP evidence | Gemini model for the live batch |
| --- | --- | --- | --- |
| 01 Customer support | [7 requests](evidence/fixture/01-customer-support.png) | [7 requests](evidence/live/01-customer-support.png) | `gemini-3.5-flash` |
| 02 Interview evaluator | [6 requests](evidence/fixture/02-interview-evaluator.png) | [6 requests](evidence/live/02-interview-evaluator.png) | `gemini-3.1-flash-lite` |
| 03 Career research | [6 requests](evidence/fixture/03-career-research.png) | [6 requests](evidence/live/03-career-research.png) · [Tool trace](evidence/live/03-career-research-tool-trace.txt) | `gemini-3.1-flash-lite-preview` |
| 04 University helpdesk | [7 requests](evidence/fixture/04-university-helpdesk.png) | [7 requests](evidence/live/04-university-helpdesk.png) · [Tool trace](evidence/live/04-university-helpdesk-tool-trace.txt) | `gemini-3.1-flash-lite` |
| 05 Expense assistant | [8 requests](evidence/fixture/05-expense-assistant.png) | [8 requests](evidence/live/05-expense-assistant.png) · [Tool trace](evidence/live/05-expense-assistant-tool-trace.txt) | `gemini-4-hydrogen` |
| 06 Shopping advisor | [8 requests](evidence/fixture/06-shopping-advisor.png) | [8 requests](evidence/live/06-shopping-advisor.png) · [Tool trace](evidence/live/06-shopping-advisor-tool-trace.txt) | `gemini-3-flash-preview` |

The live batches used several Gemini models because the first model reached its
daily generation quota. The customer support recheck exercises the tightened
prompt for requests outside company policy. The university batch includes a
correct scholarship answer that the original wording check rejected. The scholarship recheck uses
the corrected matcher. The expense batch includes an upstream `502` for the
budget suggestion. The recheck returns suggestions based on the ledger.
[Compensation recheck](evidence/live/01-customer-support-compensation-request.png),
[Scholarship recheck](evidence/live/04-university-helpdesk-scholarship-eligibility.png),
[Budget suggestion recheck](evidence/live/05-expense-assistant-budget-suggestion.png),
[Budget suggestion tool trace](evidence/live/05-expense-assistant-budget-suggestion-tool-trace.txt)

The [fixture tool trace](evidence/fixture/tool-trace.txt) records the tools the
application actually ran. Gemini's tool selections and Tavily's returned
excerpts are scripted in this run. Tool logs record names and statuses without
dumping raw prompts, provider responses or credentials.

With Gemini and Tavily configured, run the same scenarios against the live APIs.
The tests check required facts and tool usage while allowing wording and valid
tool sequences to vary. Review external evidence for location, date,
configuration and support for individual claims.

```bash
npm run test:live
EXERCISE=03 npm run test:live
npm run evidence -- --live
```

The live evidence command runs the acceptance requests and writes screenshots
and tool traces under `evidence/live/`. Use `EXERCISE=03,06` to select a group
or `CASE` with the exact scenario name from `test/cases.js` to capture one
scenario. Set `LIVE_GEMINI_INTERVAL_MS` to space Gemini calls when testing
against a project with a low requests-per-minute limit. For a
five-request-per-minute project, use a 12.5-second interval.
[Gemini API rate limits](https://aistudio.google.com/docs/rate-limits)

```bash
LIVE_GEMINI_INTERVAL_MS=12500 npm run evidence -- --live
```

## Design references

- The two prompt-only routes keep fixed instructions separate from incoming JSON.
  The course's native SDK exercise uses `models.generateContent()` and reads
  its textual response. [Google Gen AI SDK example](https://github.com/googleapis/js-genai#generate-content), [Google system instructions](https://docs.cloud.google.com/gemini/platform/models/prompts/system-instructions)
- The research and domain agents use reusable ChatGoogle clients and narrowly
  scoped tools. They have bounded iterations and return the final AI message as
  text. [ChatGoogle examples](https://docs.langchain.com/oss/javascript/integrations/chat/google), [LangChain agent examples](https://docs.langchain.com/oss/javascript/langchain/agents)
- Search results enter as bounded excerpts with source URLs. Local policy, price,
  stock, and calculated budget figures come from JavaScript functions and
  validated tool inputs. [Tavily Search examples](https://docs.langchain.com/oss/javascript/integrations/tools/tavily_search), [LangChain tool examples](https://docs.langchain.com/oss/javascript/langchain/tools)
- The implementation starts with direct calls for fixed tasks and uses agents
  for tasks where the evidence needed depends on the question. [Building effective agents](https://www.anthropic.com/research/building-effective-agents)
