# AI Engineering — L&D Batch 2028 (Group B) — Assignments

Submissions by **Pratham Jain** for the AI Engineering course (Gemini SDK, LangChain, Tavily, MERN + AI, conversation memory).

| Week | Topics | Folder |
| --- | --- | --- |
| Week 1 | Gemini SDK, LangChain, Tavily, custom tools and AI agents (6 assignments) | [`week-1/`](week-1/) |
| Week 2 | Full-stack AI apps, dynamic prompts, MongoDB persistence, AI workflows (3 assignments) | [`week-2/`](week-2/) |
| Week 3 | Stateless LLMs, conversation IDs, in-memory history, React chat state, persistent MongoDB memory (3 assignments) | [`week-3/`](week-3/) |

Each assignment has its own folder with source code, `package.json`, `.env.example`, a README (setup, run commands, API contract) and test evidence.

## Setup

1. Node.js 20+.
2. Copy `.env.example` to `.env` in the assignment folder you want to run and fill in your own keys:
   - `GEMINI_API_KEY`: Google AI Studio
   - `GEMINI_MODEL`: the Gemini model id to use
   - `TAVILY_API_KEY`: tavily.com (Week 1 search agents)
   - `MONGODB_URI`: Weeks 2–3
3. Local MongoDB for Weeks 2–3:

   ```bash
   docker run -d --name course-mongo -p 127.0.0.1:27017:27017 -v course-mongo-data:/data/db mongo:7
   ```

Real keys are never committed; only `.env.example` files with empty values are in the repo.
