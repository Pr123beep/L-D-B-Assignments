import { generateText, ModelError } from "./llm.service.js";
import {
  STUDY_PLANNER_SYSTEM_PROMPT,
  buildStudyPlannerPrompt,
} from "../prompts/PlanGenerationPrompt.js";
import { MAX_PLAN_LENGTH } from "../models/StudyPlan.js";

// Generates a draft plan for a saved goal. Does NOT touch the database.
export async function generateStudyPlan(goal, window) {
  const prompt = buildStudyPlannerPrompt(goal, window);
  const plan = await generateText(STUDY_PLANNER_SYSTEM_PROMPT, prompt);
  if (plan.length > MAX_PLAN_LENGTH) {
    throw new ModelError("The AI plan is longer than the 50,000 character limit.");
  }
  return plan;
}
