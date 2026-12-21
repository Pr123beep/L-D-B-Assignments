// Unit tests for the Map memory service (Node's built-in test runner, no extra libraries).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as mapMemory from "../src/memory/mapMemory.js";

beforeEach(() => mapMemory.resetAll());

test("an unseen conversation has an empty history and is not created by reading", () => {
  assert.deepEqual(mapMemory.getHistory("new-chat"), []);
  assert.equal(mapMemory.conversationCount(), 0);
});

test("saveTurn stores the user message then the assistant reply", () => {
  mapMemory.saveTurn("chat-a", "Hi", "Hello!");
  assert.deepEqual(mapMemory.getHistory("chat-a"), [
    { role: "user", content: "Hi" },
    { role: "assistant", content: "Hello!" },
  ]);
});

test("conversations are isolated by ID", () => {
  mapMemory.saveTurn("chat-a", "My preferred language is JavaScript", "Noted: JavaScript");
  mapMemory.saveTurn("chat-b", "My preferred language is Python", "Noted: Python");
  const historyB = mapMemory.getHistory("chat-b");
  assert.equal(historyB.length, 2);
  assert.ok(historyB.every((m) => !m.content.includes("JavaScript")));
});

test("clearConversation removes one conversation and keeps the others", () => {
  mapMemory.saveTurn("chat-a", "a1", "a2");
  mapMemory.saveTurn("chat-b", "b1", "b2");
  assert.equal(mapMemory.clearConversation("chat-a"), true);
  assert.deepEqual(mapMemory.getHistory("chat-a"), []);
  assert.equal(mapMemory.getHistory("chat-b").length, 2);
  assert.equal(mapMemory.clearConversation("chat-a"), false); // already gone
});

test("getHistory returns a copy, so callers cannot change stored history", () => {
  mapMemory.saveTurn("chat-a", "q", "a");
  const copy = mapMemory.getHistory("chat-a");
  copy.push({ role: "user", content: "injected" });
  assert.equal(mapMemory.getHistory("chat-a").length, 2);
});
