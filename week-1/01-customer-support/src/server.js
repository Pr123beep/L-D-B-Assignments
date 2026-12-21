import express from "express";
import { ai, model } from "./gemini.js";
import { allowedTones } from "./policies.js";
import { systemInstruction, buildUserPrompt } from "./prompt.js";

const app = express();
app.use(express.json({ limit: "20kb" }));

const MAX_NAME_LENGTH = 100;
const MAX_COMPLAINT_LENGTH = 2000;

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// Checks the request body. Returns a list of problems (empty list = valid)
// and the cleaned-up values.
function validateSupportRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { errors: ["Request body must be a JSON object"] };
  }

  const { customerName, complaint, tone } = body;
  const errors = [];

  if (!isNonEmptyString(customerName)) {
    errors.push("customerName must be a non-empty string");
  } else if (customerName.trim().length > MAX_NAME_LENGTH) {
    errors.push(`customerName must be at most ${MAX_NAME_LENGTH} characters`);
  }

  if (!isNonEmptyString(complaint)) {
    errors.push("complaint must be a non-empty string");
  } else if (complaint.trim().length > MAX_COMPLAINT_LENGTH) {
    errors.push(`complaint must be at most ${MAX_COMPLAINT_LENGTH} characters`);
  }

  if (!isNonEmptyString(tone) || !allowedTones.includes(tone.trim().toLowerCase())) {
    errors.push(`tone must be one of: ${allowedTones.join(", ")}`);
  }

  if (errors.length > 0) return { errors };

  return {
    errors: [],
    data: {
      customerName: customerName.trim(),
      complaint: complaint.trim(),
      tone: tone.trim().toLowerCase(),
    },
  };
}

app.post("/support/reply", async (req, res) => {
  // STEP 1: validate before making a (paid) model call.
  const { errors, data } = validateSupportRequest(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: "Invalid request", details: errors });
  }

  try {
    // STEP 2: ask Gemini for a reply. Policy and rules go in the system
    // instruction; the customer's data goes in the user message.
    const result = await ai.models.generateContent({
      model,
      contents: buildUserPrompt(data),
      config: {
        systemInstruction,
        temperature: 0.4, // a little variation in wording, facts stay fixed by the policy
      },
    });

    // STEP 3: send back only the generated text, never the whole SDK object.
    const reply = result.text?.trim();
    if (!reply) {
      console.error("Gemini returned an empty answer");
      return res.status(502).json({ error: "AI service returned an empty answer" });
    }

    console.log(`[support] reply drafted for tone=${data.tone} (${reply.length} chars)`);
    return res.json({ response: reply });
  } catch (error) {
    // Network/model errors: log a short message, return a generic error.
    console.error("Gemini call failed:", error.message);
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

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Customer support API listening on http://localhost:${PORT} (model: ${model})`);
});
