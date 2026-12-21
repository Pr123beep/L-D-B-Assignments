import { validateChatRequest, isValidConversationId } from "../validation.js";
import { buildModelMessages, generateReply, createGeminiModel } from "../llm.js";
import { traceModelInput } from "../trace.js";

// Testing hook, off by default. When ENABLE_FAILURE_SIMULATION=true and the request
// has "X-Simulate-Provider-Failure: true", we call a model id that does not exist,
// so Gemini really fails and we can prove that memory stays unchanged.
function pickModel(req, model) {
  const simulationAllowed = process.env.ENABLE_FAILURE_SIMULATION === "true";
  if (simulationAllowed && req.get("x-simulate-provider-failure") === "true") {
    return createGeminiModel("model-that-does-not-exist");
  }
  return model;
}

// One chat handler for all three stages. Only the memory module changes:
// statelessMemory, arrayMemory or mapMemory all expose the same three functions.
export function createChatHandler({ stage, memory, model }) {
  return async function chat(req, res) {
    // 1. Validate the request body -> 400 on bad input.
    const { conversationId, prompt, error } = validateChatRequest(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    // 2. Read the previous turns. The current prompt is not stored yet,
    //    so it cannot appear twice in the model input.
    const history = memory.getHistory(conversationId);

    // 3. Assemble: system prompt + history + current prompt.
    const messages = buildModelMessages(history, prompt);
    traceModelInput(stage, conversationId, messages);

    // 4. Call the model. On any provider failure return 502 and leave memory untouched.
    let reply;
    try {
      reply = await generateReply(pickModel(req, model), messages);
    } catch (err) {
      console.error(`[provider error] stage=${stage} conversationId=${conversationId}: ${err.message.slice(0, 160)}`);
      return res.status(502).json({ error: "The AI tutor could not generate a response. Please try again." });
    }

    // 5. Only now, after a successful non-empty reply, store both messages.
    memory.saveTurn(conversationId, prompt, reply);
    return res.json({ conversationId, response: reply });
  };
}

// DELETE /conversations/:id -> clears one conversation and returns 204.
export function createClearHandler({ memory }) {
  return function clear(req, res) {
    const { id } = req.params;
    if (!isValidConversationId(id)) {
      return res.status(400).json({ error: "conversationId must be 1-100 letters, digits, hyphens or underscores." });
    }
    memory.clearConversation(id);
    return res.status(204).end();
  };
}
