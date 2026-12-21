// Documents WHY the single global array (stage 2) is unsafe.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as arrayMemory from "../src/memory/arrayMemory.js";

test("stage 2 risk: chat B receives chat A's messages from the shared array", () => {
  arrayMemory.saveTurn("chat-a", "My preferred language is JavaScript", "Noted: JavaScript");
  const historyForB = arrayMemory.getHistory("chat-b");
  assert.equal(historyForB.length, 2);
  assert.equal(historyForB[0].content, "My preferred language is JavaScript"); // leaked from A
});

test("stage 2 risk: clearing chat B also wipes chat A", () => {
  arrayMemory.saveTurn("chat-a", "a1", "a2");
  arrayMemory.clearConversation("chat-b");
  assert.deepEqual(arrayMemory.getHistory("chat-a"), []);
});
