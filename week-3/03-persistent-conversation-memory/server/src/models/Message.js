import mongoose from "mongoose";

// One document per message. conversationId stores the Conversation's _id.
// It is only a reference: MongoDB does NOT enforce it like a SQL foreign key.
const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: String, required: true, ref: "Conversation" },
    role: { type: String, required: true, enum: ["user", "assistant"] },
    content: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);

// Compound index for "all messages of one conversation, oldest first".
// _id is the tie-breaker when two messages have the same createdAt.
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export const Message = mongoose.model("Message", messageSchema);
