import { Router } from 'express';

// Progress writes are intentionally disabled until quiz/lab outcomes can be
// independently verified by a trusted server-side assessment engine.
export function createProgressRouter() {
  const router = Router();

  router.post('/api/progress', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(410).json({
      error: 'Progress sync is disabled until server-side assessment verification is implemented.',
      code: 'PROGRESS_VERIFICATION_UNAVAILABLE',
    });
  });

  return router;
}
