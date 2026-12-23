import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = fileURLToPath(new URL('../..', import.meta.url));

const databaseUrl = process.env.DATABASE_URL;
const jwtSecret = process.env.JWT_SECRET;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required');
}
if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters');
}

const nodeEnv = process.env.NODE_ENV || 'development';
const rawOrigins = process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://localhost:3000';

const uploadDir = path.resolve(serverDir, process.env.UPLOAD_DIR || './storage/uploads');

export const env = {
  databaseUrl,
  jwtSecret,
  port: Number(process.env.PORT || 3000),
  nodeEnv,
  isTest: nodeEnv === 'test',
  isProduction: nodeEnv === 'production',
  uploadDir,
  clientOrigins: rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  jwtExpiresIn: '8h',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),
  cookieSecure: nodeEnv === 'production',
};
