// Helpers for the local chat records kept in React state.
// A chat record: { id, title, messages: [{ id, role, content, failed? }], error }

export function createChat() {
  // crypto.randomUUID() is called once per chat (on start-up or New Chat),
  // never once per request.
  return { id: crypto.randomUUID(), title: "New chat", messages: [], error: null };
}

export function createMessage(role, content) {
  return { id: crypto.randomUUID(), role, content };
}

// The first user message becomes the chat title (no LLM needed).
export function titleFromPrompt(prompt) {
  const oneLine = prompt.replace(/\s+/g, " ").trim();
  return oneLine.length > 40 ? `${oneLine.slice(0, 40)}...` : oneLine;
}
