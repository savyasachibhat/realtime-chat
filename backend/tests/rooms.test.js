const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../src/app');
const Room = require('../src/models/Room');
const Message = require('../src/models/Message');

let mongoServer;
let app;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await Room.deleteMany({});
  await Message.deleteMany({});
});

describe('GET /api/rooms', () => {
  it('returns rooms sorted by name', async () => {
    await Room.create([{ name: 'zeta' }, { name: 'alpha' }]);

    const response = await request(app).get('/api/rooms');

    expect(response.status).toBe(200);
    expect(response.body.map((r) => r.name)).toEqual(['alpha', 'zeta']);
  });
});

describe('GET /api/rooms/:roomId/messages', () => {
  it('returns 404 for an unknown room', async () => {
    const response = await request(app).get('/api/rooms/000000000000000000000000/messages');

    expect(response.status).toBe(404);
  });

  it('returns messages in chronological order', async () => {
    const room = await Room.create({ name: 'general' });
    await Message.create({
      roomId: room._id,
      senderName: 'Ananya',
      content: 'first',
      sentAt: new Date(Date.now() - 1000),
    });
    await Message.create({ roomId: room._id, senderName: 'Rohan', content: 'second', sentAt: new Date() });

    const response = await request(app).get(`/api/rooms/${room._id}/messages`);

    expect(response.status).toBe(200);
    expect(response.body.map((m) => m.content)).toEqual(['first', 'second']);
  });
});
