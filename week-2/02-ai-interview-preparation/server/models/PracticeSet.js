import mongoose from "mongoose";

// One generated question set. Saved only after a successful, non-empty model answer.
const schema = new mongoose.Schema(
  {
    profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true },
    questionCount: { type: Number, required: true, min: 1, max: 10 },
    questionsText: { type: String, required: true, maxlength: 20000 },
  },
  { timestamps: true }, // createdAt
);

export default mongoose.model("PracticeSet", schema);
