import { useEffect, useRef } from 'react';

export function MessageList({ messages, currentUser }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="message-list">
      {messages.length === 0 && <p className="empty">No messages yet - say hello!</p>}
      {messages.map((m) => (
        <div key={m.id} className={`message ${m.senderName === currentUser ? 'mine' : ''}`}>
          <span className="sender">{m.senderName}</span>
          <span className="content">{m.content}</span>
          <span className="time">
            {new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
