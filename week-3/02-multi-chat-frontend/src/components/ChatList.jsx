// Sidebar: New Chat button and the list of chats created in this page session.
export default function ChatList({ chats, activeId, pendingId, onNewChat, onSelectChat }) {
  return (
    <aside className="sidebar">
      <h1 className="brand">Coding Tutor</h1>
      <button type="button" className="new-chat" onClick={onNewChat}>
        + New Chat
      </button>

      <ul className="chat-list" aria-label="Chats">
        {chats.map((chat) => (
          <li key={chat.id}>
            <button
              type="button"
              className={chat.id === activeId ? "chat-item active" : "chat-item"}
              onClick={() => onSelectChat(chat.id)}
              aria-current={chat.id === activeId ? "true" : undefined}
            >
              <span className="chat-title">{chat.title}</span>
              <span className="chat-meta">
                {chat.id.slice(0, 8)} · {chat.messages.length} msg
                {chat.id === pendingId && <span className="pending-dot"> · waiting…</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <p className="note">Chats live only in this page. Refreshing the page clears this list.</p>
    </aside>
  );
}
