const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const EXAM_DURATION_MINUTES = 30;
const EXAM_DURATION_SECONDS = EXAM_DURATION_MINUTES * 60;
const EXAM_DURATION_MS = EXAM_DURATION_SECONDS * 1000;

const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/online_exam_portal',
  jwtSecret: process.env.JWT_SECRET || 'dev_super_secret_exam_portal_jwt_key_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:4200',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true' || process.argv.includes('--memory'),
  EXAM_DURATION_MINUTES,
  EXAM_DURATION_SECONDS,
  EXAM_DURATION_MS
};

module.exports = config;
