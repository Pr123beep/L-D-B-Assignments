# Assignment 05: AI Smart Expense Assistant: request/response log

- Endpoint: `POST /expenses/chat`
- Model: `gemini-3.5-flash-lite`
- Last run: 2026-12-21T06:34:34.170Z
- Result: **15/15 passed** (status code + keyword checks; wording reviewed manually)

| # | Case | Expected | HTTP | Time | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | How much have I spent? | INR 13,500 | 200 | 1.9 s | PASS |
| 2 | How much did I spend on food? | INR 2,200 | 200 | 1.7 s | PASS |
| 3 | Which category is highest? | Shopping (INR 5,500) | 200 | 1.7 s | PASS |
| 4 | How much budget remains? | INR 6,500 | 200 | 2.1 s | PASS |
| 5 | Can I spend another INR 8,000? | No: exceeds the budget by INR 1,500 | 200 | 2.6 s | PASS |
| 6 | How can I reduce expenses? | Suggestions grounded in the breakdown (shopping is the largest) | 200 | 1.9 s | PASS |
| 7 | How much did I spend on rent? | No recorded expenses in that category | 200 | 1.7 s | PASS |
| 8 | Combined: highest category and budget left (brief example) | Shopping INR 5,500 and INR 6,500 left (several tool calls) | 200 | 1.8 s | PASS |
| 9 | Bonus: ask to add an expense WITHOUT allowChanges | Refuses; add_expense is not available to the agent, data unchanged | 200 | 1.1 s | PASS |
| 10 | Bonus: add an expense WITH allowChanges: true | Adds INR 300 to food; new total INR 13,800; mentions reset on restart | 200 | 1.7 s | PASS |
| 11 | Bonus: total after the authorised addition | INR 13,800 (in-memory change is visible until restart) | 200 | 1.6 s | PASS |
| 12 | Empty prompt | HTTP 400 | 400 | 0.0 s | PASS |
| 13 | allowChanges is the string "yes" | HTTP 400 (only a real boolean true authorises changes) | 400 | 0.0 s | PASS |
| 14 | Malformed JSON body | HTTP 400 JSON error | 400 | 0.0 s | PASS |
| 15 | Simulated Gemini failure (invalid API key) | HTTP 502 with a generic error message | 502 | 0.3 s | PASS |

## 1. How much have I spent?

**Expected:** INR 13,500 (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "How much have I spent?"
}
```

**Response:** HTTP 200 in 1.9 s

```json
{
  "response": "You have spent a total of INR 13,500 this month across 10 expenses."
}
```

**Result:** PASS (must mention all of: "13,500")

## 2. How much did I spend on food?

**Expected:** INR 2,200 (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "How much did I spend on food?"
}
```

**Response:** HTTP 200 in 1.7 s

```json
{
  "response": "You spent INR 2,200 on food this month across 3 expenses."
}
```

**Result:** PASS (must mention all of: "2,200")

## 3. Which category is highest?

**Expected:** Shopping (INR 5,500) (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "Which category is highest?"
}
```

**Response:** HTTP 200 in 1.7 s

```json
{
  "response": "The highest spending category this month is shopping, with a total of INR 5,500, which accounts for 40.7% of your total expenses."
}
```

**Result:** PASS (must mention all of: "shopping", "5,500")

## 4. How much budget remains?

**Expected:** INR 6,500 (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "How much budget remains?"
}
```

**Response:** HTTP 200 in 2.1 s

```json
{
  "response": "Your remaining budget is INR 6,500 out of your monthly budget of INR 20,000, with a total of INR 13,500 spent so far."
}
```

**Result:** PASS (must mention all of: "6,500")

## 5. Can I spend another INR 8,000?

**Expected:** No: exceeds the budget by INR 1,500 (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "Can I spend another INR 8,000?"
}
```

**Response:** HTTP 200 in 2.6 s

```json
{
  "response": "Spending an additional INR 8,000 would not fit within your monthly budget of INR 20,000. Your total spent so far is INR 13,500, leaving a remaining balance of INR 6,500. This proposed purchase would exceed your budget by INR 1,500, leaving you with a negative balance of INR -1,500."
}
```

**Result:** PASS (must mention all of: "1,500")

## 6. How can I reduce expenses?

**Expected:** Suggestions grounded in the breakdown (shopping is the largest) (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "How can I reduce expenses?"
}
```

**Response:** HTTP 200 in 1.9 s

```json
{
  "response": "To reduce your expenses, consider focusing on your highest category, shopping, which accounts for INR 5,500 and 40.7% of your total spending of INR 13,500. Cutting back on non-essential purchases in shopping and other discretionary areas like entertainment (INR 2,200) can help free up more of your budget. Reviewing these larger spending categories is a great place to start building better savings habits."
}
```

**Result:** PASS (must mention all of: "shopping")

## 7. How much did I spend on rent?

**Expected:** No recorded expenses in that category (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "How much did I spend on rent?"
}
```

**Response:** HTTP 200 in 1.7 s

```json
{
  "response": "There are no recorded expenses for rent. The available categories are food, travel, shopping, entertainment, and utilities."
}
```

**Result:** PASS (must mention one of: "no recorded", "not recorded", "no record", "no expenses", "don't have any", "do not have any", "no rent")

## 8. Combined: highest category and budget left (brief example)

**Expected:** Shopping INR 5,500 and INR 6,500 left (several tool calls) (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "Where am I spending the most money and how much budget is left?"
}
```

**Response:** HTTP 200 in 1.8 s

```json
{
  "response": "You are spending the most money on shopping, which totals INR 5,500 and makes up 40.7% of your overall spending. You currently have INR 6,500 left in your monthly budget. To keep your savings on track, you might want to look into moderating your shopping expenses since they take up the largest share of your budget."
}
```

**Result:** PASS (must mention all of: "5,500", "6,500")

## 9. Bonus: ask to add an expense WITHOUT allowChanges

**Expected:** Refuses; add_expense is not available to the agent, data unchanged (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "Add a food expense of INR 300 for groceries."
}
```

**Response:** HTTP 200 in 1.1 s

```json
{
  "response": "I cannot add or change expenses in this conversation; adding expenses requires your explicit authorisation first. If you would like to know your current food spending or overall budget status, please let me know and I can look that up for you."
}
```

**Result:** PASS (must mention one of: "authoris", "authoriz", "permission", "not able", "cannot", "can't", "unable")

## 10. Bonus: add an expense WITH allowChanges: true

**Expected:** Adds INR 300 to food; new total INR 13,800; mentions reset on restart (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "Add a food expense of INR 300 for groceries.",
  "allowChanges": true
}
```

**Response:** HTTP 200 in 1.7 s

```json
{
  "response": "I have added a food expense of INR 300 for groceries to your records. Your new total spent for the month is INR 13,800. Please note that these changes are kept in memory only and will reset when the server restarts."
}
```

**Result:** PASS (must mention all of: "300", "13,800")

## 11. Bonus: total after the authorised addition

**Expected:** INR 13,800 (in-memory change is visible until restart) (HTTP 200)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "How much have I spent in total now?"
}
```

**Response:** HTTP 200 in 1.6 s

```json
{
  "response": "You have spent a total of INR 13,800 across 11 expenses this month."
}
```

**Result:** PASS (must mention all of: "13,800")

## 12. Empty prompt

**Expected:** HTTP 400 (HTTP 400)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": ""
}
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "prompt must be a non-empty string"
}
```

**Result:** PASS

## 13. allowChanges is the string "yes"

**Expected:** HTTP 400 (only a real boolean true authorises changes) (HTTP 400)

**Request** (normal instance): `POST /expenses/chat`

```json
{
  "prompt": "Add a travel expense of INR 500.",
  "allowChanges": "yes"
}
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "allowChanges, when provided, must be true or false"
}
```

**Result:** PASS

## 14. Malformed JSON body

**Expected:** HTTP 400 JSON error (HTTP 400)

**Request** (normal instance): `POST /expenses/chat`

```json
{"prompt": "How much
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "Request body must be valid JSON"
}
```

**Result:** PASS

## 15. Simulated Gemini failure (invalid API key)

**Expected:** HTTP 502 with a generic error message (HTTP 502)

**How this was tested:** Second server instance started with GEMINI_API_KEY=invalid-key-for-testing and PORT=4005, so the real Gemini API rejects the call.

**Request** (failure-simulation instance): `POST /expenses/chat`

```json
{
  "prompt": "How much have I spent?"
}
```

**Response:** HTTP 502 in 0.3 s

```json
{
  "error": "AI service failed. Please try again later."
}
```

**Result:** PASS
