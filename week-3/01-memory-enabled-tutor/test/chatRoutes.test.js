// Route tests with a FAKE model: no network, no API key, deterministic.
// The fake model records exactly which messages it received.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import * as mapMemory from "../src/memory/mapMemory.js";

const fakeModel = {
  calls: [],
  nextReply: "fake reply",
  shouldFail: false,
  async invoke(messages) {
    this.calls.push(messages.map((m) => ({ type: m.type, content: m.content })));
    if (this.shouldFail) throw new Error("simulated provider outage");
    return { text: this.nextReply };
  },
};

let server;
let baseUrl;

before(async () => {
  server = createApp({ model: fakeModel }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

beforeEach(() => {
  mapMemory.resetAll();
  fakeModel.calls = [];
  fakeModel.nextReply = "fake reply";
  fakeModel.shouldFail = false;
});

function postChat(body, path = "/api/tutor/chat") {
  return fetch(baseUrl + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("400 for missing ID, empty prompt, invalid ID and malformed JSON", async () => {
  assert.equal((await postChat({ prompt: "hi" })).status, 400);
  assert.equal((await postChat({ conversationId: "c1", prompt: "  " })).status, 400);
  assert.equal((await postChat({ conversationId: "bad id!", prompt: "hi" })).status, 400);
  assert.equal((await postChat({ conversationId: "x".repeat(101), prompt: "hi" })).status, 400);
  assert.equal((await postChat("{not json")).status, 400);
  assert.equal(fakeModel.calls.length, 0, "the model must not be called for invalid input");
});

test("200 returns the same conversationId and the reply", async () => {
  const res = await postChat({ conversationId: "chat-a", prompt: "hello" });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { conversationId: "chat-a", response: "fake reply" });
});

test("second turn sends system + previous user/assistant + current prompt exactly once", async () => {
  await postChat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript" });
  await postChat({ conversationId: "chat-a", prompt: "Which language do I prefer?" });
  const secondCall = fakeModel.calls[1];
  assert.deepEqual(
    secondCall.map((m) => m.type),
    ["system", "human", "ai", "human"],
  );
  assert.equal(secondCall[1].content, "My preferred language is JavaScript");
  assert.equal(secondCall.filter((m) => m.content === "Which language do I prefer?").length, 1);
});

test("conversations are isolated: chat B never receives chat A's messages", async () => {
  await postChat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript" });
  await postChat({ conversationId: "chat-b", prompt: "Which language do I prefer?" });
  const callForB = fakeModel.calls[1];
  assert.equal(callForB.length, 2); // system + current prompt only
});

test("provider failure returns 502 and leaves history unchanged", async () => {
  await postChat({ conversationId: "chat-a", prompt: "first" });
  fakeModel.shouldFail = true;
  const res = await postChat({ conversationId: "chat-a", prompt: "this one fails" });
  assert.equal(res.status, 502);
  assert.deepEqual(mapMemory.getHistory("chat-a").map((m) => m.content), ["first", "fake reply"]);
});

test("an empty model reply is treated as a provider failure (502) and not stored", async () => {
  fakeModel.nextReply = "   ";
  const res = await postChat({ conversationId: "chat-a", prompt: "hello" });
  assert.equal(res.status, 502);
  assert.deepEqual(mapMemory.getHistory("chat-a"), []);
});

test("DELETE clears one conversation (204) without touching another", async () => {
  await postChat({ conversationId: "chat-a", prompt: "a" });
  await postChat({ conversationId: "chat-b", prompt: "b" });
  const res = await fetch(`${baseUrl}/api/tutor/conversations/chat-a`, { method: "DELETE" });
  assert.equal(res.status, 204);
  assert.deepEqual(mapMemory.getHistory("chat-a"), []);
  assert.equal(mapMemory.getHistory("chat-b").length, 2);

  await postChat({ conversationId: "chat-a", prompt: "after clear" });
  assert.equal(fakeModel.calls.at(-1).length, 2, "reused ID starts with an empty history");
});

test("DELETE with an invalid ID returns 400", async () => {
  const res = await fetch(`${baseUrl}/api/tutor/conversations/${encodeURIComponent("bad id!")}`, { method: "DELETE" });
  assert.equal(res.status, 400);
});

test("stage 1 (stateless) never sends history", async () => {
  await postChat({ conversationId: "s1", prompt: "remember JavaScript" }, "/api/stages/stateless/chat");
  await postChat({ conversationId: "s1", prompt: "which language?" }, "/api/stages/stateless/chat");
  assert.equal(fakeModel.calls[1].length, 2);
});
