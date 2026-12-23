import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = fileURLToPath(new URL('../server', import.meta.url));
const rootDir = path.resolve(serverDir, '..');
const envPath = path.join(serverDir, '.env.e2e');

process.loadEnvFile(envPath);

execSync('npm run db:generate -w server', {
  cwd: rootDir,
  stdio: 'inherit',
  env: process.env,
});
execSync('npm run db:deploy -w server', {
  cwd: rootDir,
  stdio: 'inherit',
  env: process.env,
});

await fs.rm(path.join(serverDir, 'storage', 'e2e-uploads'), {
  recursive: true,
  force: true,
});

const { resetDatabase } = await import('../server/tests/helpers/db.js');
const { seed } = await import('../server/prisma/seed.js');
const { prisma } = await import('../server/src/lib/prisma.js');

try {
  await resetDatabase(prisma);
  await seed(prisma);
  console.log('E2E database reset and seeded.');
} finally {
  await prisma.$disconnect();
}
