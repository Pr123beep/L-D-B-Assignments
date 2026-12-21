// Sidebar: New Chat button and the list of chats created in this page session.
export default function ChatList({ chats, activeId, pendingId, listError, onNewChat, onSelectChat }) {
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
                {chat.id.slice(0, 8)} · {chat.loaded ? `${chat.messages.length} msg` : "saved"}
                {chat.id === pendingId && <span className="pending-dot"> · waiting…</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {listError && <p className="list-error">Could not load saved chats: {listError}</p>}
      <p className="note">Chats are saved in MongoDB and reappear after a page refresh or server restart.</p>
    </aside>
  );
}
