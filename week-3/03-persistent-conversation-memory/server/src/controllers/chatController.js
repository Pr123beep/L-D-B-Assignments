import { validateChatRequest } from "../validation.js";
import { buildModelMessages, generateReply, createGeminiModel } from "../llm.js";
import { traceModelInput } from "../trace.js";
import { getHistory, saveTurn } from "../services/conversationService.js";
import { databaseError, providerError } from "./errors.js";

// Testing hook, off by default (same as Assignment 01): with ENABLE_FAILURE_SIMULATION=true
// the header "X-Simulate-Provider-Failure: true" makes Gemini really fail.
function pickModel(req, model) {
  const simulationAllowed = process.env.ENABLE_FAILURE_SIMULATION === "true";
  if (simulationAllowed && req.get("x-simulate-provider-failure") === "true") {
    return createGeminiModel("model-that-does-not-exist");
  }
  return model;
}

// POST /api/tutor/chat: same request/response contract as Assignments 01 and 02.
export function createChatHandler({ model }) {
  return async function chat(req, res) {
    // 1. Validate -> 400
    const { conversationId, prompt, error } = validateChatRequest(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    // 2. Read only this conversation's previous messages from MongoDB -> 500 on failure
    let history;
    try {
      history = await getHistory(conversationId);
    } catch (err) {
      return databaseError(res, "read history", err);
    }

    // 3. Persisted data alone gives no memory: we must put it into the model input.
    const messages = buildModelMessages(history, prompt);
    traceModelInput("mongodb", conversationId, messages);

    // 4. Call the model -> 502 on failure (nothing is written)
    let reply;
    try {
      reply = await generateReply(pickModel(req, model), messages);
    } catch (err) {
      return providerError(res, conversationId, err);
    }

    // 5. Await the writes BEFORE answering, so we never report a false success -> 500 on failure
    try {
      await saveTurn(conversationId, prompt, reply);
    } catch (err) {
      return databaseError(res, "save turn", err);
    }

    return res.json({ conversationId, response: reply });
  };
}
