import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const COLD_START_MAX_SECONDS = 30;
export const RELAUNCH_COOLDOWN_MS = 15_000;

/**
 * Parses POSIX `ps -o etime=` formats:
 *   "MM:SS", "HH:MM:SS", or "DD-HH:MM:SS"
 */
export function parsePsElapsedSeconds(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let days = 0;
  let timePart = trimmed;
  const daySplit = trimmed.split('-');
  if (daySplit.length === 2) {
    days = Number(daySplit[0]);
    timePart = daySplit[1];
    if (!Number.isInteger(days) || days < 0) return null;
  } else if (daySplit.length > 2) {
    return null;
  }

  const parts = timePart.split(':').map((n) => Number(n));
  if (parts.some((n) => !Number.isInteger(n) || n < 0)) return null;

  if (parts.length === 2) {
    const [minutes, seconds] = parts;
    return days * 86400 + minutes * 60 + seconds;
  }
  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;
    return days * 86400 + hours * 3600 + minutes * 60 + seconds;
  }
  return null;
}

/**
 * Parses `ps -axo pid=,etime=,args=` output on macOS and extracts the main
 * Antigravity Electron process (excluding Helper/Renderer/GPU sub-processes).
 */
export function parseMacAntigravityProcess(psOutput) {
  if (typeof psOutput !== 'string') return null;
  const lines = psOutput.split(/\r?\n/);

  for (const line of lines) {
    const match = line.trim().match(/^(\d+)\s+(\S+)\s+(.+)$/);
    if (!match) continue;
    const pid = Number(match[1]);
    const elapsedSec = parsePsElapsedSeconds(match[2]);
    const args = match[3];

    if (!args.includes('/Contents/MacOS/Antigravity')) continue;
    if (args.includes('Helper')) continue;
    if (args.includes('--type=')) continue;

    const appMatch = args.match(/^(.+?\.app)\/Contents\/MacOS\/Antigravity\b/);
    const appPath = appMatch ? appMatch[1] : '/Applications/Antigravity.app';
    const hasDebugPort = /--remote-debugging-port(?:=\d+)?\b/.test(args);

    return {
      pid,
      elapsedSec,
      appPath,
      hasDebugPort,
    };
  }
  return null;
}

export function shouldTriggerColdStartRelaunch({
  enabled,
  processInfo,
  lastAttempt,
  nowMs = Date.now(),
  coldStartMaxSeconds = COLD_START_MAX_SECONDS,
  cooldownMs = RELAUNCH_COOLDOWN_MS,
}) {
  if (!enabled) return { shouldRelaunch: false, reason: 'disabled' };
  if (!processInfo) return { shouldRelaunch: false, reason: 'no-process' };
  if (processInfo.hasDebugPort) return { shouldRelaunch: false, reason: 'already-has-debug-port' };
  if (typeof processInfo.elapsedSec !== 'number' || processInfo.elapsedSec > coldStartMaxSeconds) {
    return { shouldRelaunch: false, reason: 'not-cold-start' };
  }
  if (lastAttempt && typeof lastAttempt.timestamp === 'number') {
    if (lastAttempt.pid === processInfo.pid) {
      return { shouldRelaunch: false, reason: 'same-pid' };
    }
    if (nowMs - lastAttempt.timestamp < cooldownMs) {
      return { shouldRelaunch: false, reason: 'cooldown' };
    }
  }
  return { shouldRelaunch: true, reason: 'cold-start-missing-cdp' };
}

export function readLastRelaunchAttempt(statePath) {
  try {
    if (!fs.existsSync(statePath)) return null;
    return JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch {
    return null;
  }
}

export function writeLastRelaunchAttempt(statePath, record) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(statePath, `${JSON.stringify(record)}\n`, { encoding: 'utf8', mode: 0o600 });
}

export function inspectMacAntigravityProcess() {
  if (process.platform !== 'darwin') return null;
  try {
    const out = execFileSync('ps', ['-axo', 'pid=,etime=,args='], {
      encoding: 'utf8',
      timeout: 3000,
    });
    return parseMacAntigravityProcess(out);
  } catch {
    return null;
  }
}

export function spawnDetachedMacRelaunch({
  appPath = '/Applications/Antigravity.app',
  targetPid,
} = {}) {
  let resolvedApp = appPath;
  if (!fs.existsSync(resolvedApp)) {
    const userApp = path.join(os.homedir(), 'Applications', 'Antigravity.app');
    if (fs.existsSync(userApp)) resolvedApp = userApp;
  }
  if (!fs.existsSync(resolvedApp)) return false;
  if (!Number.isInteger(targetPid) || targetPid <= 0) return false;

  // Detached one-shot helper ignores HUP/TERM while Antigravity quits, waits strictly on
  // the exact main PID (`kill -0`), pauses briefly for LaunchServices cleanup, then reopens.
  const script = [
    'trap "" HUP TERM',
    'APP_PATH="$1"',
    'TARGET_PID="$2"',
    '/usr/bin/osascript -e \'tell application "Antigravity" to quit\' >/dev/null 2>&1 || /bin/kill -TERM "$TARGET_PID" >/dev/null 2>&1 || true',
    'i=0',
    'while /bin/kill -0 "$TARGET_PID" >/dev/null 2>&1 && [ "$i" -lt 60 ]; do',
    '  /bin/sleep 0.25',
    '  i=$((i + 1))',
    'done',
    'if ! /bin/kill -0 "$TARGET_PID" >/dev/null 2>&1; then',
    '  /bin/sleep 0.8',
    '  /usr/bin/open -a "$APP_PATH" --args --remote-debugging-port=0',
    'fi',
  ].join('\n');

  const child = spawn('/bin/sh', ['-c', script, 'antigravity-custom-relaunch', resolvedApp, String(targetPid)], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  return true;
}

export function maybeAutoRelaunchCdp({ enabled, dataDir, logger = console }) {
  if (process.platform !== 'darwin') {
    return { triggered: false, reason: 'unsupported-platform' };
  }

  const statePath = path.join(dataDir, 'last-relaunch.json');
  const processInfo = inspectMacAntigravityProcess();
  const lastAttempt = readLastRelaunchAttempt(statePath);
  const decision = shouldTriggerColdStartRelaunch({
    enabled,
    processInfo,
    lastAttempt,
  });

  if (!decision.shouldRelaunch) {
    return { triggered: false, reason: decision.reason };
  }

  writeLastRelaunchAttempt(statePath, {
    timestamp: Date.now(),
    pid: processInfo.pid,
    appPath: processInfo.appPath,
  });

  const spawned = spawnDetachedMacRelaunch({
    appPath: processInfo.appPath,
    targetPid: processInfo.pid,
  });
  if (spawned) {
    logger.log(
      `[antigravity-custom] Cold-start without CDP detected (pid=${processInfo.pid}, age=${processInfo.elapsedSec}s); gracefully relaunching with --remote-debugging-port=0.`,
    );
  }
  return { triggered: spawned, reason: spawned ? 'relaunched' : 'app-not-found' };
}
