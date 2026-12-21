import express from "express";
import { modelName } from "./llm.js";
import { runCareerAgent } from "./agent.js";
import { removeUnverifiedUrls, SEARCH_FAILURE_NOTE } from "./grounding.js";

const app = express();
app.use(express.json({ limit: "20kb" }));

const DEFAULT_WEEKS = 4;
const MAX_WEEKS = 12;
const MAX_SKILLS = 30;

function isNonEmptyString(value, maxLength = 100) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
}

// Returns a list of problems (empty = valid) and the cleaned profile.
function validateProfile(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { errors: ["Request body must be a JSON object"] };
  }

  const { targetRole, currentSkills, experienceLevel, location, weeksAvailable } = body;
  const errors = [];

  if (!isNonEmptyString(targetRole)) errors.push("targetRole must be a non-empty string (max 100 characters)");
  if (!isNonEmptyString(experienceLevel)) errors.push("experienceLevel must be a non-empty string (max 100 characters)");
  if (!isNonEmptyString(location)) errors.push("location must be a non-empty string (max 100 characters)");

  // currentSkills must be an array of strings. An empty array is allowed (a beginner).
  if (!Array.isArray(currentSkills)) {
    errors.push("currentSkills must be an array of strings (it may be empty)");
  } else if (currentSkills.length > MAX_SKILLS) {
    errors.push(`currentSkills can contain at most ${MAX_SKILLS} items`);
  } else if (!currentSkills.every((skill) => isNonEmptyString(skill, 50))) {
    errors.push("every item in currentSkills must be a non-empty string (max 50 characters)");
  }

  // Bonus: optional weeksAvailable, a whole number of weeks.
  if (weeksAvailable !== undefined && (!Number.isInteger(weeksAvailable) || weeksAvailable < 1 || weeksAvailable > MAX_WEEKS)) {
    errors.push(`weeksAvailable, when provided, must be a whole number from 1 to ${MAX_WEEKS}`);
  }

  if (errors.length > 0) return { errors };

  return {
    errors: [],
    profile: {
      targetRole: targetRole.trim(),
      experienceLevel: experienceLevel.trim(),
      location: location.trim(),
      currentSkills: [...new Set(currentSkills.map((skill) => skill.trim()))],
      weeks: weeksAvailable ?? DEFAULT_WEEKS,
    },
  };
}

// The profile is passed to the agent as clearly labelled context.
function buildUserMessage(profile) {
  const skills = profile.currentSkills.length > 0 ? profile.currentSkills.join(", ") : "none yet (complete beginner)";
  return [
    "STUDENT PROFILE",
    `Target role: ${profile.targetRole}`,
    `Experience level: ${profile.experienceLevel}`,
    `Location: ${profile.location}`,
    `Current skills: ${skills}`,
    `Weeks available for the roadmap: ${profile.weeks}`,
    "",
    `Research the current requirements for this role in ${profile.location}, compare them with my skills, and write the report with a ${profile.weeks}-week roadmap.`,
  ].join("\n");
}

app.post("/career/analyze", async (req, res) => {
  // STEP 1: validate before running the (paid) agent.
  const { errors, profile } = validateProfile(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: "Invalid request", details: errors });
  }

  console.log(`\n[career] role="${profile.targetRole}" level="${profile.experienceLevel}" location="${profile.location}" skills=${profile.currentSkills.length} weeks=${profile.weeks}`);
  const startedAt = Date.now();

  try {
    // STEP 2: run the agent (it decides when and what to search).
    const { text, searches } = await runCareerAgent(buildUserMessage(profile));
    if (!text) {
      console.error("[career] agent returned no final text");
      return res.status(502).json({ error: "AI service returned an empty answer" });
    }

    // STEP 3: grounding checks in code.
    // a) Only keep links that really came back from a search.
    const retrievedUrls = searches.flatMap((search) => search.urls);
    const checked = removeUnverifiedUrls(text, retrievedUrls);
    console.log(`  [grounding] searches run: ${searches.length}, successful: ${searches.filter((s) => s.ok).length}, URLs cited and verified: ${checked.kept.length}, removed: ${checked.removed.length}`);
    if (checked.removed.length > 0) console.log(`  [grounding] removed: ${checked.removed.join(", ")}`);

    // b) If no search succeeded, the answer must say so clearly.
    let response = checked.text;
    if (!searches.some((search) => search.ok)) {
      response = `${SEARCH_FAILURE_NOTE}\n\n${response}`;
      console.log("  [grounding] no successful search: added the search-failure disclosure");
    }

    console.log(`[career] answered in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
    return res.json({ response });
  } catch (error) {
    console.error("[career] agent failed:", error.message);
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

const PORT = process.env.PORT || 3003;
app.listen(PORT, () => {
  console.log(`Career research API listening on http://localhost:${PORT} (model: ${modelName})`);
});
