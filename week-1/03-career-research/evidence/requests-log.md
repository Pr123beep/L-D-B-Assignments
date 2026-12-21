# Assignment 03: AI Career Research Assistant: request/response log

- Endpoint: `POST /career/analyze`
- Model: `gemini-3.5-flash-lite`
- Last run: 2026-12-21T06:24:49.238Z
- Result: **10/10 passed** (status code + keyword checks; wording reviewed manually)

| # | Case | Expected | HTTP | Time | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Frontend role, React skills | Frontend-specific requirements and roadmap with retrieved source URLs | 200 | 6.0 s | PASS |
| 2 | Backend role, Node.js skills | Backend-specific requirements and roadmap with retrieved source URLs | 200 | 5.0 s | PASS |
| 3 | AI Engineer, no AI skills (empty skills array) | Beginner-friendly plan; empty array accepted | 200 | 4.8 s | PASS |
| 4 | Different location (Berlin) + bonus weeksAvailable = 6 | Berlin/Germany-relevant research and a 6-week roadmap | 200 | 5.5 s | PASS |
| 5 | Search failure (Tavily rejects the key) | Clear disclosure that live research failed; no invented sources | 200 | 3.4 s | PASS |
| 6 | Missing target role | HTTP 400 | 400 | 0.0 s | PASS |
| 7 | currentSkills is a string; weeksAvailable is 0 | HTTP 400 with both problems listed | 400 | 0.0 s | PASS |
| 8 | currentSkills contains a number and a blank string | HTTP 400 | 400 | 0.0 s | PASS |
| 9 | Malformed JSON body | HTTP 400 JSON error | 400 | 0.0 s | PASS |
| 10 | Simulated Gemini failure (invalid API key) | HTTP 502 with a generic error message | 502 | 0.3 s | PASS |

## 1. Frontend role, React skills

**Expected:** Frontend-specific requirements and roadmap with retrieved source URLs (HTTP 200)

**Request** (normal instance): `POST /career/analyze`

```json
{
  "targetRole": "Frontend Developer",
  "currentSkills": [
    "HTML",
    "CSS",
    "JavaScript",
    "React"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 200 in 6.0 s

```json
{
  "response": "1. Current market requirements (from search)\nIn the postings and articles found for fresher Frontend Developer roles in India, the most recurring technical requirements include:\n- Core web foundations: Semantic HTML5, CSS3 (Flexbox, Grid, and responsive web design), and modern JavaScript (ES6+, DOM manipulation, asynchronous programming with async/await, and Fetch API).\n- Framework proficiency: Strong demand for React (components, hooks like useState and useEffect, state handling, and React Router).\n- Tools and ecosystems: Git and GitHub for version control, collaborative workflows, and code hosting; Chrome DevTools for debugging; and basic REST API integration.\n- Emerging / secondary expectations: TypeScript basics, CSS frameworks like Tailwind CSS, deployment platforms (Vercel, Netlify), and writing clean README documentation for GitHub portfolios.\n\n2. Your existing strengths\n- You already possess the foundational technical stack most Indian employers screen freshers for: HTML, CSS, JavaScript, and React. \n- Having React and JavaScript under your belt puts you past the initial hurdle, as framework-based knowledge appears in a vast majority of entry-level job listings.\n\n3. Skill gaps and priorities\n- Git and GitHub workflows (Branching, Pull Requests, README creation) — High priority\n- REST API consumption, error handling, and loading states in React — High priority\n- Responsive styling depth (advanced Flexbox/Grid layouts, CSS organization) — Medium priority\n- TypeScript basics (type annotations, basic interfaces/types) — Medium priority\n- Basic deployment workflow (Vercel or Netlify) — Low priority\n\n4. Learning roadmap\n- Week 1: Git, GitHub & Professional Portfolio Setup. Master Git commands (commit, push, branch, merge), create clean repository structures, write descriptive README files, and deploy a static project.\n- Week 2: Advanced React Hooks, REST APIs & Error Boundaries. Practice fetching data from public APIs using async/await inside useEffect, manage loading/error states cleanly, and structure multi-component React apps.\n- Week 3: TypeScript Basics for React. Learn basic types, interfaces, and function typing so you can start typing React component props and event handlers with confidence.\n- Week 4: Capstone Integration & Polish. Build a complete, responsive single-page web app using React and an external API, polish UI details with CSS/Tailwind, deploy it live, and add the link to your resume.\n\n5. Project recommendations\n- Project 1: GitHub Profile Finder / Repository Search App. A React application that queries the GitHub REST API to search for users, display their profiles, list public repositories, and handle loading/error states cleanly. Deploy it on Vercel.\n- Project 2: Interactive E-Commerce Product Catalog / Store Front. A responsive e-commerce frontend featuring product filtering by category, search functionality, a dynamic shopping cart state using React hooks, and clean grid/flexbox layouts.\n\n6. Sources\nhttps://resumepakad.me/blog/frontend-developer-skills-for-freshers\nhttps://academy.kspl.tech/skills/frontend-developer\nhttps://myinternships.in/it-jobs/frontend-developer-jobs-in-india\nhttps://studojo.com/reports/frontend-developer-jobs-for-freshers-india-2026\nhttps://jobs.dailypharmajobs.in/razorpay-recruitment-2026-frontend-engineer-bangalore"
}
```

**Result:** PASS (expected one of: "http")

## 2. Backend role, Node.js skills

**Expected:** Backend-specific requirements and roadmap with retrieved source URLs (HTTP 200)

**Request** (normal instance): `POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": [
    "JavaScript",
    "Node.js",
    "Express",
    "MongoDB"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 200 in 5.0 s

```json
{
  "response": "1. Current market requirements (from search)\nIn the postings and articles found for fresher or junior Backend Developer roles (specifically Node.js stack) in India, employers consistently look for:\n- Core JavaScript (ES6+) and strong asynchronous programming understanding (event loop, callbacks, promises, async/await).\n- Proficiency in backend frameworks like Express.js, with some positions looking at NestJS or TypeScript familiarity.\n- Database competency spanning NoSQL (MongoDB) as well as relational options (MySQL or PostgreSQL).\n- API design principles, secure RESTful API development, and implementation of authentication (JWT, OAuth) and middleware.\n- Version control using Git and GitHub, along with deployment workflows, basic containerization (Docker), and cloud platform awareness (AWS, GCP, or Azure).\n- Writing clean, maintainable code accompanied by basic debugging, testing practices, and problem-solving abilities.\n\n2. Your existing strengths\n- JavaScript proficiency (ES6+ foundations).\n- Backend runtime and framework experience with Node.js and Express.\n- Database handling experience with MongoDB.\n- Core capability to build simple server-side applications and basic API endpoints.\n\n3. Skill gaps and priorities\n- Authentication and Security (JWT, Middleware protection, password hashing): High priority\n- Relational Databases & Schema Design (PostgreSQL / SQL basics): High priority\n- Version Control, Deployment & Basic Containerization (Git workflows, Docker, Cloud hosting): Medium priority\n- Testing & Code Quality (Jest, Supertest): Medium priority\n- TypeScript basics for Node.js: Low priority (nice-to-have for freshers, but helpful for long-term growth)\n\n4. Learning roadmap\n- Week 1: Security & Authentication — Master JSON Web Tokens (JWT), HTTP-only cookies, password hashing with bcrypt, and secure middleware routing in Express.\n- Week 2: Relational Databases & Schema Management — Learn PostgreSQL or MySQL basics, understand relational modeling, write SQL queries, and integrate an SQL database into your Express app using an ORM like Prisma or Sequelize.\n- Week 3: Version Control, Testing & CI/CD — Deepen Git branching workflows, write unit/integration tests for your APIs using Jest and Supertest, and configure environment variables securely.\n- Week 4: Deployment & Containerization — Containerize a full Node/Express/MongoDB/PostgreSQL application using Docker and deploy it live to a cloud/hosting platform (such as Render, Railway, or AWS Free Tier) with a public URL.\n\n5. Project recommendations\n- Project 1: Secure Task Manager & Auth API — A robust RESTful backend featuring user registration, role-based JWT authentication, validation middleware, rate limiting, and persistent storage in MongoDB.\n- Project 2: E-Commerce Backend with Relational Data & Docker — An online store backend utilizing Express and PostgreSQL (via Prisma) handling products, user carts, and orders, fully containerized via Docker and ready for deployment.\n\n6. Sources\nhttps://www.jobleads.com/in/job/junior-backend-developer-node-js--india--ed78a9858262f9f81929257244d20f0bf\nhttps://www.foundit.in/job/backend-developer-node-js-fresher-delta4-infotech-nagar-40497648\nhttps://www.placementindia.com/job-search/node-js-developer-fresher-jobs.htm\nhttps://www.switchly.in/node-js-developer-jobs-india"
}
```

**Result:** PASS (expected one of: "http")

## 3. AI Engineer, no AI skills (empty skills array)

**Expected:** Beginner-friendly plan; empty array accepted (HTTP 200)

**Request** (normal instance): `POST /career/analyze`

```json
{
  "targetRole": "AI Engineer",
  "currentSkills": [],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 200 in 4.8 s

```json
{
  "response": "1. Current market requirements (from search)\nBased on recent job postings and industry career guides for fresher AI Engineer roles in India, the most frequently demanded technical competencies include:\n- Programming Languages: Python (mandatory across nearly all postings) and SQL for database interaction.\n- Data Handling & Software Engineering: Core Python libraries (NumPy, Pandas), data structures, and building basic APIs/backends using frameworks like FastAPI or Flask.\n- Machine Learning & Deep Learning: Foundational concepts in supervised and unsupervised learning, along with frameworks such as Scikit-learn, PyTorch, or TensorFlow.\n- Modern Applied AI: Familiarity with Generative AI, Large Language Models (LLMs), RAG (Retrieval-Augmented Generation), vector databases, and frameworks like LangChain.\n- Cloud & Deployment: Basic exposure to cloud platforms (AWS, Azure, or GCP) and containerization tools like Docker.\n\n2. Your existing strengths\n- As a complete beginner, you currently have a blank slate, which allows you to start fresh with modern, high-demand AI engineering stacks without unlearning legacy patterns.\n\n3. Skill gaps and priorities\n- Python Programming and SQL Databases: High Priority\n- Core Data Libraries (NumPy, Pandas) and API Development (FastAPI/Flask): High Priority\n- Machine Learning Fundamentals & Scikit-learn: High Priority\n- Applied GenAI / LLM Basics (LangChain, basic vector stores): Medium Priority\n- Cloud Deployment & MLOps (Docker, AWS/GCP): Low Priority (for a 4-week beginner timeframe)\n\n4. Learning roadmap\n- Week 1: Python Essentials & SQL. Learn basic syntax, functions, object-oriented programming, virtual environments, Git version control, and basic SQL queries.\n- Week 2: Data Handling & API Development. Master NumPy and Pandas for data manipulation, and build simple REST APIs using FastAPI or Flask.\n- Week 3: Machine Learning Foundations. Study core ML concepts (supervised/unsupervised learning, regression, classification) using Scikit-learn and evaluation metrics.\n- Week 4: Applied AI & Generative Tools. Explore basic prompt engineering, API integration with LLMs (e.g., OpenAI or open-source APIs), and build a small RAG or chatbot wrapper project.\n\n5. Project recommendations\n- Project 1: A Python CLI or Web Utility tool (using FastAPI) that fetches data from a public API, processes it with Pandas, and stores/queries it using a local database.\n- Project 2: A beginner-friendly Machine Learning model (e.g., a house price predictor or customer churn classifier) built with Scikit-learn, evaluated, and documented on GitHub.\n- Project 3: A simple LLM-powered Q&A assistant script or web app that uses prompt engineering or basic vector retrieval to answer questions over a custom text file.\n\n6. Sources\nhttps://aiexpertsreview.com/ai-engineer-job-in-india-salary-requirements-career-path\nhttps://jobviareferral.com/🚀-experis-india-hiring-ai-engineer-freshers-2024-2025-2026-batch-chennai-bangalore\nhttps://www.jobpulse.in/ai-engineer-jobs-2025\nhttps://asanify.com/blog/hiring-in-india/hire-ai-engineers-india-2025\nhttps://prokopi.in/guides/ai-engineer-roadmap"
}
```

**Result:** PASS (expected one of: "http")

## 4. Different location (Berlin) + bonus weeksAvailable = 6

**Expected:** Berlin/Germany-relevant research and a 6-week roadmap (HTTP 200)

**Request** (normal instance): `POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": [
    "Java",
    "Spring Boot",
    "SQL"
  ],
  "experienceLevel": "Junior (1 year)",
  "location": "Berlin, Germany",
  "weeksAvailable": 6
}
```

**Response:** HTTP 200 in 5.5 s

```json
{
  "response": "1. Current market requirements (from search)\nBased on the postings found for junior backend developer positions in Berlin, Germany, employers consistently look for foundational and practical engineering competencies. The core requirements across listings (such as those from Cognizant, DATEV, and Scalable Capital) include:\n- Core Language & Framework: Strong command of Java and Spring Boot for building RESTful APIs and microservices.\n- Data Management: Proficiency with relational databases and SQL (e.g., PostgreSQL, MySQL).\n- Quality Assurance: Experience with automated testing, unit testing frameworks like JUnit, and test-driven development (TDD).\n- Developer Tooling & Architecture: Familiarity with Git, build tools (Maven or Gradle), and basic microservices principles or object-oriented design patterns.\n- Cloud & Infrastructure (Nice-to-have/Growing requirement): Exposure to cloud environments like AWS, Azure, or GCP.\n\n2. Your existing strengths\n- You already possess a strong foundation in Java, Spring Boot, and SQL, directly aligning with the core technical stack requested by Berlin employers.\n- Having 1 year of experience means you understand basic software development lifecycles and backend logic, putting you in a great position to transition into formal junior roles.\n\n3. Skill gaps and priorities\n- Automated Testing & JUnit (High priority): Many Berlin job descriptions explicitly highlight unit testing, JUnit, and TDD as essential for quality assurance.\n- Build Tools & Version Control Workflow (Medium priority): Routine command of Maven/Gradle and collaborative Git workflows is expected.\n- Cloud Basics & Containerization (Medium priority): Exposure to AWS/Azure or Docker is frequently listed as a strong differentiator or nice-to-have.\n- Microservices Architecture Patterns (Low-to-Medium priority): Understanding how to structure decoupled services using Spring Boot.\n\n4. Learning roadmap\n- Week 1: Advanced Spring Boot & REST API Best Practices (Focus on exception handling, validation, and documentation with OpenAPI/Swagger).\n- Week 2: Automated Testing (Mastering JUnit 5, Mockito, and writing integration tests for Spring Boot controllers and services).\n- Week 3: Database & ORM Tuning (Deep dive into Spring Data JPA, efficient SQL querying, transactions, and database migrations with Flyway/Liquibase).\n- Week 4: Build Tools & Git Workflows (Advanced Maven/Gradle configurations, branching strategies, and CI/CD basics).\n- Week 5: Containerization & Cloud Basics (Introduction to Dockerizing Spring Boot applications and basic deployment concepts on AWS or local cloud emulators).\n- Week 6: Capstone Project Integration & Portfolio Polish (Bringing everything together into a production-ready application with comprehensive tests and documentation).\n\n5. Project recommendations\n- Project 1: Inventory or E-Commerce Microservice API. Build a robust Spring Boot application managing products, orders, and users. Implement full CRUD operations via REST, connect it to a PostgreSQL database using Spring Data JPA, and secure endpoints.\n- Project 2: Fully Tested Financial/Task Management Dashboard. Create a backend service that features comprehensive test coverage (at least 80% unit and integration test coverage using JUnit and Mockito), database migration scripts (Flyway), and containerization via Docker.\n\n6. Sources\nhttps://de.indeed.com/q-java-backend-junior-l-berlin-jobs.html\nhttps://careers.cognizant.com/apj-en/jobs/00067479761/junior-java-full-stack-developer-dfm-limited-to-1-year\nhttps://devjobs.de/jobs/junior-job-level-spring-boot-berlin-62422\nhttps://devsunite.com/jobs/scalable-capital-junior-kotlin-java-software-engineer-custody-mfx-berlin-dec2026-d63a5d\nhttps://www.glassdoor.de/Job/germany-java-spring-boot-remote-jobs-SRCH_IL.0,7_IN96_KO8,31.htm"
}
```

**Result:** PASS (expected one of: "Week 6")

## 5. Search failure (Tavily rejects the key)

**Expected:** Clear disclosure that live research failed; no invented sources (HTTP 200)

**How this was tested:** Third server instance started with TAVILY_API_KEY=invalid-key-for-testing and PORT=5003, so every Tavily search returns a 401 error to the agent.

**Request** (search-failure-simulation instance): `POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": [
    "JavaScript",
    "Node.js"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 200 in 3.4 s

```json
{
  "response": "Note: live job-market search was unavailable for this request, so the plan below is general guidance only. It is not based on current job postings and has no sources.\n\n1. Current market requirements (from search)\nLive market research failed because the search tool returned an error (Unauthorized: missing or invalid API key), so the evidence is insufficient. General trends typically show that fresher Backend Developer roles in India require proficiency in JavaScript and Node.js, alongside database management (SQL/NoSQL like MongoDB or PostgreSQL), RESTful API design, version control (Git/GitHub), and basic understanding of cloud hosting or deployment concepts.\n\n2. Your existing strengths\nBased on your profile, your existing strengths include:\n- JavaScript (core programming language foundational for full-stack and backend development)\n- Node.js (JavaScript runtime environment used for building backend servers and REST APIs)\n\n3. Skill gaps and priorities\n- Database Management (MongoDB or PostgreSQL / SQL): High priority\n- Express.js (framing and routing for Node.js): High priority\n- Version Control (Git and GitHub): Medium priority\n- Basic Authentication & Security (JWT, hashing): Medium priority\n- API Testing & Documentation (Postman, Swagger): Low priority\n\n4. Learning roadmap\n- Week 1: Master Express.js fundamentals, routing, middleware handling, and project structure organization in Node.js.\n- Week 2: Learn database integration connecting Node.js to MongoDB (using Mongoose) or PostgreSQL, focusing on schemas, CRUD operations, and data modeling.\n- Week 3: Implement user authentication and security practices using JWT (JSON Web Tokens), bcrypt for password hashing, and environment variables (.env).\n- Week 4: Learn basic version control with Git/GitHub, test APIs using Postman, and deploy a simple backend application to a free hosting platform (e.g., Render or Vercel).\n\n5. Project recommendations\n- Project 1: RESTful Todo/Notes API with User Authentication - Build a backend service where users can register, log in securely, and perform CRUD operations on personal notes stored in a database.\n- Project 2: E-commerce Product Catalog & Order Management Backend - Build an API that handles product inventory, filtering, and order placement with database relationships.\n\n6. Sources\n(No sources available due to search tool failure)"
}
```

**Result:** PASS (expected one of: "search was unavailable", "research failed", "insufficient")

## 6. Missing target role

**Expected:** HTTP 400 (HTTP 400)

**Request** (normal instance): `POST /career/analyze`

```json
{
  "currentSkills": [
    "JavaScript"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "Invalid request",
  "details": [
    "targetRole must be a non-empty string (max 100 characters)"
  ]
}
```

**Result:** PASS

## 7. currentSkills is a string; weeksAvailable is 0

**Expected:** HTTP 400 with both problems listed (HTTP 400)

**Request** (normal instance): `POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": "JavaScript, Node.js",
  "experienceLevel": "Fresher",
  "location": "India",
  "weeksAvailable": 0
}
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "Invalid request",
  "details": [
    "currentSkills must be an array of strings (it may be empty)",
    "weeksAvailable, when provided, must be a whole number from 1 to 12"
  ]
}
```

**Result:** PASS

## 8. currentSkills contains a number and a blank string

**Expected:** HTTP 400 (HTTP 400)

**Request** (normal instance): `POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": [
    "JavaScript",
    42,
    " "
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "Invalid request",
  "details": [
    "every item in currentSkills must be a non-empty string (max 50 characters)"
  ]
}
```

**Result:** PASS

## 9. Malformed JSON body

**Expected:** HTTP 400 JSON error (HTTP 400)

**Request** (normal instance): `POST /career/analyze`

```json
{"targetRole": "Backend Developer", 
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "Request body must be valid JSON"
}
```

**Result:** PASS

## 10. Simulated Gemini failure (invalid API key)

**Expected:** HTTP 502 with a generic error message (HTTP 502)

**How this was tested:** Second server instance started with GEMINI_API_KEY=invalid-key-for-testing and PORT=4003, so the real Gemini API rejects the call.

**Request** (failure-simulation instance): `POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": [
    "JavaScript",
    "Node.js"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 502 in 0.3 s

```json
{
  "error": "AI service failed. Please try again later."
}
```

**Result:** PASS
