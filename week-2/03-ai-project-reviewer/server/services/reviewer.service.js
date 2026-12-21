import { generateText } from "./llm.service.js";
import { REVIEWER_SYSTEM_PROMPT, buildReviewPrompt } from "../prompts/reviewerPrompt.js";
import { checkDraft } from "../utils/draftChecks.js";

// Drafts feedback for one submission against its rubric. No DB access.
export async function draftReview(rubric, submission) {
  const draftFeedback = await generateText(REVIEWER_SYSTEM_PROMPT, buildReviewPrompt(rubric, submission));
  return { draftFeedback, warnings: checkDraft(draftFeedback, rubric) };
}
