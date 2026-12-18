import { useRef, useState } from 'react';
import { MessageList } from './MessageList';
import { OnlineUsers } from './OnlineUsers';

export function ChatRoom({ room, messages, onlineUsers, typingUsers, onSend, onTyping }) {
  const [draft, setDraft] = useState('');
  const typingTimeoutRef = useRef(null);

  function handleChange(e) {
    setDraft(e.target.value);
    onTyping(true);

    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => onTyping(false), 1500);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!draft.trim()) {
      return;
    }

    onSend(draft);
    setDraft('');
    clearTimeout(typingTimeoutRef.current);
    onTyping(false);
  }

  const othersTyping = [...typingUsers].filter((name) => name !== room.displayName);

  return (
    <div className="chat-room">
      <div className="chat-main">
        <header>
          <h2>#{room.name}</h2>
          <span className="joined-as">joined as {room.displayName}</span>
        </header>

        <MessageList messages={messages} currentUser={room.displayName} />

        <div className="typing-indicator">
          {othersTyping.length > 0 &&
            `${othersTyping.join(', ')} ${othersTyping.length > 1 ? 'are' : 'is'} typing…`}
        </div>

        <form className="message-form" onSubmit={handleSubmit}>
          <input value={draft} onChange={handleChange} placeholder="Type a message…" maxLength={1000} />
          <button type="submit" disabled={!draft.trim()}>Send</button>
        </form>
      </div>

      <OnlineUsers users={onlineUsers} />
    </div>
  );
}
