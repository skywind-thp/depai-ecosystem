import { spawn } from 'node:child_process';
import net from 'node:net';

export function isProcessGroupAlive(pid) {
  if (!pid || pid <= 0) return false;
  if (process.platform === 'win32') {
    try {
      process.kill(pid, 0);
      return true;
    } catch (err) {
      return err?.code !== 'ESRCH';
    }
  }
  try {
    process.kill(-pid, 0);
    return true;
  } catch (err) {
    return err?.code !== 'ESRCH';
  }
}

export function isPortOpen(port, host = '127.0.0.1', timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const done = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
    socket.connect(port, host);
  });
}

export async function waitForPortsClosed(ports, host = '127.0.0.1', timeoutMs = 5000, pollMs = 100) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const states = await Promise.all(ports.map((port) => isPortOpen(port, host)));
    if (states.every((open) => !open)) {
      return { allClosed: true, openPorts: [] };
    }
    await new Promise((r) => setTimeout(r, pollMs));
  }
  const finalStates = await Promise.all(
    ports.map(async (port) => ({ port, open: await isPortOpen(port, host) })),
  );
  const openPorts = finalStates.filter((s) => s.open).map((s) => s.port);
  return { allClosed: openPorts.length === 0, openPorts };
}

export async function waitForPort(url, proc = null, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (proc && proc.exitCode !== null) {
      throw new Error(`Emulator process exited early with code ${proc.exitCode} while waiting for ${url}`);
    }
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error(`Timed out waiting for ${url}`);
}

export async function terminateProcessGroup(proc, { graceMs = 4000, forceWaitMs = 2000, pollMs = 100 } = {}) {
  const pgid = proc?.pid ?? null;
  const directChildAlreadyExited = proc?.exitCode !== null && proc?.exitCode !== undefined;
  if (!pgid) {
    return {
      pgid: null,
      directChildAlreadyExited,
      groupAliveAfterCleanup: false,
      escalatedToSigkill: false,
      signalSent: false,
    };
  }

  if (process.platform === 'win32') {
    await new Promise((resolve) => {
      const killer = spawn('taskkill', ['/PID', String(pgid), '/T', '/F'], { stdio: 'ignore' });
      killer.once('exit', () => resolve());
      killer.once('error', () => resolve());
    });
    return {
      pgid,
      directChildAlreadyExited,
      groupAliveAfterCleanup: isProcessGroupAlive(pgid),
      escalatedToSigkill: true,
      signalSent: true,
    };
  }

  let signalSent = false;
  try {
    process.kill(-pgid, 'SIGTERM');
    signalSent = true;
  } catch (err) {
    if (err?.code === 'ESRCH') {
      return {
        pgid,
        directChildAlreadyExited,
        groupAliveAfterCleanup: false,
        escalatedToSigkill: false,
        signalSent: false,
      };
    }
  }

  const waitUntilGroupGone = async (maxWaitMs) => {
    const deadline = Date.now() + maxWaitMs;
    while (Date.now() < deadline) {
      if (!isProcessGroupAlive(pgid)) return true;
      await new Promise((r) => setTimeout(r, pollMs));
    }
    return !isProcessGroupAlive(pgid);
  };

  let gone = await waitUntilGroupGone(graceMs);
  let escalatedToSigkill = false;

  if (!gone) {
    escalatedToSigkill = true;
    try {
      process.kill(-pgid, 'SIGKILL');
      signalSent = true;
    } catch {
      // ignore if exited concurrently
    }
    gone = await waitUntilGroupGone(forceWaitMs);
  }

  return {
    pgid,
    directChildAlreadyExited,
    groupAliveAfterCleanup: !gone,
    escalatedToSigkill,
    signalSent,
  };
}
