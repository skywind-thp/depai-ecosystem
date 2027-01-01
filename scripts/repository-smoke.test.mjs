import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

test('application shell includes accessible navigation and route error recovery', () => {
  const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.match(app, /RouteErrorBoundary/);
  const navigation = fs.readFileSync(path.join(root, 'src/components/Navbar.tsx'), 'utf8');
  assert.match(navigation, /aria-label="Điều hướng chính"/);
  assert.match(app, /hashchange/);
});

test('all major interactive product pages disclose demo data status', () => {
  for (const file of [
    'src/pages/CorporatePage.tsx',
    'src/pages/TechPage.tsx',
    'src/pages/RoadmapPage.tsx',
    'src/pages/AboutPage.tsx',
    'src/pages/AcademyPage.tsx',
    'src/pages/RobotOSPage.tsx',
  ]) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(source, /DataNotice/, file + ' must show the data notice');
  }
});

test('server validates identity for progress, partner and admin endpoints', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.match(server, /verifyIdToken\(token, true\)/);
  assert.match(server, /app\.post\('\/api\/progress'/);
  assert.match(server, /PROGRESS_VERIFICATION_UNAVAILABLE/);
  assert.doesNotMatch(server, /xpDelta/);
  assert.match(server, /app\.post\('\/api\/partner-requests'/);
  assert.match(server, /decoded\.admin !== true/);
});

test('Firestore denies unmatched paths by default', () => {
  const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
  assert.match(rules, /match \/\{document=\*\*\}/);
  assert.match(rules, /allow read, write: if false/);
});


test('Academy demo interactions do not persist unverified XP or quiz scores', () => {
  const academy = fs.readFileSync(path.join(root, 'src/pages/AcademyPage.tsx'), 'utf8');
  assert.doesNotMatch(academy, /saveProgress/);
  assert.match(academy, /no score or XP recorded/);
  assert.match(academy, /demo cục bộ/);
});

test('API rate limiting uses a shared Firestore transaction and fails closed', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.match(server, /collection\('_api_rate_limits'\)/);
  assert.match(server, /runTransaction/);
  assert.match(server, /Request protection service is temporarily unavailable/);
  assert.doesNotMatch(server, /new Map\(\)/);
});
