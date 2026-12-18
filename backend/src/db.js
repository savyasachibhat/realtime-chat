const mongoose = require('mongoose');

// If MONGO_URI is set, connect to that (a real MongoDB - Atlas free tier, a local install,
// whatever). If it isn't, fall back to an ephemeral MongoDB for local development, so there's
// nothing to install to just try this project out. mongodb-memory-server downloads and runs a
// real mongod binary - it's not a fake - it just doesn't persist data across restarts.
async function connectDb() {
  const configuredUri = process.env.MONGO_URI;

  if (configuredUri) {
    await mongoose.connect(configuredUri);
    return { uri: configuredUri, memoryServer: null };
  }

  const { MongoMemoryServer } = require('mongodb-memory-server');
  const memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log(`No MONGO_URI configured - using an ephemeral in-memory MongoDB at ${uri}`);
  return { uri, memoryServer };
}

module.exports = { connectDb };
