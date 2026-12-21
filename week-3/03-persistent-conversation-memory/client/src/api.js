// API helper for the MongoDB-backed tutor API (Assignment 03 server).
// Chat: POST /api/tutor/chat. History (no model call): GET /api/conversations and
// GET /api/conversations/:id/messages. Bonus delete: DELETE /api/tutor/conversations/:id.

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function request(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw new Error("Could not reach the tutor server. Is the backend running?");
  }
  const data = await readJson(res);
  if (!res.ok) {
    const reason = data?.error ?? "The request failed.";
    throw new Error(`${reason} (HTTP ${res.status})`);
  }
  return data;
}

export async function sendChatMessage(conversationId, prompt) {
  const data = await request("/api/tutor/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, prompt }),
  });
  if (data?.conversationId !== conversationId || typeof data.response !== "string") {
    throw new Error("The server sent an unexpected response.");
  }
  return data;
}

// [{ id, title, updatedAt }], most recently updated first
export function fetchConversations() {
  return request("/api/conversations");
}

// { conversationId, messages: [{ role, content }] } in chronological order
export function fetchMessages(conversationId) {
  return request(`/api/conversations/${encodeURIComponent(conversationId)}/messages`);
}

export async function deleteServerConversation(conversationId) {
  await request(`/api/tutor/conversations/${encodeURIComponent(conversationId)}`, { method: "DELETE" });
}
