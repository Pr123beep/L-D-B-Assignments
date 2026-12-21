// Helpers for the chat records kept in React state.
// A chat record: { id, title, messages: [{ id, role, content, failed? }], error, loaded, loading }
//   loaded  = the transcript is in React state (new chats, or saved chats after fetching)
//   loading = the saved messages are being fetched right now

export function createChat() {
  // crypto.randomUUID() is called once per chat (on start-up or New Chat),
  // never once per request.
  return { id: crypto.randomUUID(), title: "New chat", messages: [], error: null, loaded: true, loading: false };
}

// A chat that exists in MongoDB; its messages are fetched when it is opened.
export function createSavedChat({ id, title }) {
  return { id, title, messages: [], error: null, loaded: false, loading: false };
}

export function createMessage(role, content) {
  return { id: crypto.randomUUID(), role, content };
}

// The first user message becomes the local chat title (the server stores its own
// title: the first prompt truncated to 100 characters).
export function titleFromPrompt(prompt) {
  const oneLine = prompt.replace(/\s+/g, " ").trim();
  return oneLine.length > 40 ? `${oneLine.slice(0, 40)}...` : oneLine;
}
