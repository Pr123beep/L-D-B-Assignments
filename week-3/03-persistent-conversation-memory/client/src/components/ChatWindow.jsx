import MessageText from "./MessageText.jsx";

// The active conversation: transcript, loading state, error and input box.
export default function ChatWindow({ chat, draft, onDraftChange, onSend, isWaitingHere, isWaitingElsewhere, onDeleteChat }) {
  const isEmptyDraft = draft.trim() === "";
  const sendDisabled = isEmptyDraft || isWaitingHere || isWaitingElsewhere || !chat.loaded;

  function handleSubmit(event) {
    event.preventDefault();
    if (!sendDisabled) onSend();
  }

  function handleKeyDown(event) {
    // Enter sends, Shift+Enter adds a new line.
    if (event.key === "Enter" && !event.shiftKey) handleSubmit(event);
  }

  return (
    <main className="chat-window">
      <header className="chat-header">
        <div>
          <h2>{chat.title}</h2>
          <p className="conversation-id" data-testid="conversation-id">
            conversationId: <code>{chat.id}</code>
          </p>
        </div>
        <button
          type="button"
          className="delete-chat"
          onClick={() => onDeleteChat(chat.id)}
          disabled={isWaitingHere || chat.loading}
          title="Removes this chat here and clears its history on the server"
        >
          Delete chat
        </button>
      </header>

      <section className="transcript" aria-live="polite">
        {chat.loading && <p className="loading">Loading saved messages…</p>}
        {chat.loaded && chat.messages.length === 0 && (
          <p className="empty">New conversation. Ask the tutor a coding question.</p>
        )}
        {chat.messages.map((message) => (
          <article key={message.id} className={`message ${message.role}${message.failed ? " failed" : ""}`}>
            <span className="role">{message.role === "user" ? "You" : "Tutor"}</span>
            <MessageText text={message.content} />
            {message.failed && <span className="failed-label">Not answered: not saved in the tutor's memory</span>}
          </article>
        ))}
        {isWaitingHere && <p className="loading">Tutor is thinking…</p>}
      </section>

      {chat.error && (
        <div className="error" role="alert">
          {chat.error}
        </div>
      )}

      <form className="composer" onSubmit={handleSubmit}>
        <textarea
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a coding question…"
          rows={2}
          maxLength={4000}
        />
        <button type="submit" disabled={sendDisabled}>
          {isWaitingHere ? "Sending…" : "Send"}
        </button>
      </form>
      {isWaitingElsewhere && (
        <p className="hint">Another chat is waiting for its reply. You can read chats, but sending is paused.</p>
      )}
    </main>
  );
}
