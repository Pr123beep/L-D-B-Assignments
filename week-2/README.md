# Week 2: Full-stack AI applications (MERN + Gemini)

Three MERN apps that add Gemini (through LangChain) to real database workflows: dynamic prompts built from MongoDB records, deterministic validation before every model call, and persistence only after a successful, approved result.

| # | Assignment | Folder | Main idea | Live scenarios | Automated tests |
| --- | --- | --- | --- | --- | --- |
| 01 | Personalized AI Study Plan Generator | [`01-personalized-study-plan/`](01-personalized-study-plan/) | Preview → edit → confirm; inclusive UTC day window; 409 on a stale goal version | 13/13 | 20/20 |
| 02 | AI Interview Preparation Workspace | [`02-ai-interview-preparation/`](02-ai-interview-preparation/) | Separate interviewer and evaluator prompts; saved question sets and feedback history; injection-resistant evaluation | 18/18 | 15/15 |
| 03 | AI Project Submission Review Dashboard | [`03-ai-project-reviewer/`](03-ai-project-reviewer/) | Rubric-grounded draft review; explicit instructor approval; one approved review per submission | 20/20 | 16/16 |

## Shared architecture

Every app has the same layout, following the class StudyPilot app:

```
server/
  config/db.js          MongoDB connection (one database per assignment)
  models/               Mongoose schemas with references and validation
  prompts/              system prompts + prompt builders (separate files per role)
  services/llm.service.js   one LangChain ChatGoogleGenerativeAI instance; generateText() with timeout,
                            empty-output and cut-off checks; throws ModelError -> HTTP 502
  services/*.service.js     domain services (planner / interviewer / evaluator / reviewer), no DB access
  controllers/          validate -> load records -> deterministic rules -> model -> save
  routes/, app.js, index.js
  tests/                node:test, real MongoDB test database, stubbed model
  scripts/              seed data and the live scenario runner
client/                 React + Vite; loading, error, empty and success states
evidence/               api-scenarios.md, mongodb-persistence.txt, server-log.txt, automated-tests.txt, screenshots/
```

| | Server | Client | MongoDB database |
| --- | --- | --- | --- |
| 01 | `:8021` | `:5121` | `week2_study_plan` |
| 02 | `:8022` | `:5122` | `week2_interview_prep` |
| 03 | `:8023` | `:5123` | `week2_project_review` |

## Quick start (any assignment)

```bash
docker run -d --name course-mongo -p 127.0.0.1:27017:27017 -v course-mongo-data:/data/db mongo:7   # once
cd week-2/<assignment>/server && cp .env.example .env   # fill GEMINI_API_KEY, GEMINI_MODEL, MONGODB_URI
npm install && npm run seed && npm run dev
cd ../client && npm install && npm run dev
```

## Evidence notes

- All data is synthetic. No real student records, and no keys appear in code or evidence.
- Model calls in the evidence are real Gemini calls, and each server log shows one `[llm]` line pair per call. Requests rejected by validation show no `[llm]` line.
- Provider failures were recorded live by starting a second instance with an invalid `GEMINI_MODEL`. Empty model output and database errors are covered by the automated tests with a stubbed model.
- The Gemini free tier allows 20 requests per model per day. Live evidence was therefore recorded with `gemini-3.5-flash-lite` (assignments 01–02) and `gemini-3-flash-preview` (assignment 03), set in each server's local `.env`. The code only reads `GEMINI_MODEL`.
