require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const { createApp } = require('./app');
const { connectDb } = require('./db');
const { registerChatHandlers } = require('./sockets/chatSocket');
const { seedRooms } = require('./seed');

const PORT = process.env.PORT || 4100;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

async function start() {
  await connectDb();
  await seedRooms();

  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: CLIENT_ORIGIN } });

  registerChatHandlers(io);

  server.listen(PORT, () => {
    console.log(`Realtime chat API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start the server:', err);
  process.exit(1);
});
