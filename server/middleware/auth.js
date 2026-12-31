export function createAuthMiddleware({ adminAuth, adminDb }) {
  async function getVerifiedUser(req) {
    if (!adminAuth) return null;
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return null;
    const token = header.slice(7).trim();
    if (!token) return null;
    try {
      return await adminAuth.verifyIdToken(token, true);
    } catch {
      return null;
    }
  }

  function requirePageBuilderAdmin() {
    return async (req, res, next) => {
      const decoded = await getVerifiedUser(req);
      if (!decoded) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      if (decoded.admin !== true) {
        return res.status(403).json({ error: 'Administrator access required.' });
      }
      if (!adminDb) {
        return res.status(503).json({ error: 'Page Builder storage is unavailable.' });
      }
      req.adminUser = decoded;
      return next();
    };
  }

  return {
    getVerifiedUser,
    requirePageBuilderAdmin,
  };
}
