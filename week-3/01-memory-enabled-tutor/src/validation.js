// Input rules shared by every route.

// 1-100 characters: letters, digits, hyphens or underscores (UUIDs also match).
export const CONVERSATION_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
export const MAX_PROMPT_LENGTH = 4000;

export function isValidConversationId(id) {
  return typeof id === "string" && CONVERSATION_ID_PATTERN.test(id);
}

// Returns { conversationId, prompt } when valid, otherwise { error }.
export function validateChatRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object." };
  }

  const { conversationId, prompt } = body;

  if (conversationId === undefined || conversationId === null || conversationId === "") {
    return { error: "conversationId is required." };
  }
  if (!isValidConversationId(conversationId)) {
    return { error: "conversationId must be 1-100 letters, digits, hyphens or underscores." };
  }
  if (typeof prompt !== "string" || prompt.trim() === "") {
    return { error: "prompt must be a non-empty string." };
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return { error: `prompt must be at most ${MAX_PROMPT_LENGTH} characters.` };
  }

  return { conversationId, prompt: prompt.trim() };
}
