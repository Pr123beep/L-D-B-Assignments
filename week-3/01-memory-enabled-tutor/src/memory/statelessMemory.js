// STAGE 1: stateless (no memory at all).
// The model only ever sees: system prompt + current prompt.
// Follow-up questions like "explain the previous example" cannot work.

export function getHistory(_conversationId) {
  return [];
}

export function saveTurn(_conversationId, _userPrompt, _assistantReply) {
  // Intentionally does nothing: nothing is remembered.
}

export function clearConversation(_conversationId) {
  return false;
}
