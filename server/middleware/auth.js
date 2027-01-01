import { HttpError } from '../shared/constants.js';

const INVALID_TOKEN_CODES = new Set([
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/argument-error',
  'auth/invalid-id-token',
  'auth/user-disabled',
  'auth/user-not-found',
  'auth/session-cookie-expired',
  'auth/session-cookie-revoked',
]);

const TRANSIENT_AUTH_CODES = new Set([
  'app/network-error',
  'auth/internal-error',
  'auth/insufficient-permission',
  'auth/unavailable',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
]);

function isTransientAuthError(error) {
  const code = error?.code || error?.errorInfo?.code || error?.cause?.code;
  if (typeof code === 'string') {
    if (INVALID_TOKEN_CODES.has(code)) return false;
    if (TRANSIENT_AUTH_CODES.has(code)) return true;
  }
  const message = error instanceof Error ? error.message : '';
  return /\b(ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EHOSTUNREACH|network[- ]error|fetch failed)\b/i.test(
    message,
  );
}

export function createAuthMiddleware({ adminAuth, adminDb, logger = console }) {
  async function getVerifiedUser(req) {
    if (!adminAuth) return null;
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return null;
    const token = header.slice(7).trim();
    if (!token) return null;
    try {
      return await adminAuth.verifyIdToken(token, true);
    } catch (error) {
      if (isTransientAuthError(error)) {
        logger.error(
          'Firebase Auth verification unavailable:',
          error instanceof Error ? error.message : String(error),
        );
        throw new HttpError(503, 'Authentication service is temporarily unavailable.');
      }
      return null;
    }
  }

  function requirePageBuilderAdmin() {
    return async (req, res, next) => {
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
