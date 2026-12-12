import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { disconnectPrisma } from './config/db.js';
import { loadEnv } from './config/env.js';

export function startServer() {
  const env = loadEnv();
  const app = createApp({ env });

  const server = app.listen(env.PORT, (err) => {
    if (err) {
      console.error(`Failed to start server on port ${env.PORT}:`, err);
      process.exit(1);
    }
    console.log(`Server listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  let isShuttingDown = false;
  const shutdown = (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return server;
}

const currentFilePath = fileURLToPath(import.meta.url);
const executedFilePath = process.argv[1] ? path.resolve(process.argv[1]) : '';

if (executedFilePath === currentFilePath) {
  startServer();
}
