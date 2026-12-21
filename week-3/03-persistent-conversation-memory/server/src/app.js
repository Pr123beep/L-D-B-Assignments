import express from "express";
import { createChatHandler } from "./controllers/chatController.js";
import {
  listConversationsHandler,
  getMessagesHandler,
  deleteConversationHandler,
} from "./controllers/conversationController.js";
import { isDatabaseConnected } from "./db.js";

// Builds the Express app. The model is passed in so tests can use a fake model.
export function createApp({ model }) {
  const app = express();
  app.use(express.json({ limit: "20kb" }));

  app.get("/api/health", (req, res) =>
    res.json({ status: "ok", database: isDatabaseConnected() ? "connected" : "disconnected" }),
  );

  // Chat (calls the model)
  app.post("/api/tutor/chat", createChatHandler({ model }));

  // History API (database only, no model call)
  app.get("/api/conversations", listConversationsHandler);
  app.get("/api/conversations/:id/messages", getMessagesHandler);
  app.delete("/api/tutor/conversations/:id", deleteConversationHandler);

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
