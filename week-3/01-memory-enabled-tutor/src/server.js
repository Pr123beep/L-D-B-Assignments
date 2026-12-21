import dotenv from "dotenv";
import { createApp } from "./app.js";
import { createGeminiModel } from "./llm.js";

dotenv.config({ quiet: true });

if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
  console.error("Missing GEMINI_API_KEY or GEMINI_MODEL. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 4301;
const app = createApp({ model: createGeminiModel() });

app.listen(PORT, () => {
  console.log(`Tutor API listening on http://localhost:${PORT}`);
  console.log("Memory is a Map in this process's RAM: it is lost when the server stops.");
});
