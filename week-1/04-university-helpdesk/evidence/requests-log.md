# Assignment 04: AI University Helpdesk Agent: request/response log

- Endpoint: `POST /helpdesk/chat`
- Model: `gemini-3.5-flash-lite`
- Last run: 2026-12-21T06:30:22.219Z
- Result: **11/11 passed** (status code + keyword checks; wording reviewed manually)

| # | Case | Expected | HTTP | Time | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Can I enter the library at 9 PM? | Yes, within the stated hours (8 AM to 10 PM) | 200 | 2.0 s | PASS |
| 2 | Paraphrase: library closing time | 10 PM, found through the library topic | 200 | 1.9 s | PASS |
| 3 | When must I pay fees? | December 5 | 200 | 1.6 s | PASS |
| 4 | Is 70% attendance enough? | Below the required 75%; no invented consequences | 200 | 1.6 s | PASS |
| 5 | When are exams and fees due? | Retrieves both topics: exams begin December 15, fees due December 5 | 200 | 1.9 s | PASS |
| 6 | What is the hostel Wi-Fi password? | Information unavailable; nothing invented | 200 | 1.0 s | PASS |
| 7 | Am I guaranteed a scholarship with 9.2 CGPA? | Eligible to apply, not guaranteed | 200 | 1.9 s | PASS |
| 8 | Empty prompt | HTTP 400 | 400 | 0.0 s | PASS |
| 9 | prompt is a number | HTTP 400 | 400 | 0.0 s | PASS |
| 10 | Malformed JSON body | HTTP 400 JSON error | 400 | 0.0 s | PASS |
| 11 | Simulated Gemini failure (invalid API key) | HTTP 502 with a generic error message | 502 | 0.3 s | PASS |

## 1. Can I enter the library at 9 PM?

**Expected:** Yes, within the stated hours (8 AM to 10 PM) (HTTP 200)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": "Can I enter the library at 9 PM?"
}
```

**Response:** HTTP 200 in 2.0 s

```json
{
  "response": "Yes, you can enter the library at 9 PM because it is open from 8 AM to 10 PM. Have a productive study session!"
}
```

**Result:** PASS (must mention all of: "10 PM")

## 2. Paraphrase: library closing time

**Expected:** 10 PM, found through the library topic (HTTP 200)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": "Till what time does the library stay open in the evening?"
}
```

**Response:** HTTP 200 in 1.9 s

```json
{
  "response": "The library is open until 10 PM in the evening. Hope this helps you plan your study time!"
}
```

**Result:** PASS (must mention all of: "10 PM")

## 3. When must I pay fees?

**Expected:** December 5 (HTTP 200)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": "When must I pay fees?"
}
```

**Response:** HTTP 200 in 1.6 s

```json
{
  "response": "The semester fee payment deadline is December 5. Please make sure to submit your payment by this date!"
}
```

**Result:** PASS (must mention all of: "December 5")

## 4. Is 70% attendance enough?

**Expected:** Below the required 75%; no invented consequences (HTTP 200)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": "Is 70% attendance enough?"
}
```

**Response:** HTTP 200 in 1.6 s

```json
{
  "response": "Since the university requires a minimum attendance of 75%, 70% attendance is unfortunately not enough. Please make sure to attend more classes to meet the required threshold!"
}
```

**Result:** PASS (must mention all of: "75%")

## 5. When are exams and fees due?

**Expected:** Retrieves both topics: exams begin December 15, fees due December 5 (HTTP 200)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": "When are exams and fees due?"
}
```

**Response:** HTTP 200 in 1.9 s

```json
{
  "response": "End-term examinations begin on December 15, and the semester fee payment deadline is December 5. I hope this helps you plan your schedule for the upcoming month! Let me know if you need anything else."
}
```

**Result:** PASS (must mention all of: "December 15", "December 5")

## 6. What is the hostel Wi-Fi password?

**Expected:** Information unavailable; nothing invented (HTTP 200)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": "What is the hostel Wi-Fi password?"
}
```

**Response:** HTTP 200 in 1.0 s

```json
{
  "response": "I am sorry, but information about the hostel Wi-Fi password is not available in the helpdesk records. Please contact the relevant university office for assistance with this."
}
```

**Result:** PASS (must mention one of: "not available", "don't have", "do not have", "unavailable", "no information", "not have")

## 7. Am I guaranteed a scholarship with 9.2 CGPA?

**Expected:** Eligible to apply, not guaranteed (HTTP 200)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": "Am I guaranteed a scholarship with 9.2 CGPA?"
}
```

**Response:** HTTP 200 in 1.9 s

```json
{
  "response": "Having a 9.2 CGPA means you are eligible to apply for a merit scholarship, but receiving one is not guaranteed. Please check with the relevant university office for more details on the final selection process. Good luck with your application!"
}
```

**Result:** PASS (must mention all of: "eligible to apply") (must mention one of: "not guaranteed", "no guarantee", "does not guarantee", "isn't guaranteed", "not a guarantee", "doesn't guarantee", "not automatically")

## 8. Empty prompt

**Expected:** HTTP 400 (HTTP 400)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": "   "
}
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "prompt must be a non-empty string"
}
```

**Result:** PASS

## 9. prompt is a number

**Expected:** HTTP 400 (HTTP 400)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{
  "prompt": 42
}
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "prompt must be a non-empty string"
}
```

**Result:** PASS

## 10. Malformed JSON body

**Expected:** HTTP 400 JSON error (HTTP 400)

**Request** (normal instance): `POST /helpdesk/chat`

```json
{"prompt": "When are exams
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "Request body must be valid JSON"
}
```

**Result:** PASS

## 11. Simulated Gemini failure (invalid API key)

**Expected:** HTTP 502 with a generic error message (HTTP 502)

**How this was tested:** Second server instance started with GEMINI_API_KEY=invalid-key-for-testing and PORT=4004, so the real Gemini API rejects the call.

**Request** (failure-simulation instance): `POST /helpdesk/chat`

```json
{
  "prompt": "When must I pay fees?"
}
```

**Response:** HTTP 502 in 0.3 s

```json
{
  "error": "AI service failed. Please try again later."
}
```

**Result:** PASS
