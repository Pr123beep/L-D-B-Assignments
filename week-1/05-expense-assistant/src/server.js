import express from "express";
import { modelName } from "./llm.js";
import { askExpenseAgent } from "./agent.js";

const app = express();
app.use(express.json({ limit: "10kb" }));

const MAX_PROMPT_LENGTH = 1000;

app.post("/expenses/chat", async (req, res) => {
  const { prompt, allowChanges } = req.body ?? {};

  // STEP 1: validate before running the agent.
  if (typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ error: "prompt must be a non-empty string" });
  }
  if (prompt.trim().length > MAX_PROMPT_LENGTH) {
    return res.status(400).json({ error: `prompt must be at most ${MAX_PROMPT_LENGTH} characters` });
  }
  // Bonus: changes are only possible when the client explicitly sends allowChanges: true.
  // This is an application-level permission check; the model cannot switch it on.
  if (allowChanges !== undefined && typeof allowChanges !== "boolean") {
    return res.status(400).json({ error: "allowChanges, when provided, must be true or false" });
  }

  console.log(`\n[expenses] question: "${prompt.trim()}"${allowChanges === true ? " (changes authorised)" : ""}`);
  try {
    // STEP 2: the agent picks the tools; all numbers come from JavaScript.
    const { text, toolCalls } = await askExpenseAgent(prompt.trim(), { allowChanges: allowChanges === true });

    // STEP 3: return only the final answer text.
    if (!text) {
      console.error("[expenses] agent returned no final text");
      return res.status(502).json({ error: "AI service returned an empty answer" });
    }
    console.log(`[expenses] answered using ${toolCalls} tool call(s)`);
    return res.json({ response: text });
  } catch (error) {
    console.error("[expenses] agent failed:", error.message);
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

const PORT = process.env.PORT || 3005;
app.listen(PORT, () => {
  console.log(`Expense assistant API listening on http://localhost:${PORT} (model: ${modelName})`);
});
