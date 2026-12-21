import StudyPlan from "../models/StudyPlan.js";
import { isObjectId } from "../utils/validators.js";

// GET /api/plans?goalId=... (goalId filter is optional)
export async function listPlans(req, res) {
  const filter = {};
  if (req.query.goalId !== undefined) {
    if (!isObjectId(req.query.goalId)) return res.status(400).json({ error: "Invalid goal id" });
    filter.goalId = req.query.goalId;
  }
  res.json(await StudyPlan.find(filter).populate("goalId", "subject").sort({ createdAt: -1 }));
}

export async function getPlan(req, res) {
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid plan id" });
  const plan = await StudyPlan.findById(req.params.id).populate("goalId", "subject");
  if (!plan) return res.status(404).json({ error: "Plan not found" });
  res.json(plan);
}

export async function deletePlan(req, res) {
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid plan id" });
  if (!(await StudyPlan.findByIdAndDelete(req.params.id))) {
    return res.status(404).json({ error: "Plan not found" });
  }
  res.status(204).end();
}
