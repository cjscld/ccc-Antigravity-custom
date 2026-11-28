import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getCandidateDevToolsPortFiles,
  isLoopbackHost,
  parseDevToolsActivePort,
  selectMainTargets,
} from '../src/cdp-client.mjs';

test('parseDevToolsActivePort parses standard Chromium port file', () => {
  assert.deepEqual(
    parseDevToolsActivePort('51234\n/devtools/browser/abc-123\n'),
    { port: 51234, wsPath: '/devtools/browser/abc-123' },
  );
  assert.deepEqual(parseDevToolsActivePort('9222'), { port: 9222, wsPath: null });
  assert.equal(parseDevToolsActivePort('not-a-port\n/devtools/browser/1'), null);
  assert.equal(parseDevToolsActivePort('70000'), null);
  assert.equal(parseDevToolsActivePort(''), null);
});

test('getCandidateDevToolsPortFiles covers macOS, Windows, and Linux', () => {
  const norm = (p) => p.replace(/\\/g, '/');
  const mac = getCandidateDevToolsPortFiles({ platform: 'darwin', homedir: '/Users/alice', env: {} });
  assert.ok(mac.some((p) => norm(p).includes('/Users/alice/Library/Application Support/Antigravity/DevToolsActivePort')));

  const win = getCandidateDevToolsPortFiles({
    platform: 'win32',
    homedir: 'C:\\Users\\alice',
    env: { APPDATA: 'C:\\Users\\alice\\AppData\\Roaming' },
  });
  assert.ok(win.some((p) => p.includes('Antigravity') && p.endsWith('DevToolsActivePort')));

  const linux = getCandidateDevToolsPortFiles({ platform: 'linux', homedir: '/home/alice', env: {} });
  assert.ok(linux.some((p) => norm(p).includes('/home/alice/.config/Antigravity/DevToolsActivePort')));
});

test('selectMainTargets filters out DevTools, splash data URLs, and non-page targets', () => {
  const targets = [
    { type: 'page', url: 'data:text/html;charset=utf-8,splash', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/page/0' },
    { type: 'page', url: 'https://127.0.0.1:54847/c/abc', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/page/1' },
    { type: 'page', url: 'devtools://devtools/bundled/inspector.html', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/page/2' },
    { type: 'background_page', url: 'chrome-extension://abc/bg.html', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/bg/1' },
    { type: 'service_worker', url: 'https://antigravity.local/sw.js', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/sw/1' },
  ];
  const selected = selectMainTargets(targets);
  assert.equal(selected.length, 1);
  assert.equal(selected[0].webSocketDebuggerUrl, 'ws://127.0.0.1:9222/page/1');
});

test('isLoopbackHost accepts only loopback addresses', () => {
  assert.equal(isLoopbackHost('127.0.0.1'), true);
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(isLoopbackHost('::1'), true);
  assert.equal(isLoopbackHost('0.0.0.0'), false);
  assert.equal(isLoopbackHost('192.168.0.10'), false);
});
