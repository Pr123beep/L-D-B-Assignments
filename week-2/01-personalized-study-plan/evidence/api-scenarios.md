# API scenarios: real Gemini + MongoDB

Run on 2026-12-21T06:14:54.275Z against `http://localhost:8021/api` (model calls are real). 13/13 passed.

| # | Scenario | Expected | HTTP | Result |
| --- | --- | --- | --- | --- |
| 1 | Preview: React goal, deadline 4 days after today, 1.5 h/day | 200 with days 5, availableHours 7.5, goalVersion and a day-wise plan; no StudyPlan saved | 200 | PASS |
| 2 | Regenerate preview for the same goal | 200 with a new previewId; still no StudyPlan saved | 200 | PASS |
| 3 | Preview: deadline today | 200 with days 1 (one-day plan) | 200 | PASS |
| 4 | Preview: deadline already passed | 400, no model call | 400 | PASS |
| 5 | Preview: 45-day goal (over the 30-day limit) | 400, no model call | 400 | PASS |
| 6 | Preview: malformed goal id | 400 | 400 | PASS |
| 7 | Preview: unknown goal id | 404 | 404 | PASS |
| 8 | Confirm the approved preview | 201, saved plan with source ai and matching goalId | 201 | PASS |
| 9 | Confirm the same preview a second time | 409, no duplicate plan | 409 | PASS |
| 10 | Confirm with blank plan text | 400 | 400 | PASS |
| 11 | Edit the goal after the preview (hoursPerDay 1.5 -> 2) | 200, updatedAt changes | 200 | PASS |
| 12 | Confirm a preview made before the goal edit | 409, ask for a fresh preview; nothing saved | 409 | PASS |
| 13 | Provider failure (server started with an invalid GEMINI_MODEL) | 502, nothing saved | 502 | PASS |

### 1. Preview: React goal, deadline 4 days after today, 1.5 h/day

**Expected:** 200 with days 5, availableHours 7.5, goalVersion and a day-wise plan; no StudyPlan saved  
**Result:** HTTP 200 in 1987 ms: PASS  
**Note:** StudyPlan count before 0, after 0.

Request:
```http
POST /api/plans/preview

{
  "goalId": "6b28c34d80b0bd769f319e26"
}
```
Response:
```json
{
  "goalId": "6b28c34d80b0bd769f319e26",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "2026-12-21T06:14:36.618Z",
  "previewId": "d97f0e14-15fd-4af9-aa28-405f1f084896",
  "generatedPlan": "Day 1 (2026-12-21) - Introduction to React Hooks - 90 min\n- 30 min: Learn the fundamentals of function components and the useState hook for managing local state.\n- 50 min: Practice building a simple counter and a text input form using useState.\n- 10 min: Review the rules of hooks and verify state updates.\n\nDay 2 (2026-12-22) - Side Effects with useEffect - 90 min\n- 30 min: Learn how to handle side effects, data fetching, and dependency arrays using useEffect.\n- 50 min: Practice fetching dummy data from an API and displaying it in a list.\n- 10 min: Briefly review useState concepts and self-check useEffect cleanup basics.\n\nDay 3 (2026-12-23) - Client-side Routing with React Router - 90 min\n- 30 min: Learn the basics of setting up routes, navigation links, and dynamic route parameters.\n- 50 min: Practice creating a multi-page application with a home page, about page, and detail view.\n- 10 min: Review how component state interacts with page navigation.\n\nDay 4 (2026-12-24) - Introduction to State Management with Redux - 90 min\n- 30 min: Learn core Redux concepts including the store, actions, reducers, and the useDispatch and useSelector hooks.\n- 50 min: Practice connecting a React component to a Redux store to manage a simple shopping cart state.\n- 10 min: Review the Redux data flow and practice explaining it out loud.\n\nDay 5 (2026-12-25) - Comprehensive Revision and Self-Assessment - 90 min\n- 20 min: Review all topics covered across previous days, including hooks, routing, and basic Redux.\n- 50 min: Practice building a mini-project combining a custom hook, a routed page, and Redux state.\n- 20 min: Complete a final self-assessment quiz on React fundamentals and wrap up any remaining questions.\n\nTotal planned time: 7.5 of 7.5 hours available.",
  "checks": {
    "highestDay": 5,
    "plannedMinutes": 450,
    "budgetMinutes": 450,
    "minutesPerDay": 90,
    "warnings": []
  }
}
```

### 2. Regenerate preview for the same goal

**Expected:** 200 with a new previewId; still no StudyPlan saved  
**Result:** HTTP 200 in 2205 ms: PASS  
**Note:** StudyPlan count still 0.

Request:
```http
POST /api/plans/preview

{
  "goalId": "6b28c34d80b0bd769f319e26"
}
```
Response:
```json
{
  "goalId": "6b28c34d80b0bd769f319e26",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "2026-12-21T06:14:36.618Z",
  "previewId": "f2ed3ceb-4f40-4e69-afad-be01b2f2bfb8",
  "generatedPlan": "Day 1 (2026-12-21) - Introduction to React Hooks - 90 min\n- 30 min: Learn the fundamentals of React function components and the useState hook for managing local state.\n- 50 min: Practice building a simple counter and a text input form using useState.\n- 10 min: Review state concepts and check understanding with a quick self-quiz.\n\nDay 2 (2026-12-22) - Side Effects with useEffect - 90 min\n- 30 min: Study the useEffect hook, dependency arrays, and handling side effects like fetching data.\n- 50 min: Build a component that fetches and displays data from a public API using useEffect.\n- 10 min: Revie… [1686 chars total]",
  "checks": {
    "highestDay": 5,
    "plannedMinutes": 450,
    "budgetMinutes": 450,
    "minutesPerDay": 90,
    "warnings": []
  }
}
```

### 3. Preview: deadline today

**Expected:** 200 with days 1 (one-day plan)  
**Result:** HTTP 200 in 1112 ms: PASS

Request:
```http
POST /api/plans/preview

{
  "goalId": "6b28c34d80b0bd769f319e28"
}
```
Response:
```json
{
  "goalId": "6b28c34d80b0bd769f319e28",
  "days": 1,
  "availableHours": 1,
  "goalVersion": "2026-12-21T06:14:36.640Z",
  "previewId": "f0aa332f-e991-4690-918d-6ba10550db0f",
  "generatedPlan": "Day 1 (2026-12-21) - Core Git Branching and Merging - 60 min\n- 20 min: Learn the fundamentals of Git branches, why we use them, and how to create and switch between branches.\n- 25 min: Practice hands-on exercises by creating a new branch, making commits, and merging it back into the main branch, including handling a basic merge.\n- 15 min: Review today's commands and run a quick self-assessment by explaining the branching workflow out loud.\n\nTotal planned time: 1 of 1 hours available.",
  "checks": {
    "highestDay": 1,
    "plannedMinutes": 60,
    "budgetMinutes": 60,
    "minutesPerDay": 60,
    "warnings": []
  }
}
```

### 4. Preview: deadline already passed

**Expected:** 400, no model call  
**Result:** HTTP 400 in 8 ms: PASS  
**Note:** Server log shows no [llm] line for this request.

Request:
```http
POST /api/plans/preview

{
  "goalId": "6b28c34d80b0bd769f319e2a"
}
```
Response:
```json
{
  "error": "The goal deadline has already passed. Update the deadline first."
}
```

### 5. Preview: 45-day goal (over the 30-day limit)

**Expected:** 400, no model call  
**Result:** HTTP 400 in 8 ms: PASS

Request:
```http
POST /api/plans/preview

{
  "goalId": "6b28c34d80b0bd769f319e2c"
}
```
Response:
```json
{
  "error": "AI plans support at most 30 days; this goal needs 45."
}
```

### 6. Preview: malformed goal id

**Expected:** 400  
**Result:** HTTP 400 in 5 ms: PASS

Request:
```http
POST /api/plans/preview

{
  "goalId": "not-an-id"
}
```
Response:
```json
{
  "error": "goalId must be a valid MongoDB id"
}
```

### 7. Preview: unknown goal id

**Expected:** 404  
**Result:** HTTP 404 in 6 ms: PASS

Request:
```http
POST /api/plans/preview

{
  "goalId": "64b000000000000000000000"
}
```
Response:
```json
{
  "error": "Study goal not found"
}
```

### 8. Confirm the approved preview

**Expected:** 201, saved plan with source ai and matching goalId  
**Result:** HTTP 201 in 25 ms: PASS  
**Note:** StudyPlan count now 1 (was 0).

Request:
```http
POST /api/plans/confirm

{
  "goalId": "6b28c34d80b0bd769f319e26",
  "goalVersion": "2026-12-21T06:14:36.618Z",
  "generatedPlan": "Day 1 (2026-12-21) - Introduction to React Hooks - 90 min\n- 30 min: Learn the fundamentals of function components and the useState hook for managing local state.\n- 50 min: Practice building a simple counter and a text input form using useState.\n- 10 min: Review the rules of hooks and verify state updates.\n\nDay 2 (2026-12-22) - Side Effects with useEffect - 90 min\n- 30 min: Learn how to handle side effects, data fetching, and dependency arrays using useEffect.\n- 50 min: Practice fetching dummy data from an API and displaying it in a list.\n- 10 min: Briefly review useState concepts and self-check useEffect cleanup basics.\n\nDay 3 (2026-12-23) - Client-side Routing with React Router - 90 min\n- 30 min: Learn the basics of setting up routes, navigation links, and dynamic route parameters.\n- 50 min: Practice creating a multi-page application with a home page, about page, and detail view.\n- 10 min: Review how component state interacts with page navigation.\n\nDay 4 (2026-12-24) - Introduction to State Management with Redux - 90 min\n- 30 min: Learn core Redux concepts including the store, actions, reducers, and the useDispatch and useSelector hooks.\n- 50 min: Practice connecting a React component to a Redux store to manage a simple shopping cart state.\n- 10 min: Review the Redux data flow and practice explaining it out loud.\n\nDay 5 (2026-12-25) - Comprehensive Revision and Self-Assessment - 90 min\n- 20 min: Review all topics covered across previous days, including hooks, routing, and basic Redux.\n- 50 min: Practice building a mini-project combining a custom hook, a routed page, and Redux state.\n- 20 min: Complete a final self-assessment quiz on React fundamentals and wrap up any remaining questions.\n\nTotal planned time: 7.5 of 7.5 hours available.",
  "previewId": "d97f0e14-15fd-4af9-aa28-405f1f084896"
}
```
Response:
```json
{
  "goalId": "6b28c34d80b0bd769f319e26",
  "title": "AI Study Plan: React",
  "generatedPlan": "Day 1 (2026-12-21) - Introduction to React Hooks - 90 min\n- 30 min: Learn the fundamentals of function components and the useState hook for managing local state.\n- 50 min: Practice building a simple counter and a text input form using useState.\n- 10 min: Review the rules of hooks and verify state updates.\n\nDay 2 (2026-12-22) - Side Effects with useEffect - 90 min\n- 30 min: Learn how to handle side effects, data fetching, and dependency arrays using useEffect.\n- 50 min: Practice fetching dummy data from an API and displaying it in a list.\n- 10 min: Briefly review useState concepts and self-chec… [1766 chars total]",
  "source": "ai",
  "goalVersion": "2026-12-21T06:14:36.618Z",
  "previewId": "d97f0e14-15fd-4af9-aa28-405f1f084896",
  "_id": "6b28c3dd88c139dc8769bf77",
  "tasks": [],
  "createdAt": "2026-12-21T06:14:53.672Z",
  "updatedAt": "2026-12-21T06:14:53.672Z",
  "__v": 0
}
```

### 9. Confirm the same preview a second time

**Expected:** 409, no duplicate plan  
**Result:** HTTP 409 in 9 ms: PASS

Request:
```http
POST /api/plans/confirm

{
  "goalId": "6b28c34d80b0bd769f319e26",
  "goalVersion": "2026-12-21T06:14:36.618Z",
  "generatedPlan": "Day 1 (2026-12-21) - Introduction to React Hooks - 90 min\n- 30 min: Learn the fundamentals of function components and the useState hook for managing local state.\n- 50 min: Practice building a simple counter and a text input form using useState.\n- 10 min: Review the rules of hooks and verify state updates.\n\nDay 2 (2026-12-22) - Side Effects with useEffect - 90 min\n- 30 min: Learn how to handle side effects, data fetching, and dependency arrays using useEffect.\n- 50 min: Practice fetching dummy data from an API and displaying it in a list.\n- 10 min: Briefly review useState concepts and self-check useEffect cleanup basics.\n\nDay 3 (2026-12-23) - Client-side Routing with React Router - 90 min\n- 30 min: Learn the basics of setting up routes, navigation links, and dynamic route parameters.\n- 50 min: Practice creating a multi-page application with a home page, about page, and detail view.\n- 10 min: Review how component state interacts with page navigation.\n\nDay 4 (2026-12-24) - Introduction to State Management with Redux - 90 min\n- 30 min: Learn core Redux concepts including the store, actions, reducers, and the useDispatch and useSelector hooks.\n- 50 min: Practice connecting a React component to a Redux store to manage a simple shopping cart state.\n- 10 min: Review the Redux data flow and practice explaining it out loud.\n\nDay 5 (2026-12-25) - Comprehensive Revision and Self-Assessment - 90 min\n- 20 min: Review all topics covered across previous days, including hooks, routing, and basic Redux.\n- 50 min: Practice building a mini-project combining a custom hook, a routed page, and Redux state.\n- 20 min: Complete a final self-assessment quiz on React fundamentals and wrap up any remaining questions.\n\nTotal planned time: 7.5 of 7.5 hours available.",
  "previewId": "d97f0e14-15fd-4af9-aa28-405f1f084896"
}
```
Response:
```json
{
  "error": "This preview has already been saved"
}
```

### 10. Confirm with blank plan text

**Expected:** 400  
**Result:** HTTP 400 in 3 ms: PASS

Request:
```http
POST /api/plans/confirm

{
  "goalId": "6b28c34d80b0bd769f319e26",
  "goalVersion": "2026-12-21T06:14:36.618Z",
  "generatedPlan": "   "
}
```
Response:
```json
{
  "error": "The plan text cannot be blank"
}
```

### 11. Edit the goal after the preview (hoursPerDay 1.5 -> 2)

**Expected:** 200, updatedAt changes  
**Result:** HTTP 200 in 10 ms: PASS

Request:
```http
PATCH /api/goals/6b28c34d80b0bd769f319e26

{
  "hoursPerDay": 2
}
```
Response:
```json
{
  "_id": "6b28c34d80b0bd769f319e26",
  "subject": "React",
  "__v": 0,
  "createdAt": "2026-12-21T06:12:29.154Z",
  "deadline": "2026-12-25T00:00:00.000Z",
  "hoursPerDay": 2,
  "proficiency": "Beginner",
  "status": "active",
  "topics": [
    "Hooks",
    "Routing",
    "Redux"
  ],
  "updatedAt": "2026-12-21T06:14:53.738Z"
}
```

### 12. Confirm a preview made before the goal edit

**Expected:** 409, ask for a fresh preview; nothing saved  
**Result:** HTTP 409 in 5 ms: PASS

Request:
```http
POST /api/plans/confirm

{
  "goalId": "6b28c34d80b0bd769f319e26",
  "goalVersion": "2026-12-21T06:14:36.618Z",
  "generatedPlan": "Day 1 (2026-12-21) - Introduction to React Hooks - 90 min\n- 30 min: Learn the fundamentals of React function components and the useState hook for managing local state.\n- 50 min: Practice building a simple counter and a text input form using useState.\n- 10 min: Review state concepts and check understanding with a quick self-quiz.\n\nDay 2 (2026-12-22) - Side Effects with useEffect - 90 min\n- 30 min: Study the useEffect hook, dependency arrays, and handling side effects like fetching data.\n- 50 min: Build a component that fetches and displays data from a public API using useEffect.\n- 10 min: Review useState from Day 1 and connect it with useEffect usage patterns.\n\nDay 3 (2026-12-23) - Client-Side Routing - 90 min\n- 30 min: Learn the basics of React Router, setting up BrowserRouter, Routes, and Route components.\n- 50 min: Practice creating a multi-page navigation setup with Links and dynamic route parameters.\n- 10 min: Briefly review how hooks work within routed components.\n\nDay 4 (2026-12-24) - Introduction to Redux - 90 min\n- 30 min: Understand global state management, Redux Toolkit core concepts, store configuration, and slices.\n- 50 min: Practice setting up a Redux store, writing a simple slice, and dispatching actions from components.\n- 10 min: Review local state versus global state differences.\n\nDay 5 (2026-12-25) - Comprehensive Revision and Self-Assessment - 90 min\n- 30 min: Review all previous topics including Hooks, Routing, and Redux data flow.\n- 50 min: Complete a small integrated practice project combining hooks, routing, and Redux state.\n- 10 min: Perform a final self-assessment on React fundamentals.\n\nTotal planned time: 7.5 of 7.5 hours available.",
  "previewId": "f2ed3ceb-4f40-4e69-afad-be01b2f2bfb8"
}
```
Response:
```json
{
  "error": "This goal was changed after the preview. Generate a new preview before saving.",
  "currentVersion": "2026-12-21T06:14:53.738Z"
}
```

### 13. Provider failure (server started with an invalid GEMINI_MODEL)

**Expected:** 502, nothing saved  
**Result:** HTTP 502 in 490 ms: PASS

Request:
```http
POST /api/plans/preview

{
  "goalId": "6b28c34d80b0bd769f319e26"
}
```
Response:
```json
{
  "error": "The AI provider request failed. Please try again."
}
```
