import Rubric from "../models/Rubric.js";
import { isText } from "../utils/validators.js";

// Returns an error message for an invalid rubric body, or null if it is valid.
function rubricError({ title, criteria, assignmentInstructions } = {}) {
  if (!isText(title, 120)) return "title is required (up to 120 characters)";
  if (!isText(assignmentInstructions, 5000)) return "assignmentInstructions are required (up to 5,000 characters)";
  if (!Array.isArray(criteria) || criteria.length < 1 || criteria.length > 10) {
    return "criteria must be an array of 1 to 10 items";
  }
  for (const c of criteria) {
    if (!c || !isText(c.name, 80) || !isText(c.description, 500)) {
      return "each criterion needs a name (up to 80 characters) and a description (up to 500)";
    }
  }
  const names = criteria.map((c) => c.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) return "criterion names must be unique";
  return null;
}

// POST /api/rubrics
export async function createRubric(req, res) {
  const error = rubricError(req.body ?? {});
  if (error) return res.status(400).json({ error });
  const { title, criteria, assignmentInstructions } = req.body;
  const rubric = await Rubric.create({
    title,
    assignmentInstructions,
    criteria: criteria.map((c) => ({ name: c.name, description: c.description })),
  });
  res.status(201).json(rubric);
}

// GET /api/rubrics
export async function listRubrics(req, res) {
  res.json(await Rubric.find().sort({ createdAt: -1 }));
}
