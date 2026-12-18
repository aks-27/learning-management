const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('./seed');

async function run() {
  try {
    await connectDB();
    const res = await seedDatabase({ force: true });
    console.log('[Seed]', res.message);
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  }
}

run();
