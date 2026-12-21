import mongoose from "mongoose";

export const MAX_FEEDBACK_LENGTH = 20000;

// draftFeedback is what the model wrote and is never edited.
// finalFeedback is the instructor-approved text, saved separately on approval.
const schema = new mongoose.Schema(
  {
    submissionId: { type: mongoose.Schema.Types.ObjectId, ref: "Submission", required: true, index: true },
    rubricId: { type: mongoose.Schema.Types.ObjectId, ref: "Rubric", required: true },
    draftFeedback: { type: String, required: true, maxlength: MAX_FEEDBACK_LENGTH },
    // Deterministic checks on the draft (missing criteria, claims of running code)
    warnings: { type: [String], default: [] },
    finalFeedback: { type: String, default: null, maxlength: MAX_FEEDBACK_LENGTH },
    status: { type: String, enum: ["draft", "approved"], default: "draft" },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// At most one approved review per submission, enforced by MongoDB itself.
schema.index(
  { submissionId: 1 },
  { unique: true, partialFilterExpression: { status: "approved" }, name: "one_approved_review_per_submission" },
);

export default mongoose.model("Review", schema);
