import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server/start.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

startServer({ rootDir: __dirname });
