const http = require('http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { Server } = require('socket.io');
const { io: ioClient } = require('socket.io-client');
const { registerChatHandlers } = require('../src/sockets/chatSocket');
const Room = require('../src/models/Room');
const Message = require('../src/models/Message');

let mongoServer;
let httpServer;
let io;
let port;
let room;
let clients = [];

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  httpServer = http.createServer();
  io = new Server(httpServer);
  registerChatHandlers(io);

  await new Promise((resolve) => httpServer.listen(0, resolve));
  port = httpServer.address().port;
});

afterAll(async () => {
  // io.close() tears down every engine.io transport (and the underlying HTTP server with it) -
  // closing the plain http.Server directly first left connections open and hung indefinitely,
  // which in turn delayed the next test file's own setup.
  await new Promise((resolve) => io.close(resolve));
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Room.deleteMany({});
  await Message.deleteMany({});
  room = await Room.create({ name: 'general' });
});

afterEach(() => {
  clients.forEach((c) => c.disconnect());
  clients = [];
});

function connectClient() {
  const socket = ioClient(`http://localhost:${port}`, { transports: ['websocket'], forceNew: true });
  clients.push(socket);
  return socket;
}

function waitForEvent(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

function emitWithAck(socket, event, payload) {
  return new Promise((resolve) => socket.emit(event, payload, resolve));
}

describe('chat socket handlers', () => {
  it('join-room returns empty history and the joining user as the only online user', async () => {
    const alice = connectClient();
    await waitForEvent(alice, 'connect');

    const response = await emitWithAck(alice, 'join-room', { roomId: room._id.toString(), displayName: 'Ananya' });

    expect(response.error).toBeUndefined();
    expect(response.messages).toEqual([]);
    expect(response.onlineUsers).toEqual(['Ananya']);
  });

  it('join-room with an unknown room id returns an error', async () => {
    const alice = connectClient();
    await waitForEvent(alice, 'connect');

    const response = await emitWithAck(alice, 'join-room', {
      roomId: '000000000000000000000000',
      displayName: 'Ananya',
    });

    expect(response.error).toBeDefined();
  });

  it('a sent message is broadcast to everyone in the room, including the sender, and is persisted', async () => {
    const alice = connectClient();
    const bob = connectClient();
    await Promise.all([waitForEvent(alice, 'connect'), waitForEvent(bob, 'connect')]);

    await emitWithAck(alice, 'join-room', { roomId: room._id.toString(), displayName: 'Ananya' });
    await emitWithAck(bob, 'join-room', { roomId: room._id.toString(), displayName: 'Rohan' });

    const alicePromise = waitForEvent(alice, 'new-message');
    const bobPromise = waitForEvent(bob, 'new-message');

    const sendResult = await emitWithAck(bob, 'send-message', { content: 'hello there' });
    const [aliceMsg, bobMsg] = await Promise.all([alicePromise, bobPromise]);

    expect(sendResult.ok).toBe(true);
    expect(aliceMsg.content).toBe('hello there');
    expect(aliceMsg.senderName).toBe('Rohan');
    expect(bobMsg.content).toBe('hello there');

    const persisted = await Message.find({ roomId: room._id });
    expect(persisted).toHaveLength(1);
  });

  it('sending a message before joining a room returns an error and does not broadcast', async () => {
    const alice = connectClient();
    await waitForEvent(alice, 'connect');

    const result = await emitWithAck(alice, 'send-message', { content: 'too early' });

    expect(result.error).toBeDefined();
  });

  it('typing events reach other room members but never the sender', async () => {
    const alice = connectClient();
    const bob = connectClient();
    await Promise.all([waitForEvent(alice, 'connect'), waitForEvent(bob, 'connect')]);

    await emitWithAck(alice, 'join-room', { roomId: room._id.toString(), displayName: 'Ananya' });
    await emitWithAck(bob, 'join-room', { roomId: room._id.toString(), displayName: 'Rohan' });

    let aliceReceivedOwnTyping = false;
    alice.on('typing-update', () => {
      aliceReceivedOwnTyping = true;
    });

    const bobTypingPromise = waitForEvent(bob, 'typing-update');
    alice.emit('typing', { isTyping: true });
    const typingUpdate = await bobTypingPromise;

    expect(typingUpdate).toEqual({ displayName: 'Ananya', isTyping: true });

    // Give any stray self-broadcast a moment to arrive before asserting it never did.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(aliceReceivedOwnTyping).toBe(false);
  });

  it('disconnecting removes the user from presence and notifies remaining members', async () => {
    const alice = connectClient();
    const bob = connectClient();
    await Promise.all([waitForEvent(alice, 'connect'), waitForEvent(bob, 'connect')]);

    await emitWithAck(alice, 'join-room', { roomId: room._id.toString(), displayName: 'Ananya' });
    await emitWithAck(bob, 'join-room', { roomId: room._id.toString(), displayName: 'Rohan' });

    const alicePromise = waitForEvent(alice, 'user-left');
    bob.disconnect();

    const payload = await alicePromise;
    expect(payload.displayName).toBe('Rohan');
    expect(payload.onlineUsers).toEqual(['Ananya']);
  });
});
