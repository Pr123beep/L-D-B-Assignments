# Assignment 01: Personalized AI Study Plan Generator

A StudyPilot extension. A learner picks a saved study goal and **previews** a day-wise plan from Gemini. They can edit or **regenerate** it, and the plan is written to MongoDB only when they **confirm** it. If the goal is edited after a preview, the preview is treated as stale and the learner has to generate a fresh one.

The app follows the architecture of the class StudyPilot app (`level3/study-pilot-ai`): separate model config, prompts, services, controllers, routes and Mongoose models. It is a standalone mini-app with the same `StudyGoal` and `StudyPlan` models.

## Stack

React 19 + Vite · Node 20+ / Express 5 · Mongoose 9 / MongoDB · LangChain `@langchain/google-genai` (`ChatGoogleGenerativeAI`) · plain-text model output.

## Folder structure

```
server/
  index.js                    load .env, connect MongoDB, start Express
  app.js                      Express app, routes, central error handler
  config/db.js                MongoDB connection (database: week2_study_plan)
  models/StudyGoal.js         subject, topics, deadline, hoursPerDay, proficiency
  models/StudyPlan.js         goalId ref, generatedPlan (max 50,000), source, goalVersion, previewId
  prompts/PlanGenerationPrompt.js   system prompt + buildStudyPlannerPrompt(goal, window)
  services/llm.service.js     shared LangChain model + generateText() (timeout, empty/cut-off checks)
  services/planner.service.js generateStudyPlan(goal, window): prompt + model, no DB access
  utils/studyWindow.js        inclusive UTC calendar days, 30-day limit, hour budget (pure functions)
  utils/planChecks.js         measures the draft: days labelled, minutes planned vs budget
  controllers/aiPlans.js      POST /plans/preview and POST /plans/confirm
  controllers/goals.js, plans.js    goal CRUD, plan list/get/delete
  routes/                     goals.js, plans.js
  scripts/seed.js             synthetic goals (React starter goal + negative cases)
  scripts/e2e-scenarios.js    runs the acceptance scenarios against the live server
  tests/                      node:test unit + API tests (stubbed model, real MongoDB)
client/
  src/pages/Goals.jsx         create / edit / delete goals
  src/pages/Plans.jsx         preview, regenerate, edit, save, stale warning, saved plans
  src/services/api.js         fetch wrapper (keeps the HTTP status on errors)
evidence/                     API transcripts, mongosh output, server log, screenshots
```

## Setup and run

Prerequisites: Node 20+, MongoDB on `mongodb://127.0.0.1:27017` (for example the `course-mongo` Docker container from the root README) and a Gemini API key.

```bash
cd week-2/01-personalized-study-plan/server
cp .env.example .env        # fill GEMINI_API_KEY, GEMINI_MODEL, MONGODB_URI
npm install
npm run seed                # synthetic goals; deadlines are relative to today
npm run dev                 # API on http://localhost:8021
```

```bash
cd week-2/01-personalized-study-plan/client
npm install
npm run dev                 # UI on http://localhost:5121 (proxies /api to :8021)
```

Tests:

```bash
cd week-2/01-personalized-study-plan/server
npm test                    # 20 tests; uses database week2_study_plan_test and a stubbed model
node scripts/e2e-scenarios.js   # live scenarios with real Gemini (server must be running)
```

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | yes | | Google AI Studio key |
| `GEMINI_MODEL` | yes | | Gemini model id |
| `MONGODB_URI` | yes | | e.g. `mongodb://127.0.0.1:27017` |
| `MONGODB_DB` | no | `week2_study_plan` | database name |
| `PORT` | no | `8021` | API port |
| `CLIENT_ORIGIN` | no | `http://localhost:5121` | CORS origin |
| `LLM_TIMEOUT_MS` | no | `120000` | abort slow model calls (then 502) |

## API contract

All bodies are JSON. Errors are `{ "error": "message" }`.

### `POST /api/plans/preview`

```json
{ "goalId": "<existing StudyGoal id>" }
```

**200** (nothing is written to MongoDB):

```json
{
  "goalId": "6b28c34d80b0bd769f319e26",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "2026-12-21T06:14:36.618Z",
  "previewId": "d97f0e14-15fd-4af9-aa28-405f1f084896",
  "generatedPlan": "Day 1 (2026-12-21) - Introduction to React Hooks - 90 min\n- 30 min: ...",
  "checks": { "highestDay": 5, "plannedMinutes": 450, "budgetMinutes": 450, "minutesPerDay": 90, "warnings": [] }
}
```

`goalVersion` is the goal's `updatedAt`. `previewId` and `checks` are extras: the bonus duplicate guard and the deterministic draft check.

| Status | When |
| --- | --- |
| 400 | `goalId` missing or not a 24-hex ObjectId; malformed JSON; deadline already passed; window over 30 days. **No model call.** |
| 404 | No goal with that id. **No model call.** |
| 502 | Provider error, timeout, empty answer, cut-off answer (`MAX_TOKENS`) or answer over 50,000 characters |
| 500 | Database error |

### `POST /api/plans/confirm`

```json
{ "goalId": "...", "goalVersion": "<from preview>", "generatedPlan": "<approved, possibly edited text>", "previewId": "<optional, from preview>" }
```

**201** returns the saved `StudyPlan` with `source: "ai"`, the matching `goalId` and the approved `generatedPlan` (trimmed). Gemini is **not** called again. The saved text is the student-approved draft, which may have been edited, so it is not labelled as verified model output.

| Status | When |
| --- | --- |
| 400 | Invalid `goalId`; missing or invalid `goalVersion`; blank text; text over 50,000 characters; invalid `previewId`; deadline passed since the preview |
| 404 | Goal not found |
| 409 | Goal edited after the preview (`updatedAt` ≠ `goalVersion`), or this `previewId` was already saved |
| 500 | Database error |

### Other endpoints

| Method and path | Purpose |
| --- | --- |
| `GET /api/goals` / `POST /api/goals` | list / create goals (Mongoose validation → 400) |
| `PATCH /api/goals/:id` / `DELETE /api/goals/:id` | edit (bumps `updatedAt`) / delete (409 if plans exist) |
| `GET /api/plans?goalId=` | list saved plans (optional goal filter) |
| `GET /api/plans/:id` / `DELETE /api/plans/:id` | read / delete one plan |
| `GET /api/health` | liveness |

## How it works

1. **Preview.** The controller validates the id, loads the goal from MongoDB and runs `getPlanWindow(goal)` in JavaScript. That computes inclusive UTC calendar days, rejects past deadlines and windows over 30 days, and works out the hour budget. Only then does the planner service build the prompt and call Gemini. The response includes the goal's `updatedAt` as `goalVersion`.
2. **Regenerate** calls the same endpoint again. Neither preview nor regenerate writes to MongoDB.
3. **Confirm** validates the text, reloads the goal and compares `updatedAt` with `goalVersion`. A mismatch returns 409. It then re-checks the dates and saves the plan. A unique partial index on `previewId` blocks double-saves of one preview (bonus).
4. **React.** Loading, error, preview, warning and saved states are shown. Changing the selected goal clears the preview. If the goal list shows a newer `updatedAt` than the preview, a stale warning appears, and the server still enforces the rule with 409.

### Prompt design

- **System prompt** (fixed rules): plan exactly Day 1..N, treat the daily limit as a hard cap, cover every topic, match depth to proficiency, include daily practice, revise and self-assess on the final day, plain text only, and treat goal fields as data rather than instructions.
- **User prompt** (built per request from the database): subject, topics, proficiency, deadline, number of days, daily limit in hours and minutes, total hours, the exact date of every day, and a required line format (`- <minutes> min: <activity>`) that JavaScript can check.

## What the model does vs what JavaScript/MongoDB enforce

| Concern | Model (Gemini) | JavaScript / MongoDB |
| --- | --- | --- |
| Writing the day-wise plan, choosing activities, ordering topics | yes | |
| Number of days, hour budget, dates | is told the values | **computes them** (`utils/studyWindow.js`) |
| Past deadline / over 30 days | never asked | **400 before any model call** |
| Goal data source | receives it in the prompt | **loaded from MongoDB**; client-sent hours or deadlines are ignored |
| Staying within the time budget | asked to | **measured** (`utils/planChecks.js`), shown as warnings |
| Preview vs save | | preview never writes; only `/confirm` creates a `StudyPlan` |
| Stale preview | | `updatedAt` vs `goalVersion` → **409** |
| Empty, failed or cut-off answer | | **502**, nothing saved |
| Length limit, required fields, ObjectId refs | | Mongoose schema + controller checks |
| Duplicate confirmation | | unique `previewId` index → **409** |

**Why a prompt instruction alone cannot enforce a hard constraint:** the model is probabilistic. "Use exactly 5 days" or "never exceed 90 minutes" makes a correct answer likely, but nothing guarantees it, and a prompt cannot stop a request from reaching the model in the first place. Rules that must always hold go in code that runs before or after the model: date limits, the 409 on a stale preview, length limits and duplicate saves. The prompt only shapes the content.

## Test results

Automated tests (`npm test`, model stubbed, real MongoDB test database): **20/20 pass**. Output: [evidence/automated-tests.txt](evidence/automated-tests.txt).

Live scenarios with real Gemini and MongoDB ([evidence/api-scenarios.md](evidence/api-scenarios.md)): **13/13 pass**.

| Acceptance test | Result | Evidence |
| --- | --- | --- |
| Goal 4 days after today, 1.5 h/day | 200, `days: 5`, `availableHours: 7.5`, plan uses 450/450 min | api-scenarios #1, screenshot 02 |
| Deadline today | 200, `days: 1` | api-scenarios #3 |
| Past deadline / 45-day goal | 400, no `[llm]` line in the server log | api-scenarios #4–5, screenshot 04, server-log.txt |
| Preview and regenerate | 200 twice, StudyPlan count unchanged | api-scenarios #1–2, mongodb-persistence.txt (count 2 → 2) |
| Confirm preview | 201, one plan with the matching goalId, `source: "ai"` | api-scenarios #8, screenshot 03 |
| Confirm the same preview twice (bonus) | 409 | api-scenarios #9 |
| Goal edited after preview | 409 "Generate a new preview" | api-scenarios #11–12, screenshot 05 |
| Invalid / unknown id | 400 / 404 | api-scenarios #6–7 |
| Blank plan text | 400 | api-scenarios #10 |
| Provider failure | 502, nothing saved (second server with an invalid model id) | api-scenarios #13, server-log.txt |
| Empty model answer | 502, nothing saved | automated test "empty model answer" (stubbed model) |
| Database error | 500 | automated test "database error while saving" |
| Refresh | saved plans reload from MongoDB | screenshot 06 |

**Evidence notes.** Live runs used `GEMINI_MODEL=gemini-3.5-flash-lite`, the model the class StudyPilot app uses. The Gemini free tier allows 20 requests per model per day, and that limit had been reached for `gemini-3.5-flash`. The code reads the model id only from `.env`. An empty model answer cannot be triggered reliably against the live API, so that case is covered by the automated test with a stubbed model.
