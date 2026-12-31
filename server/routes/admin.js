import { Router } from 'express';

export function createAdminRouter({ getVerifiedUser, rateLimit }) {
  const router = Router();

  router.get('/api/admin/me', rateLimit({ max: 30 }), async (req, res) => {
    const decoded = await getVerifiedUser(req);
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
