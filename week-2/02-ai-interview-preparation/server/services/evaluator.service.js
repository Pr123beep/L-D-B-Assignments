import { generateText } from "./llm.service.js";
import { EVALUATOR_SYSTEM_PROMPT, buildEvaluationPrompt } from "../prompts/evaluatorPrompt.js";
import { looksLikeInstructions, parseVerdict } from "../utils/feedback.js";

// Evaluates one answer with a separate evaluator prompt. No DB access.
// Stateless: the model sees only this question, this answer and the saved profile.
export async function evaluateAnswer(profile, question, answer, rubric) {
  const suspectedInstructions = looksLikeInstructions(answer);
  const prompt = buildEvaluationPrompt(profile, question, answer, rubric, suspectedInstructions);
  const feedback = await generateText(EVALUATOR_SYSTEM_PROMPT, prompt);
  return { feedback, verdict: parseVerdict(feedback), suspectedInstructions };
}
