// MongoMemoryServer can take a while to start (especially on a cold binary cache), well past
// Jest's 5-second default hook timeout.
module.exports = {
  testEnvironment: 'node',
  testTimeout: 30000,
};
