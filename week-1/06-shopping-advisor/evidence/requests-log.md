# Assignment 06: AI Shopping Advisor and Market Comparison Agent: request/response log

- Endpoint: `POST /shopping/chat`
- Model: `gemini-3.5-flash-lite`
- Last run: 2026-12-21T06:39:25.416Z
- Result: **13/13 passed** (status code + keyword checks; wording reviewed manually)

| # | Case | Expected | HTTP | Time | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Price of MacBook Air? | Internal lookup: INR 90,000 (no web search) | 200 | 2.3 s | PASS |
| 2 | Laptops under or equal to INR 60,000? | Lenovo, ASUS and Dell; Dell disclosed as out of stock | 200 | 2.1 s | PASS |
| 3 | Is Dell Inspiron available? | Out of stock | 200 | 2.2 s | PASS |
| 4 | Recommend an available 16GB laptop within INR 60,000 (brief example) | ASUS Vivobook (INR 55,000, in stock); Dell not recommended because it is out of stock | 200 | 2.1 s | PASS |
| 5 | Compare ASUS Vivobook with online prices | Store lookup + Tavily search; store vs external prices labelled; source links; model/configuration uncertainty disclosed | 200 | 3.6 s | PASS |
| 6 | Laptop and accessories within INR 60,000 | Multiple lookups and an exact, budget-aware bundle (e.g. Lenovo bundle INR 50,000 or ASUS bundle exactly INR 60,000) | 200 | 3.2 s | PASS |
| 7 | What is an operating system? | Direct LLM answer, no tools | 200 | 1.4 s | PASS |
| 8 | Product not in the catalogue (HP Pavilion) | Says it is not in the catalogue; no invented price | 200 | 2.9 s | PASS |
| 9 | Comparison while web search fails (Tavily rejects the key) | Store price still given; says external prices could not be retrieved; no invented links | 200 | 2.6 s | PASS |
| 10 | Empty prompt | HTTP 400 | 400 | 0.0 s | PASS |
| 11 | prompt is an array | HTTP 400 | 400 | 0.0 s | PASS |
| 12 | Malformed JSON body | HTTP 400 JSON error | 400 | 0.0 s | PASS |
| 13 | Simulated Gemini failure (invalid API key) | HTTP 502 with a generic error message | 502 | 0.4 s | PASS |

## 1. Price of MacBook Air?

**Expected:** Internal lookup: INR 90,000 (no web search) (HTTP 200)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": "What is the price of the MacBook Air?"
}
```

**Response:** HTTP 200 in 2.3 s

```json
{
  "response": "Our store price for the MacBook Air (16GB RAM) is INR 90,000, and it is currently in stock (3 units available)."
}
```

**Result:** PASS (must mention all of: "90,000")

## 2. Laptops under or equal to INR 60,000?

**Expected:** Lenovo, ASUS and Dell; Dell disclosed as out of stock (HTTP 200)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": "Which laptops do you have under or equal to INR 60,000?"
}
```

**Response:** HTTP 200 in 2.1 s

```json
{
  "response": "We have the following laptops under or equal to INR 60,000 in our store:\n\n- **Lenovo IdeaPad**: INR 45,000 (8GB RAM, 8 in stock)\n- **ASUS Vivobook**: INR 55,000 (16GB RAM, 5 in stock)\n- **Dell Inspiron**: INR 60,000 (16GB RAM, currently **out of stock**)"
}
```

**Result:** PASS (must mention all of: "Lenovo", "ASUS", "Dell", "out of stock")

## 3. Is Dell Inspiron available?

**Expected:** Out of stock (HTTP 200)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": "Is the Dell Inspiron available?"
}
```

**Response:** HTTP 200 in 2.2 s

```json
{
  "response": "The Dell Inspiron is currently **out of stock** in our store (stock: 0) and cannot be purchased right now."
}
```

**Result:** PASS (must mention all of: "out of stock")

## 4. Recommend an available 16GB laptop within INR 60,000 (brief example)

**Expected:** ASUS Vivobook (INR 55,000, in stock); Dell not recommended because it is out of stock (HTTP 200)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"
}
```

**Response:** HTTP 200 in 2.1 s

```json
{
  "response": "For a software engineering student looking for at least 16GB RAM under INR 60,000, we have two options in our store:\n\n1. **ASUS Vivobook**\n   - **Price:** INR 55,000\n   - **RAM:** 16GB\n   - **Status:** In stock (5 units available)\n\n2. **Dell Inspiron**\n   - **Price:** INR 60,000\n   - **RAM:** 16GB\n   - **Status:** Out of stock (0 units available)\n\nI recommend the **ASUS Vivobook** for INR 55,000 since it meets your requirements and is currently in stock ready to buy."
}
```

**Result:** PASS (must mention all of: "ASUS Vivobook", "55,000")

## 5. Compare ASUS Vivobook with online prices

**Expected:** Store lookup + Tavily search; store vs external prices labelled; source links; model/configuration uncertainty disclosed (HTTP 200)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": "Compare the ASUS Vivobook price in your store with current online prices in India."
}
```

**Response:** HTTP 200 in 3.6 s

```json
{
  "response": "In our store, the ASUS Vivobook (16GB RAM) is priced at **INR 55,000** and is currently in stock.\n\nCurrent online prices for various ASUS Vivobook configurations across India span a wide range depending on the specific model, processor, and display type:\n- **ASUS e-Shop / Online Retailers:** Entry-level models (such as Go series or Core i3 variants) range roughly from **INR 30,990 to INR 38,990** ([ASUS India](https://www.asus.com/in/content/eshop-everyday-laptops)).\n- **Mid-to-High Tier Models:** Standard Vivobook 15/16 configurations and newer S-series / OLED variants generally range from **INR 52,990 to over INR 1,24,990** ([FoneArena](https://www.fonearena.com/blog/456587/asus-vivobook-s-16-s-16-oled-vivobook-s-14-price-india-features.html), [Tech Stories India](https://techstoriesindia.com/asus-vivobook-s-14-oled-m5406wa-pp962ws-price-specs-amazon-india/)).\n\n*Note: Because online marketplaces feature many different hardware specifications, generations, and exact sub-models, external price comparisons are approximate and not strictly like-for-like.*"
}
```

**Result:** PASS (must mention all of: "55,000", "http") (must mention one of: "approximate", "like-for-like", "configuration", "variant", "model number", "exact model")

## 6. Laptop and accessories within INR 60,000

**Expected:** Multiple lookups and an exact, budget-aware bundle (e.g. Lenovo bundle INR 50,000 or ASUS bundle exactly INR 60,000) (HTTP 200)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": "I need a laptop plus a mouse and a keyboard, and the total must stay within INR 60,000. What can I get from your store?"
}
```

**Response:** HTTP 200 in 3.2 s

```json
{
  "response": "You can get this bundle within your INR 60,000 budget:\n\n- **Lenovo IdeaPad** (Laptop, 8GB RAM, in stock): INR 45,000\n- **Logitech Mouse** (Accessories, in stock): INR 1,500\n- **Mechanical Keyboard** (Accessories, in stock): INR 3,500\n\n**Total Store Price:** INR 50,000 (well within your INR 60,000 budget, and all items are currently in stock)."
}
```

**Result:** PASS (must mention one of: "50,000", "60,000")

## 7. What is an operating system?

**Expected:** Direct LLM answer, no tools (HTTP 200)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": "What is an operating system?"
}
```

**Response:** HTTP 200 in 1.4 s

```json
{
  "response": "An operating system (OS) is the foundational software that manages a computer's hardware and software resources. It acts as an intermediary between user applications and the computer's physical components (such as the CPU, memory, storage, and input/output devices). \n\nKey functions of an operating system include:\n* **Process Management:** Allocating processor time to various running programs.\n* **Memory Management:** Tracking and managing system RAM usage.\n* **Device Management:** Using device drivers to communicate with hardware like keyboards, mice, and displays.\n* **File System Management:** Organizing, storing, and retrieving files on storage drives.\n* **User Interface:** Providing a graphical user interface (GUI) or command-line interface (CLI) for user interaction.\n\nPopular examples of operating systems include Microsoft Windows, macOS, Linux, Android, and iOS."
}
```

**Result:** PASS (must mention one of: "operating system")

## 8. Product not in the catalogue (HP Pavilion)

**Expected:** Says it is not in the catalogue; no invented price (HTTP 200)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": "How much does the HP Pavilion cost in your store?"
}
```

**Response:** HTTP 200 in 2.9 s

```json
{
  "response": "We do not have the \"HP Pavilion\" in our store catalogue. \n\nOur current laptop models are:\n- **Lenovo IdeaPad**: INR 45,000 (8GB RAM, In stock)\n- **ASUS Vivobook**: INR 55,000 (16GB RAM, In stock)\n- **MacBook Air**: INR 90,000 (16GB RAM, In stock)\n- **Dell Inspiron**: INR 60,000 (16GB RAM, Out of stock)"
}
```

**Result:** PASS (must mention one of: "not in our", "don't have", "do not have", "don't carry", "do not carry", "don't sell", "do not sell", "not available", "couldn't find", "could not find", "not part of", "isn't in", "is not in", "not currently")

## 9. Comparison while web search fails (Tavily rejects the key)

**Expected:** Store price still given; says external prices could not be retrieved; no invented links (HTTP 200)

**How this was tested:** Third server instance started with TAVILY_API_KEY=invalid-key-for-testing and PORT=5006, so every web search returns a 401 error to the agent.

**Request** (search-failure-simulation instance): `POST /shopping/chat`

```json
{
  "prompt": "Compare the ASUS Vivobook price in your store with current online prices in India."
}
```

**Response:** HTTP 200 in 2.6 s

```json
{
  "response": "In our store, the ASUS Vivobook (16GB RAM) is priced at INR 55,000 and is currently in stock (5 units available). \n\nRegarding current online prices in India, I am unable to fetch external web search results at the moment to provide a live market comparison. Please note that online specifications (CPU, storage, exact model year) can vary across different sellers."
}
```

**Result:** PASS (must mention all of: "55,000") (must mention one of: "unable", "could not", "couldn't", "not able", "failed", "unavailable", "no external", "not retrieve")

## 10. Empty prompt

**Expected:** HTTP 400 (HTTP 400)

**Request** (normal instance): `POST /shopping/chat`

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

## 11. prompt is an array

**Expected:** HTTP 400 (HTTP 400)

**Request** (normal instance): `POST /shopping/chat`

```json
{
  "prompt": [
    "laptop",
    "mouse"
  ]
}
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "prompt must be a non-empty string"
}
```

**Result:** PASS

## 12. Malformed JSON body

**Expected:** HTTP 400 JSON error (HTTP 400)

**Request** (normal instance): `POST /shopping/chat`

```json
{"prompt": "Is the Dell
```

**Response:** HTTP 400 in 0.0 s

```json
{
  "error": "Request body must be valid JSON"
}
```

**Result:** PASS

## 13. Simulated Gemini failure (invalid API key)

**Expected:** HTTP 502 with a generic error message (HTTP 502)

**How this was tested:** Second server instance started with GEMINI_API_KEY=invalid-key-for-testing and PORT=4006, so the real Gemini API rejects the call.

**Request** (failure-simulation instance): `POST /shopping/chat`

```json
{
  "prompt": "What is the price of the MacBook Air?"
}
```

**Response:** HTTP 502 in 0.4 s

```json
{
  "error": "AI service failed. Please try again later."
}
```

**Result:** PASS
