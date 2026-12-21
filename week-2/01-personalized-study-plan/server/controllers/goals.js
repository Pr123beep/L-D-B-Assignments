import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import { isObjectId } from "../utils/validators.js";

// Only copy the fields a client is allowed to set (Mongoose validates the values).
function goalFields(body = {}) {
  const { subject, topics, deadline, hoursPerDay, proficiency, status } = body;
  const fields = { subject, topics, deadline, hoursPerDay, proficiency, status };
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
}

export async function listGoals(req, res) {
  res.json(await StudyGoal.find().sort({ createdAt: -1 }));
}

export async function createGoal(req, res) {
  res.status(201).json(await StudyGoal.create(goalFields(req.body)));
}

// Editing a goal changes its updatedAt, which makes older previews stale (409 on confirm).
export async function updateGoal(req, res) {
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid goal id" });
  const goal = await StudyGoal.findByIdAndUpdate(req.params.id, goalFields(req.body), {
    returnDocument: "after",
    runValidators: true,
  });
  if (!goal) return res.status(404).json({ error: "Study goal not found" });
  res.json(goal);
}

export async function deleteGoal(req, res) {
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid goal id" });
  if (await StudyPlan.exists({ goalId: req.params.id })) {
    return res.status(409).json({ error: "Delete this goal's plans first" });
  }
  const goal = await StudyGoal.findByIdAndDelete(req.params.id);
  if (!goal) return res.status(404).json({ error: "Study goal not found" });
  res.status(204).end();
}
