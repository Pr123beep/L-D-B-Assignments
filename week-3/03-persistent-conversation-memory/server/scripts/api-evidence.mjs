// Live end-to-end test run: real Gemini model + local MongoDB (Docker container course-mongo).
// Uses its own database (week3_conversations_evidence), which is reset at the start.
// Restarts the server once, then starts a second instance with an unreachable MongoDB
// to show the controlled 500. Writes sanitized evidence to ../evidence/.
// Usage: npm run evidence            (needs a filled .env and MongoDB running)
//        npm run evidence -- --recheck (re-evaluate checks on the saved results, no new calls)
import { spawn, execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

const PORT = 4313;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const EVIDENCE_DB = "week3_conversations_evidence";
const UNREACHABLE_MONGODB_URI = "mongodb://127.0.0.1:27099"; // nothing listens here
const MONGO_CONTAINER = process.env.MONGO_CONTAINER || "course-mongo";
const PAUSE_BETWEEN_MODEL_CALLS_MS = 4500;
const OUT = "../evidence";

const RECHECK = process.argv.includes("--recheck");
const saved = RECHECK ? JSON.parse(await readFile(`${OUT}/api-test-results.json`, "utf8")) : null;

let server;
let serverLog = RECHECK ? saved.serverLog ?? "" : "";
let evidenceDb; // direct read-only view of the database for the checks
const results = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function sanitize(text) {
  let clean = String(text);
  if (process.env.GEMINI_API_KEY) clean = clean.replaceAll(process.env.GEMINI_API_KEY, "[REDACTED]");
  return clean.replace(/\b(AIza[\w-]{20,}|AQ\.[\w-]{20,})/g, "[REDACTED]");
}

async function startServer(extraEnv = {}, label = "server started") {
  if (RECHECK) return;
  serverLog += `\n========== ${label} ==========\n`;
  server = spawn(process.execPath, ["src/server.js"], {
    env: {
      ...process.env,
      PORT: String(PORT),
      MONGODB_DB: EVIDENCE_DB,
      TRACE_MODEL_INPUT: "true",
      ENABLE_FAILURE_SIMULATION: "true",
      ...extraEnv,
    },
  });
  server.stdout.on("data", (chunk) => (serverLog += chunk));
  server.stderr.on("data", (chunk) => (serverLog += chunk));
  for (let i = 0; i < 75; i++) {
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
  serverLog += "========== server process stopped ==========\n";
}

// What is in the database right now (used by the checks).
async function dbSnapshot() {
  const conversations = await evidenceDb.collection("conversations").find().sort({ _id: 1 }).toArray();
  const counts = await evidenceDb
    .collection("messages")
    .aggregate([{ $group: { _id: "$conversationId", n: { $sum: 1 } } }])
    .toArray();
  return {
    conversations: conversations.map((c) => ({
      _id: c._id,
      title: c.title,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
    messageCounts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
  };
}

async function run({ id, group, title, method = "POST", path, body, rawBody, headers = {}, expect, callsModel = false }) {
  const previous = (caseId) => results.find((r) => r.id === caseId);
  if (RECHECK) {
    const old = saved.results.find((r) => r.id === id);
    const checks = expect({ status: old.status, body: old.responseBody, trace: old.trace, db: old.db, previous })
      .map(([label, ok]) => ({ label, ok: !!ok }));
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
  await sleep(150);
  const trace = sanitize(serverLog.slice(logStart).trim());
  const db = await dbSnapshot();

  const checks = expect({ status: res.status, body: responseBody, trace, db, previous }).map(([label, ok]) => ({ label, ok: !!ok }));
  const pass = checks.every((c) => c.ok);
  results.push({ id, group, title, method, path, headers, ms, pass, checks, trace, db, requestBody: rawBody ?? body ?? null, status: res.status, responseBody });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} ${title} -> ${res.status} (${ms} ms)`);
  if (callsModel) await sleep(PAUSE_BETWEEN_MODEL_CALLS_MS);
}

// ---- check helpers: each returns [label, boolean] ----
const statusIs = (expected) => ({ status }) => [`HTTP ${expected}`, status === expected];
const historyIs = (n) => ({ trace }) => [`model received ${n} previous messages`, trace.includes(`history=${n}`)];
const mentions = (word) => ({ body }) => [`reply mentions "${word}"`, body?.response?.toLowerCase().includes(word.toLowerCase())];
const messagesInDb = (conversationId, n) => ({ db }) => [`${n} message documents for ${conversationId}`, (db.messageCounts[conversationId] ?? 0) === n];
const conversationsInDb = (n) => ({ db }) => [`${n} conversation document(s) in total`, db.conversations.length === n];
const noModelCall = ({ trace }) => ["model was not called", !trace.includes("[model input]")];
const conv = (db, id) => db.conversations.find((c) => c._id === id);
const all = (...fns) => (ctx) => fns.map((fn) => fn(ctx));

const FIRST_PROMPT = "My preferred language is JavaScript. I am a beginner learning closures. Explain closures with a tiny example.";

// ---- prepare: empty evidence database ----
if (!RECHECK) {
  const connection = await mongoose.createConnection(MONGODB_URI, { dbName: EVIDENCE_DB }).asPromise();
  await connection.dropDatabase();
  evidenceDb = connection.db;
  await startServer({}, "server started (first run)");
}

await run({
  id: "P1", group: "Persistence and isolation", title: "Fresh ID, successful first turn", callsModel: true,
  path: "/api/tutor/chat", body: { conversationId: "chat-js", prompt: FIRST_PROMPT },
  expect: all(statusIs(200), historyIs(0), conversationsInDb(1), messagesInDb("chat-js", 2),
    ({ db }) => ["title = first prompt (max 100 chars)", conv(db, "chat-js")?.title === FIRST_PROMPT.slice(0, 100)]),
});
await run({
  id: "P2", group: "Persistence and isolation", title: "Second turn, same ID: same metadata, four messages", callsModel: true,
  path: "/api/tutor/chat", body: { conversationId: "chat-js", prompt: "Which programming language did I say I prefer? Answer in one sentence." },
  expect: all(statusIs(200), historyIs(2), mentions("JavaScript"), conversationsInDb(1), messagesInDb("chat-js", 4),
    ({ db, previous }) => {
      const before = conv(previous("P1").db, "chat-js");
      const now = conv(db, "chat-js");
      return ["title and createdAt unchanged, updatedAt newer", now.title === before.title && now.createdAt === before.createdAt && now.updatedAt > before.updatedAt];
    }),
});
await run({
  id: "P3", group: "Persistence and isolation", title: "Different ID: no messages from the first conversation", callsModel: true,
  path: "/api/tutor/chat", body: { conversationId: "chat-py", prompt: "My preferred language is Python. In one sentence: what did we talk about before this message?" },
  expect: all(statusIs(200), historyIs(0), ({ trace }) => ["chat-js text is not in the model input", !trace.includes("closures")],
    conversationsInDb(2), messagesInDb("chat-py", 2), messagesInDb("chat-js", 4)),
});
await run({
  id: "P4", group: "History API", title: "List conversations, latest activity first",
  method: "GET", path: "/api/conversations",
  expect: all(statusIs(200), noModelCall,
    ({ body }) => ["order is chat-py, chat-js", JSON.stringify(body?.map((c) => c.id)) === JSON.stringify(["chat-py", "chat-js"])],
    ({ body }) => ["each item has only id, title, updatedAt", body?.every((c) => Object.keys(c).sort().join() === "id,title,updatedAt")],
    ({ body }) => ["titles are the first prompts", body?.[1]?.title === FIRST_PROMPT.slice(0, 100)]),
});
await run({
  id: "P5", group: "History API", title: "Read an existing conversation in chronological order",
  method: "GET", path: "/api/conversations/chat-js/messages",
  expect: all(statusIs(200), noModelCall,
    ({ body }) => ["4 messages: user, assistant, user, assistant", body?.messages?.map((m) => m.role).join() === "user,assistant,user,assistant"],
    ({ body }) => ["first message is the first prompt", body?.messages?.[0]?.content === FIRST_PROMPT],
    ({ body }) => ["messages contain only role and content", body?.messages?.every((m) => Object.keys(m).sort().join() === "content,role")]),
});
await run({
  id: "P6", group: "History API", title: "Read an unknown conversation",
  method: "GET", path: "/api/conversations/unknown-conversation/messages",
  expect: all(statusIs(404), noModelCall),
});
await run({
  id: "P7", group: "History API", title: "Read with an invalid ID",
  method: "GET", path: `/api/conversations/${encodeURIComponent("bad id!")}/messages`,
  expect: all(statusIs(400)),
});
await run({
  id: "F1", group: "Failures and validation", title: "Provider failure: no new successful turn written", callsModel: true,
  path: "/api/tutor/chat", headers: { "X-Simulate-Provider-Failure": "true" },
  body: { conversationId: "chat-js", prompt: "Give me one short practice exercise about closures." },
  expect: all(statusIs(502), historyIs(4), messagesInDb("chat-js", 4),
    ({ db, previous }) => ["chat-js updatedAt unchanged", conv(db, "chat-js").updatedAt === conv(previous("P3").db, "chat-js").updatedAt]),
});
await run({
  id: "F2", group: "Failures and validation", title: "Missing conversationId",
  path: "/api/tutor/chat", body: { prompt: "Explain closures." },
  expect: all(statusIs(400), noModelCall, conversationsInDb(2)),
});
await run({
  id: "F3", group: "Failures and validation", title: "Empty prompt",
  path: "/api/tutor/chat", body: { conversationId: "chat-new", prompt: "  " },
  expect: all(statusIs(400), noModelCall, conversationsInDb(2)),
});
await run({
  id: "F4", group: "Failures and validation", title: "Invalid conversationId characters",
  path: "/api/tutor/chat", body: { conversationId: "chat/../x", prompt: "Hello" },
  expect: all(statusIs(400), noModelCall, conversationsInDb(2)),
});
await run({
  id: "F5", group: "Failures and validation", title: "Malformed JSON",
  path: "/api/tutor/chat", rawBody: '{"conversationId": "chat-js", ',
  expect: all(statusIs(400), noModelCall),
});

// ---- restart the backend: history must survive ----
await stopServer();
await startServer({}, "server restarted (same database)");
await run({
  id: "R1", group: "Restart persistence", title: "After restart, stored history informs the reply", callsModel: true,
  path: "/api/tutor/chat",
  body: { conversationId: "chat-js", prompt: "Which language do I prefer and which topic am I learning? Answer in one sentence." },
  expect: all(statusIs(200), historyIs(4), mentions("JavaScript"), mentions("closure"), messagesInDb("chat-js", 6)),
});
await run({
  id: "R2", group: "Restart persistence", title: "List after restart: chat-js is now the latest",
  method: "GET", path: "/api/conversations",
  expect: all(statusIs(200), ({ body }) => ["order is chat-js, chat-py", JSON.stringify(body?.map((c) => c.id)) === JSON.stringify(["chat-js", "chat-py"])]),
});
await stopServer();

// ---- database unavailable: same code, MongoDB URI that nothing listens on ----
await startServer({ MONGODB_URI: UNREACHABLE_MONGODB_URI }, `server started with an unreachable database (${UNREACHABLE_MONGODB_URI})`);
await run({
  id: "D1", group: "Database unavailable", title: "Health shows the database is disconnected",
  method: "GET", path: "/api/health",
  expect: all(statusIs(200), ({ body }) => ["database: disconnected", body?.database === "disconnected"]),
});
await run({
  id: "D2", group: "Database unavailable", title: "Chat request: controlled 500, model not called",
  path: "/api/tutor/chat", body: { conversationId: "chat-js", prompt: "Are you there?" },
  expect: all(statusIs(500), noModelCall, ({ body }) => ["error message, no response field", !!body?.error && body.response === undefined],
    messagesInDb("chat-js", 6)),
});
await run({
  id: "D3", group: "Database unavailable", title: "List conversations: controlled 500",
  method: "GET", path: "/api/conversations",
  expect: all(statusIs(500)),
});
await run({
  id: "D4", group: "Database unavailable", title: "Read messages: controlled 500",
  method: "GET", path: "/api/conversations/chat-js/messages",
  expect: all(statusIs(500)),
});
await stopServer();

// ---- database records shown with mongosh inside the Docker container ----
if (!RECHECK) {
  const mongoshScript = `
print("> db.conversations.find().sort({ updatedAt: -1 })");
printjson(db.conversations.find().sort({ updatedAt: -1 }).toArray());
print("\\n> db.messages.find().sort({ conversationId: 1, createdAt: 1, _id: 1 })");
printjson(db.messages.find().sort({ conversationId: 1, createdAt: 1, _id: 1 }).toArray());
print("\\n> message count per conversation");
printjson(db.messages.aggregate([{ $group: { _id: "$conversationId", messages: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray());
print("\\n> db.messages.getIndexes()");
printjson(db.messages.getIndexes());
print("\\n> query plan of the history read: find({ conversationId: 'chat-js' }).sort({ createdAt: 1, _id: 1 })");
const plan = db.messages.find({ conversationId: "chat-js" }).sort({ createdAt: 1, _id: 1 }).explain().queryPlanner.winningPlan;
printjson({ stage: plan.stage, inputStage: plan.inputStage && { stage: plan.inputStage.stage, indexName: plan.inputStage.indexName } });
`;
  let records;
  try {
    records = execFileSync("docker", ["exec", MONGO_CONTAINER, "mongosh", "--quiet", EVIDENCE_DB, "--eval", mongoshScript], { encoding: "utf8" });
  } catch (error) {
    records = `Could not run mongosh in container ${MONGO_CONTAINER}: ${error.message}`;
  }
  const header = `$ docker exec ${MONGO_CONTAINER} mongosh --quiet ${EVIDENCE_DB} --eval '<queries below>'\n` +
    `# Synthetic test data written by npm run evidence (${new Date().toISOString()})\n\n`;
  await writeFile(`${OUT}/db-records.txt`, sanitize(header + records));
  await mongoose.disconnect();
  await Promise.all(mongoose.connections.map((c) => c.close()));
}

// ---- write evidence ----
const passed = results.filter((r) => r.pass).length;
const finishedAt = RECHECK ? saved.finishedAt : new Date().toISOString();
const model = RECHECK ? saved.model : process.env.GEMINI_MODEL;
const title = "Assignment 03: Persistent AI Conversation History (live API tests)";
await writeFile(`${OUT}/api-test-results.json`, JSON.stringify({ title, finishedAt, model, database: EVIDENCE_DB, passed, total: results.length, results, serverLog: sanitize(serverLog) }, null, 2));
await writeFile(`${OUT}/server-trace.txt`, sanitize(serverLog));

const fence = (lang, content) => "```" + lang + "\n" + content + "\n```";
let md = `# ${title}\n\n`;
md += `Generated by \`npm run evidence\` (in \`server/\`) on ${finishedAt} against \`${model}\` and MongoDB database \`${EVIDENCE_DB}\`. `;
md += `**${passed}/${results.length} cases passed.** Synthetic data only; no credentials are included. Database records: [db-records.txt](db-records.txt).\n\n`;
md += `| ID | Group | Case | Status | Result |\n| --- | --- | --- | --- | --- |\n`;
for (const r of results) md += `| ${r.id} | ${r.group} | ${r.title} | ${r.status} | ${r.pass ? "PASS" : "FAIL"} |\n`;
for (const r of results) {
  md += `\n## ${r.id}: ${r.title} (${r.pass ? "PASS" : "FAIL"})\n\n`;
  md += `**Request:** \`${r.method} ${r.path}\``;
  if (Object.keys(r.headers).length) md += ` with header \`${Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`).join(", ")}\``;
  md += "\n\n";
  if (r.requestBody !== null) md += fence("json", typeof r.requestBody === "string" ? r.requestBody : JSON.stringify(r.requestBody, null, 2)) + "\n\n";
  md += `**Response:** HTTP ${r.status} in ${r.ms} ms\n\n`;
  md += (r.responseBody === null ? "_(empty body)_" : fence("json", JSON.stringify(r.responseBody, null, 2))) + "\n\n";
  if (r.trace) md += `**Server output during the request (model input / errors):**\n\n${fence("text", r.trace)}\n\n`;
  md += `**Database after the request:** ${Object.entries(r.db.messageCounts).map(([k, v]) => `${k}: ${v} messages`).join(", ") || "empty"}; `;
  md += `${r.db.conversations.length} conversation document(s)\n\n`;
  md += `**Checks:** ${r.checks.map((c) => `${c.ok ? "✅" : "❌"} ${c.label}`).join("; ")}\n`;
}
await writeFile(`${OUT}/api-test-results.md`, sanitize(md));
console.log(`\n${passed}/${results.length} passed. Evidence written to ${OUT}/.`);
process.exit(passed === results.length ? 0 : 1);
