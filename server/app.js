import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuthMiddleware } from './middleware/auth.js';
import { apiNotFoundHandler, createErrorHandler } from './middleware/error-handler.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { createAdminRouter } from './routes/admin.js';
import { createContactRouter } from './routes/contact.js';
import { createHealthRouter } from './routes/health.js';
import { createPageBuilderRouter } from './routes/page-builder.js';
import { createPartnerRequestsRouter } from './routes/partner-requests.js';
import { createProgressRouter } from './routes/progress.js';
import { createPublicPagesRouter } from './routes/public-pages.js';
import { createPageBuilderService } from './services/page-builder-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DIST_DIR = path.resolve(__dirname, '..', 'dist');

export function createApp({
  adminDb = null,
  adminAuth = null,
  distDir = DEFAULT_DIST_DIR,
  trustProxy = process.env.TRUST_PROXY === 'true',
  isProduction = process.env.NODE_ENV === 'production',
  now = () => Date.now(),
  logger = console,
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy ? 1 : false);
  app.use(express.json({ limit: '1mb', strict: true }));

  const rateLimit = createRateLimiter({ adminDb, now, logger });
  const { getVerifiedUser, requirePageBuilderAdmin } = createAuthMiddleware({
    adminAuth,
    adminDb,
    logger,
  });
  const pageBuilderAdmin = requirePageBuilderAdmin();
  const pageBuilderService = createPageBuilderService({ adminDb, now });

  app.use(createHealthRouter({ adminDb, now }));
  app.use(createContactRouter({ adminDb, getVerifiedUser, rateLimit, now, logger }));
  app.use(createProgressRouter());
  app.use(createPartnerRequestsRouter({ adminDb, getVerifiedUser, rateLimit, now, logger }));
  app.use(createAdminRouter({ getVerifiedUser, rateLimit }));
  app.use(createPageBuilderRouter({ pageBuilderService, pageBuilderAdmin, rateLimit, logger }));
  app.use(createPublicPagesRouter({ adminDb, pageBuilderService, rateLimit, logger }));

  app.use('/api', apiNotFoundHandler);
  app.use(express.static(distDir, { index: false, maxAge: isProduction ? '1h' : 0 }));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });

  app.use(createErrorHandler({ logger }));

  return app;
}
