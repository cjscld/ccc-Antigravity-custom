import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  DEFAULT_CONFIG,
  isExternalTranslationEnabled,
  loadConfig,
  normalizeConfig,
  redactConfigForLog,
  saveConfig,
} from '../src/config.mjs';

test('default config keeps external translation disabled (local mode) and binds loopback only', () => {
  const cfg = normalizeConfig();
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.translate.mode, 'local');
  assert.equal(isExternalTranslationEnabled(cfg), false);
  assert.equal(cfg.cdp.host, '127.0.0.1');
  assert.equal(cfg.theme.accentColor, '#0585FF');
  assert.deepEqual(cfg.features, {
    sidebarKo: true,
    contextGauge: true,
    statusTranslate: true,
  });
});

test('normalizeConfig rejects non-loopback CDP host and unknown translate mode', () => {
  const cfg = normalizeConfig({
    cdp: { host: '0.0.0.0', port: 99999 },
    translate: { mode: 'unknown-provider', timeoutMs: 10 },
    theme: { accentColor: 'red' },
  });

  assert.equal(cfg.cdp.host, '127.0.0.1');
  assert.equal(cfg.cdp.port, 65535);
  assert.equal(cfg.translate.mode, 'local');
  assert.equal(cfg.translate.timeoutMs, 500);
  assert.equal(cfg.theme.accentColor, DEFAULT_CONFIG.theme.accentColor);
});

test('opt-in external translation modes activate only when explicitly enabled', () => {
  assert.equal(isExternalTranslationEnabled({ translate: { mode: 'google' } }), true);
  assert.equal(isExternalTranslationEnabled({ translate: { mode: 'openai' } }), true);
  assert.equal(
    isExternalTranslationEnabled({ features: { statusTranslate: false }, translate: { mode: 'google' } }),
    false,
  );
  assert.equal(
    isExternalTranslationEnabled({ enabled: false, translate: { mode: 'openai' } }),
    false,
  );
});

test('saveConfig writes 0600 permissions and redactConfigForLog masks apiKey', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-custom-test-'));
  const configPath = path.join(tmpDir, 'config.json');

  try {
    saveConfig({
      translate: {
        mode: 'openai',
        openai: {
          apiKey: 'sk-test-secret-value',
          model: 'gemini-2.5-flash-lite',
        },
      },
    }, { configPath });

    const loaded = loadConfig({ configPath, env: {} });
    assert.equal(loaded.translate.mode, 'openai');
    assert.equal(loaded.translate.openai.apiKey, 'sk-test-secret-value');

    if (process.platform !== 'win32') {
      const mode = fs.statSync(configPath).mode & 0o777;
      assert.equal(mode, 0o600);
    }

    const redacted = redactConfigForLog(loaded);
    assert.equal(redacted.translate.openai.apiKey, '***redacted***');
    assert.doesNotMatch(JSON.stringify(redacted), /sk-test-secret-value/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('plugin manifests are valid JSON with required fields', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const pluginJson = JSON.parse(fs.readFileSync(path.join(root, 'plugin.json'), 'utf8'));
  const sidecarJson = JSON.parse(
    fs.readFileSync(path.join(root, 'sidecars', 'daemon', 'sidecar.json'), 'utf8'),
  );
  const pkgJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

  assert.equal(pluginJson.name, 'antigravity-custom');
  assert.equal(sidecarJson.name, 'daemon');
  assert.ok(Array.isArray(sidecarJson.args) && sidecarJson.args.length > 0);
  assert.equal(pkgJson.type, 'module');
});
