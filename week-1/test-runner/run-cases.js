// Sends every test case in a test-cases.json file to a running API and saves
// the requests and responses as evidence.
//
// Usage (from an assignment folder, with the server already running):
//   node ../test-runner/run-cases.js test-cases.json
//
// Writes:
//   evidence/requests-log.md   human-readable log of every request/response
//   evidence/responses.json    the same data as JSON
//
// No dependencies: uses Node's built-in fetch (Node 20+).
import { readFile, writeFile, mkdir } from "node:fs/promises";

const casesFile = process.argv[2] || "test-cases.json";
const suite = JSON.parse(await readFile(casesFile, "utf8"));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Optional filter: only run the case ids given after the file name.
const onlyIds = process.argv.slice(3);
const cases = onlyIds.length > 0 ? suite.cases.filter((c) => onlyIds.includes(c.id)) : suite.cases;

const results = [];
for (const [index, testCase] of cases.entries()) {
  // Most cases go to the normal server. A case with "target" goes to another
  // instance started with a broken upstream configuration (see the assignment README).
  const targets = { failure: suite.failureBaseUrl, ...suite.targets };
  const baseUrl = testCase.target ? targets[testCase.target] : suite.baseUrl;
  const url = `${baseUrl}${suite.endpoint}`;
  const requestBody = testCase.rawBody ?? JSON.stringify(testCase.body);

  console.log(`\n[${index + 1}/${cases.length}] ${testCase.id}: POST ${url}`);
  const startedAt = Date.now();
  let status = null;
  let responseBody = null;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: requestBody,
      signal: AbortSignal.timeout(180_000),
    });
    status = response.status;
    const text = await response.text();
    try {
      responseBody = JSON.parse(text);
    } catch {
      responseBody = text;
    }
  } catch (error) {
    responseBody = { clientError: error.message };
  }
  const durationMs = Date.now() - startedAt;

  // Automatic checks: the HTTP status, and (optionally) that the answer mentions
  // the expected facts (expectAll = every keyword, expectAny = at least one).
  // Wording is judged by reading the log.
  const statusOk = status === testCase.expectedStatus;
  const responseText = typeof responseBody?.response === "string" ? responseBody.response : "";
  const mentions = (word) => responseText.toLowerCase().includes(word.toLowerCase());
  const keywordOk =
    (!testCase.expectAny || testCase.expectAny.some(mentions)) &&
    (!testCase.expectAll || testCase.expectAll.every(mentions));
  const passed = statusOk && keywordOk;

  console.log(`  -> HTTP ${status} in ${durationMs} ms | ${passed ? "PASS" : "FAIL"}`);
  console.log(`  ${JSON.stringify(responseBody).slice(0, 300)}`);

  results.push({
    id: testCase.id,
    scenario: testCase.scenario,
    expected: testCase.expected,
    request: {
      method: "POST",
      url: `${suite.endpoint}`,
      server: testCase.target ? `${testCase.target}-simulation instance` : "normal instance",
      baseUrl,
      body: testCase.rawBody ?? testCase.body,
    },
    expectedStatus: testCase.expectedStatus,
    expectAny: testCase.expectAny,
    expectAll: testCase.expectAll,
    status,
    durationMs,
    response: responseBody,
    checks: { statusOk, keywordOk },
    passed,
    note: testCase.note,
  });

  if (index < cases.length - 1) await sleep(suite.delayMs ?? 3000); // be gentle with rate limits
}

await mkdir("evidence", { recursive: true });

// When only some cases were re-run, merge them into the existing results.
let allResults = results;
if (onlyIds.length > 0) {
  try {
    const previous = JSON.parse(await readFile("evidence/responses.json", "utf8")).results;
    allResults = suite.cases
      .map((c) => results.find((r) => r.id === c.id) ?? previous.find((r) => r.id === c.id))
      .filter(Boolean);
  } catch {
    // no previous results yet
  }
}

const summary = {
  assignment: suite.assignment,
  endpoint: suite.endpoint,
  model: suite.model,
  ranAt: new Date().toISOString(),
  passed: allResults.filter((r) => r.passed).length,
  total: allResults.length,
  results: allResults,
};
await writeFile("evidence/responses.json", JSON.stringify(summary, null, 2) + "\n");

const fence = "```";
const markdown = [
  `# ${suite.assignment}: request/response log`,
  "",
  `- Endpoint: \`POST ${suite.endpoint}\``,
  `- Model: \`${suite.model}\``,
  `- Last run: ${summary.ranAt}`,
  `- Result: **${summary.passed}/${summary.total} passed** (status code + keyword checks; wording reviewed manually)`,
  "",
  "| # | Case | Expected | HTTP | Time | Result |",
  "| --- | --- | --- | --- | --- | --- |",
  ...allResults.map(
    (r, i) =>
      `| ${i + 1} | ${r.scenario} | ${r.expected} | ${r.status} | ${(r.durationMs / 1000).toFixed(1)} s | ${r.passed ? "PASS" : "FAIL"} |`
  ),
  "",
  ...allResults.flatMap((r, i) => [
    `## ${i + 1}. ${r.scenario}`,
    "",
    `**Expected:** ${r.expected} (HTTP ${r.expectedStatus})`,
    ...(r.note ? ["", `**How this was tested:** ${r.note}`] : []),
    "",
    `**Request** (${r.request.server}): \`${r.request.method} ${r.request.url}\``,
    "",
    `${fence}json`,
    typeof r.request.body === "string" ? r.request.body : JSON.stringify(r.request.body, null, 2),
    fence,
    "",
    `**Response:** HTTP ${r.status} in ${(r.durationMs / 1000).toFixed(1)} s`,
    "",
    `${fence}json`,
    JSON.stringify(r.response, null, 2),
    fence,
    "",
    `**Result:** ${r.passed ? "PASS" : "FAIL"}${r.expectAll ? ` (must mention all of: ${r.expectAll.map((w) => `"${w}"`).join(", ")})` : ""}${r.expectAny ? ` (must mention one of: ${r.expectAny.map((w) => `"${w}"`).join(", ")})` : ""}`,
    "",
  ]),
].join("\n");
await writeFile("evidence/requests-log.md", markdown);

console.log(`\n${summary.passed}/${summary.total} passed. Saved evidence/requests-log.md and evidence/responses.json`);
