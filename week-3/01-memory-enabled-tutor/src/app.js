import express from "express";
import * as statelessMemory from "./memory/statelessMemory.js";
import * as arrayMemory from "./memory/arrayMemory.js";
import * as mapMemory from "./memory/mapMemory.js";
import { createChatHandler, createClearHandler } from "./controllers/chatController.js";

// Builds the Express app. The model is passed in so tests can use a fake model.
export function createApp({ model }) {
  const app = express();
  app.use(express.json({ limit: "20kb" }));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  // Stage 1 and Stage 2 are kept as labelled teaching milestones.
  app.post("/api/stages/stateless/chat", createChatHandler({ stage: "stateless", memory: statelessMemory, model }));
  app.post("/api/stages/array/chat", createChatHandler({ stage: "array", memory: arrayMemory, model }));
  app.delete("/api/stages/array/conversations/:id", createClearHandler({ memory: arrayMemory }));

  // Stage 3: the final tutor API, with Map-based memory per conversation.
  app.post("/api/tutor/chat", createChatHandler({ stage: "map", memory: mapMemory, model }));
  app.delete("/api/tutor/conversations/:id", createClearHandler({ memory: mapMemory }));

  // Unknown route -> 404 JSON.
  app.use((req, res) => res.status(404).json({ error: "Route not found." }));

  // Error handler: malformed JSON -> 400, anything unexpected -> 500.
  app.use((err, req, res, _next) => {
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON." });
    }
    if (err.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large." });
    }
    console.error("[server error]", err.message);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
