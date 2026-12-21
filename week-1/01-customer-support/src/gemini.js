// Creates ONE reusable Gemini client for the whole app (not one per request).
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

// Fail fast if configuration is missing. We check the key exists but never print it.
if (!process.env.GEMINI_API_KEY) {
  throw new Error("Missing GEMINI_API_KEY in .env");
}
if (!process.env.GEMINI_MODEL) {
  throw new Error("Missing GEMINI_MODEL in .env");
}

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  // Give up on a slow upstream call after 60 seconds instead of hanging forever.
  httpOptions: { timeout: 60_000 },
});

// The model id comes from the environment, so it can change without code edits.
export const model = process.env.GEMINI_MODEL;
