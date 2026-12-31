import { Router } from 'express';
import {
  cleanString,
  CONTACT_COLLECTION,
  HttpError,
  NODE_ID_REGEX,
  PARTNER_REQUESTS_COLLECTION,
} from '../shared/constants.js';

export function createPartnerRequestsRouter({
  adminDb,
  getVerifiedUser,
  rateLimit,
  now = () => Date.now(),
  logger = console,
}) {
  const router = Router();

  router.post('/api/partner-requests', rateLimit({ max: 10 }), async (req, res) => {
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
      return res.status(401).json({ error: 'A valid Firebase ID token is required.' });
    }
    if (decoded.email_verified !== true) {
      return res.status(403).json({ error: 'Verified email is required.' });
    }
    if (!adminDb) {
      return res.status(503).json({ error: 'Partner request service is unavailable.' });
    }

    const nodeId = cleanString(req.body?.nodeId, 80);
    const organization = cleanString(req.body?.organization, 150);
    if (!NODE_ID_REGEX.test(nodeId)) {
      return res.status(400).json({ error: 'Invalid Node ID.' });
    }

    try {
      const record = {
        ownerId: decoded.uid,
        nodeId,
        organization,
        email: cleanString(decoded.email, 200),
        status: 'PENDING',
        createdAt: new Date(now()).toISOString(),
      };
      const reference = await adminDb.collection(PARTNER_REQUESTS_COLLECTION).add(record);
      return res.status(201).json({ ok: true, id: reference.id, ...record });
    } catch (error) {
      logger.error(
        'Partner request persistence failed:',
        error instanceof Error ? error.message : String(error),
      );
      return res.status(500).json({ error: 'Unable to submit partner request.' });
    }
  });

  router.get('/api/my-requests', rateLimit({ max: 60 }), async (req, res) => {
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
      return res.status(401).json({ error: 'A valid Firebase ID token is required.' });
    }
    if (!adminDb) {
      return res.status(503).json({ error: 'Request service is unavailable.' });
    }

    try {
      const [tickets, partners] = await Promise.all([
        adminDb.collection(CONTACT_COLLECTION).where('ownerId', '==', decoded.uid).limit(20).get(),
        adminDb
          .collection(PARTNER_REQUESTS_COLLECTION)
          .where('ownerId', '==', decoded.uid)
          .limit(20)
          .get(),
      ]);
      return res.json({
        tickets: tickets.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
        partnerRequests: partners.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
      });
    } catch (error) {
      logger.error(
        'Request query failed:',
        error instanceof Error ? error.message : String(error),
      );
      return res.status(500).json({ error: 'Unable to load requests.' });
    }
  });

  return router;
}
