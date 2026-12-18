import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4100';

// One hook owns the whole socket lifecycle and the state it produces - the components just read
// from it and call joinRoom/sendMessage/setTyping, they never touch the socket directly.
export function useChatSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState(null); // { id, name }
  const [messages, setMessages] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [error, setError] = useState(null);

  useEffect(() => {
    const socket = io(API_URL);
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('new-message', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    socket.on('user-joined', ({ onlineUsers: users }) => setOnlineUsers(users));
    socket.on('user-left', ({ onlineUsers: users }) => setOnlineUsers(users));

    socket.on('typing-update', ({ displayName, isTyping }) => {
      setTypingUsers((prev) => {
        const next = new Set(prev);
        if (isTyping) {
          next.add(displayName);
        } else {
          next.delete(displayName);
        }
        return next;
      });
    });

    return () => socket.disconnect();
  }, []);

  const joinRoom = useCallback((roomId, roomName, displayName) => {
    setError(null);
    socketRef.current.emit('join-room', { roomId, displayName }, (response) => {
      if (response?.error) {
        setError(response.error);
        return;
      }

      setRoom({ id: roomId, name: roomName, displayName });
      setMessages(response.messages);
      setOnlineUsers(response.onlineUsers);
      setTypingUsers(new Set());
    });
  }, []);

  const sendMessage = useCallback((content) => {
    socketRef.current.emit('send-message', { content }, (response) => {
      if (response?.error) {
        setError(response.error);
      }
    });
  }, []);

  const setTyping = useCallback((isTyping) => {
    socketRef.current.emit('typing', { isTyping });
  }, []);

  return { connected, room, messages, onlineUsers, typingUsers, error, joinRoom, sendMessage, setTyping };
}
