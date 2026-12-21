import mongoose from "mongoose";

// Same limit as the original StudyPilot model.
export const MAX_PLAN_LENGTH = 50000;

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 500 },
  completed: { type: Boolean, default: false },
});

const schema = new mongoose.Schema(
  {
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyGoal", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    // For AI plans this is the student-approved (possibly edited) preview text.
    generatedPlan: { type: String, default: "", maxlength: MAX_PLAN_LENGTH },
    source: { type: String, enum: ["manual", "ai"], default: "manual" },
    // goal.updatedAt at the time of the preview this plan was confirmed from.
    goalVersion: { type: Date },
    // Bonus: one plan per preview, so a double click cannot save twice.
    previewId: { type: String },
    tasks: [taskSchema],
  },
  { timestamps: true },
);

// Unique only when previewId is present (manual plans have none).
schema.index(
  { previewId: 1 },
  { unique: true, partialFilterExpression: { previewId: { $type: "string" } } },
);

export default mongoose.model("StudyPlan", schema);
