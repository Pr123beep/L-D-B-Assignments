# Assignment 03: Persistent AI Conversation History

The coding tutor from [Assignment 01](../01-memory-enabled-tutor/) upgraded from Map-based RAM memory to **MongoDB** (Mongoose), plus a small history API so a conversation can be reopened by ID.
The chat request/response contract is unchanged, so the [Assignment 02](../02-multi-chat-frontend/) UI works with it. As the bonus, `client/` is that UI extended to reopen saved chats after a page refresh.

```
server/   Express + LangChain Gemini + Mongoose API (port 4303)
client/   React (Vite) chat UI that lists and reopens saved chats (port 5303), bonus
evidence/ live API results, mongosh database records, server trace, screenshots
postman/  Postman collection with every API test request
```

## Run it

MongoDB runs locally in Docker (the course container):

```bash
docker run -d --name course-mongo -p 127.0.0.1:27017:27017 -v course-mongo-data:/data/db mongo:7
```

Server:

```bash
cd server
npm install
cp .env.example .env      # fill in GEMINI_API_KEY and GEMINI_MODEL
npm start                 # http://localhost:4303, database week3_conversations
```

Client (optional bonus, needs the server running):

```bash
cd client
npm install
npm run dev               # http://localhost:5303 (Vite proxies /api to :4303)
```

| Variable (`server/.env`) | Purpose |
| --- | --- |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini key and model id |
| `MONGODB_URI` | default `mongodb://127.0.0.1:27017` |
| `MONGODB_DB` | default `week3_conversations` |
| `PORT` | default `4303` |
| `TRACE_MODEL_INPUT` | `true` prints each model input (synthetic data only) |
| `ENABLE_FAILURE_SIMULATION` | `true` allows the `X-Simulate-Provider-Failure: true` header (502 test) |

Other commands (in `server/`): `npm test` (16 tests, uses the `week3_conversations_test` database), `npm run evidence` (live run), `npm run screenshots`. In `client/`: `npm run evidence` (browser run).

## Data model (`server/src/models/`)

| Collection | Fields | Notes |
| --- | --- | --- |
| `conversations` (`Conversation`) | `_id` (string conversation ID), `title`, `createdAt`, `updatedAt` | `title` = first prompt truncated to 100 characters |
| `messages` (`Message`) | `_id` (ObjectId), `conversationId` (string), `role` (`user`/`assistant`), `content`, `createdAt`, `updatedAt` | compound index `{ conversationId: 1, createdAt: 1, _id: 1 }` |

`Message.conversationId` stores the conversation's `_id` string. It is a **reference only**: MongoDB does not enforce it like a SQL foreign key, so nothing stops a message from pointing at a missing conversation. The service always writes the conversation first and deletes messages before the conversation.

`evidence/db-records.txt` shows the real documents written during the evidence run (`docker exec course-mongo mongosh ...`), the indexes, and the query plan. The history query uses the compound index (`IXSCAN conversationId_1_createdAt_1__id_1`).

## API contract

| Method & path | Success | Errors | Calls the model? |
| --- | --- | --- | --- |
| `POST /api/tutor/chat` `{ conversationId, prompt }` | 200 `{ conversationId, response }` | 400 invalid input · 502 provider failure · 500 database failure | yes |
| `GET /api/conversations` | 200 `[{ id, title, updatedAt }]`, most recently updated first | 500 database failure | no |
| `GET /api/conversations/:id/messages` | 200 `{ conversationId, messages: [{ role, content }] }`, chronological | 400 invalid ID · 404 unknown conversation · 500 | no |
| `DELETE /api/tutor/conversations/:id` (bonus, used by the client) | 204 | 400 · 500 | no |
| `GET /api/health` | 200 `{ status: "ok", database: "connected" \| "disconnected" }` | none | no |

IDs must be 1–100 letters, digits, `-` or `_`. Prompts must be non-empty and at most 4000 characters. Error bodies are always `{ "error": "..." }`.

## How history is retrieved and turned into model messages

`server/src/controllers/chatController.js` handles every chat request in five steps:

1. **Validate** the body. If it is invalid, return 400; nothing is read or written and the model is not called.
2. **Read history** with `getHistory(conversationId)` (`server/src/services/conversationService.js`):

   ```js
   Message.find({ conversationId })            // only this conversation
     .sort({ createdAt: 1, _id: 1 })           // chronological, _id breaks ties
     .select({ role: 1, content: 1, _id: 0 })  // project only what the model needs
     .lean();                                  // plain objects, not Mongoose documents
   ```

   The documents are mapped to `[{ role, content }, ...]`. If the database fails, the API returns 500 **before** the model is called.
3. **Assemble the model input** with `buildModelMessages(history, prompt)`: `SystemMessage(tutor prompt)`, then each stored message as `HumanMessage` (`user`) or `AIMessage` (`assistant`), then the current prompt once as a `HumanMessage`. Saved data alone does not give the LLM memory: it only "remembers" what is placed in this array.
4. **Call Gemini.** On any error, timeout (45 s) or empty answer, return 502. Nothing is written, so no half turn exists.
5. **Save the successful turn** with `saveTurn()`, and **await** it before replying:
   - `Conversation.updateOne({ _id }, { $setOnInsert: { title } }, { upsert: true })` creates the metadata on the first turn. `$setOnInsert` means later turns keep the original title. Mongoose timestamps set `createdAt` once and refresh `updatedAt` every turn.
   - `Message.insertMany([user, assistant])` stores the pair in order.
   - If either write fails, return 500, so the client never sees a success that was not stored.

Example from the evidence run, the request R1 after a server restart (`evidence/server-trace.txt`):

```
[model input] stage=mongodb conversationId=chat-js history=4
  1. system    "You are a friendly coding tutor for beginner programmers. - Explain concepts step by step ..."
  2. user      "My preferred language is JavaScript. I am a beginner learning closures. Explain closures w..."
  3. assistant "A closure happens when a function "remembers" the variables from the place where it was cr..."
  4. user      "Which programming language did I say I prefer? Answer in one sentence."
  5. assistant "You said your preferred language is JavaScript."
  6. user      "Which language do I prefer and which topic am I learning? Answer in one sentence."   <- current prompt
```

Reply: *"You prefer JavaScript and you are learning about closures."* The new server process had an empty RAM, so all of this context came from MongoDB.

**Not atomic:** the two writes are separate operations. If the upsert succeeds and `insertMany` fails, the conversation exists with fewer messages than expected and the client gets 500. Nothing is rolled back. A MongoDB transaction (which needs a replica set) would be required to make the turn all-or-nothing.

## Bonus: client that reopens saved chats (`client/`)

Same UI as Assignment 02, plus:

- On page load, `GET /api/conversations` adds the saved chats (latest first) below a fresh "New chat". Only titles are loaded at this point.
- Opening a saved chat calls `GET /api/conversations/:id/messages` and shows its transcript. Sending is disabled until it has loaded, so the visible transcript always matches what the server will send to the model.
- **Delete chat** calls `DELETE /api/tutor/conversations/:id`, which removes the messages and the conversation from MongoDB.

## Tests and evidence

### Automated tests (`cd server && npm test`, 16 passing)

Run against a real local MongoDB (`week3_conversations_test`, emptied before each test) and a fake model:

- service: first turn = 1 conversation + 2 messages; second turn keeps title and `createdAt`, bumps `updatedAt`, 4 messages; title truncation; history only for the matching ID in order; `_id` tie-breaker for identical `createdAt`; list ordering; unknown ID → `null`; delete isolation.
- routes: 400 cases (no writes, no model call); stored history sent on the second turn; different ID isolation; 502 writes nothing (and creates no empty conversation); list/messages shapes, 404 and 400; DELETE; **database disconnected → 500 with no model call**.

### Live API evidence (`cd server && npm run evidence`, 18/18 passed)

Uses its own database `week3_conversations_evidence` (reset at the start), the real Gemini model (`gemini-3.1-flash-lite` for this run, because the free tier allows only 20 `gemini-3.5-flash` requests per day), one server restart, and a second server started with an unreachable `MONGODB_URI` for the outage cases. The shared MongoDB container was never stopped.

| ID | Scenario | Expected | Result |
| --- | --- | --- | --- |
| P1 | Fresh ID, successful first turn | 200; 1 conversation, 2 messages; title = first prompt | PASS |
| P2 | Second turn with same ID | recalls JavaScript (`history=2`); same title/createdAt, newer updatedAt; 4 messages | PASS |
| P3 | Different ID | `history=0`, no chat-js text in model input | PASS |
| P4 | List conversations | `[chat-py, chat-js]`, only `id/title/updatedAt` | PASS |
| P5 | Read existing conversation | 4 messages user/assistant/user/assistant, only `role/content` | PASS |
| P6 | Read unknown conversation | 404 | PASS |
| P7 | Read with invalid ID | 400 | PASS |
| F1 | Provider failure | 502; still 4 messages; `updatedAt` unchanged | PASS |
| F2–F5 | Missing ID, empty prompt, invalid ID, malformed JSON | 400, no model call, no writes | PASS |
| R1 | Restart backend, reuse ID | `history=4` from MongoDB; recalls JavaScript and closures; 6 messages | PASS |
| R2 | List after restart | chat-js now first (latest activity) | PASS |
| D1 | Database unavailable: health | `database: "disconnected"` | PASS |
| D2 | Database unavailable: chat | controlled 500, model not called, no `response` field | PASS |
| D3–D4 | Database unavailable: list / messages | controlled 500 | PASS |

### Browser evidence for the bonus client (`cd client && npm run evidence`, 5/5 passed)

| ID | Scenario | Result |
| --- | --- | --- |
| U1 | Create chat A (JavaScript) and chat B (Python); B's model input has `history=0` | PASS |
| U2 | Refresh the page: `GET /api/conversations` returns B then A; both are listed again | PASS |
| U3 | Open chat A: `GET /api/conversations/:id/messages` restores its transcript | PASS |
| U4 | Restart the backend, reload, reopen A, ask "which language?": `history=2`, reply mentions JavaScript | PASS |
| U5 | Open chat B after the restart: only its own 2 messages | PASS |

### Evidence files

- `evidence/api-test-results.md` (and `.json`, `.html`): request, response, model input or error output, database counts and checks for every case.
- `evidence/db-records.txt`: mongosh output of both collections, message counts, indexes and the query plan.
- `evidence/server-trace.txt`: full server output across the first run, the restart and the unreachable-database instance.
- `evidence/ui-test-results.md`: browser cases, the page's network log and the backend output.
- `evidence/screenshots/api-01…api-05`: request/response cards per group. `api-06-mongosh-db-records.png`: database records. `ui-01…ui-05`: the client before and after refresh and restart.

## Limitations

- **RAM lifetime:** conversation history now survives server restarts (R1, U4). What still lives only in RAM: a request in flight when the server stops (lost, nothing saved), and the React UI's unsent drafts and failed-message markers (lost on refresh).
- **No authorization:** a conversation ID partitions data but proves no ownership. Anyone who knows an ID can read it with `GET /api/conversations/:id/messages`, continue it, or delete it, and `GET /api/conversations` lists everyone's chats. This is a local, single-user classroom app with synthetic data only.
- **Concurrent turns:** two requests for the same ID at the same time both read the same history, call the model independently, and then both append. Neither reply saw the other turn, and the stored order follows write completion. There is no per-conversation lock or version check.
- **Growing context:** every turn loads *all* stored messages and sends them to the model, so cost and latency grow with each turn and long chats will eventually exceed the context window. The collection also grows without limit (no retention policy). Sliding windows and summarization are future topics.
- **Non-atomic writes:** the metadata upsert and the message insert are separate. A failure between them leaves a conversation with missing messages (see above).
- **Reference not enforced:** `Message.conversationId` is not a foreign key, so orphaned messages are possible if documents are edited by hand.
- **Database outage:** while MongoDB is unreachable every route returns a controlled 500 and the server retries the initial connection every 5 seconds. Nothing is queued for later.
