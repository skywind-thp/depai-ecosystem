import crypto from 'node:crypto';
import { RATE_LIMIT_COLLECTION } from '../shared/constants.js';

export function createRateLimiter({ adminDb, now = () => Date.now(), logger = console } = {}) {
  return function rateLimit({ windowMs = 60_000, max = 30 } = {}) {
    return async (req, res, next) => {
      // Cloud Run may serve requests across multiple instances. Use a shared
      // Firestore counter so the limit is enforced consistently across instances.
      if (!adminDb) {
        return res.status(503).json({ error: 'Request protection service is temporarily unavailable.' });
      }

      const currentMs = now();
      const windowStart = Math.floor(currentMs / windowMs) * windowMs;
      const ip = req.ip || req.socket?.remoteAddress || 'unknown';
      const key = crypto
        .createHash('sha256')
        .update(`${ip}:${req.baseUrl}${req.path}`)
        .digest('hex');
      const reference = adminDb.collection(RATE_LIMIT_COLLECTION).doc(key);

      try {
        const result = await adminDb.runTransaction(async (transaction) => {
          const snapshot = await transaction.get(reference);
          const current = snapshot.exists ? snapshot.data() : null;
          const count = current?.windowStart === windowStart ? Number(current.count) || 0 : 0;
          if (count >= max) return { allowed: false, count };

          const nextCount = count + 1;
          transaction.set(reference, {
            windowStart,
            count: nextCount,
            expiresAt: new Date(windowStart + windowMs * 2),
          });
          return { allowed: true, count: nextCount };
        });

        res.setHeader('RateLimit-Limit', String(max));
        res.setHeader('RateLimit-Remaining', String(Math.max(0, max - result.count)));
        if (!result.allowed) {
          res.setHeader(
            'Retry-After',
            String(Math.max(1, Math.ceil((windowStart + windowMs - currentMs) / 1000))),
          );
          return res.status(429).json({ error: 'Too many requests. Please try again later.' });
        }
        return next();
      } catch (error) {
        logger.error(
          'Distributed rate limiter failed:',
          error instanceof Error ? error.message : String(error),
        );
        return res.status(503).json({ error: 'Request protection service is temporarily unavailable.' });
      }
    };
  };
}
