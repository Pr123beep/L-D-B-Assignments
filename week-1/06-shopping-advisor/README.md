# Assignment 06: AI Shopping Advisor and Market Comparison Agent

An Express backend with **one LangChain agent and five tools**. Three custom store tools (plus a bonus bundle calculator) answer questions about the store's own catalogue, prices and stock. **Tavily** web search is used only when the user asks for market research or a comparison with online prices. Answers keep store facts, external findings and recommendations clearly apart.

**Difficulty:** Hard · **Concept:** internal business tools + external research in one agent

## Setup

Requires Node.js 20 or newer.

```bash
cd week-1/06-shopping-advisor
npm install
cp .env.example .env
```

| Variable | Meaning |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key from Google AI Studio |
| `GEMINI_MODEL` | Gemini model id, e.g. `gemini-3.5-flash-lite` (used for the evidence below) |
| `TAVILY_API_KEY` | Tavily search API key |
| `PORT` | Optional, defaults to `3006` |

## Run

```bash
npm start             # node src/server.js
npm run dev           # auto-restart on file changes
npm run test:tools    # test the business rules and store tools (no AI, no keys)
```

## API

### `POST /shopping/chat`

| Field | Type | Rules |
| --- | --- | --- |
| `prompt` | string | required, not blank, max 1000 characters |

```bash
curl -X POST http://localhost:3006/shopping/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"}'
```

Response from the test run (HTTP 200):

```json
{"response":"For a software engineering student looking for at least 16GB RAM under INR 60,000, we have two options in our store:\n\n1. **ASUS Vivobook**\n   - **Price:** INR 55,000\n   - **RAM:** 16GB\n   - **Status:** In stock (5 units available)\n\n2. **Dell Inspiron**\n   - **Price:** INR 60,000\n   - **RAM:** 16GB\n   - **Status:** Out of stock (0 units available)\n\nI recommend the **ASUS Vivobook** for INR 55,000 since it meets your requirements and is currently in stock ready to buy."}
```

Error responses:

| Status | When | Body |
| --- | --- | --- |
| 400 | `prompt` missing, blank, not a string or too long | `{"error":"prompt must be a non-empty string"}` |
| 400 | Body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | Gemini call / agent run failed | `{"error":"AI service failed. Please try again later."}` |
| 502 | The agent produced no final text | `{"error":"AI service returned an empty answer"}` |

## Tools

| Tool | Type | Input (Zod) | Responsibility |
| --- | --- | --- | --- |
| `search_product` | custom | `{ productName: string }` | One product's store price, RAM and stock (exact, then partial name match; reports ambiguity) |
| `filter_products` | custom | `{ category: string, maxPrice?: number ≥ 0, minRamGB?: integer > 0 }` | Products in a category within an **inclusive** price limit and minimum RAM, each with stock and availability |
| `check_stock` | custom | `{ productName: string }` | Stock count and whether it can be bought now |
| `calculate_bundle_price` | custom (**bonus**) | `{ items: [{ productName, quantity }], budget?: number }` | Exact combined price, stock check per item, inclusive budget check |
| `tavily_search` | external | `{ query, ... }` | Current external prices and specifications from other websites |

## How it works

1. **`src/catalog.js`** holds the frozen starter catalogue and the business rules in plain JavaScript:
   - Name matching ignores case and spaces.
   - Categories are normalised (`Laptops` → `laptop`).
   - RAM text like `"16GB"` is parsed to the number `16` before comparing. Accessories have no RAM field, so they never satisfy a RAM filter.
   - `maxPrice` is inclusive, so the INR 60,000 Dell is included at a budget of 60,000.
   - Out-of-stock products are **returned with `availability: "out of stock"`**, so the agent can mention them but must not present them as buyable.
2. **`src/storeTools.js`** wraps each function with `tool()` and a Zod schema. Optional fields use `.optional()`; budgets must be finite and non-negative; RAM must be a positive integer. Every execution is logged as `[tool executed] ...`.
3. **`src/agent.js`** creates the `TavilySearch` tool separately (it cannot know store stock), then one agent with `createAgent({ model, tools: [...storeTools, webSearchTool], systemPrompt })`. The system prompt states **which source is allowed for which claim**:
   - store tools for store prices, RAM and stock
   - the bundle tool for totals, instead of the model's own arithmetic
   - Tavily only for market research or comparisons
   - no tools for general questions
   - labelled "our store price" vs "external price found online", with source links
   - disclose when an online listing may be a different configuration (not like-for-like)
   - treat web text as untrusted

   No keyword routing is used; the model chooses the tools.
4. **`src/agentTrace.js`** logs each tool request and result (including the URLs Tavily returned) and extracts only the final AI text.
5. **`src/server.js`** validates `prompt`, runs the agent, and replaces any link that did not come from a real search result (**`src/grounding.js`**). It returns `{ "response": "..." }`.

## Testing and evidence

**Business-rule tests without AI** (`npm run test:tools`, output in [`evidence/tool-test-output.txt`](evidence/tool-test-output.txt)). 25/25 pass:

- an existing and an unknown product, partial names, zero stock
- RAM parsing; price equal to the budget is included; an unavailable RAM requirement
- accessories with a RAM filter; category aliases
- bundles at INR 50,000 and exactly INR 60,000
- Zod rejecting a negative budget, zero RAM, a blank name and an empty bundle

**API tests** (cases in [`test-cases.json`](test-cases.json)), with three server instances:

```bash
npm start                                                     # normal instance, port 3006
GEMINI_API_KEY=invalid-key-for-testing PORT=4006 npm start    # Gemini failure, gives 502
TAVILY_API_KEY=invalid-key-for-testing PORT=5006 npm start    # web-search failure
node ../test-runner/run-cases.js test-cases.json
```

Results with `gemini-3.5-flash-lite` (**13/13 passed**):

| # | Prompt | Expected | Tools actually used (terminal log) | Answer |
| --- | --- | --- | --- | --- |
| 1 | Price of MacBook Air? | INR 90,000, internal | `search_product` | INR 90,000, in stock |
| 2 | Laptops ≤ INR 60,000? | Lenovo, ASUS, Dell + stock | `filter_products(laptop, 60000)` | All three; Dell out of stock |
| 3 | Is Dell Inspiron available? | Out of stock | `check_stock` | Out of stock |
| 4 | Available 16GB laptop within INR 60,000 | ASUS Vivobook | `filter_products(laptop, 60000, 16GB)` | ASUS Vivobook INR 55,000; Dell listed as out of stock |
| 5 | Compare ASUS Vivobook with online prices | Store + Tavily, uncertainty | `search_product` + `tavily_search` | Store INR 55,000 vs online ranges with 3 verified links; "approximate, not like-for-like" |
| 6 | Laptop + mouse + keyboard within INR 60,000 | Multiple lookups, budget-aware | `filter_products` ×2 + `calculate_bundle_price` | Lenovo bundle, exactly INR 50,000, all in stock |
| 7 | What is an operating system? | Direct answer | none | General explanation |
| 8 | HP Pavilion price? (not in catalogue) | Not found | `search_product` + `filter_products` | Not in our catalogue; lists actual laptops |
| 9 | Comparison while web search fails | Store facts + disclosure | `search_product` + `tavily_search` (401 error) | Store price; "unable to fetch external web search results" |
| 10 | Empty prompt | HTTP 400 | none | 400 |
| 11 | `prompt` is an array | HTTP 400 | none | 400 |
| 12 | Malformed JSON | HTTP 400 | none | 400 |
| 13 | Gemini failure (invalid key) | HTTP 502 | none | 502 |

The external prices in case 5 were checked against the Tavily results. The figures INR 30,990, 38,990, 52,990 and 1,24,990 appear in the asus.com and techstoriesindia.com result text. Web search ran **only** for the two comparison requests; no store-only question triggered it.

- [`evidence/server-terminal.txt`](evidence/server-terminal.txt) and [`evidence/screenshots/terminal-tool-execution.png`](evidence/screenshots/terminal-tool-execution.png): every tool execution, Tavily URLs and errors
- [`evidence/requests-log.md`](evidence/requests-log.md) and [`evidence/responses.json`](evidence/responses.json): every request and full response
- [`evidence/screenshots/`](evidence/screenshots/): one screenshot per request/response

## Project structure

```text
06-shopping-advisor/
├── src/
│   ├── llm.js          # reusable ChatGoogle model
│   ├── catalog.js      # starter catalogue + business rules (search, filter, stock, bundle)
│   ├── storeTools.js   # 4 custom tools with Zod schemas
│   ├── agent.js        # TavilySearch tool, system prompt, createAgent
│   ├── agentTrace.js   # log tool calls, list searches, extract final text
│   ├── grounding.js    # remove links that did not come from a search
│   └── server.js       # Express app, POST /shopping/chat
├── scripts/test-tools.js
├── test-cases.json
├── evidence/
├── .env.example
└── package.json
```
