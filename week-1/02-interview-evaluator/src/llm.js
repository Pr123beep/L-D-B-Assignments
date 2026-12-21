// Creates ONE reusable LangChain chat model for the whole app.
import "dotenv/config";
import { ChatGoogle } from "@langchain/google";

// Fail fast if configuration is missing. We check the key exists but never print it.
if (!process.env.GEMINI_API_KEY) {
  throw new Error("Missing GEMINI_API_KEY in .env");
}
if (!process.env.GEMINI_MODEL) {
  throw new Error("Missing GEMINI_MODEL in .env");
}

export const modelName = process.env.GEMINI_MODEL;

// ChatGoogle is LangChain's chat-model wrapper for Gemini. Unlike the native SDK,
// it exposes the common LangChain interface: llm.invoke(messages) -> AIMessage.
export const llm = new ChatGoogle({
  model: modelName,
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.2, // low temperature = more consistent grading (still not deterministic)
  maxRetries: 1,
});
