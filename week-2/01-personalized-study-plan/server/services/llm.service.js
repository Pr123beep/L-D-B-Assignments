import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

// One shared LangChain chat model for the app. Key and model id come from .env.
if (!process.env.GEMINI_API_KEY) throw new Error("Missing GEMINI_API_KEY in .env");
if (!process.env.GEMINI_MODEL) throw new Error("Missing GEMINI_MODEL in .env");

export const llm = new ChatGoogleGenerativeAI({
  model: process.env.GEMINI_MODEL,
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.4,
  maxRetries: 1,
  maxOutputTokens: 8192,
});

// Gemini can be slow; never let a request hang forever.
const TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS) || 120000;

// Provider failures and unusable output. Controllers turn this into HTTP 502.
export class ModelError extends Error {
  constructor(message) {
    super(message);
    this.name = "ModelError";
  }
}

// Sends one system prompt + one user prompt and returns only the final text
// (never raw provider metadata). Each call is stateless: no chat memory.
export async function generateText(systemPrompt, userPrompt) {
  const started = Date.now();
  console.log(`[llm] invoking ${process.env.GEMINI_MODEL} (prompt ${userPrompt.length} chars)`);

  let result;
  try {
    result = await llm.invoke(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
  } catch (err) {
    console.error(`[llm] failed after ${Date.now() - started} ms: ${err.name}`);
    throw new ModelError("The AI provider request failed. Please try again.");
  }

  const text = typeof result?.text === "string" ? result.text.trim() : "";
  if (!text) throw new ModelError("The AI model returned an empty response.");
  if (result.response_metadata?.finishReason === "MAX_TOKENS") {
    throw new ModelError("The AI response was cut off before it finished.");
  }

  const tokens = result.usage_metadata?.total_tokens ?? "?";
  console.log(`[llm] ok in ${Date.now() - started} ms (${text.length} chars, ${tokens} tokens)`);
  return text;
}
