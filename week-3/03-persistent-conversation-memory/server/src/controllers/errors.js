// Keep provider (AI) errors and database errors clearly separate.

export function databaseError(res, action, error) {
  console.error(`[database error] ${action}: ${error.message.slice(0, 160)}`);
  return res.status(500).json({ error: "Database error. Nothing was saved; please try again." });
}

export function providerError(res, conversationId, error) {
  console.error(`[provider error] conversationId=${conversationId}: ${error.message.slice(0, 160)}`);
  return res.status(502).json({ error: "The AI tutor could not generate a response. Please try again." });
}

export const INVALID_ID_MESSAGE = "conversationId must be 1-100 letters, digits, hyphens or underscores.";
