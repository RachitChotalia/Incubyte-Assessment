import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    fileParallelism: false,
    setupFiles: ['./tests/helpers/setupEnv.js'],
    include: ['tests/**/*.test.js'],
  },
});
