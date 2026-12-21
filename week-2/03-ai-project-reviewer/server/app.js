import express from "express";
import cors from "cors";
import rubrics from "./routes/rubrics.js";
import submissions from "./routes/submissions.js";
import reviews from "./routes/reviews.js";

// The Express app without app.listen(), so tests can start it on any port.
export const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5123" }));
app.use(express.json({ limit: "200kb" })); // a 20,000 character code excerpt fits comfortably

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/rubrics", rubrics);
app.use("/api/submissions", submissions);
app.use("/api/reviews", reviews);

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

// Central error handler. Express 5 forwards errors thrown in async controllers here.
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body must be valid JSON" });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ error: err.message });
  }
  // Anything else is a database or server failure. Log the type, not the details.
  console.error("Server error:", err.name);
  res.status(500).json({ error: "Database or server error. Please try again." });
});
