// STAGE 3 (final): a Map keyed by conversationId.
// Each conversation owns its own array of messages, so chats cannot see each other.
//
//   conversations: Map {
//     "chat-a" => [{ role: "user", content: "..." }, { role: "assistant", content: "..." }],
//     "chat-b" => [...]
//   }
//
// The Map lives in this Node process's RAM: it is lost when the server restarts.

const conversations = new Map();

// Unseen IDs simply have no history yet. We do not create an entry here,
// so a request that later fails leaves no empty conversation behind.
export function getHistory(conversationId) {
  const history = conversations.get(conversationId);
  return history ? [...history] : []; // a copy, so callers cannot change stored history
}

// Called only after the model returned a successful, non-empty reply.
// Stores the user message and the assistant reply together, in order.
export function saveTurn(conversationId, userPrompt, assistantReply) {
  if (!conversations.has(conversationId)) {
    conversations.set(conversationId, []);
  }
  conversations.get(conversationId).push(
    { role: "user", content: userPrompt },
    { role: "assistant", content: assistantReply },
  );
}

// Deletes one conversation only. Returns true if it existed.
export function clearConversation(conversationId) {
  return conversations.delete(conversationId);
}

// Helpers used by the unit tests.
export function conversationCount() {
  return conversations.size;
}

export function resetAll() {
  conversations.clear();
}
