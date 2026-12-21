# Assignment 01: Memory-Enabled Coding Tutor

An Express + LangChain (Gemini) coding tutor that shows **why an LLM app has to manage conversation history itself**.
The same chat controller runs with three memory modules, one per milestone:

| Stage | Route | Memory module | What the model receives |
| --- | --- | --- | --- |
| 1. Stateless | `POST /api/stages/stateless/chat` | `src/memory/statelessMemory.js` | system prompt + current prompt only |
| 2. Shared array (unsafe) | `POST /api/stages/array/chat` | `src/memory/arrayMemory.js` | system prompt + **every** conversation's messages + current prompt |
| 3. Map (final) | `POST /api/tutor/chat` | `src/memory/mapMemory.js` | system prompt + **this** conversation's messages + current prompt |

Memory is implemented by hand (a plain array, then a `Map`). No memory library is used.

## Project structure

```
src/
  server.js                    loads .env, creates the Gemini model, starts Express
  app.js                       routes + JSON/404/error handling (model is injected, so tests can fake it)
  controllers/chatController.js  validate -> read history -> build messages -> call model -> save turn
  memory/statelessMemory.js    stage 1: remembers nothing
  memory/arrayMemory.js        stage 2: one module-level array shared by everyone
  memory/mapMemory.js          stage 3: Map<conversationId, message[]>
  llm.js                       Gemini model, message assembly, ProviderError
  prompts.js                   tutor system prompt
  validation.js                conversationId / prompt rules
  trace.js                     optional log of the exact model input (TRACE_MODEL_INPUT=true)
test/                          node:test unit + route tests (fake model, no network)
scripts/api-evidence.mjs       live end-to-end run against Gemini, writes evidence/
scripts/capture-screenshots.mjs  renders the evidence as request/response cards and screenshots them
postman/                       Postman collection with every test request
evidence/                      results, server trace and screenshots
```

## Run it

```bash
npm install
cp .env.example .env      # fill in GEMINI_API_KEY and GEMINI_MODEL
npm start                 # http://localhost:4301
```

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Google AI Studio key (never committed) |
| `GEMINI_MODEL` | Gemini model id, e.g. `gemini-3.5-flash` or `gemini-3.1-flash-lite` |
| `PORT` | API port, default `4301` |
| `TRACE_MODEL_INPUT` | `true` prints each model input (roles + shortened text) to the terminal. Synthetic data only |
| `ENABLE_FAILURE_SIMULATION` | `true` lets the `X-Simulate-Provider-Failure: true` header force a real provider error (used for the 502 test). Keep `false` normally |

Other commands:

```bash
npm test                                 # 20 unit/route tests, no API key needed
npm run evidence                         # 24 live test cases against Gemini, restarts the server once
node scripts/capture-screenshots.mjs     # screenshots in evidence/screenshots (uses installed Chrome)
```

## API contract

### `POST /api/tutor/chat`

```json
{ "conversationId": "chat-1", "prompt": "I am a beginner learning closures. Explain with a small example." }
```

| Status | Body | When |
| --- | --- | --- |
| 200 | `{ "conversationId": "chat-1", "response": "..." }` | model answered with non-empty text |
| 400 | `{ "error": "..." }` | missing/invalid `conversationId`, empty or >4000-char `prompt`, malformed JSON |
| 502 | `{ "error": "The AI tutor could not generate a response. Please try again." }` | Gemini failed, timed out (45 s) or returned empty text. History is **not** changed |

`conversationId` must be 1–100 letters, digits, `-` or `_` (UUIDs are accepted).

### `DELETE /api/tutor/conversations/:id`

Clears that one conversation and returns **204** (also when it did not exist). Reusing the ID starts with an empty history. Invalid ID returns 400.

### Teaching milestones (same request/response shape)

- `POST /api/stages/stateless/chat`: stage 1.
- `POST /api/stages/array/chat` and `DELETE /api/stages/array/conversations/:id`: stage 2. The ID is accepted but ignored, which is exactly the bug.
- `GET /api/health` returns `{ "status": "ok" }`.

## How the memory works

The Gemini model is stateless: it only knows what is inside the current request. `chatController.js` builds every request like this:

```
[ SystemMessage(tutor prompt) ]                        <- separate, never stored in history
[ HumanMessage, AIMessage, HumanMessage, AIMessage ... ] <- this conversation's previous turns, oldest first
[ HumanMessage(current prompt) ]                       <- exactly once
```

1. Validate the body (400 on failure, the model is never called).
2. `memory.getHistory(conversationId)` returns a copy of the previous turns. An unseen ID returns `[]` without creating an entry.
3. `buildModelMessages(history, prompt)` adds the system prompt first and the current prompt last. The current prompt is not in memory yet, so it cannot appear twice.
4. `generateReply()` calls Gemini. Any error or empty text becomes a `ProviderError`, and the API returns 502.
5. Only after a successful, non-empty reply does `memory.saveTurn()` store the user message and the assistant reply together.

### Why stage 2 is unsafe

`arrayMemory.js` has one module-level array. Every request reads and appends to it, whatever its `conversationId`:

- chat B's model input contains chat A's messages (evidence A2), and chat A then answers "Python", which was chat B's preference (A3);
- clearing chat B empties the array for chat A as well (A4, A5).

### Stage 3: Map

`mapMemory.js` keeps `Map<conversationId, [{ role, content }]>`, using `get` for reads, `has` + `set` to create on first save, and `delete` to clear one ID. Each ID has its own array, so chats cannot see each other and deleting one leaves the others intact.

## Tests and evidence

### Automated tests (`npm test`, 20 passing)

- `test/mapMemory.test.js`: unseen ID, save order, isolation, clear one only, returned copies.
- `test/arrayMemory.test.js`: documents the stage-2 leak and the "clear wipes everyone" bug.
- `test/validation.test.js`: ID and prompt rules.
- `test/chatRoutes.test.js`: uses a fake model that records its input. Covers 400 cases (the model is not called), exact message order with the current prompt once, isolation, 502 with history unchanged, empty reply treated as 502, DELETE 204 isolation, and stateless stage.

### Live evidence (`npm run evidence`, 24/24 passed)

Generated against `gemini-3.1-flash-lite`. That is the model set in `GEMINI_MODEL` for the evidence run, because the free tier allows only 20 `gemini-3.5-flash` requests per day. The code works with any Gemini model id.

| ID | Scenario | Expected | Result |
| --- | --- | --- | --- |
| S1–S2 | Stateless: state JavaScript, then ask which language | model sees `history=0`, cannot answer | PASS |
| A1–A3 | Array: chat A JavaScript, chat B Python, ask in A | B's input contains A's messages; A answers "Python" | PASS (leak shown) |
| A4–A5 | Array: clear chat B, ask in A | A's history is gone too | PASS (risk shown) |
| M1–M3 | Map: chat A states JavaScript, asks which language | recalls JavaScript (`history=2`) | PASS |
| M2, M4 | Map: chat B states Python, asks which language | recalls Python, no chat A text in input | PASS |
| M5 | "Simplify the previous example" | previous assistant replies in input, simpler closure example | PASS |
| M6 | Model failure (`X-Simulate-Provider-Failure`) | 502 | PASS |
| M7 | Next successful request in chat A | still `history=6`: the failed turn was not stored | PASS |
| M8–M9 | Clear chat A, ask again | 204, then `history=0` | PASS |
| M10 | Chat B after clearing A | `history=4`, still recalls Python | PASS |
| V1–V6 | Missing ID, blank prompt, bad characters, 101-char ID, malformed JSON, bad DELETE ID | 400, model not called | PASS |
| R1 | Restart the server, ask in chat B | `history=0`: Map history disappeared | PASS |

Files in `evidence/`:

- `api-test-results.md` / `.json` / `.html`: every request, response, the model input recorded by the server trace, and the checks.
- `server-trace.txt`: the full terminal trace of both server runs (before and after the restart).
- `screenshots/01-stage-1-stateless.png` … `05-restart.png`: request/response/model-input cards per stage.

`npm run evidence -- --recheck` re-evaluates the checks on the saved results without calling the model again.

## Limitations

- **RAM lifetime:** the Map lives in the Node process. Restarting or crashing the server loses every conversation (evidence R1). Running two server instances would give each its own separate Map.
- **No authorization:** a conversation ID only *partitions* history. It is not authentication. Anyone who knows or guesses an ID can read its context through the model, or clear it with DELETE. This is a local, single-user classroom app with synthetic data only.
- **Concurrent turns:** two requests with the same ID at the same time both read the same history before either one saves. Neither model call sees the other turn, and the turns are stored in completion order. A real app would queue or lock per conversation, or reject a second in-flight request.
- **Growing context:** every turn adds two messages and the whole array is sent on every call. Long chats get slower, cost more tokens and eventually exceed the model's context window. Sliding windows or summarization (future classes) would bound this.
- **Clearing is per server:** DELETE only empties this server's Map. Anything already returned to a client stays there.
- **Trace logging:** `TRACE_MODEL_INPUT` prints conversation text, so it is for synthetic test data only and is off by default. API keys are never logged.
