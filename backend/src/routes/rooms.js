const express = require('express');
const Room = require('../models/Room');
const Message = require('../models/Message');

const router = express.Router();

router.get('/', async (req, res) => {
  const rooms = await Room.find().sort({ name: 1 });
  res.json(rooms.map((r) => ({ id: r._id, name: r.name })));
});

router.get('/:roomId/messages', async (req, res) => {
  const { roomId } = req.params;

  const room = await Room.findById(roomId).catch(() => null);
  if (!room) {
    return res.status(404).json({ message: 'Room not found.' });
  }

  const messages = await Message.find({ roomId }).sort({ sentAt: 1 }).limit(100);
  res.json(messages.map((m) => ({
    id: m._id,
    senderName: m.senderName,
    content: m.content,
    sentAt: m.sentAt,
  })));
});

module.exports = router;
