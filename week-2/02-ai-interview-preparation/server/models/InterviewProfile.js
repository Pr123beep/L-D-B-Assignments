import mongoose from "mongoose";

export const LEVELS = ["Beginner", "Intermediate", "Advanced"];

// A saved interview-preparation profile. Every AI call loads it fresh from MongoDB.
const schema = new mongoose.Schema(
  {
    role: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    experienceLevel: { type: String, required: true, enum: LEVELS },
    topics: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      validate: {
        validator: (v) => v.length >= 1 && v.length <= 10 && v.every((t) => t.length > 0),
        message: "Provide 1 to 10 non-empty topics",
      },
    },
  },
  { timestamps: true },
);

export default mongoose.model("InterviewProfile", schema);
