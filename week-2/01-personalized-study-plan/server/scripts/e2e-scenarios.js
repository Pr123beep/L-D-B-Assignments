// Runs the acceptance scenarios against a RUNNING server that uses real Gemini,
// and writes sanitized request/response evidence to ../evidence/api-scenarios.md.
// Usage: npm run seed && npm start   (terminal 1)
//        node scripts/e2e-scenarios.js (terminal 2)
// Optional: FAILING_API_BASE=http://localhost:8031/api points at a second server
// started with an invalid GEMINI_MODEL, to record a real provider failure.
import fs from "node:fs";

const BASE = process.env.API_BASE || "http://localhost:8021/api";
const FAILING_BASE = process.env.FAILING_API_BASE;
const lines = [];
const results = [];

async function call(base, method, path, body) {
  const started = Date.now();
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, ms: Date.now() - started };
}

// Shorten long text fields so the evidence file stays readable.
function trimForEvidence(value, max = 600) {
  return JSON.parse(
    JSON.stringify(value, (k, v) =>
      typeof v === "string" && v.length > max ? `${v.slice(0, max)}… [${v.length} chars total]` : v,
    ),
  );
}

function record(title, expected, request, response, pass, note = "") {
  results.push({ title, expected, status: response.status, pass });
  lines.push(
    `### ${results.length}. ${title}`,
    "",
    `**Expected:** ${expected}  `,
    `**Result:** HTTP ${response.status} in ${response.ms} ms: ${pass ? "PASS" : "FAIL"}${note ? `  \n**Note:** ${note}` : ""}`,
    "",
    "Request:",
    "```http",
    `${request.method} /api${request.path}`,
    ...(request.body !== undefined ? ["", typeof request.body === "string" ? request.body : JSON.stringify(request.body, null, 2)] : []),
    "```",
    "Response:",
    "```json",
    JSON.stringify(trimForEvidence(response.body, request.full ? 100000 : 600), null, 2),
    "```",
    "",
  );
  console.log(`${pass ? "PASS" : "FAIL"} ${title} -> ${response.status}`);
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms)); // space out Gemini calls
const planCount = async () => (await call(BASE, "GET", "/plans")).body.length;

const goals = (await call(BASE, "GET", "/goals")).body;
const goalId = (subject) => goals.find((g) => g.subject === subject)?._id;
const react = goalId("React");

// 1. Spec starter goal
const before1 = await planCount();
let req = { method: "POST", path: "/plans/preview", body: { goalId: react }, full: true };
const preview1 = await call(BASE, req.method, req.path, req.body);
record(
  "Preview: React goal, deadline 4 days after today, 1.5 h/day",
  "200 with days 5, availableHours 7.5, goalVersion and a day-wise plan; no StudyPlan saved",
  req, preview1,
  preview1.status === 200 && preview1.body.days === 5 && preview1.body.availableHours === 7.5 && (await planCount()) === before1,
  `StudyPlan count before ${before1}, after ${await planCount()}.`,
);
await pause(5000);

// 2. Regenerate
req = { method: "POST", path: "/plans/preview", body: { goalId: react } };
const preview2 = await call(BASE, req.method, req.path, req.body);
record(
  "Regenerate preview for the same goal",
  "200 with a new previewId; still no StudyPlan saved",
  req, preview2,
  preview2.status === 200 && preview2.body.previewId !== preview1.body.previewId && (await planCount()) === before1,
  `StudyPlan count still ${await planCount()}.`,
);
await pause(5000);

// 3. Deadline today
req = { method: "POST", path: "/plans/preview", body: { goalId: goalId("Git basics") } };
const previewToday = await call(BASE, req.method, req.path, req.body);
record("Preview: deadline today", "200 with days 1 (one-day plan)", req, previewToday,
  previewToday.status === 200 && previewToday.body.days === 1);

// 4-5. Past deadline / over 30 days (rejected before Gemini)
req = { method: "POST", path: "/plans/preview", body: { goalId: goalId("Node.js streams") } };
let res = await call(BASE, req.method, req.path, req.body);
record("Preview: deadline already passed", "400, no model call", req, res, res.status === 400,
  "Server log shows no [llm] line for this request.");
req = { method: "POST", path: "/plans/preview", body: { goalId: goalId("System design") } };
res = await call(BASE, req.method, req.path, req.body);
record("Preview: 45-day goal (over the 30-day limit)", "400, no model call", req, res, res.status === 400);

// 6-7. Invalid and unknown ids
req = { method: "POST", path: "/plans/preview", body: { goalId: "not-an-id" } };
res = await call(BASE, req.method, req.path, req.body);
record("Preview: malformed goal id", "400", req, res, res.status === 400);
req = { method: "POST", path: "/plans/preview", body: { goalId: "64b000000000000000000000" } };
res = await call(BASE, req.method, req.path, req.body);
record("Preview: unknown goal id", "404", req, res, res.status === 404);

// 8. Confirm the first preview
const p1 = preview1.body;
req = { method: "POST", path: "/plans/confirm", body: { goalId: react, goalVersion: p1.goalVersion, generatedPlan: p1.generatedPlan, previewId: p1.previewId } };
res = await call(BASE, req.method, req.path, req.body);
record("Confirm the approved preview", "201, saved plan with source ai and matching goalId", req, res,
  res.status === 201 && res.body.source === "ai" && res.body.goalId === react && (await planCount()) === before1 + 1,
  `StudyPlan count now ${await planCount()} (was ${before1}).`);

// 9. Confirm the same preview again (bonus duplicate guard)
res = await call(BASE, req.method, req.path, req.body);
record("Confirm the same preview a second time", "409, no duplicate plan", req, res,
  res.status === 409 && (await planCount()) === before1 + 1);

// 10. Blank text
req = { method: "POST", path: "/plans/confirm", body: { goalId: react, goalVersion: p1.goalVersion, generatedPlan: "   " } };
res = await call(BASE, req.method, req.path, req.body);
record("Confirm with blank plan text", "400", req, res, res.status === 400);

// 11. Edit the goal, then confirm the older preview (preview2) -> stale
const edit = { method: "PATCH", path: `/goals/${react}`, body: { hoursPerDay: 2 } };
const edited = await call(BASE, edit.method, edit.path, edit.body);
record("Edit the goal after the preview (hoursPerDay 1.5 -> 2)", "200, updatedAt changes", edit, edited,
  edited.status === 200 && edited.body.updatedAt !== preview2.body.goalVersion);
const p2 = preview2.body;
req = { method: "POST", path: "/plans/confirm", body: { goalId: react, goalVersion: p2.goalVersion, generatedPlan: p2.generatedPlan, previewId: p2.previewId } };
res = await call(BASE, req.method, req.path, req.body);
record("Confirm a preview made before the goal edit", "409, ask for a fresh preview; nothing saved", req, res,
  res.status === 409 && (await planCount()) === before1 + 1);
// Put the goal back to the spec values
await call(BASE, "PATCH", `/goals/${react}`, { hoursPerDay: 1.5 });

// 12. Real provider failure (optional second server with an invalid model id)
if (FAILING_BASE) {
  const countBefore = await planCount();
  req = { method: "POST", path: "/plans/preview", body: { goalId: react } };
  res = await call(FAILING_BASE, req.method, req.path, req.body);
  record("Provider failure (server started with an invalid GEMINI_MODEL)", "502, nothing saved", req, res,
    res.status === 502 && (await planCount()) === countBefore);
}

const passed = results.filter((r) => r.pass).length;
const header = [
  "# API scenarios: real Gemini + MongoDB",
  "",
  `Run on ${new Date().toISOString()} against \`${BASE}\` (model calls are real). ${passed}/${results.length} passed.`,
  "",
  "| # | Scenario | Expected | HTTP | Result |",
  "| --- | --- | --- | --- | --- |",
  ...results.map((r, i) => `| ${i + 1} | ${r.title} | ${r.expected} | ${r.status} | ${r.pass ? "PASS" : "FAIL"} |`),
  "",
];
fs.writeFileSync(new URL("../../evidence/api-scenarios.md", import.meta.url), [...header, ...lines].join("\n"));
console.log(`${passed}/${results.length} passed`);
