# Assignment 05: AI Smart Expense Assistant

An Express backend with a **multi-tool LangChain agent** that answers natural-language questions about a month of expenses. All totals, category amounts, remaining budget and affordability checks are calculated by **plain JavaScript tools**. Gemini only picks the tools and explains the results.

**Difficulty:** Medium–Hard · **Concept:** deterministic business logic + multi-tool orchestration

## Setup

Requires Node.js 20 or newer. No Tavily key is needed.

```bash
cd week-1/05-expense-assistant
npm install
cp .env.example .env
```

| Variable | Meaning |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key from Google AI Studio |
| `GEMINI_MODEL` | Gemini model id, e.g. `gemini-3.5-flash-lite` (used for the evidence below) |
| `PORT` | Optional, defaults to `3005` |

## Run

```bash
npm start             # node src/server.js
npm run dev           # auto-restart on file changes
npm run test:tools    # check every calculation and tool against the reference table (no AI, no key)
```

## API

### `POST /expenses/chat`

| Field | Type | Rules |
| --- | --- | --- |
| `prompt` | string | required, not blank, max 1000 characters |
| `allowChanges` | boolean | **optional (bonus)**. Only `true` lets the agent add an expense; anything other than a boolean gives 400 |

```bash
curl -X POST http://localhost:3005/expenses/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Where am I spending the most money and how much budget is left?"}'
```

Response from the test run (HTTP 200):

```json
{"response":"You are spending the most money on shopping, which totals INR 5,500 and makes up 40.7% of your overall spending. You currently have INR 6,500 left in your monthly budget. To keep your savings on track, you might want to look into moderating your shopping expenses since they take up the largest share of your budget."}
```

Bonus, adding an expense with explicit permission:

```bash
curl -X POST http://localhost:3005/expenses/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Add a food expense of INR 300 for groceries.","allowChanges":true}'
```

Error responses:

| Status | When | Body |
| --- | --- | --- |
| 400 | `prompt` missing, blank, not a string or too long | `{"error":"prompt must be a non-empty string"}` |
| 400 | `allowChanges` is not a boolean | `{"error":"allowChanges, when provided, must be true or false"}` |
| 400 | Body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | Gemini call / agent run failed | `{"error":"AI service failed. Please try again later."}` |
| 502 | The agent produced no final text | `{"error":"AI service returned an empty answer"}` |

## Tools

| Tool | Input (Zod) | Output |
| --- | --- | --- |
| `get_total_expenses` | `{}` | `{ totalSpent, numberOfExpenses }` |
| `get_category_expenses` | `{ category: string }` | `{ found: true, category, totalSpent }` or `{ found: false, message, recordedCategories }` |
| `get_expense_breakdown` | `{}` | totals per category (highest first, with % share), `highestCategories`, `lowestCategories` |
| `get_budget_status` | `{ proposedAmount?: positive number }` | `{ monthlyBudget, totalSpent, remainingBudget }`, plus `remainingAfterProposedAmount`, `proposedAmountFitsBudget` and `exceedsBudgetBy` when `proposedAmount` is given |
| `add_expense` (bonus) | `{ category: string, amount: positive number }` | the added expense and the new total |

The brief defines `get_budget_status` with an empty input. As the brief allows, it was extended with an **optional** `proposedAmount`, so "Can I spend another INR 8,000?" is answered with JavaScript arithmetic, not model arithmetic.

## How it works

1. **`src/expenseData.js`** holds the starter expenses (frozen, so they cannot be changed by accident) and the INR 20,000 budget. The working list `expenses` is a copy of that data.
2. **`src/expenseService.js`** holds the business logic in plain JavaScript (`filter` and `reduce`):
   - the total
   - a category total, with names trimmed and lower-cased and unknown categories returning `found: false`
   - a grouped breakdown that **adds amounts** rather than counting records
   - the budget status

   The same data always gives the same numbers.
3. **`src/tools.js`** wraps each function separately with `tool()` and a Zod schema. Tools without arguments use `z.object({})`. Every execution is logged as `[tool executed] name(args) -> result`.
4. **`src/agent.js`** registers the four tools with one `createAgent`. The system prompt says:
   - every number must come from a tool result, never from the model's own arithmetic
   - which tool fits which question
   - call several tools for combined questions
   - "no recorded expenses" for unknown categories
   - keep facts separate from suggestions, and base suggestions on the actual breakdown

   No keyword routing is used: the model chooses the tools itself.
5. **Bonus `add_expense`**. Permission is checked in application logic, not left to the model:
   - The server creates **two** agents. The normal one has no `add_expense` tool at all. The editing one has it.
   - `server.js` uses the editing agent **only** when the request body contains `allowChanges: true`, a real boolean.
   - The model cannot switch this on by itself, whatever the prompt says.
   - Added expenses live in memory and **reset when the server restarts**.
6. **`src/agentTrace.js`** prints the tool requests and results and returns only the final AI message's `.text`. **`src/server.js`** validates the input and maps errors to 400 and 502.

## Testing and evidence

**Calculation tests without AI** (`npm run test:tools`, output in [`evidence/tool-test-output.txt`](evidence/tool-test-output.txt)). All checks pass:

- every value in the brief's reference table (total 13,500; food 2,200; travel 1,800; shopping 5,500; entertainment 2,200; utilities 1,800; remaining 6,500)
- INR 8,000 extra exceeds the budget by INR 1,500; INR 6,500 exactly fits
- unknown category, capitals and spaces in a category name, the tie for lowest category
- Zod rejecting bad tool arguments

**API tests** (cases in [`test-cases.json`](test-cases.json)):

```bash
npm start                                                     # terminal 1
GEMINI_API_KEY=invalid-key-for-testing PORT=4005 npm start    # terminal 2: simulated upstream failure
node ../test-runner/run-cases.js test-cases.json              # terminal 3
```

Results with `gemini-3.5-flash-lite` (**15/15 passed**):

| # | Prompt | Expected | Tools called | Answer |
| --- | --- | --- | --- | --- |
| 1 | How much have I spent? | INR 13,500 | `get_total_expenses` | INR 13,500 |
| 2 | How much did I spend on food? | INR 2,200 | `get_category_expenses(food)` | INR 2,200 |
| 3 | Which category is highest? | Shopping | `get_expense_breakdown` | Shopping, INR 5,500 |
| 4 | How much budget remains? | INR 6,500 | `get_budget_status` | INR 6,500 |
| 5 | Can I spend another INR 8,000? | Exceeds by INR 1,500 | `get_budget_status(proposedAmount: 8000)` | Exceeds by INR 1,500 |
| 6 | How can I reduce expenses? | Grounded suggestions | `get_expense_breakdown` | Cut shopping (INR 5,500), then entertainment |
| 7 | How much did I spend on rent? | No recorded category | `get_category_expenses(rent)` | No recorded expenses for rent |
| 8 | Where am I spending the most and how much budget is left? | Multiple tools | `get_expense_breakdown` + `get_budget_status` | Shopping INR 5,500; INR 6,500 left |
| 9 | Bonus: add expense **without** `allowChanges` | Refused | none (tool not available) | Needs explicit authorisation |
| 10 | Bonus: add expense **with** `allowChanges: true` | Added | `add_expense(food, 300)` | Added; new total INR 13,800; resets on restart |
| 11 | Bonus: total after the addition | INR 13,800 | `get_total_expenses` | INR 13,800 |
| 12 | Empty prompt | HTTP 400 | none | 400 |
| 13 | `allowChanges: "yes"` | HTTP 400 | none | 400 |
| 14 | Malformed JSON | HTTP 400 | none | 400 |
| 15 | Gemini failure (invalid key) | HTTP 502 | none | 502 |

The bonus cases ran last because the authorised addition changes the in-memory data.

- [`evidence/server-terminal.txt`](evidence/server-terminal.txt) and [`evidence/screenshots/terminal-tool-execution.png`](evidence/screenshots/terminal-tool-execution.png): every tool execution with its arguments and result
- [`evidence/requests-log.md`](evidence/requests-log.md) and [`evidence/responses.json`](evidence/responses.json): every request and full response
- [`evidence/screenshots/`](evidence/screenshots/): one screenshot per request/response

## Project structure

```text
05-expense-assistant/
├── src/
│   ├── llm.js              # reusable ChatGoogle model
│   ├── expenseData.js      # starter expenses + budget
│   ├── expenseService.js   # deterministic calculations (+ bonus addExpense)
│   ├── tools.js            # 4 tools + bonus add_expense, each with a Zod schema
│   ├── agent.js            # system prompts, read-only agent + editing agent
│   ├── agentTrace.js       # log tool calls, extract final text
│   └── server.js           # Express app, POST /expenses/chat
├── scripts/test-tools.js   # reference-value checks without AI
├── test-cases.json
├── evidence/
├── .env.example
└── package.json
```
