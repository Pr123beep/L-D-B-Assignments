// Service tests against a real local MongoDB (test database only).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { connectTestDatabase, clearTestDatabase } from "./helpers.js";
import { Conversation } from "../src/models/Conversation.js";
import { Message } from "../src/models/Message.js";
import {
  getHistory,
  saveTurn,
  listConversations,
  getConversationMessages,
  deleteConversation,
} from "../src/services/conversationService.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

before(connectTestDatabase);
after(() => mongoose.disconnect());
beforeEach(clearTestDatabase);

test("first turn creates one conversation and two messages", async () => {
  await saveTurn("chat-a", "My preferred language is JavaScript", "Noted!");
  assert.equal(await Conversation.countDocuments({ _id: "chat-a" }), 1);
  assert.equal(await Message.countDocuments({ conversationId: "chat-a" }), 2);
  const conversation = await Conversation.findById("chat-a").lean();
  assert.equal(conversation.title, "My preferred language is JavaScript");
});

test("second turn keeps the metadata (title, createdAt), bumps updatedAt, adds two messages", async () => {
  await saveTurn("chat-a", "first prompt", "first reply");
  const before = await Conversation.findById("chat-a").lean();
  await sleep(20);
  await saveTurn("chat-a", "second prompt", "second reply");
  const afterSecond = await Conversation.findById("chat-a").lean();

  assert.equal(await Conversation.countDocuments(), 1);
  assert.equal(await Message.countDocuments({ conversationId: "chat-a" }), 4);
  assert.equal(afterSecond.title, "first prompt");
  assert.equal(afterSecond.createdAt.getTime(), before.createdAt.getTime());
  assert.ok(afterSecond.updatedAt > before.updatedAt);
});

test("title is the first prompt truncated to 100 characters", async () => {
  await saveTurn("chat-long", "x".repeat(150), "reply");
  const conversation = await Conversation.findById("chat-long").lean();
  assert.equal(conversation.title.length, 100);
});

test("getHistory returns only this conversation, oldest first, as { role, content }", async () => {
  await saveTurn("chat-a", "a1", "a2");
  await saveTurn("chat-b", "b1", "b2");
  await saveTurn("chat-a", "a3", "a4");
  assert.deepEqual(await getHistory("chat-a"), [
    { role: "user", content: "a1" },
    { role: "assistant", content: "a2" },
    { role: "user", content: "a3" },
    { role: "assistant", content: "a4" },
  ]);
  assert.deepEqual(await getHistory("unknown"), []);
});

test("equal createdAt values are ordered by _id (deterministic tie-breaker)", async () => {
  const sameTime = new Date("2026-12-01T10:00:00Z");
  const smallerId = new mongoose.Types.ObjectId();
  const biggerId = new mongoose.Types.ObjectId();
  // Insert in the "wrong" order with identical timestamps, bypassing Mongoose timestamps.
  await Message.collection.insertMany([
    { _id: biggerId, conversationId: "tie", role: "assistant", content: "second", createdAt: sameTime, updatedAt: sameTime },
    { _id: smallerId, conversationId: "tie", role: "user", content: "first", createdAt: sameTime, updatedAt: sameTime },
  ]);
  assert.deepEqual((await getHistory("tie")).map((m) => m.content), ["first", "second"]);
});

test("listConversations is sorted by most recent activity", async () => {
  await saveTurn("older", "older prompt", "r");
  await sleep(20);
  await saveTurn("newer", "newer prompt", "r");
  await sleep(20);
  await saveTurn("older", "older again", "r"); // older is now the most recently updated
  const list = await listConversations();
  assert.deepEqual(list.map((c) => c.id), ["older", "newer"]);
  assert.deepEqual(Object.keys(list[0]).sort(), ["id", "title", "updatedAt"]);
  assert.equal(list[0].title, "older prompt");
});

test("getConversationMessages returns null for an unknown conversation", async () => {
  assert.equal(await getConversationMessages("does-not-exist"), null);
});

test("deleteConversation removes one conversation and its messages only", async () => {
  await saveTurn("chat-a", "a1", "a2");
  await saveTurn("chat-b", "b1", "b2");
  assert.equal(await deleteConversation("chat-a"), true);
  assert.equal(await Message.countDocuments({ conversationId: "chat-a" }), 0);
  assert.equal(await Conversation.countDocuments({ _id: "chat-a" }), 0);
  assert.equal(await Message.countDocuments({ conversationId: "chat-b" }), 2);
});
