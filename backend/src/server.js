const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');
const { seedDatabase } = require('./utils/seed');

async function startServer() {
  try {
    await connectDB();
    const seedRes = await seedDatabase();
    if (seedRes.seeded) {
      console.log(`[Seed] ${seedRes.message}`);
    }

    const app = createApp();
    const server = app.listen(config.port, () => {
      console.log(`[Server] Online Examination Portal API listening on http://localhost:${config.port}/api`);
    });

    const shutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[Server] Failed to start:', err);
    process.exit(1);
  }
}

startServer();
