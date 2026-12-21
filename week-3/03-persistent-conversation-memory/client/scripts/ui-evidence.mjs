// Browser test run for the bonus client: chats reopen from MongoDB after a page
// refresh and after a backend restart. Uses the installed Google Chrome.
// Starts ../server (database week3_conversations_ui_evidence, emptied first through the API)
// and this Vite app on spare ports. Writes ../evidence/ui-test-results.md and screenshots.
// Usage: npm run evidence   (needs ../server/.env filled in and MongoDB running)
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const BACKEND_PORT = 4323;
const CLIENT_PORT = 5323;
const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;
const APP_URL = `http://127.0.0.1:${CLIENT_PORT}`;
const UI_DB = "week3_conversations_ui_evidence";
const OUT = "../evidence";
const SHOTS = `${OUT}/screenshots`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sanitize = (text) => String(text).replace(/\b(AIza[\w-]{20,}|AQ\.[\w-]{20,})/g, "[REDACTED]");
let backend;
let backendLog = "";
const network = [];
const cases = [];

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).status < 500) return;
    } catch {
      // not up yet
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function startBackend(label) {
  backendLog += `\n========== ${label} ==========\n`;
  backend = spawn(process.execPath, ["src/server.js"], {
    cwd: "../server",
    env: { ...process.env, PORT: String(BACKEND_PORT), MONGODB_DB: UI_DB, TRACE_MODEL_INPUT: "true" },
  });
  backend.stdout.on("data", (c) => (backendLog += c));
  backend.stderr.on("data", (c) => (backendLog += c));
  await waitFor(`${BACKEND_URL}/api/health`);
}

async function stopBackend() {
  const exited = new Promise((resolve) => backend.once("exit", resolve));
  backend.kill("SIGTERM");
  await exited;
  backendLog += "========== backend process stopped ==========\n";
}

const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"], {
  env: { ...process.env, CLIENT_PORT: String(CLIENT_PORT), API_PROXY_TARGET: BACKEND_URL },
});
process.on("exit", (code) => {
  backend?.kill("SIGTERM");
  vite.kill("SIGTERM");
  if (code !== 0) console.error(`\n--- backend output (for debugging) ---\n${sanitize(backendLog).slice(-3000)}`);
});

await startBackend("backend started");
await waitFor(APP_URL);

// Start from an empty UI-evidence database, using the API itself.
for (const conversation of await (await fetch(`${BACKEND_URL}/api/conversations`)).json()) {
  await fetch(`${BACKEND_URL}/api/tutor/conversations/${conversation.id}`, { method: "DELETE" });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

// Network tab: record every /api call the page makes.
page.on("response", async (response) => {
  const url = new URL(response.url());
  if (!url.pathname.startsWith("/api/")) return;
  const request = response.request();
  network.push({
    method: request.method(),
    path: url.pathname,
    requestBody: request.postData() ? JSON.parse(request.postData()) : null,
    status: response.status(),
    responseBody: await response.json().catch(() => null),
  });
});

const activeId = () => page.locator("[data-testid=conversation-id] code").innerText();
const messageCount = () => page.locator(".transcript .message").count();
const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
const chatTitles = () => page.locator(".chat-item .chat-title").allInnerTexts();

function check(caseId, title, checks) {
  const pass = checks.every(([, ok]) => ok);
  cases.push({ caseId, title, pass, checks: checks.map(([label, ok]) => ({ label, ok: !!ok })) });
  console.log(`${pass ? "PASS" : "FAIL"} ${caseId} ${title}`);
  for (const [label, ok] of checks) if (!ok) console.log(`   failed: ${label}`);
}

async function send(prompt) {
  const logStart = backendLog.length;
  await page.locator(".composer textarea").fill(prompt);
  const responsePromise = page.waitForResponse((r) => r.url().endsWith("/api/tutor/chat"), { timeout: 90_000 });
  await page.locator(".composer button[type=submit]").click();
  const response = await responsePromise;
  await page.locator(".loading").waitFor({ state: "detached" }).catch(() => {});
  await sleep(300);
  const result = {
    conversationId: JSON.parse(response.request().postData()).conversationId,
    status: response.status(),
    body: await response.json().catch(() => null),
    trace: sanitize(backendLog.slice(logStart).trim()),
  };
  await sleep(4000); // spacing for free-tier rate limits
  return result;
}

const waitForSavedList = () => page.waitForResponse((r) => r.url().endsWith("/api/conversations") && r.request().method() === "GET");

// ---- U1: two chats, each saved after its first successful turn ----
let listLoaded = waitForSavedList();
await page.goto(APP_URL);
await listLoaded;
const idA = await activeId();
const a1 = await send("My preferred language is JavaScript. Explain closures in two sentences.");
await page.getByRole("button", { name: "+ New Chat" }).click();
const idB = await activeId();
const b1 = await send("My preferred language is Python. What is a list comprehension? One sentence.");
await shot("ui-01-two-chats-before-refresh");
check("U1", "Two chats created and answered", [
  ["chat A and chat B have different UUIDs", idA !== idB],
  ["both turns returned 200", a1.status === 200 && b1.status === 200],
  ["chat B's model input had no history (history=0)", b1.trace.includes("history=0")],
]);

// ---- U2: refresh the page -> chat list comes back from MongoDB ----
listLoaded = waitForSavedList();
await page.reload();
const listResponse = await listLoaded;
const savedList = await listResponse.json();
await page.locator(".chat-item").nth(2).waitFor();
const titlesAfterRefresh = await chatTitles();
await shot("ui-02-after-refresh-list-from-mongodb");
check("U2", "Page refresh: saved chats are listed again (GET /api/conversations)", [
  ["GET /api/conversations returned chat B then chat A", JSON.stringify(savedList.map((c) => c.id)) === JSON.stringify([idB, idA])],
  ["sidebar shows a fresh chat plus the 2 saved chats", titlesAfterRefresh.length === 3],
  ["saved titles come from the first prompts", titlesAfterRefresh[1].startsWith("My preferred language is Python") && titlesAfterRefresh[2].startsWith("My preferred language is JavaScript")],
]);

// ---- U3: open chat A -> its messages are fetched ----
const messagesResponse = page.waitForResponse((r) => r.url().includes(`/api/conversations/${idA}/messages`));
await page.locator(".chat-item").nth(2).click();
const messagesBody = await (await messagesResponse).json();
await page.locator(".message.assistant").first().waitFor();
await shot("ui-03-chat-a-reopened-from-mongodb");
check("U3", "Reopen chat A: transcript loaded from GET /api/conversations/:id/messages", [
  ["active chat is chat A", (await activeId()) === idA],
  ["API returned user + assistant in order", messagesBody.messages.map((m) => m.role).join() === "user,assistant"],
  ["transcript shows 2 messages", (await messageCount()) === 2],
]);

// ---- U4: restart the backend, reload, reopen A and ask a follow-up ----
await stopBackend();
await startBackend("backend restarted (same database)");
listLoaded = waitForSavedList();
await page.reload();
await listLoaded;
await page.locator(".chat-item").nth(2).waitFor();
await page.locator(".chat-item").nth(2).click();
await page.locator(".message.assistant").first().waitFor();
const a2 = await send("Which programming language do I prefer? Answer in one sentence.");
await page.locator(".message.assistant").nth(1).waitFor();
await shot("ui-04-follow-up-after-backend-restart");
check("U4", "After a backend restart, chat A's stored history informs the reply", [
  ["follow-up used chat A's UUID", a2.conversationId === idA],
  ["model input contained the 2 stored messages (history=2)", a2.trace.includes("history=2")],
  ["reply mentions JavaScript", a2.body?.response?.toLowerCase().includes("javascript")],
  ["transcript now has 4 messages", (await messageCount()) === 4],
]);

// ---- U5: chat B is still isolated after the restart ----
await page.locator(".chat-item", { hasText: "My preferred language is Python" }).click();
await page.locator(".message.assistant").first().waitFor();
const bText = await page.locator(".transcript").innerText();
await shot("ui-05-chat-b-still-separate");
check("U5", "Chat B reopened after restart: only its own messages", [
  ["chat B shows 2 messages", (await messageCount()) === 2],
  ["no chat A text in chat B", !bText.includes("closures")],
]);

await browser.close();
await stopBackend();
vite.kill("SIGTERM");

// ---- write evidence ----
const passed = cases.filter((c) => c.pass).length;
const finishedAt = new Date().toISOString();
const label = (id) => (id === idA ? "chat A" : id === idB ? "chat B" : "-");
let md = `# Assignment 03 bonus: React client reopening saved chats\n\n`;
md += `Generated by \`npm run evidence\` (in \`client/\`) on ${finishedAt} (Chrome via playwright-core, database \`${UI_DB}\`). `;
md += `**${passed}/${cases.length} cases passed.** Synthetic data only.\n\n`;
md += `- Chat A conversationId: \`${idA}\`\n- Chat B conversationId: \`${idB}\`\n\n`;
md += `| ID | Case | Result | Checks |\n| --- | --- | --- | --- |\n`;
for (const c of cases) md += `| ${c.caseId} | ${c.title} | ${c.pass ? "PASS" : "FAIL"} | ${c.checks.map((k) => `${k.ok ? "✅" : "❌"} ${k.label}`).join("<br>")} |\n`;
md += `\n## Network log (API calls made by the page)\n\n| # | Request | conversationId | Status | Response (shortened) |\n| --- | --- | --- | --- | --- |\n`;
network.forEach((n, i) => {
  const id = n.requestBody?.conversationId ?? (n.path.match(/conversations\/([^/]+)/)?.[1] ?? "");
  const summary = JSON.stringify(n.responseBody ?? "(empty)").replace(/\|/g, "\\|").slice(0, 120);
  md += `| ${i + 1} | \`${n.method} ${n.path}\` | ${id ? `\`${id.slice(0, 8)}…\` (${label(id)})` : "-"} | ${n.status} | ${summary} |\n`;
});
md += `\nThe page is served by Vite in development mode, where React StrictMode runs the load effect twice, so \`GET /api/conversations\` can appear twice per page load. The first response is ignored by the effect's cleanup flag.\n`;
md += `\n## Backend output (model inputs and restart)\n\n\`\`\`text\n${sanitize(backendLog).trim()}\n\`\`\`\n`;
await writeFile(`${OUT}/ui-test-results.md`, md);
console.log(`\n${passed}/${cases.length} passed.`);
process.exit(passed === cases.length ? 0 : 1);
