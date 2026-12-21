import "dotenv/config"; // must be first: llm.service reads the key when imported
import { app } from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = Number(process.env.PORT) || 8022;

try {
  await connectDB();
  app.listen(PORT, () => console.log(`Interview prep API listening on http://localhost:${PORT}`));
} catch (err) {
  console.error("Startup failed:", err.message);
  process.exit(1);
}
