import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'depai-ecosystem',
    version: 'v5.0.0-substrate-stable',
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

app.post('/api/contact', (req, res) => {
  const { name, email, phone, topic, message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  return res.json({
    ok: true,
    ticketId: `DEPAI-${Date.now().toString(36).toUpperCase()}`,
    receivedAt: new Date().toISOString(),
    summary: { name, email, phone: phone || '', topic: topic || 'General' },
  });
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));

app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`DePAI Ecosystem server running at http://localhost:${PORT}`);
});
