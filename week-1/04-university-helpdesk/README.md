# Assignment 04: AI University Helpdesk Agent

An Express backend with a **LangChain agent and one custom tool**. The tool, `get_university_information`, looks up the university's (fictional) policy data. The agent decides on its own when and how often to call it, so answers come from the data instead of being guessed.

**Difficulty:** Medium · **Concept:** custom tools with `tool()` + Zod, automatic tool selection

## Setup

Requires Node.js 20 or newer. No Tavily key is needed.

```bash
cd week-1/04-university-helpdesk
npm install
cp .env.example .env
```

| Variable | Meaning |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key from Google AI Studio |
| `GEMINI_MODEL` | Gemini model id, e.g. `gemini-3.5-flash-lite` (used for the evidence below) |
| `PORT` | Optional, defaults to `3004` |

## Run

```bash
npm start            # node src/server.js
npm run dev          # auto-restart on file changes
npm run test:tool    # test the lookup function and the tool directly (no AI, no key needed)
```

## API

### `POST /helpdesk/chat`

| Field | Type | Rules |
| --- | --- | --- |
| `prompt` | string | required, not blank, max 1000 characters |

```bash
curl -X POST http://localhost:3004/helpdesk/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"What happens if my attendance is 70%?"}'
```

Example responses from the test run (HTTP 200):

```json
{"response":"Since the university requires a minimum attendance of 75%, 70% attendance is unfortunately not enough. Please make sure to attend more classes to meet the required threshold!"}
```

```json
{"response":"End-term examinations begin on December 15, and the semester fee payment deadline is December 5. I hope this helps you plan your schedule for the upcoming month! Let me know if you need anything else."}
```

Error responses:

| Status | When | Body |
| --- | --- | --- |
| 400 | `prompt` missing, blank, not a string or too long | `{"error":"prompt must be a non-empty string"}` |
| 400 | Body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | Gemini call / agent run failed | `{"error":"AI service failed. Please try again later."}` |
| 502 | The agent produced no final text | `{"error":"AI service returned an empty answer"}` |

## The custom tool

| Name | Input (Zod schema) | Output |
| --- | --- | --- |
| `get_university_information` | `{ topic: string }`: trimmed, 1–50 characters | `{"found":true,"topic":"fees","information":"..."}` or `{"found":false,"message":"...","availableTopics":[...]}` |

## How it works

1. **`src/universityData.js`** holds the starter data and a plain JavaScript lookup, `getUniversityInformation(topic)`, with no AI involved. It trims the topic, lower-cases it, collapses extra spaces and maps a few aliases (`exam` → `examination`, `fee` → `fees`). An unknown topic returns a not-found object that lists the available topics. Changing this file changes the answers without retraining Gemini.
2. **`src/tools.js`** wraps the lookup with LangChain's `tool(callback, { name, description, schema })`:
   - The **callback** runs on our server and logs every execution (`[tool executed] ...`).
   - The **name** and **description** are what the model reads when choosing a tool. The JavaScript variable name (`universityInfoTool`) is never seen by the model.
   - The **Zod schema** (`z.object({ topic: z.string().trim().min(1).max(50) })`) rejects bad arguments before the callback runs. Zod checks the input shape. It does not prove a policy exists; the lookup does that.
3. **`src/agent.js`** creates the agent once with `createAgent({ model, tools: [universityInfoTool], systemPrompt })`. The system prompt lists the topic **names** but deliberately not the policies, so the agent must call the tool. It also says:
   - map paraphrases to topics, and call once per topic for multi-topic questions
   - say "not available in the helpdesk records" instead of guessing
   - add no consequences the policy doesn't state, and don't confuse "eligible to apply" with "guaranteed"

   `askHelpdesk()` calls `agent.invoke(..., { recursionLimit: 10 })`.
4. **`src/agentTrace.js`** prints the message sequence (model tool requests and tool results) to the terminal and returns only the final AI message's `.text`. Clients never see tool calls.
5. **`src/server.js`** validates `prompt`, runs the agent, and returns `{ "response": "..." }`, or 400/502.

## Testing and evidence

**Tool tests without AI** (`npm run test:tool`, output in [`evidence/tool-test-output.txt`](evidence/tool-test-output.txt)). 9/9 pass:

- an existing topic
- extra spaces and capitals
- an alias
- an unknown topic (not-found result)
- a valid `tool.invoke({ topic: "attendance" })`
- Zod rejecting a numeric, missing or blank topic

**API tests** (cases in [`test-cases.json`](test-cases.json)):

```bash
npm start                                                     # terminal 1
GEMINI_API_KEY=invalid-key-for-testing PORT=4004 npm start    # terminal 2: simulated upstream failure
node ../test-runner/run-cases.js test-cases.json              # terminal 3
```

Results with `gemini-3.5-flash-lite` (**11/11 passed**):

| # | Prompt | Expected | Tool calls (from the terminal log) | Result |
| --- | --- | --- | --- | --- |
| 1 | Can I enter the library at 9 PM? | Yes, within hours | `library` | Yes, open 8 AM–10 PM |
| 2 | Till what time does the library stay open in the evening? (paraphrase) | 10 PM | `library` | Until 10 PM |
| 3 | When must I pay fees? | December 5 | `fees` | December 5 |
| 4 | Is 70% attendance enough? | Below 75% | `attendance` | Not enough, 75% minimum |
| 5 | When are exams and fees due? | Both topics | `examination` + `fees` | December 15 and December 5 |
| 6 | What is the hostel Wi-Fi password? | Unavailable | none (not a listed topic) | Not available in the records |
| 7 | Am I guaranteed a scholarship with 9.2 CGPA? | Eligible, not guaranteed | `scholarship` | Eligible to apply, not guaranteed |
| 8 | Blank prompt | HTTP 400 | none | 400 |
| 9 | `prompt` is a number | HTTP 400 | none | 400 |
| 10 | Malformed JSON | HTTP 400 | none | 400 |
| 11 | Gemini failure (invalid key) | HTTP 502 | none | 502 |

For case 6 the model saw that "Wi-Fi password" is not among the listed topics and answered "not available" without calling the tool. Nothing was invented. The tool's own not-found path is shown in the tool tests.

- [`evidence/server-terminal.txt`](evidence/server-terminal.txt) and [`evidence/screenshots/terminal-tool-execution.png`](evidence/screenshots/terminal-tool-execution.png): every tool execution
- [`evidence/requests-log.md`](evidence/requests-log.md) and [`evidence/responses.json`](evidence/responses.json): every request and full response
- [`evidence/screenshots/`](evidence/screenshots/): one screenshot per request/response

## Project structure

```text
04-university-helpdesk/
├── src/
│   ├── llm.js              # reusable ChatGoogle model
│   ├── universityData.js   # starter data + plain lookup function
│   ├── tools.js            # get_university_information tool (tool() + Zod)
│   ├── agent.js            # system prompt, createAgent, askHelpdesk()
│   ├── agentTrace.js       # log tool calls, extract final text
│   └── server.js           # Express app, POST /helpdesk/chat
├── scripts/test-tool.js    # tool tests without AI
├── test-cases.json
├── evidence/
├── .env.example
└── package.json
```
