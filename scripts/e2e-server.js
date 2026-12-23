import path from 'node:path';
import { fileURLToPath } from 'node:url';

const envPath = fileURLToPath(new URL('../server/.env.e2e', import.meta.url));
process.loadEnvFile(envPath);

const { createApp } = await import('../server/src/app.js');
const { env } = await import('../server/src/config/env.js');

const app = createApp();
const server = app.listen(env.port, '127.0.0.1', () => {
  console.log(`SIFAKTI E2E server listening on http://127.0.0.1:${env.port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
