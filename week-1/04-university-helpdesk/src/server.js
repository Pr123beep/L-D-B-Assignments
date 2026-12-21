import express from "express";
import { modelName } from "./llm.js";
import { askHelpdesk } from "./agent.js";

const app = express();
app.use(express.json({ limit: "10kb" }));

const MAX_PROMPT_LENGTH = 1000;

app.post("/helpdesk/chat", async (req, res) => {
  const { prompt } = req.body ?? {};

  // STEP 1: validate before running the agent.
  if (typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ error: "prompt must be a non-empty string" });
  }
  if (prompt.trim().length > MAX_PROMPT_LENGTH) {
    return res.status(400).json({ error: `prompt must be at most ${MAX_PROMPT_LENGTH} characters` });
  }

  console.log(`\n[helpdesk] question: "${prompt.trim()}"`);
  try {
    // STEP 2: the agent decides which tool calls it needs.
    const { text, toolCalls } = await askHelpdesk(prompt.trim());

    // STEP 3: return only the final answer text.
    if (!text) {
      console.error("[helpdesk] agent returned no final text");
      return res.status(502).json({ error: "AI service returned an empty answer" });
    }
    console.log(`[helpdesk] answered using ${toolCalls} tool call(s)`);
    return res.json({ response: text });
  } catch (error) {
    console.error("[helpdesk] agent failed:", error.message);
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

const PORT = process.env.PORT || 3004;
app.listen(PORT, () => {
  console.log(`University helpdesk API listening on http://localhost:${PORT} (model: ${modelName})`);
});
