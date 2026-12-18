const mongoose = require('mongoose');
const config = require('./env');

let memoryServer = null;

/**
 * Connect to MongoDB. Supports external MongoDB 4+ via MONGODB_URI
 * or an in-memory MongoDB instance when --memory / USE_IN_MEMORY_DB=true is used.
 */
async function connectDB(uriOverride) {
  mongoose.set('strictQuery', true);

  let targetUri = uriOverride || config.mongodbUri;

  if (!uriOverride && config.useInMemoryDb) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      binary: { version: '4.4.18' },
      instance: { dbName: 'online_exam_portal' }
    });
    targetUri = memoryServer.getUri();
    console.log('[DB] Started in-memory MongoDB 4.4.18 for demonstration');
  }

  await mongoose.connect(targetUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  });

  console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = {
  connectDB,
  disconnectDB
};
