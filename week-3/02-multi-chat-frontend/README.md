# Assignment 02: Multi-Conversation AI Chat UI

A React (Vite) chat interface for the coding tutor from [Assignment 01](../01-memory-enabled-tutor/).
A student can open separate chats (for example interview prep, React and JavaScript), switch between them while the page is open, and the tutor never mixes their histories.

The backend is the **unchanged Map-backed API from Assignment 01** (`POST /api/tutor/chat`). There is no MongoDB and no browser storage in this assignment.

## Run it

Two terminals:

```bash
# 1. backend (Assignment 01)
cd ../01-memory-enabled-tutor
npm install
cp .env.example .env      # fill in GEMINI_API_KEY and GEMINI_MODEL
npm start                 # http://localhost:4301
```

```bash
# 2. this React app
npm install
cp .env.example .env      # optional: change ports
npm run dev               # http://localhost:5302
```

The browser only calls `/api/...` on its own origin, and Vite's dev proxy forwards those calls to `API_PROXY_TARGET` (default `http://localhost:4301`). No API key ever reaches the frontend.

| Variable (`.env`) | Purpose |
| --- | --- |
| `API_PROXY_TARGET` | Where `/api` is forwarded, default `http://localhost:4301` |
| `CLIENT_PORT` | Vite dev server port, default `5302` |

## Project structure

```
src/
  main.jsx                  React entry point
  App.jsx                   all chat state + New Chat / select / send / delete handlers
  chatRecords.js            createChat() (UUID), createMessage(), titleFromPrompt()
  api.js                    sendChatMessage(), deleteServerConversation()
  components/ChatList.jsx   sidebar: New Chat button and list of chats
  components/ChatWindow.jsx active transcript, loading, error banner, input box
  components/MessageText.jsx renders ``` code fences as code blocks
  styles.css
scripts/ui-evidence.mjs     browser test run (Chrome via playwright-core) -> evidence/
```

## API contract (reused from Assignment 01)

`POST /api/tutor/chat`

```json
{ "conversationId": "3f2b9c1e-8d4a-4f6b-9a1c-2e5d7f8a9b0c", "prompt": "What is a React hook?" }
```

Response 200: `{ "conversationId": "<same UUID>", "response": "..." }`. Errors: 400 `{ "error" }` for invalid input, 502 `{ "error" }` when the model fails.

Bonus: `DELETE /api/tutor/conversations/:id` → 204, used by the **Delete chat** button.

## React state design (`App.jsx`)

| State | Meaning |
| --- | --- |
| `chats` | object keyed by conversation ID: `{ [id]: { id, title, messages: [{ id, role, content, failed? }], error } }` |
| `chatOrder` | array of IDs for the sidebar, newest first |
| `activeId` | the conversation currently shown |
| `draft` | text in the input box |
| `pendingId` | ID of the chat waiting for a reply, or `null` |

- **UUIDs:** `crypto.randomUUID()` runs only in `createChat()`. That is called once by the lazy initializer `useState(createChat)` on the first render, and once per click on **New Chat**. It never runs per request, so every message in a chat is sent with the same ID.
- **Derived transcript:** the window shows `chats[activeId]`. Switching chats only changes `activeId`, so the stored transcript for that ID appears again.
- **Titles:** the first user message, shortened to 40 characters. No LLM call is needed.
- **Immutable updates:** `updateChat(id, fn)` copies the `chats` object and the changed record (`{ ...previous, [id]: { ...chat, ...changes } }`).

### Sending, pending replies and switching

`handleSend` captures the chat before waiting for the network:

```js
const originId = activeId;              // captured BEFORE await
...
const data = await sendChatMessage(originId, prompt);
updateChat(originId, (chat) => ({ messages: [...chat.messages, createMessage("assistant", data.response)] }));
```

- The user **may switch chats while a reply is pending**. The reply is still appended to `originId`, never to whatever chat is open when it arrives (test C5).
- **Sending is paused** everywhere while a request is pending (`pendingId`), so two turns of the same conversation can never be in flight together. The sidebar marks the waiting chat with "waiting…".
- **Empty input:** Send is disabled for blank or whitespace-only text, and Enter does nothing.
- **Failures:** if the API returns an error (400/502/network), no assistant message is created. The user message is marked "Not answered: not saved in the tutor's memory" and the error text (with the HTTP status) is shown in that chat. This matches the server, which stores a turn only after a successful reply.

### UI state vs server RAM vs model input

| Layer | What it holds | Lifetime |
| --- | --- | --- |
| React state (this app) | every chat's visible transcript, including failed messages | until the page is refreshed or closed |
| Server RAM (Assignment 01 `Map`) | successful user/assistant turns per `conversationId` | until the server restarts |
| Model input (per request) | system prompt + that ID's stored turns + the current prompt | one request only |

The frontend never sends its transcript. It sends only `{ conversationId, prompt }`, and the server decides which history goes to the model. So what you *see* (React state) can differ from what the model *receives*: a failed message stays visible but was never stored on the server.

Bonus **Delete chat** calls `DELETE /api/tutor/conversations/:id` for the selected ID (clearing the server's Map entry), then removes the chat locally. Removing it only locally would leave its history in server RAM until a restart.

## Tests and evidence (`npm run evidence`, 9/9 passed)

`scripts/ui-evidence.mjs` starts the Assignment 01 backend (with model-input tracing) and this Vite app on spare ports, drives Google Chrome, records every `/api` request like the browser Network tab, and saves screenshots. The 502 case adds the backend's `X-Simulate-Provider-Failure` test header to one request, so the real backend really fails. The model was `gemini-3.1-flash-lite`.

| ID | Scenario | Expected | Result |
| --- | --- | --- | --- |
| C1 | New chat A, send two messages | same UUID in both requests | PASS |
| C2 | New Chat B | new UUID, blank transcript, 2 chats listed | PASS |
| C3 | Ask in B about something said only in A | request uses B's ID; model input `history=0`, no chat A text | PASS |
| C4 | Switch back to A | A's 4 messages restored; follow-up uses A's ID, model gets A's 4 messages | PASS |
| C5 | Switch to B while A's request is pending | reply lands in A; B unchanged | PASS |
| C6 | Backend returns 502 | error banner, failed message marked, no assistant message | PASS |
| C7 | Empty / whitespace input | Send disabled, no request sent | PASS |
| C8 | Bonus: Delete chat B | `DELETE` with B's UUID → 204; B removed, A active | PASS |
| C9 | Refresh the page | one new blank chat with a new UUID; no persistence | PASS |

Files in `evidence/`:

- `ui-test-results.md`: checks per case, the network log (method, path, `conversationId`, status, reply) and the backend's model-input trace for every request.
- `network-log.json`: raw request/response bodies. `backend-trace.txt`: full backend terminal output.
- `screenshots/01-initial-chat.png` … `12-after-page-refresh.png`: one or more per case. `06-switch-during-loading.png` shows chat B open while chat A is "waiting…"; `09-backend-502-error-shown.png` shows the error state.

## Limitations

- **No persistence:** chats live in React state, so a refresh or a closed tab loses the list (C9). The server's Map keeps the history only until it restarts. Assignment 03 adds MongoDB.
- **No authorization:** the UUID only separates histories. Anyone with the ID could send messages in that conversation. It is a local, single-user classroom app.
- **One request at a time:** sending is paused while a reply is pending. This avoids concurrent turns from this tab, but two tabs (or Postman) using the same ID could still race on the server.
- **Growing context:** each conversation's full history is sent to the model on every turn, so long chats become slower and eventually hit context limits.
- **Failed messages are local only:** a failed prompt stays visible (marked) but is not in the server's memory. The user has to send it again.
