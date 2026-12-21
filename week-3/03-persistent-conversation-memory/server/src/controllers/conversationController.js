import { isValidConversationId } from "../validation.js";
import { listConversations, getConversationMessages, deleteConversation } from "../services/conversationService.js";
import { databaseError, INVALID_ID_MESSAGE } from "./errors.js";

// These routes only read or delete stored data. They never call the model.

// GET /api/conversations -> [{ id, title, updatedAt }], most recently updated first
export async function listConversationsHandler(req, res) {
  try {
    return res.json(await listConversations());
  } catch (err) {
    return databaseError(res, "list conversations", err);
  }
}

// GET /api/conversations/:id/messages -> { conversationId, messages: [{ role, content }] }
export async function getMessagesHandler(req, res) {
  const { id } = req.params;
  if (!isValidConversationId(id)) {
    return res.status(400).json({ error: INVALID_ID_MESSAGE });
  }

  let messages;
  try {
    messages = await getConversationMessages(id);
  } catch (err) {
    return databaseError(res, "read messages", err);
  }

  if (messages === null) {
    return res.status(404).json({ error: "Conversation not found." });
  }
  return res.json({ conversationId: id, messages });
}

// DELETE /api/tutor/conversations/:id -> 204 (used by the React client's Delete chat button)
export async function deleteConversationHandler(req, res) {
  const { id } = req.params;
  if (!isValidConversationId(id)) {
    return res.status(400).json({ error: INVALID_ID_MESSAGE });
  }
  try {
    await deleteConversation(id);
  } catch (err) {
    return databaseError(res, "delete conversation", err);
  }
  return res.status(204).end();
}
