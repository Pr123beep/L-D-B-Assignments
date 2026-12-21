// STAGE 2: ONE module-level array shared by everybody (intermediate exercise).
// This is intentionally UNSAFE: conversationId is ignored, so chat B receives
// chat A's messages, and clearing "one" chat clears every chat.

const sharedHistory = []; // [{ role: "user" | "assistant", content: string }, ...]

export function getHistory(_conversationId) {
  return [...sharedHistory]; // every caller gets the same global history
}

export function saveTurn(_conversationId, userPrompt, assistantReply) {
  sharedHistory.push(
    { role: "user", content: userPrompt },
    { role: "assistant", content: assistantReply },
  );
}

export function clearConversation(_conversationId) {
  const hadMessages = sharedHistory.length > 0;
  sharedHistory.length = 0; // wipes the history of ALL conversations
  return hadMessages;
}
