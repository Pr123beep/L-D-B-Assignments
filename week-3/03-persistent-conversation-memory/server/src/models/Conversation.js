import mongoose from "mongoose";

// One document per conversation (metadata only, no messages inside).
// _id is the conversationId string sent by the client (for example a UUID).
const conversationSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, maxlength: 100 }, // first prompt, max 100 chars
  },
  { timestamps: true, versionKey: false }, // adds createdAt and updatedAt
);

export const Conversation = mongoose.model("Conversation", conversationSchema);
