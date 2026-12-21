import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SystemMessage, HumanMessage, AIMessage } from "@langchain/core/messages";
import { TUTOR_SYSTEM_PROMPT } from "./prompts.js";

// Any provider failure (network error, bad model, quota, empty answer) becomes
// a ProviderError, which the controller turns into HTTP 502.
export class ProviderError extends Error {}

export function createGeminiModel(modelName = process.env.GEMINI_MODEL) {
  return new ChatGoogleGenerativeAI({
    model: modelName,
    apiKey: process.env.GEMINI_API_KEY,
    maxRetries: 1,
  });
}

// The LLM itself is stateless, so we send everything it should "remember":
//   system prompt -> previous turns (oldest first) -> current prompt (exactly once).
export function buildModelMessages(history, prompt) {
  const previousTurns = history.map((message) =>
    message.role === "user" ? new HumanMessage(message.content) : new AIMessage(message.content),
  );

  return [new SystemMessage(TUTOR_SYSTEM_PROMPT), ...previousTurns, new HumanMessage(prompt)];
}

// Calls the model and returns its trimmed text. Throws ProviderError on failure.
export async function generateReply(model, messages) {
  let result;
  try {
    result = await model.invoke(messages, { timeout: 45_000 });
  } catch (error) {
    throw new ProviderError(error.message);
  }

  const text = (result?.text ?? "").trim();
  if (!text) {
    throw new ProviderError("The model returned an empty response.");
  }
  return text;
}
