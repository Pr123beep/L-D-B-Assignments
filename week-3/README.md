# Week 3: Conversation Memory

Stateless LLMs, conversation IDs, in-memory history, React chat state and persistent MongoDB memory.
The three assignments extend one mini-project, a coding tutor. Each milestone lives in its own folder and has a git tag, so the Array/Map version and the MongoDB version can be evaluated independently.

| # | Assignment | Folder | Tag | Main idea |
| --- | --- | --- | --- | --- |
| 01 | Memory-Enabled Coding Tutor | [`01-memory-enabled-tutor/`](01-memory-enabled-tutor/) | `week3-a01` | stateless → one shared array (unsafe) → `Map` keyed by conversation ID |
| 02 | Multi-Conversation AI Chat UI | [`02-multi-chat-frontend/`](02-multi-chat-frontend/) | `week3-a02` | React chat list, New Chat with `crypto.randomUUID()`, switching, replies routed to the originating chat |
| 03 | Persistent AI Conversation History | [`03-persistent-conversation-memory/`](03-persistent-conversation-memory/) | `week3-a03` | Mongoose Conversation/Message models, upsert, history API, restart persistence (+ client that reopens saved chats) |

## Common rules followed

- Memory is implemented by hand (array, `Map`, MongoDB queries). No memory library is used.
- Every model call is `system prompt` + this conversation's previous user/assistant messages (oldest first) + the current prompt **exactly once**. The system prompt is never stored in history.
- A turn is stored only after a successful, non-empty model reply. Failed calls return 502 and leave history unchanged.
- `conversationId` must be 1–100 letters, digits, `-` or `_`, and the prompt must be non-empty. Invalid input returns 400 without calling the model.
- Synthetic test data only. API keys live in git-ignored `.env` files; each folder has a `.env.example` with empty values.

## Ports

| App | Port |
| --- | --- |
| 01 tutor API (Map) | 4301 |
| 02 React UI (proxies to 4301) | 5302 |
| 03 tutor API (MongoDB) | 4303 |
| 03 React client (proxies to 4303) | 5303 |

## Test summary

| Assignment | Automated tests | Live evidence |
| --- | --- | --- |
| 01 | `npm test`: 20 passing (fake model) | `npm run evidence`: 24/24 API cases (stateless, array leak, Map isolation, clear, 502, validation, restart) |
| 02 | – | `npm run evidence`: 9/9 browser cases with network log and screenshots |
| 03 | `npm test`: 16 passing (local test database + fake model) | `npm run evidence`: 18/18 API cases incl. restart and database outage; client `npm run evidence`: 5/5 |

The live evidence was generated with `GEMINI_MODEL=gemini-3.1-flash-lite`, because the Gemini free tier allows only 20 `gemini-3.5-flash` requests per day. Any Gemini model id can be configured.

Each README ends with a **Limitations** section covering RAM lifetime, missing authorization, concurrent turns and growing context.
