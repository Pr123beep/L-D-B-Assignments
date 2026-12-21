import InterviewProfile from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import AnswerReview, { RUBRIC_TYPES } from "../models/AnswerReview.js";
import { isObjectId, isText } from "../utils/validators.js";
import { generateQuestions } from "../services/interviewer.service.js";
import { evaluateAnswer } from "../services/evaluator.service.js";
import { ModelError } from "../services/llm.service.js";

// POST /api/practice/generate  { profileId, questionCount }
export async function generatePractice(req, res) {
  const { profileId, questionCount } = req.body ?? {};

  // 1. Validate input before touching the database or the model
  if (!isObjectId(profileId)) return res.status(400).json({ error: "profileId must be a valid MongoDB id" });
  if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 10) {
    return res.status(400).json({ error: "questionCount must be a whole number from 1 to 10" });
  }

  // 2. Load the saved profile (the model never sees client-supplied role/topics)
  const profile = await InterviewProfile.findById(profileId);
  if (!profile) return res.status(404).json({ error: "Interview profile not found" });

  // 3. Interviewer model call. On failure nothing is saved.
  let questionsText;
  try {
    questionsText = await generateQuestions(profile, questionCount);
  } catch (err) {
    if (err instanceof ModelError) return res.status(502).json({ error: err.message });
    throw err;
  }

  // 4. Save only the successful result
  const practiceSet = await PracticeSet.create({ profileId: profile._id, questionCount, questionsText });
  res.status(201).json(practiceSet);
}

// POST /api/practice/review  { profileId, question, answer, rubric? }
export async function reviewAnswer(req, res) {
  const { profileId, question, answer, rubric = "conceptual" } = req.body ?? {};

  // 1. Validate input
  if (!isObjectId(profileId)) return res.status(400).json({ error: "profileId must be a valid MongoDB id" });
  if (!isText(question, 1000)) return res.status(400).json({ error: "question is required (up to 1,000 characters)" });
  if (!isText(answer, 5000)) return res.status(400).json({ error: "answer is required (up to 5,000 characters)" });
  if (!RUBRIC_TYPES.includes(rubric)) {
    return res.status(400).json({ error: `rubric must be one of: ${RUBRIC_TYPES.join(", ")}` });
  }

  // 2. Load the saved profile
  const profile = await InterviewProfile.findById(profileId);
  if (!profile) return res.status(404).json({ error: "Interview profile not found" });

  // 3. Evaluator model call (separate system prompt from the interviewer)
  let result;
  try {
    result = await evaluateAnswer(profile, question.trim(), answer.trim(), rubric);
  } catch (err) {
    if (err instanceof ModelError) return res.status(502).json({ error: err.message });
    throw err;
  }

  // 4. Save the review so it is still there after a refresh
  const review = await AnswerReview.create({
    profileId: profile._id,
    question: question.trim(),
    answer: answer.trim(),
    rubric,
    ...result,
  });
  res.status(201).json(review);
}
