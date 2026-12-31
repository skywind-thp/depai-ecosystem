import { Router } from 'express';
import { SERVICE_NAME, SERVICE_VERSION } from '../shared/constants.js';

export function createHealthRouter({ adminDb, now = () => Date.now() }) {
  const router = Router();

  router.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      dependencies: { firestore: adminDb ? 'configured' : 'unconfigured' },
      timestamp: new Date(now()).toISOString(),
    });
  });

  return router;
}
