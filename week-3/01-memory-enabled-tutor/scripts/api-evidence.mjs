// Live end-to-end test run against the real Gemini model.
// Starts the server (with model-input tracing on), runs every test case, restarts the
// server once, and writes sanitized evidence to evidence/.
// Usage: npm run evidence            (needs a filled .env in this folder)
//        npm run evidence -- --recheck (re-evaluate the checks on the saved results,
//                                       without calling the server or the model again)
import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

const PORT = 4311;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const PAUSE_BETWEEN_MODEL_CALLS_MS = 4500; // be gentle with free-tier rate limits

const RECHECK = process.argv.includes("--recheck");
const saved = RECHECK ? JSON.parse(await readFile("evidence/api-test-results.json", "utf8")) : null;

let server;
let serverLog = RECHECK ? saved.serverLog ?? "" : "";
const results = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Remove anything that looks like a credential before writing evidence.
function sanitize(text) {
  let clean = String(text);
  if (process.env.GEMINI_API_KEY) clean = clean.replaceAll(process.env.GEMINI_API_KEY, "[REDACTED]");
  return clean.replace(/\b(AIza[\w-]{20,}|AQ\.[\w-]{20,})/g, "[REDACTED]");
}

async function startServer() {
  if (RECHECK) return;
  server = spawn(process.execPath, ["src/server.js"], {
    env: { ...process.env, PORT: String(PORT), TRACE_MODEL_INPUT: "true", ENABLE_FAILURE_SIMULATION: "true" },
  });
  server.stdout.on("data", (chunk) => (serverLog += chunk));
  server.stderr.on("data", (chunk) => (serverLog += chunk));
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${BASE_URL}/api/health`)).ok) return;
    } catch {
      // not listening yet
    }
    await sleep(200);
  }
  throw new Error("Server did not start");
}

async function stopServer() {
  if (RECHECK) return;
  const exited = new Promise((resolve) => server.once("exit", resolve));
  server.kill("SIGTERM");
  await exited;
  serverLog += "\n========== server process stopped and started again (RAM cleared) ==========\n\n";
}

// Runs one HTTP request and records request, response, server trace and checks.
async function run({ id, group, title, method = "POST", path, body, rawBody, headers = {}, expect, callsModel = true }) {
  if (RECHECK) {
    const old = saved.results.find((r) => r.id === id);
    const checks = expect({ status: old.status, body: old.responseBody, trace: old.trace }).map(([label, ok]) => ({ label, ok: !!ok }));
    results.push({ ...old, checks, pass: checks.every((c) => c.ok) });
    console.log(`${results.at(-1).pass ? "PASS" : "FAIL"} ${id} ${title} (rechecked)`);
    return;
  }
  const logStart = serverLog.length;
  const started = Date.now();
  const requestHeaders = { ...(body !== undefined || rawBody ? { "Content-Type": "application/json" } : {}), ...headers };
  const res = await fetch(BASE_URL + path, {
    method,
    headers: requestHeaders,
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await res.text();
  let responseBody = null;
  try {
    responseBody = text ? JSON.parse(text) : null;
  } catch {
    responseBody = text;
  }
  const ms = Date.now() - started;
  await sleep(150); // let the trace output flush
  const trace = sanitize(serverLog.slice(logStart).trim());

  const checks = expect({ status: res.status, body: responseBody, trace }).map(([label, ok]) => ({ label, ok: !!ok }));
  const pass = checks.every((c) => c.ok);
  results.push({
    id, group, title, method, path, headers, ms, pass, checks, trace,
    requestBody: rawBody ?? body ?? null,
    status: res.status,
    responseBody,
  });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${title} -> ${res.status} (${ms} ms)`);
  if (callsModel) await sleep(PAUSE_BETWEEN_MODEL_CALLS_MS);
}

// Small helpers that build [label, boolean] checks.
const statusIs = (expected) => ({ status }) => [`HTTP ${expected}`, status === expected];
const historyIs = (n) => ({ trace }) => [`model received ${n} previous messages`, trace.includes(`history=${n}`)];
const mentions = (word) => ({ body }) => [`reply mentions "${word}"`, body?.response?.toLowerCase().includes(word.toLowerCase())];
const notMentions = (word) => ({ body }) => [`reply does not mention "${word}"`, !body?.response?.toLowerCase().includes(word.toLowerCase())];
const traceHas = (text, label) => ({ trace }) => [label, trace.includes(text)];
const all = (...fns) => (ctx) => fns.map((fn) => fn(ctx));

const ASK_LANGUAGE = "Which programming language did I say I prefer? Answer in one sentence.";

await startServer();

// ---------- Stage 1: stateless ----------
await run({
  id: "S1", group: "Stage 1: stateless", title: "Tell the stateless tutor my preferred language",
  path: "/api/stages/stateless/chat",
  body: { conversationId: "stateless-demo", prompt: "My preferred language is JavaScript. Please remember that." },
  expect: all(statusIs(200), historyIs(0)),
});
await run({
  id: "S2", group: "Stage 1: stateless", title: "Follow-up fails: the model never saw the earlier message",
  path: "/api/stages/stateless/chat",
  body: { conversationId: "stateless-demo", prompt: ASK_LANGUAGE },
  expect: all(statusIs(200), historyIs(0)),
});

// ---------- Stage 2: one shared array ----------
await run({
  id: "A1", group: "Stage 2: shared array", title: "Chat A states JavaScript",
  path: "/api/stages/array/chat",
  body: { conversationId: "chat-a", prompt: "My preferred language is JavaScript." },
  expect: all(statusIs(200), historyIs(0)),
});
await run({
  id: "A2", group: "Stage 2: shared array", title: "Chat B states Python but already receives chat A's messages",
  path: "/api/stages/array/chat",
  body: { conversationId: "chat-b", prompt: "My preferred language is Python." },
  expect: all(statusIs(200), historyIs(2), traceHas("My preferred language is JavaScript", "chat B's model input contains chat A's message (leak)")),
});
await run({
  id: "A3", group: "Stage 2: shared array", title: "Chat A asks its language and receives chat B's history too",
  path: "/api/stages/array/chat",
  body: { conversationId: "chat-a", prompt: ASK_LANGUAGE },
  expect: all(statusIs(200), historyIs(4), traceHas("My preferred language is Python", "chat A's model input contains chat B's message (leak)")),
});
await run({
  id: "A4", group: "Stage 2: shared array", title: "Clearing chat B with the array version",
  method: "DELETE", path: "/api/stages/array/conversations/chat-b", callsModel: false,
  expect: all(statusIs(204)),
});
await run({
  id: "A5", group: "Stage 2: shared array", title: "Chat A lost its history too, although only chat B was cleared",
  path: "/api/stages/array/chat",
  body: { conversationId: "chat-a", prompt: ASK_LANGUAGE },
  expect: all(statusIs(200), historyIs(0)),
});

// ---------- Stage 3: Map keyed by conversationId (final API) ----------
await run({
  id: "M1", group: "Stage 3: Map (final)", title: "Chat A: beginner, JavaScript, asks about closures",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-a", prompt: "My preferred language is JavaScript. I am a beginner learning closures. Explain closures with a small example." },
  expect: all(statusIs(200), historyIs(0)),
});
await run({
  id: "M2", group: "Stage 3: Map (final)", title: "Chat B: Python, starts with an empty history",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-b", prompt: "My preferred language is Python. I am a beginner learning loops." },
  expect: all(statusIs(200), historyIs(0)),
});
await run({
  id: "M3", group: "Stage 3: Map (final)", title: "Chat A recalls JavaScript",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-a", prompt: ASK_LANGUAGE },
  expect: all(statusIs(200), historyIs(2), mentions("JavaScript"), notMentions("Python")),
});
await run({
  id: "M4", group: "Stage 3: Map (final)", title: "Chat B recalls Python, not chat A's information",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-b", prompt: ASK_LANGUAGE },
  expect: all(statusIs(200), historyIs(2), mentions("Python"), notMentions("JavaScript"),
    ({ trace }) => ["chat B's model input has no chat A message", !trace.includes("closures")]),
});
await run({
  id: "M5", group: "Stage 3: Map (final)", title: "Simplify the previous example (uses the previous assistant message)",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-a", prompt: "Please simplify the previous example even more." },
  expect: all(statusIs(200), historyIs(4), mentions("closure"),
    ({ trace }) => ["previous assistant replies are in the model input", trace.includes("3. assistant") && trace.includes("5. assistant")]),
});
await run({
  id: "M6", group: "Stage 3: Map (final)", title: "Model failure returns 502",
  path: "/api/tutor/chat", headers: { "X-Simulate-Provider-Failure": "true" },
  body: { conversationId: "chat-a", prompt: "Give me one short practice exercise about closures." },
  expect: all(statusIs(502), historyIs(6), traceHas("[provider error]", "server logged the provider error")),
});
await run({
  id: "M7", group: "Stage 3: Map (final)", title: "After the failure chat A still has exactly 6 messages",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-a", prompt: "Give me one short practice exercise about closures." },
  expect: all(statusIs(200), historyIs(6)),
});
await run({
  id: "M8", group: "Stage 3: Map (final)", title: "Clear chat A",
  method: "DELETE", path: "/api/tutor/conversations/chat-a", callsModel: false,
  expect: all(statusIs(204)),
});
await run({
  id: "M9", group: "Stage 3: Map (final)", title: "Chat A after clearing starts with an empty history",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-a", prompt: ASK_LANGUAGE },
  expect: all(statusIs(200), historyIs(0)),
});
await run({
  id: "M10", group: "Stage 3: Map (final)", title: "Chat B is unaffected by clearing chat A",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-b", prompt: "Remind me: which language do I prefer, and what topic am I learning?" },
  expect: all(statusIs(200), historyIs(4), mentions("Python")),
});

// ---------- Validation (no model call) ----------
const noModelCall = ({ trace }) => ["model was not called", !trace.includes("[model input]")];
await run({
  id: "V1", group: "Validation", title: "Missing conversationId", callsModel: false,
  path: "/api/tutor/chat", body: { prompt: "Explain closures." },
  expect: all(statusIs(400), noModelCall),
});
await run({
  id: "V2", group: "Validation", title: "Empty prompt (only spaces)", callsModel: false,
  path: "/api/tutor/chat", body: { conversationId: "chat-a", prompt: "   " },
  expect: all(statusIs(400), noModelCall),
});
await run({
  id: "V3", group: "Validation", title: "conversationId with spaces and symbols", callsModel: false,
  path: "/api/tutor/chat", body: { conversationId: "chat a!", prompt: "Hello" },
  expect: all(statusIs(400), noModelCall),
});
await run({
  id: "V4", group: "Validation", title: "conversationId longer than 100 characters", callsModel: false,
  path: "/api/tutor/chat", body: { conversationId: "x".repeat(101), prompt: "Hello" },
  expect: all(statusIs(400), noModelCall),
});
await run({
  id: "V5", group: "Validation", title: "Malformed JSON body", callsModel: false,
  path: "/api/tutor/chat", rawBody: '{"conversationId": "chat-a", "prompt": ',
  expect: all(statusIs(400), noModelCall),
});
await run({
  id: "V6", group: "Validation", title: "DELETE with an invalid conversationId", callsModel: false,
  method: "DELETE", path: `/api/tutor/conversations/${encodeURIComponent("bad id!")}`,
  expect: all(statusIs(400)),
});

// ---------- Restart ----------
await stopServer();
await startServer();
await run({
  id: "R1", group: "Restart", title: "After a server restart chat B's Map history is gone",
  path: "/api/tutor/chat",
  body: { conversationId: "chat-b", prompt: ASK_LANGUAGE },
  expect: all(statusIs(200), historyIs(0)),
});

await stopServer();

// ---------- Write evidence ----------
const passed = results.filter((r) => r.pass).length;
const finishedAt = RECHECK ? saved.finishedAt : new Date().toISOString();
const model = RECHECK ? saved.model : process.env.GEMINI_MODEL;
await writeFile("evidence/api-test-results.json", JSON.stringify({ title: "Assignment 01: Memory-Enabled Coding Tutor (live API tests)", finishedAt, model, passed, total: results.length, results, serverLog: sanitize(serverLog) }, null, 2));
await writeFile("evidence/server-trace.txt", sanitize(serverLog));

const fence = (lang, content) => "```" + lang + "\n" + content + "\n```";
let md = `# Assignment 01: live API test results\n\n`;
md += `Generated by \`npm run evidence\` on ${finishedAt} against \`${model}\`. `;
md += `**${passed}/${results.length} cases passed.** Synthetic data only; no credentials are included.\n\n`;
md += `| ID | Stage | Case | Status | Result |\n| --- | --- | --- | --- | --- |\n`;
for (const r of results) md += `| ${r.id} | ${r.group} | ${r.title} | ${r.status} | ${r.pass ? "PASS" : "FAIL"} |\n`;
for (const r of results) {
  md += `\n## ${r.id}: ${r.title} (${r.pass ? "PASS" : "FAIL"})\n\n`;
  md += `**Request:** \`${r.method} ${r.path}\``;
  if (Object.keys(r.headers).length) md += ` with header \`${Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`).join(", ")}\``;
  md += "\n\n";
  if (r.requestBody !== null) md += fence("json", typeof r.requestBody === "string" ? r.requestBody : JSON.stringify(r.requestBody, null, 2)) + "\n\n";
  md += `**Response:** HTTP ${r.status} in ${r.ms} ms\n\n`;
  md += (r.responseBody === null ? "_(empty body)_" : fence("json", JSON.stringify(r.responseBody, null, 2))) + "\n\n";
  if (r.trace) md += `**Server trace (what the model received):**\n\n${fence("text", r.trace)}\n\n`;
  md += `**Checks:** ${r.checks.map((c) => `${c.ok ? "✅" : "❌"} ${c.label}`).join("; ")}\n`;
}
await writeFile("evidence/api-test-results.md", sanitize(md));
console.log(`\n${passed}/${results.length} passed. Evidence written to evidence/.`);
process.exit(passed === results.length ? 0 : 1);
