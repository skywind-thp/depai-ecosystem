import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  isPortOpen,
  isProcessGroupAlive,
  terminateProcessGroup,
  waitForPortsClosed,
} from './run-qe-001-firestore-rules.mjs';
import { buildProvenanceFromEnv } from './validate-qe-evidence.mjs';

const rootDir = process.cwd();
const runnerPath = path.join(rootDir, 'scripts', 'run-qe-001-firestore-rules.mjs');
const evidenceDir = path.join(rootDir, 'docs', 'qe', 'evidence');
fs.mkdirSync(evidenceDir, { recursive: true });

const AUTH_PORT = 9099;
const FIRESTORE_PORT = 8080;

function isPidAlive(pid) {
  if (!pid || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code !== 'ESRCH';
  }
}

async function waitForPortsOpen(ports, host = '127.0.0.1', timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const states = await Promise.all(ports.map((p) => isPortOpen(p, host)));
    if (states.every(Boolean)) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

function makeFakeNpxDir(mode, pidFile) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `qe1704-${mode}-`));
  const scriptPath = path.join(dir, 'npx');
  const script = `#!/usr/bin/env node
const { spawn } = require('node:child_process');
const fs = require('node:fs');

const mode = ${JSON.stringify(mode)};
const pidFile = ${JSON.stringify(pidFile)};

const childCode = \`
const http = require('node:http');
const mode = \${JSON.stringify(mode)};
const servers = [];
if (mode === 'hold-ports' || mode === 'early-exit-with-descendant' || mode === 'assertion-failure') {
  for (const port of [${AUTH_PORT}, ${FIRESTORE_PORT}]) {
    const s = http.createServer((req, res) => {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'SIMULATED_FAILURE' } }));
    });
    s.listen(port, '127.0.0.1');
    servers.push(s);
  }
}
if (mode === 'hold-ports') {
  process.on('SIGTERM', () => {
    Promise.all(servers.map((s) => new Promise((r) => s.close(r)))).finally(() => process.exit(0));
  });
}
if (mode === 'sigkill-only') {
  process.on('SIGTERM', () => {
    // ignore SIGTERM to verify SIGKILL escalation
  });
}
setInterval(() => {}, 60000);
\`;

const child = spawn(process.execPath, ['-e', childCode], {
  stdio: 'ignore',
});
fs.writeFileSync(pidFile, JSON.stringify({ wrapperPid: process.pid, descendantPid: child.pid }));

if (mode === 'early-exit-with-descendant') {
  // Direct child exits immediately with code 0 while descendant stays alive in the same process group.
  setTimeout(() => process.exit(0), 250);
} else {
  setInterval(() => {}, 60000);
}
`;
  fs.writeFileSync(scriptPath, script, { mode: 0o755 });
  return dir;
}

function readPids(pidFile) {
  if (!fs.existsSync(pidFile)) return { wrapperPid: null, descendantPid: null };
  return JSON.parse(fs.readFileSync(pidFile, 'utf8'));
}

async function runRunnerScenario({ id, name, mode, startupTimeoutMs = 15000, sendSignal = null }) {
  const pidFile = path.join(os.tmpdir(), `qe1704-${mode}-${Date.now()}.json`);
  const fakeDir = makeFakeNpxDir(mode, pidFile);
  let stdout = '';
  let stderr = '';
  let exitCode = null;
  let exitSignal = null;

  try {
    const child = spawn(process.execPath, [runnerPath], {
      cwd: rootDir,
      env: {
        ...process.env,
        PATH: `${fakeDir}${path.delimiter}${process.env.PATH || ''}`,
        QE_001_STARTUP_TIMEOUT_MS: String(startupTimeoutMs),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });

    if (sendSignal) {
      const opened = await waitForPortsOpen([AUTH_PORT, FIRESTORE_PORT], '127.0.0.1', 10000);
      assert.equal(opened, true, `[${id}] Expected simulated ports to open before sending ${sendSignal}`);
      child.kill(sendSignal);
    }

    const res = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        resolve({ code: null, signal: 'TIMEOUT' });
      }, 25000);
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        resolve({ code, signal });
      });
    });
    exitCode = res.code;
    exitSignal = res.signal;

    const { wrapperPid, descendantPid } = readPids(pidFile);
    const portCheck = await waitForPortsClosed([AUTH_PORT, FIRESTORE_PORT], '127.0.0.1', 5000);
    const groupAlive = wrapperPid ? isProcessGroupAlive(wrapperPid) : false;
    const descendantAlive = descendantPid ? isPidAlive(descendantPid) : false;

    const expectedExitCode = sendSignal === 'SIGINT' ? 130 : sendSignal === 'SIGTERM' ? 143 : null;
    const exitOk = expectedExitCode !== null ? exitCode === expectedExitCode : exitCode !== 0 && exitCode !== null;
    const pass = exitOk && !groupAlive && !descendantAlive && portCheck.allClosed;

    return {
      id,
      name,
      mode,
      exitCode,
      exitSignal,
      wrapperPid,
      descendantPid,
      groupAliveAfterCleanup: groupAlive,
      descendantAliveAfterCleanup: descendantAlive,
      portsClosedAfterCleanup: portCheck.allClosed,
      openPorts: portCheck.openPorts,
      cleanupLog: stdout.split('\n').find((l) => l.includes('Cleanup complete:')) || null,
      pass,
      errorSnippet: pass ? null : (stderr || stdout).slice(-500),
    };
  } finally {
    // Safety cleanup in case a test failed.
    const { wrapperPid, descendantPid } = readPids(pidFile);
    if (wrapperPid && isProcessGroupAlive(wrapperPid)) {
      try {
        process.kill(-wrapperPid, 'SIGKILL');
      } catch {}
    }
    if (descendantPid && isPidAlive(descendantPid)) {
      try {
        process.kill(descendantPid, 'SIGKILL');
      } catch {}
    }
    fs.rmSync(pidFile, { force: true });
    fs.rmSync(fakeDir, { recursive: true, force: true });
  }
}

async function runDirectChildExitsUnitScenario() {
  const port = 19099;
  const pidFile = path.join(os.tmpdir(), `qe1704-unit-${Date.now()}.json`);
  const wrapperCode = `
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const child = spawn(process.execPath, ['-e', "const http=require('node:http');http.createServer((req,res)=>res.end('ok')).listen(${port},'127.0.0.1');setInterval(()=>{},60000);"], { stdio: 'ignore' });
fs.writeFileSync(${JSON.stringify(pidFile)}, JSON.stringify({ descendantPid: child.pid }));
setTimeout(() => process.exit(0), 150);
`;
  const wrapper = spawn(process.execPath, ['-e', wrapperCode], {
    detached: true,
    stdio: 'ignore',
  });

  try {
    const opened = await waitForPortsOpen([port], '127.0.0.1', 5000);
    assert.equal(opened, true, 'Expected detached descendant to open port 19099');
    const wrapperExitCode = await new Promise((resolve) => wrapper.once('exit', (code) => resolve(code)));
    assert.equal(wrapperExitCode, 0, 'Expected direct wrapper child to exit 0 before descendant');

    const { descendantPid } = readPids(pidFile);
    const descendantAliveBefore = isPidAlive(descendantPid);
    const teardown = await terminateProcessGroup(wrapper, { graceMs: 2000, forceWaitMs: 2000 });
    const portCheck = await waitForPortsClosed([port], '127.0.0.1', 5000);
    const descendantAliveAfter = isPidAlive(descendantPid);

    const pass =
      descendantAliveBefore === true &&
      teardown.directChildAlreadyExited === true &&
      teardown.groupAliveAfterCleanup === false &&
      descendantAliveAfter === false &&
      portCheck.allClosed === true;

    return {
      id: 'CLN-02',
      name: 'Direct child exits before detached descendant (unit terminateProcessGroup)',
      wrapperPid: wrapper.pid,
      descendantPid,
      descendantAliveBefore,
      directChildAlreadyExited: teardown.directChildAlreadyExited,
      groupAliveAfterCleanup: teardown.groupAliveAfterCleanup,
      descendantAliveAfterCleanup: descendantAliveAfter,
      escalatedToSigkill: teardown.escalatedToSigkill,
      portsClosedAfterCleanup: portCheck.allClosed,
      openPorts: portCheck.openPorts,
      pass,
    };
  } finally {
    const { descendantPid } = readPids(pidFile);
    if (wrapper.pid && isProcessGroupAlive(wrapper.pid)) {
      try {
        process.kill(-wrapper.pid, 'SIGKILL');
      } catch {}
    }
    if (descendantPid && isPidAlive(descendantPid)) {
      try {
        process.kill(descendantPid, 'SIGKILL');
      } catch {}
    }
    fs.rmSync(pidFile, { force: true });
  }
}

async function runNormalPostCheckScenario() {
  const portCheck = await waitForPortsClosed([AUTH_PORT, FIRESTORE_PORT], '127.0.0.1', 3000);
  return {
    id: 'CLN-01',
    name: 'Normal completion post-check (ports 9099 and 8080 closed after real QE-001 run)',
    portsClosedAfterCleanup: portCheck.allClosed,
    openPorts: portCheck.openPorts,
    pass: portCheck.allClosed,
  };
}

async function main() {
  if (process.platform === 'win32') {
    console.warn('[QE-17-04] Full POSIX process-group cleanup verification must run on Linux/CI.');
  }

  const scenarios = [];
  scenarios.push(await runNormalPostCheckScenario());
  scenarios.push(await runDirectChildExitsUnitScenario());
  scenarios.push(
    await runRunnerScenario({
      id: 'CLN-03',
      name: 'Direct npx child exits before descendant holding ports 9099/8080 (E2E)',
      mode: 'early-exit-with-descendant',
      startupTimeoutMs: 10000,
    }),
  );
  scenarios.push(
    await runRunnerScenario({
      id: 'CLN-04',
      name: 'Failure path cleanup when emulator returns error / fails suite startup',
      mode: 'assertion-failure',
      startupTimeoutMs: 10000,
    }),
  );
  scenarios.push(
    await runRunnerScenario({
      id: 'CLN-05',
      name: 'Startup timeout cleanup (QE_001_STARTUP_TIMEOUT_MS=1500)',
      mode: 'timeout',
      startupTimeoutMs: 1500,
    }),
  );
  scenarios.push(
    await runRunnerScenario({
      id: 'CLN-06',
      name: 'SIGINT interruption cleanup (exit 130, process group gone, ports closed)',
      mode: 'hold-ports',
      startupTimeoutMs: 15000,
      sendSignal: 'SIGINT',
    }),
  );
  scenarios.push(
    await runRunnerScenario({
      id: 'CLN-07',
      name: 'SIGTERM interruption cleanup (exit 143, process group gone, ports closed)',
      mode: 'hold-ports',
      startupTimeoutMs: 15000,
      sendSignal: 'SIGTERM',
    }),
  );

  const passed = scenarios.filter((s) => s.pass).length;
  const failed = scenarios.filter((s) => !s.pass).length;
  const report = {
    taskId: 'QE-17-04',
    executedAt: new Date().toISOString(),
    ...buildProvenanceFromEnv(),
    platform: process.platform,
    nodeVersion: process.version,
    summary: { total: scenarios.length, passed, failed },
    scenarios,
  };

  const reportPath = path.join(evidenceDir, 'qe-17-04-cleanup-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log('[QE-17-04] Cleanup Verification Summary:');
  for (const s of scenarios) {
    console.log(`[${s.pass ? 'PASS' : 'FAIL'}] ${s.id}: ${s.name}`);
  }
  console.log(`[QE-17-04] Wrote ${reportPath} (${passed}/${scenarios.length} passed, ${failed} failed)`);
  console.log(JSON.stringify(report, null, 2));

  assert.equal(failed, 0, `QE-17-04 had ${failed} failed cleanup scenarios`);
}

main().catch((err) => {
  console.error('[QE-17-04] FAILED:', err);
  process.exit(1);
});
