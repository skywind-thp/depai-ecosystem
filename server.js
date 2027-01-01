import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

let firebaseConfig = null;
try {
  firebaseConfig = JSON.parse(fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8'));
} catch (error) {
  console.warn('Firebase web configuration is unavailable:', error instanceof Error ? error.message : String(error));
}

let adminDb = null;
let adminAuth = null;
try {
  if (firebaseConfig?.projectId && firebaseConfig?.firestoreDatabaseId) {
    const firebaseApp = getApps().length ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
    adminDb = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
    adminAuth = getAuth(firebaseApp);
  }
} catch (error) {
  console.error('Firebase Admin initialization failed:', error instanceof Error ? error.message : String(error));
}

app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(express.json({ limit: '32kb', strict: true }));

function rateLimit({ windowMs = 60_000, max = 30 } = {}) {
  return async (req, res, next) => {
    // Cloud Run may serve requests across multiple instances. Use a shared
    // Firestore counter so the limit is enforced consistently across instances.
    if (!adminDb) {
      return res.status(503).json({ error: 'Request protection service is temporarily unavailable.' });
    }

    const now = Date.now();
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = crypto.createHash('sha256').update(`${ip}:${req.baseUrl}${req.path}`).digest('hex');
    const reference = adminDb.collection('_api_rate_limits').doc(key);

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
        res.setHeader('Retry-After', String(Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000))));
        return res.status(429).json({ error: 'Too many requests. Please try again later.' });
      }
      return next();
    } catch (error) {
      console.error('Distributed rate limiter failed:', error instanceof Error ? error.message : String(error));
      return res.status(503).json({ error: 'Request protection service is temporarily unavailable.' });
    }
  };
}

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

function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    status: 'ok',
    service: 'depai-ecosystem',
    version: '5.1.0',
    dependencies: { firestore: adminDb ? 'configured' : 'unconfigured' },
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/contact', rateLimit({ max: 8 }), async (req, res) => {
  const name = cleanString(req.body?.name, 120);
  const email = cleanString(req.body?.email, 200).toLowerCase();
  const phone = cleanString(req.body?.phone, 60);
  const topic = cleanString(req.body?.topic, 120) || 'General';
  const message = cleanString(req.body?.message, 2000);
  if (!name || !EMAIL_REGEX.test(email) || !message) {
    return res.status(400).json({ error: 'Please provide a valid name, email and message.' });
  }
  if (!adminDb) return res.status(503).json({ error: 'Contact service is temporarily unavailable.' });

  const decoded = await getVerifiedUser(req);
  const ticketId = `DEPAI-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const receivedAt = new Date().toISOString();
  const record = {
    ticketId, ownerId: decoded?.uid || 'server-api', name, email, phone, topic, message,
    status: 'OPEN', createdAt: receivedAt,
  };
  try {
    await adminDb.collection('contact_inquiries').doc(ticketId).create(record);
    return res.status(201).json({ ok: true, ticketId, persisted: true, receivedAt });
  } catch (error) {
    console.error('Contact inquiry persistence failed:', error instanceof Error ? error.message : String(error));
    return res.status(500).json({ error: 'Unable to save your request. Please try again.' });
  }
});

// Progress writes are intentionally disabled until quiz/lab outcomes can be
// independently verified by a trusted server-side assessment engine.
app.post('/api/progress', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(410).json({
    error: 'Progress sync is disabled until server-side assessment verification is implemented.',
    code: 'PROGRESS_VERIFICATION_UNAVAILABLE',
  });
});

app.post('/api/partner-requests', rateLimit({ max: 10 }), async (req, res) => {
  const decoded = await getVerifiedUser(req);
  if (!decoded) return res.status(401).json({ error: 'A valid Firebase ID token is required.' });
  if (decoded.email_verified !== true) return res.status(403).json({ error: 'Verified email is required.' });
  if (!adminDb) return res.status(503).json({ error: 'Partner request service is unavailable.' });

  const nodeId = cleanString(req.body?.nodeId, 80);
  const organization = cleanString(req.body?.organization, 150);
  if (!/^[a-zA-Z0-9._-]{1,80}$/.test(nodeId)) {
    return res.status(400).json({ error: 'Invalid Node ID.' });
  }
  try {
    const record = {
      ownerId: decoded.uid, nodeId, organization, email: cleanString(decoded.email, 200),
      status: 'PENDING', createdAt: new Date().toISOString(),
    };
    const reference = await adminDb.collection('partner_requests').add(record);
    return res.status(201).json({ ok: true, id: reference.id, ...record });
  } catch (error) {
    console.error('Partner request persistence failed:', error instanceof Error ? error.message : String(error));
    return res.status(500).json({ error: 'Unable to submit partner request.' });
  }
});

app.get('/api/my-requests', rateLimit({ max: 60 }), async (req, res) => {
  const decoded = await getVerifiedUser(req);
  if (!decoded) return res.status(401).json({ error: 'A valid Firebase ID token is required.' });
  if (!adminDb) return res.status(503).json({ error: 'Request service is unavailable.' });
  try {
    const [tickets, partners] = await Promise.all([
      adminDb.collection('contact_inquiries').where('ownerId', '==', decoded.uid).limit(20).get(),
      adminDb.collection('partner_requests').where('ownerId', '==', decoded.uid).limit(20).get(),
    ]);
    return res.json({
      tickets: tickets.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
      partnerRequests: partners.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
    });
  } catch (error) {
    console.error('Request query failed:', error instanceof Error ? error.message : String(error));
    return res.status(500).json({ error: 'Unable to load requests.' });
  }
});

app.get('/api/admin/me', rateLimit({ max: 30 }), async (req, res) => {
  const decoded = await getVerifiedUser(req);
  if (!decoded) return res.status(401).json({ error: 'Authentication required.' });
  if (decoded.admin !== true) return res.status(403).json({ error: 'Administrator access required.' });
  return res.json({ ok: true, uid: decoded.uid });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
app.use(express.static(path.join(__dirname, 'dist'), { index: false, maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.use((error, _req, res, _next) => {
  console.error('Unhandled server error:', error instanceof Error ? error.message : String(error));
  if (res.headersSent) return;
  res.status(error?.type === 'entity.too.large' ? 413 : 400).json({ error: 'Invalid request.' });
});

app.listen(PORT, HOST, () => {
  console.log(`DePAI Ecosystem server listening on ${HOST}:${PORT}`);
});
