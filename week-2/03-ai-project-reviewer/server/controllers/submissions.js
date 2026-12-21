import Rubric from "../models/Rubric.js";
import Submission, { SUBMISSION_LIMITS } from "../models/Submission.js";
import Review from "../models/Review.js";
import { isObjectId, isText } from "../utils/validators.js";

// POST /api/submissions  { rubricId, projectName, summary, codeExcerpt? }
export async function createSubmission(req, res) {
  const { rubricId, projectName, summary, codeExcerpt = "" } = req.body ?? {};

  if (!isObjectId(rubricId)) return res.status(400).json({ error: "rubricId must be a valid MongoDB id" });
  if (!isText(projectName, SUBMISSION_LIMITS.projectName)) {
    return res.status(400).json({ error: "projectName is required (up to 120 characters)" });
  }
  if (!isText(summary, SUBMISSION_LIMITS.summary)) {
    return res.status(400).json({ error: "summary is required (up to 5,000 characters)" });
  }
  if (typeof codeExcerpt !== "string" || codeExcerpt.length > SUBMISSION_LIMITS.codeExcerpt) {
    return res.status(400).json({ error: "codeExcerpt must be text up to 20,000 characters" });
  }
  if (!(await Rubric.exists({ _id: rubricId }))) return res.status(404).json({ error: "Rubric not found" });

  const submission = await Submission.create({ rubricId, projectName, summary, codeExcerpt });
  res.status(201).json(submission);
}

// GET /api/submissions: newest first, with rubric title and review counts for the dashboard
export async function listSubmissions(req, res) {
  const submissions = await Submission.find().populate("rubricId", "title").sort({ createdAt: -1 }).lean();
  const counts = await Review.aggregate([
    {
      $group: {
        _id: "$submissionId",
        drafts: { $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] } },
        approved: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
      },
    },
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c]));
  res.json(
    submissions.map((s) => ({
      ...s,
      reviewCounts: { drafts: byId.get(String(s._id))?.drafts ?? 0, approved: byId.get(String(s._id))?.approved ?? 0 },
    })),
  );
}

// GET /api/submissions/:id (with the full rubric, for the review panel)
export async function getSubmission(req, res) {
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid submission id" });
  const submission = await Submission.findById(req.params.id).populate("rubricId");
  if (!submission) return res.status(404).json({ error: "Submission not found" });
  res.json(submission);
}

