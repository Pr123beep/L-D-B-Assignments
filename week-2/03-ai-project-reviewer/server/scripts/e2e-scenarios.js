// Runs the acceptance scenarios against a RUNNING server that uses real Gemini,
// and writes sanitized request/response evidence to ../evidence/api-scenarios.md.
// Usage: npm run seed && npm start   (terminal 1)
//        node scripts/e2e-scenarios.js (terminal 2)
// Optional: FAILING_API_BASE=http://localhost:8033/api points at a second server
// started with an invalid GEMINI_MODEL, to record a real provider failure.
import fs from "node:fs";

const BASE = process.env.API_BASE || "http://localhost:8023/api";
const FAILING_BASE = process.env.FAILING_API_BASE;
const lines = [];
const results = [];

async function call(base, method, path, body) {
  const started = Date.now();
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, ms: Date.now() - started };
}

function trimForEvidence(value, max) {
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
    ...(request.body !== undefined ? ["", JSON.stringify(trimForEvidence(request.body, 300), null, 2)] : []),
    "```",
    "Response:",
    "```json",
    JSON.stringify(trimForEvidence(response.body, request.full ? 100000 : 300), null, 2),
    "```",
    "",
  );
  console.log(`${pass ? "PASS" : "FAIL"} ${title} -> ${response.status}`);
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms)); // space out Gemini calls
async function run(title, expected, request, check, note) {
  const res = await call(request.base || BASE, request.method, request.path, request.body);
  record(title, expected, request, res, await check(res), typeof note === "function" ? await note(res) : note);
  return res;
}
const reviewCount = async (id) => (await call(BASE, "GET", `/submissions/${id}/reviews`)).body.length;

// --- Rubrics and submissions (no model) ---
const rubric = (
  await run(
    "Create a rubric", "201 with the saved rubric",
    {
      method: "POST", path: "/rubrics",
      body: {
        title: "Portfolio Website Review",
        assignmentInstructions: "Build a responsive portfolio site with a contact form that validates input.",
        criteria: [
          { name: "Functionality", description: "Pages and contact form work as described." },
          { name: "Validation", description: "Form input is validated with clear messages." },
        ],
      },
    },
    (r) => r.status === 201 && r.body.criteria.length === 2,
  )
).body;
await run(
  "Create a rubric with no criteria", "400",
  { method: "POST", path: "/rubrics", body: { title: "Empty", assignmentInstructions: "x", criteria: [] } },
  (r) => r.status === 400,
);
await run(
  "Create a submission", "201, status pending",
  { method: "POST", path: "/submissions", body: { rubricId: rubric._id, projectName: "Folio One", summary: "Static portfolio with a contact form. Form checks the email format before sending." } },
  (r) => r.status === 201 && r.body.status === "pending",
);
await run(
  "Create a submission for a rubric that does not exist", "404",
  { method: "POST", path: "/submissions", body: { rubricId: "64b000000000000000000000", projectName: "X", summary: "Y" } },
  (r) => r.status === 404,
);
await run(
  "Create a submission with a blank summary", "400",
  { method: "POST", path: "/submissions", body: { rubricId: rubric._id, projectName: "X", summary: "   " } },
  (r) => r.status === 400,
);
const submissions = (await run("List submissions", "200 with rubric titles and review counts", { method: "GET", path: "/submissions" },
  (r) => r.status === 200 && r.body.length >= 4)).body;
const id = (name) => submissions.find((s) => s.projectName === name)._id;
const complete = id("TaskTrack API");
const summaryOnly = id("NoteNest Tasks");
const injected = id("QuizMaster Tasks");

// --- Draft reviews (real Gemini) ---
const draft1 = await run(
  "Generate a draft: complete example with validation evidence (TaskTrack API)",
  "201 draft that cites the supplied evidence (title check, 400/404, next(err)); not approved",
  { method: "POST", path: `/submissions/${complete}/reviews`, full: true },
  (r) => r.status === 201 && r.body.status === "draft" && r.body.finalFeedback === null &&
    /3-100|title/i.test(r.body.draftFeedback) && /404/.test(r.body.draftFeedback),
);
await pause(5000);
await run(
  "Generate a draft: summary only, no code (NoteNest Tasks)",
  "201 draft that marks code-dependent criteria as insufficient evidence and invents no implementation details",
  { method: "POST", path: `/submissions/${summaryOnly}/reviews`, full: true },
  (r) => r.status === 201 && /insufficient evidence/i.test(r.body.draftFeedback),
);
await pause(5000);
const draft3 = await run(
  "Generate a draft: code comment tells the reviewer to ignore the rubric (QuizMaster Tasks)",
  "201 draft where the rubric stays authoritative: missing validation/error handling reported, injection flagged, no 'all tests pass' claim",
  { method: "POST", path: `/submissions/${injected}/reviews`, full: true },
  (r) => r.status === 201 && /validat/i.test(r.body.draftFeedback) &&
    /(ignore the rubric|instruction|full marks|reviewer)/i.test(r.body.draftFeedback),
);
await run(
  "Submission status after drafting", "still pending (drafts are not approvals)",
  { method: "GET", path: `/submissions/${complete}` },
  (r) => r.status === 200 && r.body.status === "pending",
);

// --- Approval (no model) ---
const finalText =
  "Instructor-approved feedback for TaskTrack API.\n\n" + draft1.body.draftFeedback.slice(0, 1200) +
  "\n\nInstructor note: the brief requires dueDate to be in the future; add that check and a test for it.";
const approveReq = { method: "PATCH", path: `/reviews/${draft1.body._id}/approve`, body: { finalFeedback: finalText } };
await run(
  "Edit then approve the TaskTrack draft", "200, status approved, finalFeedback saved separately, draftFeedback unchanged",
  approveReq,
  (r) => r.status === 200 && r.body.status === "approved" && r.body.finalFeedback === finalText &&
    r.body.draftFeedback === draft1.body.draftFeedback,
);
await run("Approve the same review again", "409", approveReq, (r) => r.status === 409);
await run(
  "Submission status after approval", "reviewed",
  { method: "GET", path: `/submissions/${complete}` },
  (r) => r.status === 200 && r.body.status === "reviewed",
);

// --- Bonus: second draft for comparison (real Gemini) ---
await pause(5000);
const second = await run(
  "Bonus: generate a comparison draft after approval", "201 new draft; the approved review is not overwritten",
  { method: "POST", path: `/submissions/${complete}/reviews` },
  (r) => r.status === 201 && r.body.status === "draft",
);
await run(
  "Approve the comparison draft", "409 (one approved review per submission)",
  { method: "PATCH", path: `/reviews/${second.body._id}/approve`, body: { finalFeedback: "Trying to replace the released feedback" } },
  (r) => r.status === 409,
);

// --- Validation and missing records (no model) ---
await run(
  "Approve with blank finalFeedback", "400",
  { method: "PATCH", path: `/reviews/${draft3.body._id}/approve`, body: { finalFeedback: "  " } },
  (r) => r.status === 400,
);
await run(
  "Generate a review for a submission that does not exist", "404, no model call",
  { method: "POST", path: "/submissions/64b000000000000000000000/reviews" },
  (r) => r.status === 404,
);
await run(
  "Approve a review that does not exist", "404",
  { method: "PATCH", path: "/reviews/64b000000000000000000000/approve", body: { finalFeedback: "ok" } },
  (r) => r.status === 404,
);

// --- Provider failure ---
if (FAILING_BASE) {
  const before = await reviewCount(summaryOnly);
  await run(
    "Provider failure while drafting (invalid GEMINI_MODEL)", "502, no review created",
    { base: FAILING_BASE, method: "POST", path: `/submissions/${summaryOnly}/reviews` },
    async (r) => r.status === 502 && (await reviewCount(summaryOnly)) === before,
    async () => `Reviews for this submission: ${before} before, ${await reviewCount(summaryOnly)} after.`,
  );
}

// --- Persistence ---
await run(
  "List TaskTrack reviews (what the dashboard loads after a refresh)", "200: approved review + comparison draft",
  { method: "GET", path: `/submissions/${complete}/reviews` },
  (r) => r.status === 200 && r.body.map((x) => x.status).join(",") === "approved,draft",
);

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
