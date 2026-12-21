import "dotenv/config"; // must be first: llm.service reads the key when imported
import { app } from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = Number(process.env.PORT) || 8023;

try {
  await connectDB();
  app.listen(PORT, () => console.log(`Project review API listening on http://localhost:${PORT}`));
} catch (err) {
  console.error("Startup failed:", err.message);
  process.exit(1);
}
