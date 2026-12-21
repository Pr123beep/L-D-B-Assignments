// Small API helper for the Map-backed tutor API (Assignment 01).
// The frontend only sends { conversationId, prompt }: the server keeps the history.

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function sendChatMessage(conversationId, prompt) {
  let res;
  try {
    res = await fetch("/api/tutor/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, prompt }),
    });
  } catch {
    throw new Error("Could not reach the tutor server. Is the backend running?");
  }

  const data = await readJson(res);
  if (!res.ok) {
    const reason = data?.error ?? "The request failed.";
    throw new Error(`${reason} (HTTP ${res.status})`);
  }
  if (data?.conversationId !== conversationId || typeof data.response !== "string") {
    throw new Error("The server sent an unexpected response.");
  }
  return data;
}

// Bonus: also clear the server-side Map entry for this conversation.
export async function deleteServerConversation(conversationId) {
  const res = await fetch(`/api/tutor/conversations/${encodeURIComponent(conversationId)}`, {
    method: "DELETE",
  });
  if (res.status !== 204) {
    throw new Error(`Could not delete the conversation on the server (HTTP ${res.status}).`);
  }
}
