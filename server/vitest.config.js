import { defineConfig } from 'vitest/config';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.test' });

export default defineConfig({
  test: {
    fileParallelism: false,
    testTimeout: 15000,
    globalSetup: './tests/global-setup.js',
  },
});
