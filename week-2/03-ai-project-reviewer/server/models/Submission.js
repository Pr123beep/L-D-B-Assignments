import mongoose from "mongoose";

export const SUBMISSION_LIMITS = { projectName: 120, summary: 5000, codeExcerpt: 20000 };

// A (synthetic) student submission: the untrusted part of every review prompt.
const schema = new mongoose.Schema(
  {
    rubricId: { type: mongoose.Schema.Types.ObjectId, ref: "Rubric", required: true },
    projectName: { type: String, required: true, trim: true, maxlength: SUBMISSION_LIMITS.projectName },
    summary: { type: String, required: true, trim: true, maxlength: SUBMISSION_LIMITS.summary },
    codeExcerpt: { type: String, default: "", maxlength: SUBMISSION_LIMITS.codeExcerpt },
    // pending until an instructor approves a review
    status: { type: String, enum: ["pending", "reviewed"], default: "pending" },
  },
  { timestamps: true },
);

export default mongoose.model("Submission", schema);
