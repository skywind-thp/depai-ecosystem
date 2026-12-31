import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

// Load Firebase config written by firebase-integration
let firebaseConfig = null;
try {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    firebaseConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  }
} catch (err) {
  console.warn('Could not read firebase-applet-config.json:', err.message);
}

let adminDb = null;
let adminAuth = null;

if (firebaseConfig?.projectId && firebaseConfig?.firestoreDatabaseId) {
  try {
    const firebaseApp = admin.apps.length
      ? admin.app()
      : admin.initializeApp({ projectId: firebaseConfig.projectId });
    adminDb = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
    adminAuth = admin.auth(firebaseApp);
    console.log(
      `Firebase Admin initialized (project=${firebaseConfig.projectId}, db=${firebaseConfig.firestoreDatabaseId})`
    );
  } catch (err) {
    console.warn('Firebase Admin init warning (will fallback for local dev):', err.message);
  }
}

app.use(express.json({ limit: '64kb' }));

async function getVerifiedUser(req) {
  if (!adminAuth) return null;
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;
  try {
    return await adminAuth.verifyIdToken(idToken);
  } catch {
    return null;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'depai-ecosystem',
    version: 'v5.0.0-substrate-stable',
    firestore: adminDb ? 'configured' : 'unconfigured',
    databaseId: firebaseConfig?.firestoreDatabaseId || null,
    projectId: firebaseConfig?.projectId || null,
    nodesOnline: 8492,
    slaUptime: '99.98%',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health/failover', (_req, res) => {
  res.json({
    status: 'ACTIVE-ACTIVE',
    primaryCluster: 'Hoa-Lac-HN-01 (4,100 Nodes)',
    secondaryCluster: 'Da-Nang-DN-02 (4,100 Nodes)',
    failoverLatencyMs: 11.4,
    zkpVerifier: 'HEALTHY',
  });
});

app.post('/api/contact', async (req, res) => {
  const { name, email, phone, topic, message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Missing required fields (name, email, message)' });
  }

  const cleanName = String(name).trim().slice(0, 120);
  const cleanEmail = String(email).trim().slice(0, 200);
  const cleanPhone = String(phone || '').trim().slice(0, 60);
  const cleanTopic = String(topic || 'General').trim().slice(0, 120);
  const cleanMessage = String(message).trim().slice(0, 2000);

  if (!cleanName || !cleanEmail.includes('@') || !cleanMessage) {
    return res.status(400).json({ error: 'Invalid input fields' });
  }

  const decoded = await getVerifiedUser(req);
  const ticketId = `DEPAI-${Date.now().toString(36).toUpperCase()}`;
  const receivedAt = new Date().toISOString();

  const record = {
    ticketId,
    ownerId: decoded?.uid || 'server-api',
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    topic: cleanTopic,
    message: cleanMessage,
    status: 'OPEN',
    createdAt: receivedAt,
  };

  let persisted = false;
  if (adminDb) {
    try {
      await adminDb.collection('contact_inquiries').doc(ticketId).set(record);
      persisted = true;
    } catch (err) {
      console.error('Firestore write failed for contact_inquiries:', err.message);
    }
  }

  return res.json({
    ok: true,
    ticketId,
    persisted,
    receivedAt,
    summary: { name: cleanName, email: cleanEmail, phone: cleanPhone, topic: cleanTopic },
  });
});

app.post('/api/partner-requests', async (req, res) => {
  const decoded = await getVerifiedUser(req);
  if (!decoded) {
    return res.status(401).json({ error: 'Unauthorized: valid Firebase ID token required' });
  }

  const { nodeId, organization } = req.body || {};
  const cleanNodeId = String(nodeId || '').trim().slice(0, 80);
  const cleanOrg = String(organization || '').trim().slice(0, 150);

  if (!cleanNodeId || !/^[a-zA-Z0-9._-]+$/.test(cleanNodeId)) {
    return res.status(400).json({ error: 'Invalid nodeId format' });
  }

  const docData = {
    ownerId: decoded.uid,
    nodeId: cleanNodeId,
    organization: cleanOrg,
    email: String(decoded.email || '').slice(0, 200),
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };

  if (!adminDb) {
    return res.status(503).json({ error: 'Firestore Admin not configured' });
  }

  try {
    const ref = await adminDb.collection('partner_requests').add(docData);
    return res.status(201).json({ ok: true, id: ref.id, ...docData });
  } catch (err) {
    console.error('Firestore write failed for partner_requests:', err.message);
    return res.status(500).json({ error: 'Failed to save partner request' });
  }
});

app.get('/api/my-requests', async (req, res) => {
  const decoded = await getVerifiedUser(req);
  if (!decoded) {
    return res.status(401).json({ error: 'Unauthorized: valid Firebase ID token required' });
  }
  if (!adminDb) {
    return res.status(503).json({ error: 'Firestore Admin not configured' });
  }

  try {
    const [ticketsSnap, partnerSnap] = await Promise.all([
      adminDb
        .collection('contact_inquiries')
        .where('ownerId', '==', decoded.uid)
        .limit(20)
        .get(),
      adminDb
        .collection('partner_requests')
        .where('ownerId', '==', decoded.uid)
        .limit(20)
        .get(),
    ]);

    return res.json({
      tickets: ticketsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      partnerRequests: partnerSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    });
  } catch (err) {
    console.error('Firestore read failed for /api/my-requests:', err.message);
    return res.status(500).json({ error: 'Failed to load requests' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));

app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`DePAI Ecosystem server running at http://${HOST}:${PORT}`);
});
