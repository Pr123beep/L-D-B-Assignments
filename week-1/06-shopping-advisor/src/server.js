import express from "express";
import { modelName } from "./llm.js";
import { askShoppingAgent } from "./agent.js";
import { removeUnverifiedUrls } from "./grounding.js";

const app = express();
app.use(express.json({ limit: "10kb" }));

const MAX_PROMPT_LENGTH = 1000;

app.post("/shopping/chat", async (req, res) => {
  const { prompt } = req.body ?? {};

  // STEP 1: validate before running the agent.
  if (typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ error: "prompt must be a non-empty string" });
  }
  if (prompt.trim().length > MAX_PROMPT_LENGTH) {
    return res.status(400).json({ error: `prompt must be at most ${MAX_PROMPT_LENGTH} characters` });
  }

  console.log(`\n[shopping] question: "${prompt.trim()}"`);
  try {
    // STEP 2: the agent coordinates store tools and (only if needed) web search.
    const { text, tools, searches } = await askShoppingAgent(prompt.trim());
    if (!text) {
      console.error("[shopping] agent returned no final text");
      return res.status(502).json({ error: "AI service returned an empty answer" });
    }

    // STEP 3: links in the answer must come from a real web search result.
    const checked = removeUnverifiedUrls(text, searches.flatMap((search) => search.urls));
    if (checked.removed.length > 0) console.log(`  [grounding] removed unverified links: ${checked.removed.join(", ")}`);
    console.log(`[shopping] tools used: ${tools.length > 0 ? tools.join(", ") : "none (direct answer)"} | links cited and verified: ${checked.kept.length}`);

    // STEP 4: only the final text goes back to the client.
    return res.json({ response: checked.text });
  } catch (error) {
    console.error("[shopping] agent failed:", error.message);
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

const PORT = process.env.PORT || 3006;
app.listen(PORT, () => {
  console.log(`Shopping advisor API listening on http://localhost:${PORT} (model: ${modelName})`);
});
