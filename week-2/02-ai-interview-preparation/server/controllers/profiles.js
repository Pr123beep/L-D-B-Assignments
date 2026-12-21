import InterviewProfile, { LEVELS } from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import AnswerReview from "../models/AnswerReview.js";
import { isObjectId, isText } from "../utils/validators.js";

// Returns an error message for an invalid profile body, or null if it is valid.
function profileError({ role, experienceLevel, topics } = {}) {
  if (!isText(role, 80) || role.trim().length < 2) return "role must be 2 to 80 characters";
  if (!LEVELS.includes(experienceLevel)) return `experienceLevel must be one of: ${LEVELS.join(", ")}`;
  if (!Array.isArray(topics) || topics.length < 1 || topics.length > 10 || !topics.every((t) => isText(t, 60))) {
    return "topics must be a non-empty array of 1 to 10 topics (each up to 60 characters)";
  }
  return null;
}

// POST /api/profiles
export async function createProfile(req, res) {
  const error = profileError(req.body ?? {});
  if (error) return res.status(400).json({ error });
  const { role, experienceLevel, topics } = req.body;
  res.status(201).json(await InterviewProfile.create({ role, experienceLevel, topics }));
}

// GET /api/profiles
export async function listProfiles(req, res) {
  res.json(await InterviewProfile.find().sort({ createdAt: -1 }));
}

// 400 for a malformed id, 404 for an unknown profile; otherwise returns true.
async function checkProfile(id, res) {
  if (!isObjectId(id)) {
    res.status(400).json({ error: "Invalid profile id" });
    return false;
  }
  if (!(await InterviewProfile.exists({ _id: id }))) {
    res.status(404).json({ error: "Interview profile not found" });
    return false;
  }
  return true;
}

// GET /api/profiles/:id/reviews (newest first)
export async function listReviews(req, res) {
  if (!(await checkProfile(req.params.id, res))) return;
  res.json(await AnswerReview.find({ profileId: req.params.id }).sort({ createdAt: -1 }));
}

// GET /api/profiles/:id/practice-sets (newest first)
export async function listPracticeSets(req, res) {
  if (!(await checkProfile(req.params.id, res))) return;
  res.json(await PracticeSet.find({ profileId: req.params.id }).sort({ createdAt: -1 }));
}
