# Assignment 03: AI Career Research Assistant

An Express backend with a **search-enabled LangChain agent** (`createAgent` + `TavilySearch`). It researches current job requirements for a target role and location, compares them with the student's skills, and returns:

1. current market requirements (from search)
2. existing strengths
3. skill gaps and priorities
4. a week-by-week learning roadmap (4 weeks by default)
5. project recommendations
6. the source URLs that were actually retrieved

**Difficulty:** Medium · **Concept:** agents, external search tools, grounding answers in retrieved evidence

## Setup

Requires Node.js 20 or newer.

```bash
cd week-1/03-career-research
npm install
cp .env.example .env
```

| Variable | Meaning |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key from Google AI Studio |
| `GEMINI_MODEL` | Gemini model id, e.g. `gemini-3.5-flash-lite` (used for the evidence below) |
| `TAVILY_API_KEY` | Tavily search API key (tavily.com) |
| `PORT` | Optional, defaults to `3003` |

## Run

```bash
npm start        # node src/server.js
npm run dev      # auto-restart on file changes
```

## API

### `POST /career/analyze`

| Field | Type | Rules |
| --- | --- | --- |
| `targetRole` | string | required, not blank, max 100 characters |
| `currentSkills` | string[] | required array; **an empty array is allowed** (complete beginner); each item a non-blank string (max 50 characters); max 30 items |
| `experienceLevel` | string | required, not blank |
| `location` | string | required, not blank |
| `weeksAvailable` | integer | **optional (bonus)**, 1–12; the roadmap uses this many weeks (default 4) |

Example request:

```bash
curl -X POST http://localhost:3003/career/analyze \
  -H "Content-Type: application/json" \
  -d '{"targetRole":"Backend Developer","currentSkills":["JavaScript","Node.js","Express","MongoDB"],"experienceLevel":"Fresher","location":"India"}'
```

Example response (HTTP 200, shortened; the full text is in [`evidence/requests-log.md`](evidence/requests-log.md)):

```json
{
  "response": "1. Current market requirements (from search)\nIn the postings and articles found for junior and fresher backend developer roles in India utilizing Node.js, employers frequently look for: ...\n\n2. Your existing strengths\n- JavaScript fundamentals (ES6+) ...\n\n3. Skill gaps and priorities\n- Authentication and Security (JWT, hashing, middleware protection): High Priority ...\n\n4. Learning roadmap\n- Week 1: ...\n- Week 4: ...\n\n5. Project recommendations\n- Secure E-Commerce REST API ...\n\n6. Sources\nhttps://www.jobleads.com/in/job/...\nhttps://www.glassdoor.co.in/Job/..."
}
```

Error responses:

| Status | When | Body |
| --- | --- | --- |
| 400 | Missing/blank field, `currentSkills` not an array of strings, bad `weeksAvailable` | `{"error":"Invalid request","details":["targetRole must be a non-empty string (max 100 characters)"]}` |
| 400 | Body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | Gemini call / agent run failed | `{"error":"AI service failed. Please try again later."}` |
| 502 | The agent produced no final text | `{"error":"AI service returned an empty answer"}` |

If the **search** fails but Gemini works, the API still answers (HTTP 200). The response starts with a clear disclosure that no live research was possible, and it contains no sources.

## How it works

```text
client ─► Express (validate) ─► agent.invoke ─► Gemini decides to call tavily_search
                                                   │
                                Tavily search API ◄┘  results (URLs + snippets) go back to Gemini
                                                   │
          JSON {response} ◄─ grounding checks ◄─ final AI message (report)
```

1. **`src/llm.js`**: one reusable `ChatGoogle` model (`temperature: 0.2`).
2. **`src/agent.js`**:
   - Creates the `TavilySearch` tool once (`maxResults: 5`, `topic: "general"`, `searchDepth: "basic"`). These options shape the search; they do not make every result true.
   - Creates the agent with `createAgent({ model, tools: [searchTool], systemPrompt })`. The system prompt says market claims need search evidence and allows 1–3 searches. It also says to treat search results as untrusted data, never invent vacancies, statistics or links, describe a few results as a sample rather than the whole market, and disclose failed or insufficient research.
   - `runCareerAgent()` calls `agent.invoke({ messages: [{ role: "user", content }] }, { recursionLimit: 12 })`. The recursion limit is a hard cap in code, because "up to 3 searches" in a prompt is not enforced.
3. **`src/agentTrace.js`** reads the returned message list (`human → ai tool call → tool result → ai answer`):
   - `logToolActivity` prints every tool call and the URLs it returned to the terminal.
   - `getFinalText` returns only the last AI message's `.text`.
   - `collectSearchResults` lists which searches succeeded.

   Raw tool calls and tool results are never sent to the client.
4. **`src/grounding.js`** and **`src/server.js`** run two checks in JavaScript after the agent finishes:
   - **Link check:** any URL in the answer that did not come back from a real Tavily search is replaced with `[link removed: not in search results]`. In the test run all cited URLs were genuine (0 removed).
   - **Search-failure disclosure:** if no search succeeded (an error, or the model never searched), a fixed note is put at the top of the response.
5. The server validates the profile, sends it to the agent as labelled context (role, level, location, skills or "none yet (complete beginner)", weeks), and returns `{ "response": "..." }`.

## Testing and evidence

Cases are in [`test-cases.json`](test-cases.json). Three server instances were used:

```bash
npm start                                                     # normal instance, port 3003
GEMINI_API_KEY=invalid-key-for-testing PORT=4003 npm start    # Gemini failure, gives 502
TAVILY_API_KEY=invalid-key-for-testing PORT=5003 npm start    # search failure, gives a disclosure
node ../test-runner/run-cases.js test-cases.json
```

Results with `gemini-3.5-flash-lite` (**10/10 passed**):

| # | Scenario | Expected | Actual |
| --- | --- | --- | --- |
| 1 | Frontend role, React skills | Frontend-specific roadmap | 200, 1 search, 5 URLs cited, all verified |
| 2 | Backend role, Node.js skills | Backend-specific roadmap | 200, 1 search, 4 URLs cited, all verified |
| 3 | AI Engineer, empty skills array | Beginner-friendly plan | 200, starts from Python/SQL basics |
| 4 | Berlin, Germany + `weeksAvailable: 6` | Location-relevant research, 6-week plan | 200, Berlin job boards, Week 1–6 |
| 5 | Search failure (bad Tavily key) | Clear disclosure | 200 with disclosure, no sources |
| 6 | Missing target role | HTTP 400 | 400 |
| 7 | `currentSkills` is a string, `weeksAvailable: 0` | HTTP 400 | 400 (2 messages) |
| 8 | `currentSkills` has a number and a blank | HTTP 400 | 400 |
| 9 | Malformed JSON | HTTP 400 | 400 |
| 10 | Gemini failure (bad key) | HTTP 502 | 502 |

Tool execution is visible in [`evidence/server-terminal.txt`](evidence/server-terminal.txt) and [`evidence/screenshots/terminal-tool-execution.png`](evidence/screenshots/terminal-tool-execution.png). Each request shows the `tavily_search` query the model chose, the URLs Tavily returned, and the grounding check summary. A sample of the returned links was checked against the Tavily results. For example, the Berlin answer mentions DATEV, which appears in the devjobs.de result text.

- [`evidence/requests-log.md`](evidence/requests-log.md): every request and full response
- [`evidence/responses.json`](evidence/responses.json): the same data as JSON
- [`evidence/screenshots/`](evidence/screenshots/): one screenshot per request/response plus the terminal log

## Project structure

```text
03-career-research/
├── src/
│   ├── llm.js          # reusable ChatGoogle model
│   ├── agent.js        # TavilySearch tool, system prompt, createAgent, runCareerAgent()
│   ├── agentTrace.js   # log tool calls, extract final text, list searches
│   ├── grounding.js    # remove unverified URLs, search-failure note
│   └── server.js       # Express app, validation, POST /career/analyze
├── test-cases.json
├── evidence/
├── .env.example
└── package.json
```
