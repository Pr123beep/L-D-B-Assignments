import mongoose from "mongoose";

// A learner's saved goal. updatedAt doubles as the "goal version" for previews.
const schema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    topics: {
      type: [String],
      validate: {
        validator: (v) => v.length > 0 && v.length <= 20 && v.every((t) => t.trim().length > 0),
        message: "Add 1 to 20 non-empty topics",
      },
    },
    deadline: { type: Date, required: true },
    hoursPerDay: { type: Number, required: true, min: 0.5, max: 24 },
    proficiency: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Beginner",
    },
    status: { type: String, enum: ["active", "completed"], default: "active" },
  },
  { timestamps: true },
);

export default mongoose.model("StudyGoal", schema);
