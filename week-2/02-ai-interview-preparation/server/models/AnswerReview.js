import mongoose from "mongoose";

export const RUBRIC_TYPES = ["conceptual", "coding"];
export const VERDICTS = ["Correct", "Partially correct", "Incorrect"];

// The evaluator's feedback on one answer, kept so the candidate can review it later.
// This is a saved record, not chat memory: nothing here is sent back to the model.
const schema = new mongoose.Schema(
  {
    profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true },
    question: { type: String, required: true, trim: true, maxlength: 1000 },
    answer: { type: String, required: true, trim: true, maxlength: 5000 },
    rubric: { type: String, enum: RUBRIC_TYPES, default: "conceptual" },
    feedback: { type: String, required: true, maxlength: 20000 },
    // Parsed from the "Verdict:" line by JavaScript (null if the line is missing).
    verdict: { type: String, enum: [...VERDICTS, null], default: null },
    // Set by JavaScript when the answer contains text aimed at the evaluator.
    suspectedInstructions: { type: Boolean, default: false },
  },
  { timestamps: true }, // createdAt
);

export default mongoose.model("AnswerReview", schema);
