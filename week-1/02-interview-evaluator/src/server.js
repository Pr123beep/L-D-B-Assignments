import express from "express";
import { llm, modelName } from "./llm.js";
import { buildMessages } from "./prompt.js";

const app = express();
app.use(express.json({ limit: "50kb" }));

const ALLOWED_DIFFICULTIES = ["beginner", "intermediate", "advanced"];
const MAX_LENGTHS = { topic: 100, question: 1000, candidateAnswer: 4000, referenceAnswer: 4000 };

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// Returns a list of problems (empty = valid) and the trimmed values.
function validateEvaluationRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  // Whitespace-only text counts as empty: there is nothing to evaluate.
  for (const field of ["topic", "question", "candidateAnswer"]) {
    if (!isNonEmptyString(body[field])) {
      errors.push(`${field} must be a non-empty string`);
    } else if (body[field].trim().length > MAX_LENGTHS[field]) {
      errors.push(`${field} must be at most ${MAX_LENGTHS[field]} characters`);
    }
  }

  const { difficulty, referenceAnswer } = body;
  if (!isNonEmptyString(difficulty) || !ALLOWED_DIFFICULTIES.includes(difficulty.trim().toLowerCase())) {
    errors.push(`difficulty must be one of: ${ALLOWED_DIFFICULTIES.join(", ")}`);
  }

  // Bonus: referenceAnswer is optional, but if it is sent it must be real text.
  if (referenceAnswer !== undefined) {
    if (!isNonEmptyString(referenceAnswer)) {
      errors.push("referenceAnswer, when provided, must be a non-empty string");
    } else if (referenceAnswer.trim().length > MAX_LENGTHS.referenceAnswer) {
      errors.push(`referenceAnswer must be at most ${MAX_LENGTHS.referenceAnswer} characters`);
    }
  }

  if (errors.length > 0) return { errors };

  return {
    errors: [],
    data: {
      topic: body.topic.trim(),
      difficulty: difficulty.trim().toLowerCase(),
      question: body.question.trim(),
      candidateAnswer: body.candidateAnswer.trim(),
      referenceAnswer: referenceAnswer?.trim(),
    },
  };
}

app.post("/interview/evaluate", async (req, res) => {
  // STEP 1: validate before calling the model.
  const { errors, data } = validateEvaluationRequest(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: "Invalid request", details: errors });
  }

  try {
    // STEP 2: a single llm.invoke() call; no agent or tools are needed to grade an answer.
    const aiMessage = await llm.invoke(buildMessages(data));

    // STEP 3: llm.invoke() returns an AIMessage object (content + metadata).
    // .text gives just the text parts; that is all the client receives.
    const feedback = aiMessage.text?.trim();
    if (!feedback) {
      console.error("Model returned an empty answer");
      return res.status(502).json({ error: "AI service returned an empty answer" });
    }

    const score = feedback.match(/Score:\s*(\d+)\s*\/\s*10/i)?.[1];
    console.log(`[evaluate] topic="${data.topic}" difficulty=${data.difficulty} -> score ${score ?? "?"}/10`);
    return res.json({ response: feedback });
  } catch (error) {
    console.error("LangChain call failed:", error.message);
    return res.status(502).json({ error: "AI service failed. Please try again later." });
  }
});

// Malformed JSON bodies reach this error handler; answer with JSON instead of an HTML page.
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body must be valid JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body is too large" });
  }
  console.error("Unexpected error:", err.message);
  return res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`Interview evaluator API listening on http://localhost:${PORT} (model: ${modelName})`);
});
