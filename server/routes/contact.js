import crypto from 'node:crypto';
import { Router } from 'express';
import { cleanString, CONTACT_COLLECTION, EMAIL_REGEX, HttpError } from '../shared/constants.js';

export function createContactRouter({
  adminDb,
  getVerifiedUser,
  rateLimit,
  now = () => Date.now(),
  logger = console,
}) {
  const router = Router();

  router.post('/api/contact', rateLimit({ max: 8 }), async (req, res) => {
    const name = cleanString(req.body?.name, 120);
    const email = cleanString(req.body?.email, 200).toLowerCase();
    const phone = cleanString(req.body?.phone, 60);
    const topic = cleanString(req.body?.topic, 120) || 'General';
    const message = cleanString(req.body?.message, 2000);

    if (!name || !EMAIL_REGEX.test(email) || !message) {
      return res.status(400).json({ error: 'Please provide a valid name, email and message.' });
    }
    if (!adminDb) {
      return res.status(503).json({ error: 'Contact service is temporarily unavailable.' });
    }

    let decoded;
    try {
      decoded = await getVerifiedUser(req);
    } catch (error) {
      if (error instanceof HttpError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      return res.status(503).json({ error: 'Authentication service is temporarily unavailable.' });
    }
    const currentMs = now();
    const ticketId = `DEPAI-${currentMs.toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const receivedAt = new Date(currentMs).toISOString();
    const record = {
      ticketId,
      ownerId: decoded?.uid || 'server-api',
      name,
      email,
      phone,
      topic,
      message,
      status: 'OPEN',
      createdAt: receivedAt,
    };

    try {
      await adminDb.collection(CONTACT_COLLECTION).doc(ticketId).create(record);
      return res.status(201).json({ ok: true, ticketId, persisted: true, receivedAt });
    } catch (error) {
      logger.error(
        'Contact inquiry persistence failed:',
        error instanceof Error ? error.message : String(error),
      );
      return res.status(500).json({ error: 'Unable to save your request. Please try again.' });
    }
  });

  return router;
}
