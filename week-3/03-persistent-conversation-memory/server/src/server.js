import dotenv from "dotenv";
import { createApp } from "./app.js";
import { createGeminiModel } from "./llm.js";
import { connectToDatabase } from "./db.js";

dotenv.config({ quiet: true });

if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
  console.error("Missing GEMINI_API_KEY or GEMINI_MODEL. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 4303;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const MONGODB_DB = process.env.MONGODB_DB || "week3_conversations";

// Connect to MongoDB. If it is down, keep the API running (it answers 500 for
// database routes) and try again every 5 seconds.
async function connectWithRetry() {
  try {
    await connectToDatabase(MONGODB_URI, MONGODB_DB);
    console.log(`MongoDB connected (database: ${MONGODB_DB})`);
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message.slice(0, 120)}. Retrying in 5 s.`);
    setTimeout(connectWithRetry, 5000);
  }
}

await connectWithRetry();

const app = createApp({ model: createGeminiModel() });
app.listen(PORT, () => {
  console.log(`Tutor API listening on http://localhost:${PORT}`);
});
