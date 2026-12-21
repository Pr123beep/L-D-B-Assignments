// Prints the exact list of messages sent to the model, so the stateless, array
// and Map stages can be compared. Enabled with TRACE_MODEL_INPUT=true.
// Use it only with synthetic test data: it prints message text (never keys).

const ROLE_NAMES = { system: "system", human: "user", ai: "assistant" };

function shorten(text, max = 90) {
  const oneLine = String(text).replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max)}...` : oneLine;
}

export function traceModelInput(stage, conversationId, messages) {
  if (process.env.TRACE_MODEL_INPUT !== "true") return;

  const historyCount = messages.length - 2; // minus system prompt and current prompt
  const lines = messages.map((message, index) => {
    const role = ROLE_NAMES[message.type] ?? message.type;
    const marker = index === messages.length - 1 ? "   <- current prompt" : "";
    return `  ${index + 1}. ${role.padEnd(9)} "${shorten(message.content)}"${marker}`;
  });

  console.log(
    `[model input] stage=${stage} conversationId=${conversationId} history=${historyCount}\n${lines.join("\n")}`,
  );
}
