import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import Review, { MAX_FEEDBACK_LENGTH } from "../models/Review.js";
import { isObjectId, isText } from "../utils/validators.js";
import { draftReview } from "../services/reviewer.service.js";
import { ModelError } from "../services/llm.service.js";

// POST /api/submissions/:id/reviews
// Loads the submission and its rubric, asks Gemini for a draft, saves it as status "draft".
export async function generateReview(req, res) {
  // 1. Validate and load the records the prompt is built from
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid submission id" });
  const submission = await Submission.findById(req.params.id);
  if (!submission) return res.status(404).json({ error: "Submission not found" });
  const rubric = await Rubric.findById(submission.rubricId);
  if (!rubric) return res.status(404).json({ error: "Rubric for this submission not found" });

  // 2. Model call. A failure returns 502 and creates nothing.
  let draft;
  try {
    draft = await draftReview(rubric, submission);
  } catch (err) {
    if (err instanceof ModelError) return res.status(502).json({ error: err.message });
    throw err;
  }

  // 3. Save as a draft. Never approved automatically, and an approved review is never overwritten.
  const review = await Review.create({
    submissionId: submission._id,
    rubricId: rubric._id,
    draftFeedback: draft.draftFeedback,
    warnings: draft.warnings,
    status: "draft",
  });
  res.status(201).json(review);
}

// GET /api/submissions/:id/reviews (drafts and approved reviews, oldest first)
export async function listReviews(req, res) {
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid submission id" });
  if (!(await Submission.exists({ _id: req.params.id }))) {
    return res.status(404).json({ error: "Submission not found" });
  }
  res.json(await Review.find({ submissionId: req.params.id }).sort({ createdAt: 1 }));
}

// PATCH /api/reviews/:id/approve  { finalFeedback }
// The instructor's explicit approval. A state transition decided by code, not by the model.
export async function approveReview(req, res) {
  const { finalFeedback } = req.body ?? {};

  // 1. Validate input
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid review id" });
  if (!isText(finalFeedback, MAX_FEEDBACK_LENGTH)) {
    return res.status(400).json({ error: "finalFeedback is required (up to 20,000 characters)" });
  }

  // 2. Check the current state
  const review = await Review.findById(req.params.id);
  if (!review) return res.status(404).json({ error: "Review not found" });
  if (review.status === "approved") return res.status(409).json({ error: "This review is already approved" });
  if (await Review.exists({ submissionId: review.submissionId, status: "approved" })) {
    return res.status(409).json({ error: "Another review for this submission is already approved" });
  }

  // 3. Approve only if it is still a draft (guards against two clicks at once)
  let approved;
  try {
    approved = await Review.findOneAndUpdate(
      { _id: review._id, status: "draft" },
      { $set: { status: "approved", finalFeedback: finalFeedback.trim(), approvedAt: new Date() } },
      { returnDocument: "after", runValidators: true },
    );
  } catch (err) {
    // The unique index allows only one approved review per submission.
    if (err.code === 11000) {
      return res.status(409).json({ error: "Another review for this submission is already approved" });
    }
    throw err;
  }
  if (!approved) return res.status(409).json({ error: "This review is already approved" });

  // 4. Keep the submission state consistent
  await Submission.updateOne({ _id: review.submissionId }, { $set: { status: "reviewed" } });
  res.status(200).json(approved);
}
