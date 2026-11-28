import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseMacAntigravityProcess,
  parsePsElapsedSeconds,
  parseWinAntigravityProcess,
  shouldTriggerColdStartRelaunch,
} from '../src/relaunch.mjs';

test('parsePsElapsedSeconds handles MM:SS, HH:MM:SS, and DD-HH:MM:SS formats', () => {
  assert.equal(parsePsElapsedSeconds('00:08'), 8);
  assert.equal(parsePsElapsedSeconds('02:35'), 155);
  assert.equal(parsePsElapsedSeconds('01:02:03'), 3723);
  assert.equal(parsePsElapsedSeconds('2-01:00:05'), 2 * 86400 + 3605);
  assert.equal(parsePsElapsedSeconds('bad'), null);
});

test('parseMacAntigravityProcess finds main Electron process and ignores Helper sub-processes', () => {
  const psOutput = [
    '  101 00:04 /Applications/Antigravity.app/Contents/Frameworks/Antigravity Helper.app/Contents/MacOS/Antigravity Helper --type=renderer',
    '  100 00:05 /Applications/Antigravity.app/Contents/MacOS/Antigravity',
  ].join('\n');

  assert.deepEqual(parseMacAntigravityProcess(psOutput), {
    pid: 100,
    elapsedSec: 5,
    appPath: '/Applications/Antigravity.app',
    hasDebugPort: false,
  });

  const withFlag = '  200 00:06 /Applications/Antigravity.app/Contents/MacOS/Antigravity --remote-debugging-port=0';
  assert.equal(parseMacAntigravityProcess(withFlag)?.hasDebugPort, true);
});

test('parseWinAntigravityProcess finds main Windows process and ignores renderer/utility children', () => {
  const winJson = JSON.stringify([
    {
      ProcessId: 4002,
      ExecutablePath: 'C:\\Users\\alice\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
      CommandLine: '"Antigravity.exe" --type=renderer --lang=ko',
      ElapsedSec: 4,
    },
    {
      ProcessId: 4001,
      ExecutablePath: 'C:\\Users\\alice\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
      CommandLine: '"C:\\Users\\alice\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe"',
      ElapsedSec: 5,
    },
  ]);

  assert.deepEqual(parseWinAntigravityProcess(winJson), {
    pid: 4001,
    elapsedSec: 5,
    appPath: 'C:\\Users\\alice\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
    hasDebugPort: false,
  });

  const withFlag = JSON.stringify({
    ProcessId: 4010,
    ExecutablePath: 'C:\\Users\\alice\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
    CommandLine: '"Antigravity.exe" --remote-debugging-port=0',
    ElapsedSec: 3,
  });
  assert.equal(parseWinAntigravityProcess(withFlag)?.hasDebugPort, true);
});

test('shouldTriggerColdStartRelaunch enforces cold-start window, debug-flag check, and cooldown', () => {
  const coldNoFlag = { pid: 100, elapsedSec: 6, appPath: '/Applications/Antigravity.app', hasDebugPort: false };
  const now = 1_700_000_000_000;

  assert.deepEqual(
    shouldTriggerColdStartRelaunch({ enabled: true, processInfo: coldNoFlag, lastAttempt: null, nowMs: now }),
    { shouldRelaunch: true, reason: 'cold-start-missing-cdp' },
  );

  // Disabled
  assert.equal(
    shouldTriggerColdStartRelaunch({ enabled: false, processInfo: coldNoFlag, lastAttempt: null, nowMs: now }).reason,
    'disabled',
  );

  // Already launched with --remote-debugging-port
  assert.equal(
    shouldTriggerColdStartRelaunch({
      enabled: true,
      processInfo: { ...coldNoFlag, hasDebugPort: true },
      lastAttempt: null,
      nowMs: now,
    }).reason,
    'already-has-debug-port',
  );

  // Already running for >30s — never interrupt an active session
  assert.equal(
    shouldTriggerColdStartRelaunch({
      enabled: true,
      processInfo: { ...coldNoFlag, elapsedSec: 45 },
      lastAttempt: null,
      nowMs: now,
    }).reason,
    'not-cold-start',
  );

  // Cooldown guard prevents infinite relaunch loops
  assert.equal(
    shouldTriggerColdStartRelaunch({
      enabled: true,
      processInfo: coldNoFlag,
      lastAttempt: { timestamp: now - 5_000, pid: 99 },
      nowMs: now,
    }).reason,
    'cooldown',
  );

  // Same PID guard prevents retrying the exact same running process
  assert.equal(
    shouldTriggerColdStartRelaunch({
      enabled: true,
      processInfo: coldNoFlag,
      lastAttempt: { timestamp: now - 60_000, pid: 100 },
      nowMs: now,
    }).reason,
    'same-pid',
  );
});
