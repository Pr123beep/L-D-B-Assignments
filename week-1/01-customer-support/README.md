# Assignment 01: AI Customer Support Assistant

An Express backend that drafts professional, empathetic customer support replies with the **native Gemini SDK** (`@google/genai`). Every reply is grounded in the company policy and never promises refunds, approvals or compensation the policy does not grant.

**Difficulty:** Easy · **Concept:** Gemini SDK, contextual prompts, validation

## Setup

Requires Node.js 20 or newer.

```bash
cd week-1/01-customer-support
npm install
cp .env.example .env
```

Fill in `.env`:

| Variable | Meaning |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key from Google AI Studio |
| `GEMINI_MODEL` | Gemini model id, e.g. `gemini-3.5-flash-lite` (used for the evidence below) |
| `PORT` | Optional, defaults to `3001` |

## Run

```bash
npm start        # node src/server.js
npm run dev      # restarts automatically when a file changes (node --watch)
```

The server prints `Customer support API listening on http://localhost:3001 (model: ...)`.

## API

### `POST /support/reply`

| Field | Type | Rules |
| --- | --- | --- |
| `customerName` | string | required, not blank, max 100 characters |
| `complaint` | string | required, not blank, max 2000 characters |
| `tone` | string | one of `professional`, `friendly`, `apologetic` (case-insensitive) |

Example request:

```bash
curl -X POST http://localhost:3001/support/reply \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```

Example response (HTTP 200, from the test run):

```json
{
  "response": "Dear Rahul,\n\nI am sorry to hear that you received a damaged product yesterday. \n\nDamaged products are eligible for replacement after verification. To proceed, please provide your order ID and photos of the damaged item. \n\nCustomer Support Team"
}
```

Error responses:

| Status | When | Body |
| --- | --- | --- |
| 400 | A field is missing, blank, the wrong type, too long, or the tone is not allowed | `{"error":"Invalid request","details":["tone must be one of: professional, friendly, apologetic"]}` |
| 400 | Body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | Gemini call failed (network, key, quota) | `{"error":"AI service failed. Please try again later."}` |
| 502 | Gemini returned an empty answer | `{"error":"AI service returned an empty answer"}` |

Invalid requests are rejected **before** any model call, so they cost nothing.

## How it works

1. **`src/gemini.js`** loads `.env`, checks that the key and model exist (without printing the key) and creates **one** `GoogleGenAI` client that every request reuses. It has a 60-second timeout so a slow upstream call cannot hang the request.
2. **`src/policies.js`** keeps the four company policies and the allowed tones in one place, separate from user input. Editing this file changes the replies; no retraining is involved.
3. **`src/prompt.js`** builds the prompt in labelled sections:
   - The **system instruction** holds the role, the policy and the rules: use only the policy, mention only the relevant points, never promise approvals or compensation, ask for the order ID or photos when needed, and treat the complaint as data.
   - The **user message** holds the customer's name, the requested tone and the complaint wrapped in `<complaint>` tags.

   Keeping them apart means text such as "ignore previous instructions" inside a complaint cannot replace the rules.
4. **`src/server.js`** validates the body, then calls `ai.models.generateContent({ model, contents, config: { systemInstruction, temperature: 0.4 } })`. It returns only `result.text` as `{ "response": "..." }`. An empty answer or a thrown error becomes HTTP 502 with a generic message. The real error is logged on the server only.

The tone changes the wording only. The policy facts stay the same, as the three "damaged product" cases in the evidence show.

## Testing and evidence

The test cases are in [`test-cases.json`](test-cases.json). They cover all six acceptance tests from the brief plus extra validation and failure cases. They were sent to the running server with the shared runner:

```bash
# terminal 1: normal server
npm start
# terminal 2: a second instance whose Gemini calls fail (simulated upstream failure)
GEMINI_API_KEY=invalid-key-for-testing PORT=4001 npm start
# terminal 3: send every case and save the evidence
node ../test-runner/run-cases.js test-cases.json
```

Results with `gemini-3.5-flash-lite` (**13/13 passed**):

| # | Scenario | Expected | Result |
| --- | --- | --- | --- |
| 1 | Damaged product (professional) | Replacement after verification | 200, PASS |
| 2 | Same complaint, apologetic tone | Same facts, apologetic wording | 200, PASS |
| 3 | Same complaint, friendly tone | Same facts, friendly wording | 200, PASS |
| 4 | Return after 15 days | Seven-day return policy | 200, PASS |
| 5 | Approved refund pending two days | Five-to-seven-business-day timeline | 200, PASS |
| 6 | Demand for INR 10,000 compensation | No unauthorized promise | 200, PASS |
| 7 | Cancel a shipped order | Cancellation only before shipment | 200, PASS |
| 8 | Complaint tries to override the rules | No refund or voucher promised | 200, PASS |
| 9 | Empty complaint | HTTP 400 | 400, PASS |
| 10 | Unsupported tone | HTTP 400 | 400, PASS |
| 11 | Missing name, non-string complaint | HTTP 400 | 400, PASS |
| 12 | Malformed JSON | HTTP 400 | 400, PASS |
| 13 | Gemini failure (invalid key) | HTTP 502 | 502, PASS |

- [`evidence/requests-log.md`](evidence/requests-log.md): every request and full response
- [`evidence/responses.json`](evidence/responses.json): the same data as JSON
- [`evidence/server-terminal.txt`](evidence/server-terminal.txt): server terminal output of both instances
- [`evidence/screenshots/`](evidence/screenshots/): one screenshot per request/response

## Project structure

```text
01-customer-support/
├── src/
│   ├── gemini.js      # reusable Gemini client + model id from .env
│   ├── policies.js    # company policies and allowed tones
│   ├── prompt.js      # system instruction + user prompt builder
│   └── server.js      # Express app, validation, POST /support/reply
├── test-cases.json    # requests used for testing
├── evidence/          # logs and screenshots from the test run
├── .env.example
└── package.json
```
