import { generateText, ModelError } from "./llm.service.js";
import { INTERVIEWER_SYSTEM_PROMPT, buildQuestionPrompt } from "../prompts/interviewerPrompt.js";
import { parseQuestions } from "../utils/questions.js";

// Generates exactly `questionCount` numbered questions for a saved profile. No DB access.
export async function generateQuestions(profile, questionCount) {
  const text = await generateText(INTERVIEWER_SYSTEM_PROMPT, buildQuestionPrompt(profile, questionCount));

  // The prompt asks for exactly N questions; JavaScript makes sure of it.
  const questions = parseQuestions(text);
  if (questions.length < questionCount) {
    throw new ModelError(`The AI returned ${questions.length} question(s) instead of ${questionCount}.`);
  }
  return questions
    .slice(0, questionCount)
    .map((q, i) => `${i + 1}. ${q}`)
    .join("\n");
}
