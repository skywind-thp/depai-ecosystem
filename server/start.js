import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { initFirebaseAdmin, loadFirebaseConfig } from './config/firebase-admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');

export function startServer({
  rootDir = DEFAULT_ROOT_DIR,
  port,
  host,
  env = process.env,
  logger = console,
} = {}) {
  const resolvedPort = port !== undefined ? port : Number(env.PORT) || 8080;
  const resolvedHost = host !== undefined ? host : env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

  const firebaseConfig = loadFirebaseConfig(rootDir, { logger });
  const { adminDb, adminAuth } = initFirebaseAdmin(firebaseConfig, { logger });

  const app = createApp({
    adminDb,
    adminAuth,
    distDir: path.join(rootDir, 'dist'),
    trustProxy: env.TRUST_PROXY === 'true',
    isProduction: env.NODE_ENV === 'production',
    logger,
  });

  const server = app.listen(resolvedPort, resolvedHost, () => {
    logger.log(`DePAI Ecosystem server listening on ${resolvedHost}:${resolvedPort}`);
  });

  return { app, server };
}
