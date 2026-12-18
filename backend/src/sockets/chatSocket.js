const Room = require('../models/Room');
const Message = require('../models/Message');

// Presence is tracked in memory, keyed by room - fine for a single server process. Scaling this
// to more than one Node process would need a shared store (e.g. Redis, via the official
// @socket.io/redis-adapter) so every instance sees the same presence and broadcasts reach every
// client regardless of which process they're connected to - a real limitation, not something
// this demo solves.
function registerChatHandlers(io) {
  const roomPresence = new Map(); // roomId -> Map(socketId -> displayName)

  function getOnlineUsers(roomId) {
    const users = roomPresence.get(roomId);
    return users ? Array.from(users.values()) : [];
  }

  function leaveCurrentRoom(socket) {
    const { roomId, displayName } = socket.data;
    if (!roomId) {
      return;
    }

    socket.leave(roomId);

    const users = roomPresence.get(roomId);
    if (users) {
      users.delete(socket.id);
      if (users.size === 0) {
        roomPresence.delete(roomId);
      }
    }

    socket.to(roomId).emit('user-left', { displayName, onlineUsers: getOnlineUsers(roomId) });
    socket.data.roomId = undefined;
    socket.data.displayName = undefined;
  }

  io.on('connection', (socket) => {
    socket.on('join-room', async ({ roomId, displayName }, callback) => {
      try {
        const room = await Room.findById(roomId).catch(() => null);
        if (!room) {
          callback?.({ error: 'Room not found.' });
          return;
        }

        if (!displayName || !displayName.trim()) {
          callback?.({ error: 'A display name is required.' });
          return;
        }

        // A socket only ever belongs to one chat room at a time - switching rooms leaves the old one first.
        if (socket.data.roomId) {
          leaveCurrentRoom(socket);
        }

        socket.join(roomId);
        socket.data.roomId = roomId;
        socket.data.displayName = displayName.trim();

        if (!roomPresence.has(roomId)) {
          roomPresence.set(roomId, new Map());
        }
        roomPresence.get(roomId).set(socket.id, socket.data.displayName);

        const history = await Message.find({ roomId }).sort({ sentAt: 1 }).limit(100);

        callback?.({
          messages: history.map((m) => ({ id: m._id, senderName: m.senderName, content: m.content, sentAt: m.sentAt })),
          onlineUsers: getOnlineUsers(roomId),
        });

        socket.to(roomId).emit('user-joined', { displayName: socket.data.displayName, onlineUsers: getOnlineUsers(roomId) });
      } catch {
        callback?.({ error: 'Could not join the room.' });
      }
    });

    socket.on('send-message', async ({ content }, callback) => {
      const { roomId, displayName } = socket.data;
      if (!roomId || !displayName) {
        callback?.({ error: 'Join a room before sending messages.' });
        return;
      }

      if (!content || !content.trim()) {
        callback?.({ error: 'Message cannot be empty.' });
        return;
      }

      try {
        const message = await Message.create({ roomId, senderName: displayName, content: content.trim() });

        io.to(roomId).emit('new-message', {
          id: message._id,
          senderName: message.senderName,
          content: message.content,
          sentAt: message.sentAt,
        });

        callback?.({ ok: true });
      } catch {
        callback?.({ error: 'Could not send the message.' });
      }
    });

    socket.on('typing', ({ isTyping }) => {
      const { roomId, displayName } = socket.data;
      if (!roomId || !displayName) {
        return;
      }

      socket.to(roomId).emit('typing-update', { displayName, isTyping: Boolean(isTyping) });
    });

    socket.on('disconnect', () => leaveCurrentRoom(socket));
  });

  return { getOnlineUsers };
}

module.exports = { registerChatHandlers };
