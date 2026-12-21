// Renders ../evidence/api-test-results.json as Postman-style request/response cards
// (../evidence/api-test-results.html) and screenshots each test group with Chrome.
// Also renders ../evidence/db-records.txt (mongosh output) as a terminal screenshot.
// Usage: npm run screenshots   (run after npm run evidence)
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const data = JSON.parse(await readFile("../evidence/api-test-results.json", "utf8"));
const escape = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const statusClass = (code) => (code < 300 ? "ok" : code < 500 ? "warn" : "bad");

const groups = [...new Set(data.results.map((r) => r.group))];
let html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(data.title ?? "API test results")}</title><style>
body{font-family:system-ui,-apple-system,sans-serif;background:#f4f5f7;margin:0;padding:24px;color:#1f2933}
h1{font-size:20px;margin:0 0 4px} .sub{color:#52606d;font-size:13px;margin-bottom:18px}
section{background:#fff;border:1px solid #d9dee5;border-radius:10px;padding:16px;margin-bottom:22px;width:1180px}
h2{font-size:16px;margin:0 0 12px;color:#334e68}
.card{border:1px solid #e1e5ea;border-radius:8px;margin-bottom:12px;overflow:hidden}
.head{display:flex;gap:10px;align-items:center;background:#f8f9fb;padding:8px 12px;border-bottom:1px solid #e1e5ea;font-size:13px}
.method{font-weight:700;color:#fff;border-radius:4px;padding:2px 7px;font-size:12px}
.POST{background:#e67e22}.DELETE{background:#c0392b}.GET{background:#27ae60}
.path{font-family:ui-monospace,monospace}.title{margin-left:auto;color:#52606d}
.verdict{font-weight:700;border-radius:4px;padding:2px 7px;font-size:12px}.PASS{background:#d4f5dd;color:#18753a}.FAIL{background:#fde2e2;color:#b42318}
.cols{display:grid;grid-template-columns:1fr 1fr 1.25fr}
.col{padding:8px 12px;border-right:1px solid #eef0f3;min-width:0}.col:last-child{border-right:none}
.label{font-size:11px;text-transform:uppercase;color:#7b8794;font-weight:700;margin-bottom:4px}
pre{margin:0;font-size:11.5px;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,monospace}
.status{font-weight:700;font-size:12px}.ok{color:#18753a}.warn{color:#b7791f}.bad{color:#b42318}
.checks{font-size:12px;padding:6px 12px;background:#fbfcfd;border-top:1px solid #eef0f3}
</style></head><body><h1>${escape(data.title ?? "API test results")}</h1>
<div class="sub">${data.passed}/${data.total} cases passed · model ${escape(data.model)} · generated ${escape(data.finishedAt)} · synthetic data, no credentials</div>`;

for (const group of groups) {
  html += `<section data-group="${slug(group)}"><h2>${escape(group)}</h2>`;
  for (const r of data.results.filter((x) => x.group === group)) {
    const headers = Object.entries(r.headers ?? {}).map(([k, v]) => `${k}: ${v}\n`).join("");
    const body = r.requestBody === null ? "(no body)" : typeof r.requestBody === "string" ? r.requestBody : JSON.stringify(r.requestBody, null, 2);
    const response = r.responseBody === null ? "(empty body)" : JSON.stringify(r.responseBody, null, 2);
    html += `<div class="card"><div class="head"><span class="method ${r.method}">${r.method}</span><span class="path">${escape(r.path)}</span>
<span class="title">${escape(r.id)} · ${escape(r.title)}</span><span class="verdict ${r.pass ? "PASS" : "FAIL"}">${r.pass ? "PASS" : "FAIL"}</span></div>
<div class="cols"><div class="col"><div class="label">Request</div><pre>${escape(headers + body)}</pre></div>
<div class="col"><div class="label">Response <span class="status ${statusClass(r.status)}">${r.status}</span> · ${r.ms} ms</div><pre>${escape(response)}</pre></div>
<div class="col"><div class="label">Server output: model input / errors</div><pre>${escape(r.trace || "(model not called)")}</pre></div></div>
<div class="checks">${r.checks.map((c) => `${c.ok ? "✅" : "❌"} ${escape(c.label)}`).join(" &nbsp; ")}</div></div>`;
  }
  html += `</section>`;
}
html += `</body></html>`;
await writeFile("../evidence/api-test-results.html", html);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1240, height: 900 }, deviceScaleFactor: 1.5 });
await page.goto(pathToFileURL(resolve("../evidence/api-test-results.html")).href);
for (const [index, group] of groups.entries()) {
  const name = `api-${String(index + 1).padStart(2, "0")}-${slug(group)}.png`;
  await page.locator(`section[data-group="${slug(group)}"]`).screenshot({ path: `../evidence/screenshots/${name}` });
  console.log("saved", name);
}

// mongosh output as a terminal-style screenshot
const records = await readFile("../evidence/db-records.txt", "utf8");
await page.setContent(`<html><body style="margin:0;background:#1e1e1e"><pre id="t" style="margin:0;padding:18px;width:1180px;color:#d4d4d4;font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre-wrap">${escape(records)}</pre></body></html>`);
await page.locator("#t").screenshot({ path: "../evidence/screenshots/api-06-mongosh-db-records.png" });
console.log("saved api-06-mongosh-db-records.png");
await browser.close();
