# Week 1: Gemini SDK, LangChain, Tavily, custom tools and AI agents

Six independent Express backends, each in its own folder with source code, `package.json`, `.gitignore`, `.env.example`, a README (setup, run commands, endpoint docs, how it works) and test evidence.

| # | Assignment | Folder | Endpoint | Port | Main concept | Tests |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | AI Customer Support Assistant | [`01-customer-support`](01-customer-support/) | `POST /support/reply` | 3001 | Native Gemini SDK (`@google/genai`) | 13/13 |
| 02 | AI Interview Feedback System | [`02-interview-evaluator`](02-interview-evaluator/) | `POST /interview/evaluate` | 3002 | LangChain `ChatGoogle` + `llm.invoke()` | 11/11 |
| 03 | AI Career Research Assistant | [`03-career-research`](03-career-research/) | `POST /career/analyze` | 3003 | `createAgent` + Tavily search | 10/10 |
| 04 | AI University Helpdesk Agent | [`04-university-helpdesk`](04-university-helpdesk/) | `POST /helpdesk/chat` | 3004 | One custom tool (`tool()` + Zod) | 11/11 + 9/9 tool checks |
| 05 | AI Smart Expense Assistant | [`05-expense-assistant`](05-expense-assistant/) | `POST /expenses/chat` | 3005 | Four custom tools, JavaScript arithmetic | 15/15 + reference checks |
| 06 | AI Shopping Advisor and Market Comparison Agent | [`06-shopping-advisor`](06-shopping-advisor/) | `POST /shopping/chat` | 3006 | Custom store tools + Tavily in one agent | 13/13 + 25/25 rule checks |

Bonus tasks done:

- 02: optional `referenceAnswer`
- 03: optional `weeksAvailable`
- 05: `add_expense`, only with an explicit `allowChanges: true`
- 06: `calculate_bundle_price`

## Common setup

Node.js 20 or newer. In any assignment folder:

```bash
npm install
cp .env.example .env    # then fill in your own keys
npm start
```

| Variable | Used by |
| --- | --- |
| `GEMINI_API_KEY` | all |
| `GEMINI_MODEL` | all; the code always reads the model id from here |
| `TAVILY_API_KEY` | 03 and 06 |
| `PORT` | optional; defaults are listed above |

All evidence was produced with `GEMINI_MODEL=gemini-3.5-flash-lite`, the model used in class. It was chosen because the free tier of `gemini-3.5-flash` allows only 20 requests per day, which is not enough for multi-step agent tests. Changing the model only needs an `.env` edit.

## Shared conventions

- **Validation first.** Every field is checked before any model call. Invalid input returns **400** `{"error": "...", "details": [...]}`, and malformed JSON also returns a JSON 400 instead of an HTML page.
- **Upstream failures.** A failed Gemini call, an empty answer or a failed agent run returns **502** with a generic message. The real error is logged only on the server.
- **Success.** **200** `{"response": "<non-empty text>"}`. Agents return only the final AI message's `.text`, never raw tool calls or tool results.
- **Untrusted text.** User text and web search results are treated as data. Prompts keep instructions (system message) apart from user data (tagged or labelled sections).
- **Tool logging.** Agents log every tool execution (`[tool executed] ...` and the model's tool requests and results) so it is visible in the terminal.
- **Deterministic logic.** Prices, totals, filters and budgets are calculated in JavaScript, never by the model.
- **Secrets.** Keys live in `.env`, which is git-ignored. Only `.env.example` with empty values is committed.

## How the evidence was produced

Each assignment has a `test-cases.json` with at least five real requests, including:

- the acceptance tests from the brief
- invalid input (400)
- a simulated upstream failure (502)

[`test-runner/run-cases.js`](test-runner/run-cases.js) is a small dependency-free script. It posts every case to the running server, checks the HTTP status and expected keywords, and writes `evidence/requests-log.md` and `evidence/responses.json`:

```bash
cd week-1/04-university-helpdesk
npm start                                                     # terminal 1
GEMINI_API_KEY=invalid-key-for-testing PORT=4004 npm start    # terminal 2: Gemini calls fail -> 502
node ../test-runner/run-cases.js test-cases.json              # terminal 3
```

Upstream failures are simulated by starting a second instance of the same server with an invalid `GEMINI_API_KEY`, so the real Gemini API rejects the call. For 03 and 06 a third instance uses an invalid `TAVILY_API_KEY` to show how the agent handles a search failure.

Each assignment's `evidence/` folder contains:

| File | Content |
| --- | --- |
| `requests-log.md` / `responses.json` | every request and the full response, with pass/fail |
| `server-terminal.txt` | the server terminal output during the run (tool executions for 03–06) |
| `tool-test-output.txt` | 04–06: tool and business-rule tests run without AI (`npm run test:tool` / `test:tools`) |
| `screenshots/` | one screenshot per request/response, plus `terminal-tool-execution.png` for the agents |

No API keys or personal data appear in any evidence file.
