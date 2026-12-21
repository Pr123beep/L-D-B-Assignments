// Browser test run for the multi-chat UI (uses the installed Google Chrome).
// Starts the Assignment 01 backend + this Vite app on spare ports, drives the UI,
// records every /api request (like the browser Network tab) and saves screenshots.
// Usage: npm run evidence   (needs ../01-memory-enabled-tutor/.env filled in)
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const BACKEND_PORT = 4321;
const CLIENT_PORT = 5322;
const APP_URL = `http://127.0.0.1:${CLIENT_PORT}`;
const SHOTS = "evidence/screenshots";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let backendLog = "";
const network = []; // one entry per API call, like the Network tab
const cases = [];

function sanitize(text) {
  return String(text).replace(/\b(AIza[\w-]{20,}|AQ\.[\w-]{20,})/g, "[REDACTED]");
}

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

// ---- start backend (Assignment 01) and the Vite dev server ----
const backend = spawn(process.execPath, ["src/server.js"], {
  cwd: "../01-memory-enabled-tutor",
  env: { ...process.env, PORT: String(BACKEND_PORT), TRACE_MODEL_INPUT: "true", ENABLE_FAILURE_SIMULATION: "true" },
});
backend.stdout.on("data", (c) => (backendLog += c));
backend.stderr.on("data", (c) => (backendLog += c));
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"], {
  env: { ...process.env, CLIENT_PORT: String(CLIENT_PORT), API_PROXY_TARGET: `http://127.0.0.1:${BACKEND_PORT}` },
});
// Always stop both child processes, even if a step throws.
process.on("exit", () => {
  backend.kill("SIGTERM");
  vite.kill("SIGTERM");
});
await waitFor(`http://127.0.0.1:${BACKEND_PORT}/api/health`);
await waitFor(APP_URL);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

// ---- helpers ----
const activeId = () => page.locator("[data-testid=conversation-id] code").innerText();
const messageCount = () => page.locator(".transcript .message").count();
const assistantCount = () => page.locator(".transcript .message.assistant").count();
const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

function check(caseId, title, checks) {
  const pass = checks.every(([, ok]) => ok);
  cases.push({ caseId, title, pass, checks: checks.map(([label, ok]) => ({ label, ok: !!ok })) });
  console.log(`${pass ? "PASS" : "FAIL"} ${caseId} ${title}`);
  for (const [label, ok] of checks) if (!ok) console.log(`   failed: ${label}`);
}

// Type a prompt, click Send and wait for the API response. Returns the network entry.
async function send(step, prompt, { switchToTitleWhileWaiting } = {}) {
  const logStart = backendLog.length;
  await page.locator(".composer textarea").fill(prompt);
  const responsePromise = page.waitForResponse((r) => r.url().endsWith("/api/tutor/chat"), { timeout: 90_000 });
  await page.locator(".composer button[type=submit]").click();
  if (switchToTitleWhileWaiting) {
    await page.locator(".chat-item", { hasText: switchToTitleWhileWaiting }).click();
    await shot("06-switch-during-loading");
  }
  const response = await responsePromise;
  const entry = {
    step,
    method: "POST",
    path: "/api/tutor/chat",
    requestBody: JSON.parse(response.request().postData()),
    status: response.status(),
    responseBody: await response.json().catch(() => null),
  };
  await sleep(300);
  entry.modelInputTrace = sanitize(backendLog.slice(logStart).trim());
  network.push(entry);
  await sleep(2500); // spacing for free-tier rate limits
  return entry;
}

// ---- C1: new chat A, two messages share one UUID ----
await page.goto(APP_URL);
await page.locator("[data-testid=conversation-id] code").waitFor();
const idA = await activeId();
await shot("01-initial-chat");
const a1 = await send("C1 chat A message 1", "My preferred language is JavaScript and I am preparing for a React interview.");
const a2 = await send("C1 chat A message 2", "In one sentence, what is a React hook?");
await page.locator(".message.assistant").nth(1).waitFor();
await shot("02-chat-a-two-messages");
check("C1", "Chat A: two messages use the same UUID", [
  ["first request uses chat A's UUID", a1.requestBody.conversationId === idA],
  ["second request uses the same UUID", a2.requestBody.conversationId === idA],
  ["both requests succeeded (200)", a1.status === 200 && a2.status === 200],
  ["UUID format", /^[0-9a-f-]{36}$/.test(idA)],
  ["chat A shows 4 messages", (await messageCount()) === 4],
]);

// ---- C2: New Chat B gets a new ID and a blank transcript ----
await page.getByRole("button", { name: "+ New Chat" }).click();
const idB = await activeId();
await shot("03-new-chat-b-blank");
check("C2", "New Chat B: new ID and blank transcript", [
  ["chat B has a different UUID", idB !== idA],
  ["chat B transcript is empty", (await messageCount()) === 0],
  ["sidebar lists 2 chats", (await page.locator(".chat-item").count()) === 2],
]);

// ---- C3: a question in B that refers only to A gets no A history ----
const b1 = await send("C3 chat B question about chat A", "Which programming language did I say I prefer, and what am I preparing for?");
await page.locator(".message.assistant").first().waitFor();
await shot("04-chat-b-no-history-from-a");
check("C3", "Chat B question about A: no A history supplied", [
  ["request uses chat B's UUID", b1.requestBody.conversationId === idB],
  ["model input for B has history=0", b1.modelInputTrace.includes("history=0")],
  ["model input for B does not contain chat A's text", !b1.modelInputTrace.includes("React interview")],
]);

// ---- C4: switch back to A, transcript restored, follow-up uses A's ID ----
await page.locator(".chat-item", { hasText: "My preferred language is JavaScript" }).click();
const restoredCount = await messageCount();
await shot("05-switch-back-to-a-restored");
const a3 = await send("C4 chat A follow-up", "Give me one more tip for that interview, in one sentence.");
check("C4", "Switch back to A: transcript restored, follow-up uses A ID", [
  ["active ID is chat A again", (await activeId()) === idA],
  ["chat A transcript restored (4 messages)", restoredCount === 4],
  ["follow-up request uses chat A's UUID", a3.requestBody.conversationId === idA],
  ["model input has chat A's 4 previous messages", a3.modelInputTrace.includes("history=4")],
]);

// ---- C5: switch chats while a request is pending ----
const bTitle = await page.locator(".chat-item").nth(0).locator(".chat-title").innerText(); // newest first = chat B
const a4 = await send("C5 chat A message while switching to B", "Name one common React interview question.", {
  switchToTitleWhileWaiting: bTitle,
});
await sleep(300);
const bCountAfterReply = await messageCount();
const activeAfterReply = await activeId();
await shot("07-chat-b-unchanged-after-reply");
await page.locator(".chat-item", { hasText: "My preferred language is JavaScript" }).click();
const aCountAfterReply = await assistantCount();
await shot("08-reply-landed-in-chat-a");
check("C5", "Switch during loading: reply routed to the originating chat", [
  ["request used chat A's UUID", a4.requestBody.conversationId === idA],
  ["user switched to chat B while waiting", activeAfterReply === idB],
  ["chat B still has only its 2 messages", bCountAfterReply === 2],
  ["chat A received the reply (4 assistant messages)", aCountAfterReply === 4],
]);

// ---- C6: backend returns 502 -> visible error, no fabricated reply ----
await page.locator(".chat-item", { hasText: "Which programming language" }).click();
await page.route("**/api/tutor/chat", (route) =>
  route.continue({ headers: { ...route.request().headers(), "x-simulate-provider-failure": "true" } }),
);
const before502 = await assistantCount();
const b2 = await send("C6 chat B request that fails with 502", "Explain closures in one sentence.");
await page.unroute("**/api/tutor/chat");
await page.locator(".error").waitFor();
await shot("09-backend-502-error-shown");
check("C6", "Backend 502: error visible, no fabricated assistant response", [
  ["backend answered 502", b2.status === 502],
  ["error banner is visible", await page.locator(".error").isVisible()],
  ["no new assistant message", (await assistantCount()) === before502],
  ["failed user message is marked", (await page.locator(".message.failed").count()) === 1],
]);

// ---- C7: empty input is blocked ----
const callsBeforeEmpty = network.length;
await page.locator(".composer textarea").fill("    ");
const sendDisabled = await page.locator(".composer button[type=submit]").isDisabled();
await page.locator(".composer textarea").press("Enter");
await sleep(500);
await shot("10-empty-input-blocked");
check("C7", "Empty input: Send disabled and no request sent", [
  ["Send button is disabled", sendDisabled],
  ["no API request was made", network.length === callsBeforeEmpty],
]);

// ---- C8 (bonus): delete chat B locally and on the server ----
const deleteResponse = page.waitForResponse((r) => r.url().includes("/api/tutor/conversations/"));
await page.getByRole("button", { name: "Delete chat" }).click();
const del = await deleteResponse;
network.push({ step: "C8 delete chat B", method: "DELETE", path: new URL(del.url()).pathname, requestBody: null, status: del.status(), responseBody: null });
await sleep(300);
await shot("11-delete-chat-bonus");
check("C8", "Bonus: Delete chat clears server history for that ID only", [
  ["DELETE used chat B's UUID", del.url().endsWith(idB)],
  ["server answered 204", del.status() === 204],
  ["chat B removed from the list", (await page.locator(".chat-item").count()) === 1],
  ["chat A is now active", (await activeId()) === idA],
]);

// ---- C9: refresh -> local chat list disappears ----
await page.reload();
await page.locator("[data-testid=conversation-id] code").waitFor();
const idAfterRefresh = await activeId();
await shot("12-after-page-refresh");
check("C9", "Refresh: local chats disappear (no persistence)", [
  ["one fresh chat in the list", (await page.locator(".chat-item").count()) === 1],
  ["new UUID after refresh", idAfterRefresh !== idA && idAfterRefresh !== idB],
  ["blank transcript", (await messageCount()) === 0],
]);

await browser.close();
backend.kill("SIGTERM");
vite.kill("SIGTERM");

// ---- write evidence ----
const passed = cases.filter((c) => c.pass).length;
const finishedAt = new Date().toISOString();
await writeFile("evidence/network-log.json", JSON.stringify({ finishedAt, chatA: idA, chatB: idB, requests: network }, null, 2));
await writeFile("evidence/backend-trace.txt", sanitize(backendLog));

const short = (id) => (id === idA ? "chat A" : id === idB ? "chat B" : "other");
let md = `# Assignment 02: browser test results\n\n`;
md += `Generated by \`npm run evidence\` on ${finishedAt} (Chrome, driven by playwright-core). `;
md += `**${passed}/${cases.length} cases passed.** Synthetic data only.\n\n`;
md += `- Chat A conversationId: \`${idA}\`\n- Chat B conversationId: \`${idB}\`\n\n`;
md += `## Test cases\n\n| ID | Case | Result | Checks |\n| --- | --- | --- | --- |\n`;
for (const c of cases) {
  md += `| ${c.caseId} | ${c.title} | ${c.pass ? "PASS" : "FAIL"} | ${c.checks.map((k) => `${k.ok ? "✅" : "❌"} ${k.label}`).join("<br>")} |\n`;
}
md += `\n## Network log (every API request the page sent)\n\n| Step | Request | conversationId | Status | Response |\n| --- | --- | --- | --- | --- |\n`;
for (const n of network) {
  const id = n.requestBody?.conversationId ?? n.path.split("/").pop();
  const reply = n.responseBody?.response ?? n.responseBody?.error ?? "(empty)";
  md += `| ${n.step} | \`${n.method} ${n.path}\` | \`${id}\` (${short(id)}) | ${n.status} | ${String(reply).replace(/\s+/g, " ").replace(/\|/g, "\\|").slice(0, 110)} |\n`;
}
md += `\n## What the model received for each request (backend trace)\n`;
for (const n of network.filter((x) => x.modelInputTrace)) {
  md += `\n### ${n.step}\n\n\`\`\`text\n${n.modelInputTrace}\n\`\`\`\n`;
}
await writeFile("evidence/ui-test-results.md", sanitize(md));
console.log(`\n${passed}/${cases.length} passed. Evidence written to evidence/.`);
process.exit(passed === cases.length ? 0 : 1);
