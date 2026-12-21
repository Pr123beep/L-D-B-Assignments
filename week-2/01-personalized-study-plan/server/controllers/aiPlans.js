import crypto from "node:crypto";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan, { MAX_PLAN_LENGTH } from "../models/StudyPlan.js";
import { getPlanWindow } from "../utils/studyWindow.js";
import { isObjectId, isUuid } from "../utils/validators.js";
import { generateStudyPlan } from "../services/planner.service.js";
import { checkPlan } from "../utils/planChecks.js";
import { ModelError } from "../services/llm.service.js";

// POST /api/plans/preview  { goalId }
// Generates a draft with Gemini and returns it. Never writes to MongoDB,
// so preview and regenerate can be clicked any number of times.
export async function previewPlan(req, res) {
  // 1. Validate the input shape
  const { goalId } = req.body ?? {};
  if (!isObjectId(goalId)) {
    return res.status(400).json({ error: "goalId must be a valid MongoDB id" });
  }

  // 2. Load the goal from MongoDB. Hours and deadline are never taken from the client.
  const goal = await StudyGoal.findById(goalId);
  if (!goal) return res.status(404).json({ error: "Study goal not found" });

  // 3. Deterministic date rules, checked BEFORE any model call
  const window = getPlanWindow(goal);
  if (window.error) return res.status(400).json({ error: window.error });

  // 4. Ask Gemini for the draft (provider errors / empty output -> 502)
  let generatedPlan;
  try {
    generatedPlan = await generateStudyPlan(goal, window);
  } catch (err) {
    if (err instanceof ModelError) return res.status(502).json({ error: err.message });
    throw err;
  }

  // 5. Return the preview. goalVersion lets /confirm detect later goal edits.
  res.status(200).json({
    goalId: goal.id,
    days: window.days,
    availableHours: window.availableHours,
    goalVersion: goal.updatedAt.toISOString(),
    previewId: crypto.randomUUID(),
    generatedPlan,
    checks: checkPlan(generatedPlan, window, goal),
  });
}

// POST /api/plans/confirm  { goalId, goalVersion, generatedPlan, previewId? }
// Saves the student-approved draft. Gemini is NOT called again.
export async function confirmPlan(req, res) {
  const { goalId, goalVersion, generatedPlan, previewId } = req.body ?? {};

  // 1. Validate the input shape
  if (!isObjectId(goalId)) {
    return res.status(400).json({ error: "goalId must be a valid MongoDB id" });
  }
  if (typeof goalVersion !== "string" || Number.isNaN(Date.parse(goalVersion))) {
    return res.status(400).json({ error: "goalVersion from the preview is required" });
  }
  if (typeof generatedPlan !== "string" || !generatedPlan.trim()) {
    return res.status(400).json({ error: "The plan text cannot be blank" });
  }
  const planText = generatedPlan.trim();
  if (planText.length > MAX_PLAN_LENGTH) {
    return res.status(400).json({ error: "The plan text is longer than 50,000 characters" });
  }
  if (previewId !== undefined && !isUuid(previewId)) {
    return res.status(400).json({ error: "previewId is not valid" });
  }

  // 2. Re-load the goal
  const goal = await StudyGoal.findById(goalId);
  if (!goal) return res.status(404).json({ error: "Study goal not found" });

  // 3. Stale preview: the goal was edited after this preview was generated
  if (goal.updatedAt.getTime() !== new Date(goalVersion).getTime()) {
    return res.status(409).json({
      error: "This goal was changed after the preview. Generate a new preview before saving.",
      currentVersion: goal.updatedAt.toISOString(),
    });
  }

  // 4. Re-check the dates (the deadline may have passed since the preview)
  const window = getPlanWindow(goal);
  if (window.error) return res.status(400).json({ error: window.error });

  // 5. Bonus: the same preview cannot be saved twice
  if (previewId && (await StudyPlan.exists({ previewId }))) {
    return res.status(409).json({ error: "This preview has already been saved" });
  }

  // 6. Save the approved draft
  try {
    const plan = await StudyPlan.create({
      goalId: goal._id,
      title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
      generatedPlan: planText,
      source: "ai",
      goalVersion: goal.updatedAt,
      previewId,
    });
    return res.status(201).json(plan);
  } catch (err) {
    // Two confirms raced past step 5: the unique index rejects the second one.
    if (err.code === 11000) {
      return res.status(409).json({ error: "This preview has already been saved" });
    }
    throw err;
  }
}
