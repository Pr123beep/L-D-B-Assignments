// Route tests: real local MongoDB (test database) + FAKE model (no network, no API key).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectTestDatabase, clearTestDatabase } from "./helpers.js";
import { Conversation } from "../src/models/Conversation.js";
import { Message } from "../src/models/Message.js";

const fakeModel = {
  calls: [],
  shouldFail: false,
  async invoke(messages) {
    this.calls.push(messages.map((m) => ({ type: m.type, content: m.content })));
    if (this.shouldFail) throw new Error("simulated provider outage");
    return { text: `reply ${this.calls.length}` };
  },
};

let server;
let baseUrl;

before(async () => {
  await connectTestDatabase();
  server = createApp({ model: fakeModel }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await clearTestDatabase();
  fakeModel.calls = [];
  fakeModel.shouldFail = false;
});

const postChat = (body) =>
  fetch(`${baseUrl}/api/tutor/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const counts = async () => ({ conversations: await Conversation.countDocuments(), messages: await Message.countDocuments() });

test("invalid input returns 400, writes nothing and never calls the model", async () => {
  assert.equal((await postChat({ prompt: "hi" })).status, 400);
  assert.equal((await postChat({ conversationId: "c1", prompt: "" })).status, 400);
  assert.equal((await postChat({ conversationId: "c 1", prompt: "hi" })).status, 400);
  assert.equal((await postChat("{oops")).status, 400);
  assert.deepEqual(await counts(), { conversations: 0, messages: 0 });
  assert.equal(fakeModel.calls.length, 0);
});

test("first turn: 1 conversation + 2 messages; second turn sends the stored history", async () => {
  const first = await postChat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript" });
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), { conversationId: "chat-a", response: "reply 1" });
  assert.deepEqual(await counts(), { conversations: 1, messages: 2 });

  await postChat({ conversationId: "chat-a", prompt: "Which language do I prefer?" });
  assert.deepEqual(await counts(), { conversations: 1, messages: 4 });
  assert.deepEqual(fakeModel.calls[1].map((m) => m.type), ["system", "human", "ai", "human"]);
  assert.equal(fakeModel.calls[1][1].content, "My preferred language is JavaScript");
});

test("a different ID gets none of the first conversation's messages", async () => {
  await postChat({ conversationId: "chat-a", prompt: "secret about A" });
  await postChat({ conversationId: "chat-b", prompt: "hello from B" });
  assert.equal(fakeModel.calls[1].length, 2); // system + current prompt
});

test("provider failure returns 502 and writes no new turn", async () => {
  await postChat({ conversationId: "chat-a", prompt: "first" });
  const before = await Conversation.findById("chat-a").lean();
  fakeModel.shouldFail = true;
  const res = await postChat({ conversationId: "chat-a", prompt: "fails" });
  assert.equal(res.status, 502);
  assert.deepEqual(await counts(), { conversations: 1, messages: 2 });
  const afterFail = await Conversation.findById("chat-a").lean();
  assert.equal(afterFail.updatedAt.getTime(), before.updatedAt.getTime());

  fakeModel.shouldFail = true;
  await postChat({ conversationId: "brand-new", prompt: "fails on first turn" });
  assert.equal(await Conversation.countDocuments({ _id: "brand-new" }), 0, "no empty conversation is created");
});

test("GET /api/conversations lists id, title, updatedAt with latest activity first", async () => {
  await postChat({ conversationId: "chat-a", prompt: "Title A" });
  await postChat({ conversationId: "chat-b", prompt: "Title B" });
  const res = await fetch(`${baseUrl}/api/conversations`);
  assert.equal(res.status, 200);
  const list = await res.json();
  assert.deepEqual(list.map((c) => [c.id, c.title]), [["chat-b", "Title B"], ["chat-a", "Title A"]]);
  assert.ok(!Number.isNaN(Date.parse(list[0].updatedAt)));
});

test("GET messages: ordered for a known ID, 404 for unknown, 400 for invalid", async () => {
  await postChat({ conversationId: "chat-a", prompt: "q1" });
  await postChat({ conversationId: "chat-a", prompt: "q2" });
  const ok = await fetch(`${baseUrl}/api/conversations/chat-a/messages`);
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), {
    conversationId: "chat-a",
    messages: [
      { role: "user", content: "q1" },
      { role: "assistant", content: "reply 1" },
      { role: "user", content: "q2" },
      { role: "assistant", content: "reply 2" },
    ],
  });
  assert.equal((await fetch(`${baseUrl}/api/conversations/unknown-id/messages`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/api/conversations/${encodeURIComponent("bad id!")}/messages`)).status, 400);
  assert.equal(fakeModel.calls.length, 2, "history routes never call the model");
});

test("DELETE removes the conversation (204) and its history", async () => {
  await postChat({ conversationId: "chat-a", prompt: "q1" });
  const res = await fetch(`${baseUrl}/api/tutor/conversations/chat-a`, { method: "DELETE" });
  assert.equal(res.status, 204);
  assert.equal((await fetch(`${baseUrl}/api/conversations/chat-a/messages`)).status, 404);
});

test("database unavailable: controlled 500, no model call, no false success", async () => {
  await mongoose.disconnect();
  try {
    const chat = await postChat({ conversationId: "chat-a", prompt: "hello" });
    assert.equal(chat.status, 500);
    assert.match((await chat.json()).error, /Database error/);
    assert.equal(fakeModel.calls.length, 0, "the model is not called when history cannot be read");
    assert.equal((await fetch(`${baseUrl}/api/conversations`)).status, 500);
    assert.equal((await fetch(`${baseUrl}/api/conversations/chat-a/messages`)).status, 500);
  } finally {
    await connectTestDatabase();
  }
});
