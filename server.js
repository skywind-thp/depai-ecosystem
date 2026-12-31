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


const PAGE_BUILDER_MAX_BYTES = 1024 * 1024;
const PAGE_BUILDER_ENGINES = new Set(['puck', 'grapesjs']);
const PAGE_BUILDER_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PAGE_BUILDER_TAGS = [
  'main','section','article','header','footer','nav','div','span','p','h1','h2','h3','h4',
  'ul','ol','li','a','button','strong','em','b','i','small','blockquote','figure','figcaption',
  'img','picture','source','video','br','hr'
];
const PAGE_BUILDER_ATTRIBUTES = {
  '*': ['class','id','title','role','aria-label','data-section','style'],
  a: ['href','target','rel'],
  img: ['src','alt','width','height','loading'],
  source: ['src','type','media'],
  video: ['src','controls','poster','muted','loop'],
  button: ['type','disabled'],
};
const PAGE_BUILDER_STYLE_PROPERTIES = [
  'color','background-color','font-family','font-size','font-weight','font-style','line-height',
  'text-align','text-decoration','letter-spacing','text-transform','margin','margin-top','margin-right',
  'margin-bottom','margin-left','padding','padding-top','padding-right','padding-bottom','padding-left',
  'display','flex','flex-direction','flex-wrap','align-items','align-content','justify-content','gap',
  'grid-template-columns','grid-template-rows','grid-column','grid-row','width','min-width','max-width',
  'height','min-height','max-height','box-sizing','border','border-radius','border-width','border-style',
  'border-color','box-shadow','opacity','overflow','object-fit','position','top','right','bottom','left',
  'transform','transition'
];
const pageHtmlSanitizer = (await import('sanitize-html')).default;

function sanitizePageHtml(input) {
  return pageHtmlSanitizer(String(input || ''), {
    allowedTags: PAGE_BUILDER_TAGS,
    allowedAttributes: PAGE_BUILDER_ATTRIBUTES,
    allowedSchemes: ['http','https','mailto','tel'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    enforceHtmlBoundary: true,
    allowedStyles: Object.fromEntries(PAGE_BUILDER_TAGS.map((tag) => [tag, {
      'color': [/^(?!.*(?:url|expression|javascript|@)).{1,100}$/i],
      'background-color': [/^(?!.*(?:url|expression|javascript|@)).{1,100}$/i],
      'font-size': [/^(?:[0-9.]+(?:px|rem|em|%|vw))$/i],
      'font-weight': [/^(?:normal|bold|[1-9]00)$/i],
      'text-align': [/^(?:left|right|center|justify)$/i],
      'margin': [/^[0-9 .%a-z-]{1,80}$/i],
      'padding': [/^[0-9 .%a-z-]{1,80}$/i],
      'display': [/^(?:block|inline|inline-block|flex|grid|none)$/i],
      'gap': [/^[0-9 .%a-z-]{1,40}$/i],
      'width': [/^[0-9 .%a-z-]{1,40}$/i],
      'max-width': [/^[0-9 .%a-z-]{1,40}$/i],
      'border': [/^(?!.*(?:url|expression|javascript|@)).{1,100}$/i],
      'border-radius': [/^[0-9 .%a-z-]{1,40}$/i],
    }])) ,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          ...(attribs.target === '_blank' ? { rel: 'noopener noreferrer' } : {}),
        },
      }),
    },
  });
}

function sanitizePageCss(input) {
  const css = String(input || '').slice(0, PAGE_BUILDER_MAX_BYTES);
  if (/@import|@charset|@namespace|expression\\s*\\(|javascript:|vbscript:|behavior\\s*:|-moz-binding|url\\s*\\(/i.test(css)) {
    throw new Error('CSS contains a prohibited construct.');
  }
  const allowed = new Set(PAGE_BUILDER_STYLE_PROPERTIES);
  const rules = [];
  const pattern = /([^{}]+)\\{([^{}]*)\\}/g;
  let match;
  while ((match = pattern.exec(css)) !== null) {
    const selector = match[1].trim();
    if (!selector || selector.length > 300 || !/^[.#a-zA-Z0-9_\\s,:>+~*\\[\\]="'-]+$/.test(selector)) continue;
    const declarations = [];
    for (const declaration of match[2].split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const value = declaration.slice(colon + 1).trim();
      if (!allowed.has(property) || !value || value.length > 160) continue;
      if (/[<>\\\\]|url|expression|javascript|vbscript|@|!important/i.test(value)) continue;
      if (!/^[a-zA-Z0-9#(),.%\\s_-]+$/.test(value)) continue;
      declarations.push(property + ':' + value);
    }
    if (declarations.length) rules.push(selector + '{' + declarations.join(';') + '}');
  }
  return rules.join('\\n');
}

function validatePuckData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (!Array.isArray(data.content) || data.content.length > 300) return false;
  if (!data.root || typeof data.root !== 'object' || Array.isArray(data.root)) return false;
  const seen = new Set();
  const visit = (value, depth = 0) => {
    if (depth > 12) return false;
    if (value === null || typeof value === 'boolean' || typeof value === 'number') return true;
    if (typeof value === 'string') return value.length <= 12000;
    if (Array.isArray(value)) return value.length <= 500 && value.every((item) => visit(item, depth + 1));
    if (typeof value !== 'object') return false;
    if (seen.has(value)) return false;
    seen.add(value);
    const keys = Object.keys(value);
    if (keys.length > 100) return false;
    const valid = keys.every((key) => key.length <= 100 && !['__proto__','prototype','constructor'].includes(key) && visit(value[key], depth + 1));
    seen.delete(value);
    return valid;
  };
  return visit(data);
}

function normalizePagePayload(body) {
  const slug = cleanString(body?.slug, 80).toLowerCase();
  const title = cleanString(body?.title, 120);
  const engine = body?.engine;
  if (!PAGE_BUILDER_SLUG.test(slug)) throw new Error('Invalid page slug.');
  if (!title) throw new Error('Page title is required.');
  if (!PAGE_BUILDER_ENGINES.has(engine)) throw new Error('Unsupported page builder engine.');
  const data = body?.data;
  const serialized = JSON.stringify(data);
  if (!serialized || Buffer.byteLength(serialized, 'utf8') > PAGE_BUILDER_MAX_BYTES) throw new Error('Page content exceeds the 1 MB limit.');
  if (engine === 'puck' && !validatePuckData(data)) throw new Error('Invalid Puck page schema.');
  if (engine === 'grapesjs' && (!data || typeof data !== 'object' || Array.isArray(data))) throw new Error('Invalid GrapesJS project data.');
  if (engine === 'grapesjs') {
    const html = sanitizePageHtml(body.html || '');
    const css = sanitizePageCss(body.css || '');
    return { slug, title, engine, data, html, css };
  }
  return { slug, title, engine, data };
}

function requirePageBuilderAdmin() {
  return async (req, res, next) => {
    const decoded = await getVerifiedUser(req);
    if (!decoded) return res.status(401).json({ error: 'Authentication required.' });
    if (decoded.admin !== true) return res.status(403).json({ error: 'Administrator access required.' });
    if (!adminDb) return res.status(503).json({ error: 'Page Builder storage is unavailable.' });
    req.adminUser = decoded;
    return next();
  };
}

const pageBuilderAdmin = requirePageBuilderAdmin();
const pageCollection = () => adminDb.collection('page_builder_pages');

app.get('/api/page-builder/pages', rateLimit({ max: 60 }), pageBuilderAdmin, async (_req, res) => {
  try {
    const snapshot = await pageCollection().orderBy('updatedAt', 'desc').limit(100).get();
    return res.set('Cache-Control', 'no-store').json({ pages: snapshot.docs.map((doc) => {
      const row = doc.data();
      return { slug: doc.id, title: row.title, engine: row.engine, status: row.status, updatedAt: row.updatedAt, publishedAt: row.publishedAt || null, version: row.version || 0 };
    }) });
  } catch (error) {
    console.error('Page Builder list failed:', error instanceof Error ? error.message : String(error));
    return res.status(500).json({ error: 'Unable to load pages.' });
  }
});

app.get('/api/page-builder/pages/:slug', rateLimit({ max: 60 }), pageBuilderAdmin, async (req, res) => {
  const slug = cleanString(req.params.slug, 80).toLowerCase();
  if (!PAGE_BUILDER_SLUG.test(slug)) return res.status(400).json({ error: 'Invalid page slug.' });
  try {
    const snapshot = await pageCollection().doc(slug).get();
    if (!snapshot.exists) return res.status(404).json({ error: 'Page not found.' });
    return res.set('Cache-Control', 'no-store').json({ page: { slug, ...snapshot.data() } });
  } catch (error) {
    console.error('Page Builder read failed:', error instanceof Error ? error.message : String(error));
    return res.status(500).json({ error: 'Unable to load page.' });
  }
});

app.post('/api/page-builder/preview', rateLimit({ max: 30 }), pageBuilderAdmin, async (req, res) => {
  try {
    const normalized = normalizePagePayload(req.body);
    if (normalized.engine !== 'grapesjs') return res.status(400).json({ error: 'Server preview is only required for GrapesJS pages.' });
    return res.set('Cache-Control', 'no-store').json({ html: normalized.html, css: normalized.css });
  } catch (error) {
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid page content.' });
  }
});

app.post('/api/page-builder/pages/:slug/save', rateLimit({ max: 30 }), pageBuilderAdmin, async (req, res) => {
  const slug = cleanString(req.params.slug, 80).toLowerCase();
  if (!PAGE_BUILDER_SLUG.test(slug)) return res.status(400).json({ error: 'Invalid page slug.' });
  try {
    const payload = normalizePagePayload({ ...req.body, slug });
    const pageRef = pageCollection().doc(slug);
    const now = new Date().toISOString();
    const saved = await adminDb.runTransaction(async (transaction) => {
      const currentSnapshot = await transaction.get(pageRef);
      const current = currentSnapshot.exists ? currentSnapshot.data() : {};
      if (current.engine && current.engine !== payload.engine) throw new Error('A page cannot change builder engine after creation.');
      const version = (Number(current.version) || 0) + 1;
      const record = {
        title: payload.title, engine: payload.engine, draft: payload.engine === 'grapesjs'
          ? { data: payload.data, html: payload.html, css: payload.css }
          : { data: payload.data },
        version, status: current.status === 'published' ? 'published' : 'draft',
        createdBy: current.createdBy || req.adminUser.uid, updatedBy: req.adminUser.uid,
        createdAt: current.createdAt || now, updatedAt: now,
        published: current.published || null, publishedAt: current.publishedAt || null,
      };
      transaction.set(pageRef, record);
      transaction.create(pageRef.collection('versions').doc(String(version).padStart(8, '0')), {
        version, title: payload.title, engine: payload.engine, snapshot: record.draft,
        createdAt: now, createdBy: req.adminUser.uid, action: 'save',
      });
      return { version, updatedAt: now, status: record.status };
    });
    return res.status(200).set('Cache-Control', 'no-store').json({ ok: true, slug, ...saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to save page.';
    return res.status(message.includes('engine after creation') ? 409 : 400).json({ error: message });
  }
});

app.post('/api/page-builder/pages/:slug/publish', rateLimit({ max: 15 }), pageBuilderAdmin, async (req, res) => {
  const slug = cleanString(req.params.slug, 80).toLowerCase();
  if (!PAGE_BUILDER_SLUG.test(slug)) return res.status(400).json({ error: 'Invalid page slug.' });
  try {
    const payload = normalizePagePayload({ ...req.body, slug });
    const pageRef = pageCollection().doc(slug);
    const now = new Date().toISOString();
    const result = await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(pageRef);
      const current = snapshot.exists ? snapshot.data() : {};
      if (current.engine && current.engine !== payload.engine) throw new Error('A page cannot change builder engine after creation.');
      const version = (Number(current.version) || 0) + 1;
      const published = payload.engine === 'grapesjs'
        ? { data: payload.data, html: payload.html, css: payload.css }
        : { data: payload.data };
      const record = {
        title: payload.title, engine: payload.engine, draft: published, published,
        version, status: 'published', createdBy: current.createdBy || req.adminUser.uid,
        updatedBy: req.adminUser.uid, publishedBy: req.adminUser.uid,
        createdAt: current.createdAt || now, updatedAt: now, publishedAt: now,
      };
      transaction.set(pageRef, record);
      transaction.create(pageRef.collection('versions').doc(String(version).padStart(8, '0')), {
        version, title: payload.title, engine: payload.engine, snapshot: published,
        createdAt: now, createdBy: req.adminUser.uid, action: 'publish',
      });
      return { version, publishedAt: now };
    });
    return res.set('Cache-Control', 'no-store').json({ ok: true, slug, status: 'published', ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to publish page.';
    return res.status(message.includes('engine after creation') ? 409 : 400).json({ error: message });
  }
});

app.get('/api/page-builder/pages/:slug/versions', rateLimit({ max: 60 }), pageBuilderAdmin, async (req, res) => {
  const slug = cleanString(req.params.slug, 80).toLowerCase();
  if (!PAGE_BUILDER_SLUG.test(slug)) return res.status(400).json({ error: 'Invalid page slug.' });
  try {
    const snapshot = await pageCollection().doc(slug).collection('versions').orderBy('version', 'desc').limit(50).get();
    return res.set('Cache-Control', 'no-store').json({ versions: snapshot.docs.map((doc) => doc.data()) });
  } catch (error) {
    console.error('Page Builder version history failed:', error instanceof Error ? error.message : String(error));
    return res.status(500).json({ error: 'Unable to load version history.' });
  }
});

app.post('/api/page-builder/pages/:slug/restore/:version', rateLimit({ max: 15 }), pageBuilderAdmin, async (req, res) => {
  const slug = cleanString(req.params.slug, 80).toLowerCase();
  const version = Number(req.params.version);
  if (!PAGE_BUILDER_SLUG.test(slug) || !Number.isInteger(version) || version < 1) return res.status(400).json({ error: 'Invalid page or version.' });
  try {
    const pageRef = pageCollection().doc(slug);
    const sourceRef = pageRef.collection('versions').doc(String(version).padStart(8, '0'));
    const now = new Date().toISOString();
    const result = await adminDb.runTransaction(async (transaction) => {
      const [pageSnapshot, sourceSnapshot] = await Promise.all([transaction.get(pageRef), transaction.get(sourceRef)]);
      if (!pageSnapshot.exists || !sourceSnapshot.exists) throw new Error('Page or version not found.');
      const current = pageSnapshot.data();
      const source = sourceSnapshot.data();
      if (current.engine !== source.engine) throw new Error('Version engine does not match current page.');
      const nextVersion = (Number(current.version) || 0) + 1;
      const record = { ...current, draft: source.snapshot, version: nextVersion, status: current.status === 'published' ? 'published' : 'draft', updatedAt: now, updatedBy: req.adminUser.uid };
      transaction.set(pageRef, record);
      transaction.create(pageRef.collection('versions').doc(String(nextVersion).padStart(8, '0')), {
        version: nextVersion, title: source.title, engine: source.engine, snapshot: source.snapshot,
        createdAt: now, createdBy: req.adminUser.uid, action: 'restore', restoredFrom: version,
      });
      return { version: nextVersion, updatedAt: now };
    });
    return res.json({ ok: true, slug, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to restore version.';
    return res.status(message.includes('not found') ? 404 : 400).json({ error: message });
  }
});


app.get('/api/public/pages/:slug', rateLimit({ max: 60 }), async (req, res) => {
  const slug = cleanString(req.params.slug, 80).toLowerCase();
  if (!PAGE_BUILDER_SLUG.test(slug)) return res.status(400).json({ error: 'Invalid page slug.' });
  if (!adminDb) return res.status(503).json({ error: 'Page service is unavailable.' });
  try {
    const snapshot = await pageCollection().doc(slug).get();
    if (!snapshot.exists || snapshot.data()?.status !== 'published' || !snapshot.data()?.published) {
      return res.status(404).json({ error: 'Published page not found.' });
    }
    const page = snapshot.data();
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return res.json({ page: { slug, title: page.title, engine: page.engine, content: page.published, publishedAt: page.publishedAt, version: page.version } });
  } catch (error) {
    console.error('Published page read failed:', error instanceof Error ? error.message : String(error));
    return res.status(500).json({ error: 'Unable to load published page.' });
  }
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
