import { Router } from 'express';
import { HttpError } from '../shared/constants.js';

export function createAdminRouter({ getVerifiedUser, rateLimit }) {
  const router = Router();

  router.get('/api/admin/me', rateLimit({ max: 30 }), async (req, res) => {
    let decoded;
    try {
      decoded = await getVerifiedUser(req);
    } catch (error) {
      if (error instanceof HttpError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      return res.status(503).json({ error: 'Authentication service is temporarily unavailable.' });
    }
    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (decoded.admin !== true) {
      return res.status(403).json({ error: 'Administrator access required.' });
    }
    return res.json({ ok: true, uid: decoded.uid });
  });

  return router;
}
