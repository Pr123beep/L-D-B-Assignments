import { Conversation } from "../models/Conversation.js";
import { Message } from "../models/Message.js";

// History management for MongoDB. Every function is async because it waits for the database.

// Previous messages of ONE conversation, oldest first, as plain { role, content } objects
// (exactly the shape buildModelMessages() needs).
export async function getHistory(conversationId) {
  const documents = await Message.find({ conversationId }) // only this conversation
    .sort({ createdAt: 1, _id: 1 }) // chronological; _id breaks ties
    .select({ role: 1, content: 1, _id: 0 }) // project only what the model needs
    .lean(); // plain JS objects instead of Mongoose documents

  return documents.map(({ role, content }) => ({ role, content }));
}

// Called only after the model returned a successful reply.
// Not atomic: if step 2 fails after step 1, the conversation exists with fewer messages.
export async function saveTurn(conversationId, userPrompt, assistantReply) {
  // 1. Upsert metadata. $setOnInsert sets the title only when the document is created,
  //    so later turns keep the original title. Mongoose timestamps also set
  //    createdAt on insert and refresh updatedAt on every turn.
  await Conversation.updateOne(
    { _id: conversationId },
    { $setOnInsert: { title: userPrompt.slice(0, 100) } },
    { upsert: true },
  );

  // 2. Store the user message and the assistant reply, in that order.
  await Message.insertMany([
    { conversationId, role: "user", content: userPrompt },
    { conversationId, role: "assistant", content: assistantReply },
  ]);
}

// For GET /api/conversations: most recently updated first.
export async function listConversations() {
  const documents = await Conversation.find()
    .sort({ updatedAt: -1, _id: 1 })
    .select({ title: 1, updatedAt: 1 })
    .lean();

  return documents.map((doc) => ({ id: doc._id, title: doc.title, updatedAt: doc.updatedAt }));
}

// For GET /api/conversations/:id/messages. Returns null when the conversation does not exist.
export async function getConversationMessages(conversationId) {
  const exists = await Conversation.exists({ _id: conversationId });
  if (!exists) return null;
  return getHistory(conversationId);
}

// Deletes the messages first, then the metadata. Returns true if the conversation existed.
export async function deleteConversation(conversationId) {
  await Message.deleteMany({ conversationId });
  const result = await Conversation.deleteOne({ _id: conversationId });
  return result.deletedCount === 1;
}
