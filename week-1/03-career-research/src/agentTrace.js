// Helpers for reading the message list that agent.invoke() returns.
// A typical run looks like:
//   human -> ai (asks for a tool call) -> tool (result) -> ai (final answer)
// and the middle part can repeat.

// Tool results arrive as strings, usually JSON. Returns null if it is not JSON.
function parseJson(content) {
  if (typeof content !== "string") return content;
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

// Short, human-readable summary of a tool result for the terminal log.
function summarizeToolResult(content) {
  const data = parseJson(content);
  if (data?.error) return `ERROR: ${data.error}`;
  if (Array.isArray(data?.results)) {
    const urls = data.results.map((r) => r.url);
    return `${urls.length} results\n       ${urls.join("\n       ")}`;
  }
  const text = typeof content === "string" ? content : JSON.stringify(content);
  return text.length > 200 ? `${text.slice(0, 200)}...` : text;
}

// Prints every tool request and tool result, proving the tools actually ran.
export function logToolActivity(messages) {
  for (const message of messages) {
    if (message.type === "ai" && message.tool_calls?.length > 0) {
      for (const call of message.tool_calls) {
        console.log(`  -> tool call: ${call.name}(${JSON.stringify(call.args)})`);
      }
    }
    if (message.type === "tool") {
      console.log(`  <- tool result from ${message.name}: ${summarizeToolResult(message.content)}`);
    }
  }
}

// The final answer is the last message, and it must be an AI message.
// .text joins the text parts only (no tool calls, no metadata).
export function getFinalText(messages) {
  const last = messages.at(-1);
  if (!last || last.type !== "ai") return "";
  return (last.text ?? "").trim();
}

// Lists the Tavily searches that ran and the URLs each one returned.
export function collectSearchResults(messages) {
  return messages
    .filter((message) => message.type === "tool" && message.name === "tavily_search")
    .map((message) => {
      const data = parseJson(message.content);
      const urls = Array.isArray(data?.results) ? data.results.map((r) => r.url) : [];
      return { ok: urls.length > 0, urls, error: data?.error ?? null };
    });
}
