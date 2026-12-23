import dotenv from 'dotenv';
import { execSync } from 'node:child_process';

export default function setup() {
  dotenv.config({ path: '.env.test', override: true });
  execSync('npm run db:generate', { env: process.env, stdio: 'inherit' });
  execSync('npm run db:deploy', { env: process.env, stdio: 'inherit' });
}
