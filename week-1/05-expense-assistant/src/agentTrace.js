// Helpers for reading the message list that agent.invoke() returns.
// A typical run looks like:
//   human -> ai (asks for tool calls) -> tool (results) -> ai (final answer)

function shorten(content) {
  const text = typeof content === "string" ? content : JSON.stringify(content);
  return text.length > 220 ? `${text.slice(0, 220)}...` : text;
}

// Prints the message sequence: every tool request and tool result.
// This is for the terminal only; clients never see it.
export function logToolActivity(messages) {
  for (const message of messages) {
    if (message.type === "ai" && message.tool_calls?.length > 0) {
      for (const call of message.tool_calls) {
        console.log(`  -> model requested tool: ${call.name}(${JSON.stringify(call.args)})`);
      }
    }
    if (message.type === "tool") {
      console.log(`  <- tool result (${message.name}): ${shorten(message.content)}`);
    }
  }
}

// Number of tool calls the model made in this run.
export function countToolCalls(messages) {
  return messages.filter((message) => message.type === "tool").length;
}

// The final answer is the last message, and it must be an AI message.
// .text joins its text parts only (no tool calls, no metadata).
export function getFinalText(messages) {
  const last = messages.at(-1);
  if (!last || last.type !== "ai") return "";
  return (last.text ?? "").trim();
}
