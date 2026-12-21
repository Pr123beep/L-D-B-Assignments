import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidConversationId, validateChatRequest } from "../src/validation.js";

test("accepts letters, digits, hyphens, underscores and UUIDs", () => {
  assert.equal(isValidConversationId("chat_A-1"), true);
  assert.equal(isValidConversationId("3f2b9c1e-8d4a-4f6b-9a1c-2e5d7f8a9b0c"), true);
  assert.equal(isValidConversationId("a".repeat(100)), true);
});

test("rejects empty, too long, non-string and special-character IDs", () => {
  for (const bad of ["", "a".repeat(101), "chat a", "chat/1", "chat!", 42, null, undefined]) {
    assert.equal(isValidConversationId(bad), false, `expected ${JSON.stringify(bad)} to be invalid`);
  }
});

test("validateChatRequest reports missing ID, empty prompt and long prompt", () => {
  assert.match(validateChatRequest({ prompt: "hi" }).error, /conversationId is required/);
  assert.match(validateChatRequest({ conversationId: "c1", prompt: "   " }).error, /non-empty/);
  assert.match(validateChatRequest({ conversationId: "c1", prompt: "x".repeat(4001) }).error, /at most/);
  assert.match(validateChatRequest(undefined).error, /JSON object/);
});

test("validateChatRequest trims a valid prompt", () => {
  assert.deepEqual(validateChatRequest({ conversationId: "c1", prompt: "  hello  " }), {
    conversationId: "c1",
    prompt: "hello",
  });
});
