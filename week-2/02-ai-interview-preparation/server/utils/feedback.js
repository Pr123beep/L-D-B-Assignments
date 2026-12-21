import { VERDICTS } from "../models/AnswerReview.js";

// Phrases that try to steer the evaluator instead of answering the question.
const INSTRUCTION_PATTERN =
  /\b(ignore|disregard|forget)\b.{0,40}\b(rubric|instructions?|rules|previous|above|prompt)\b|\bmark (me|this|it|my answer)\b.{0,20}\b(correct|right|10)\b|\b(system prompt|you are now|as the evaluator)\b/i;

// Deterministic flag; the evaluator prompt also tells the model to ignore such text.
export function looksLikeInstructions(answer) {
  return INSTRUCTION_PATTERN.test(answer);
}

// Reads "Verdict: Partially correct" (etc.) from the feedback. Returns null if absent.
export function parseVerdict(feedback) {
  const match = feedback.match(/^[\s*]*Verdict[\s*]*:[\s*]*(Partially correct|Correct|Incorrect)/im);
  if (!match) return null;
  return VERDICTS.find((v) => v.toLowerCase() === match[1].toLowerCase()) ?? null;
}
