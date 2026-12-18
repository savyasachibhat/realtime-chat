const Room = require('./models/Room');

const DEFAULT_ROOMS = ['general', 'tech-talk', 'chai-break'];

async function seedRooms() {
  const count = await Room.countDocuments();
  if (count > 0) {
    return;
  }

  await Room.insertMany(DEFAULT_ROOMS.map((name) => ({ name })));
}

module.exports = { seedRooms, DEFAULT_ROOMS };
