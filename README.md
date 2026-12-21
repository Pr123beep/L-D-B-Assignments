# AI Engineering — L&D Batch 2028 (Group B) — Assignments

Submissions by **Pratham Jain** for the AI Engineering course (Gemini SDK, LangChain, Tavily, MERN + AI, conversation memory).

| Week | Topics | Folder |
| --- | --- | --- |
| Week 1 | Gemini SDK, LangChain, Tavily, custom tools and AI agents (6 assignments) | [`week-1/`](week-1/) |
| Week 2 | Full-stack AI apps, dynamic prompts, MongoDB persistence, AI workflows (3 assignments) | [`week-2/`](week-2/) |
| Week 3 | Stateless LLMs, conversation IDs, in-memory history, React chat state, persistent MongoDB memory (3 assignments) | [`week-3/`](week-3/) |

## All assignments

| Week | # | Assignment | Folder | Status |
| --- | --- | --- | --- | --- |
| 1 | 01 | AI Customer Support Assistant | [`week-1/01-customer-support`](week-1/01-customer-support/) | ✅ Done |
| 1 | 02 | AI Interview Feedback System | [`week-1/02-interview-evaluator`](week-1/02-interview-evaluator/) | ✅ Done |
| 1 | 03 | AI Career Research Assistant | [`week-1/03-career-research`](week-1/03-career-research/) | ✅ Done |
| 1 | 04 | AI University Helpdesk Agent | [`week-1/04-university-helpdesk`](week-1/04-university-helpdesk/) | ✅ Done |
| 1 | 05 | AI Smart Expense Assistant | [`week-1/05-expense-assistant`](week-1/05-expense-assistant/) | ✅ Done |
| 1 | 06 | AI Shopping Advisor and Market Comparison Agent | [`week-1/06-shopping-advisor`](week-1/06-shopping-advisor/) | ✅ Done |
| 2 | 01 | Personalized AI Study Plan Generator | [`week-2/01-personalized-study-plan`](week-2/01-personalized-study-plan/) | ✅ Done |
| 2 | 02 | AI Interview Preparation Workspace | [`week-2/02-ai-interview-preparation`](week-2/02-ai-interview-preparation/) | ✅ Done |
| 2 | 03 | AI Project Submission Review Dashboard | [`week-2/03-ai-project-reviewer`](week-2/03-ai-project-reviewer/) | ✅ Done |
| 3 | 01 | Memory-Enabled Coding Tutor | [`week-3/01-memory-enabled-tutor`](week-3/01-memory-enabled-tutor/) | ✅ Done (tag `week3-a01`) |
| 3 | 02 | Multi-Conversation AI Chat UI | [`week-3/02-multi-chat-frontend`](week-3/02-multi-chat-frontend/) | ✅ Done (tag `week3-a02`) |
| 3 | 03 | Persistent AI Conversation History | [`week-3/03-persistent-conversation-memory`](week-3/03-persistent-conversation-memory/) | ✅ Done (tag `week3-a03`) |

Every folder has an `evidence/` directory with sanitized request/response logs, test output and screenshots; Weeks 2–3 also include MongoDB (`mongosh`) output. The model is read from `GEMINI_MODEL`, and each week's README says which Gemini model the recorded evidence used.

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
