import { useEffect, useState } from "react";
import { sendChatMessage, deleteServerConversation, fetchConversations, fetchMessages } from "./api.js";
import { createChat, createSavedChat, createMessage, titleFromPrompt } from "./chatRecords.js";
import ChatList from "./components/ChatList.jsx";
import ChatWindow from "./components/ChatWindow.jsx";

export default function App() {
  // Lazy initializer: createChat runs only on the first render, so the first
  // chat gets one stable UUID instead of a new one on every render or request.
  const [firstChat] = useState(createChat);

  // All chats, keyed by conversation ID, plus their display order (newest first).
  const [chats, setChats] = useState(() => ({ [firstChat.id]: firstChat }));
  const [chatOrder, setChatOrder] = useState(() => [firstChat.id]);
  const [activeId, setActiveId] = useState(firstChat.id);

  const [draft, setDraft] = useState("");
  const [pendingId, setPendingId] = useState(null); // chat that is waiting for a reply
  const [listError, setListError] = useState(null); // could not load saved chats

  // The visible transcript is derived from the active ID.
  const activeChat = chats[activeId];

  // Immutable update of one chat record. Ignores chats that were deleted meanwhile.
  function updateChat(chatId, makeChanges) {
    setChats((previous) => {
      const chat = previous[chatId];
      if (!chat) return previous;
      return { ...previous, [chatId]: { ...chat, ...makeChanges(chat) } };
    });
  }

  // On page load, add the conversations saved in MongoDB (latest first) below the new chat.
  // Only titles are loaded here; messages are fetched when a chat is opened.
  useEffect(() => {
    let ignore = false; // avoids applying a stale response (React StrictMode runs effects twice in dev)
    fetchConversations()
      .then((savedChats) => {
        if (ignore) return;
        setChats((previous) => {
          const next = { ...previous };
          for (const saved of savedChats) {
            if (!next[saved.id]) next[saved.id] = createSavedChat(saved);
          }
          return next;
        });
        setChatOrder((previous) => [
          ...previous,
          ...savedChats.map((saved) => saved.id).filter((id) => !previous.includes(id)),
        ]);
      })
      .catch((error) => {
        if (!ignore) setListError(error.message);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // Fetch a saved chat's messages from GET /api/conversations/:id/messages.
  async function loadMessages(chatId) {
    updateChat(chatId, () => ({ loading: true, error: null }));
    try {
      const data = await fetchMessages(chatId);
      updateChat(chatId, () => ({
        messages: data.messages.map((m) => createMessage(m.role, m.content)),
        loaded: true,
        loading: false,
      }));
    } catch (error) {
      updateChat(chatId, () => ({ loading: false, error: error.message }));
    }
  }

  function handleNewChat() {
    const chat = createChat(); // a new UUID and an empty message list
    setChats((previous) => ({ ...previous, [chat.id]: chat }));
    setChatOrder((previous) => [chat.id, ...previous]);
    setActiveId(chat.id);
    setDraft("");
  }

  function handleSelectChat(chatId) {
    setActiveId(chatId); // the transcript for this ID is shown again
    const chat = chats[chatId];
    if (chat && !chat.loaded && !chat.loading) loadMessages(chatId); // saved chat opened for the first time
  }

  async function handleSend() {
    const prompt = draft.trim();
    if (!prompt || pendingId || !activeChat.loaded) return; // empty input, busy, or history not loaded yet

    // Capture the originating chat BEFORE awaiting. Even if the user switches
    // chats while waiting, the reply is added to this chat only.
    const originId = activeId;
    const userMessage = createMessage("user", prompt);

    updateChat(originId, (chat) => ({
      title: chat.messages.length === 0 ? titleFromPrompt(prompt) : chat.title,
      messages: [...chat.messages, userMessage],
      error: null,
    }));
    setDraft("");
    setPendingId(originId);

    try {
      const data = await sendChatMessage(originId, prompt);
      updateChat(originId, (chat) => ({
        messages: [...chat.messages, createMessage("assistant", data.response)],
      }));
    } catch (error) {
      // No assistant message is invented. The user message is marked as failed
      // (the server did not store it either) and the error is shown.
      updateChat(originId, (chat) => ({
        messages: chat.messages.map((m) => (m.id === userMessage.id ? { ...m, failed: true } : m)),
        error: error.message,
      }));
    } finally {
      setPendingId(null);
    }
  }

  // Bonus: delete the chat locally AND clear its server-side Map entry.
  async function handleDeleteChat(chatId) {
    try {
      await deleteServerConversation(chatId);
    } catch (error) {
      updateChat(chatId, () => ({ error: error.message }));
      return;
    }

    const remainingIds = chatOrder.filter((id) => id !== chatId);
    const replacement = remainingIds.length === 0 ? createChat() : null;

    setChats((previous) => {
      const { [chatId]: _removed, ...rest } = previous;
      return replacement ? { ...rest, [replacement.id]: replacement } : rest;
    });
    setChatOrder(replacement ? [replacement.id] : remainingIds);
    if (chatId === activeId) setActiveId(replacement ? replacement.id : remainingIds[0]);
  }

  return (
    <div className="app">
      <ChatList
        chats={chatOrder.map((id) => chats[id])}
        activeId={activeId}
        pendingId={pendingId}
        listError={listError}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
      />
      <ChatWindow
        chat={activeChat}
        draft={draft}
        onDraftChange={setDraft}
        onSend={handleSend}
        isWaitingHere={pendingId === activeId}
        isWaitingElsewhere={pendingId !== null && pendingId !== activeId}
        onDeleteChat={handleDeleteChat}
      />
    </div>
  );
}
