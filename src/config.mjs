import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const TRANSLATE_MODES = Object.freeze(['local', 'google', 'openai']);

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  features: Object.freeze({
    sidebarKo: true,
    contextGauge: true,
    statusTranslate: true,
  }),
  theme: Object.freeze({
    accentColor: '#0585FF',
  }),
  translate: Object.freeze({
    mode: 'local', // 'local' (default, offline) | 'google' (opt-in, keyless) | 'openai' (opt-in, API key)
    timeoutMs: 3500,
    minIntervalMs: 350,
    maxCacheEntries: 300,
    google: Object.freeze({
      endpoint: 'https://translate.googleapis.com/translate_a/single',
      targetLang: 'ko',
    }),
    openai: Object.freeze({
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: 'gemini-2.5-flash-lite',
      apiKey: '',
    }),
  }),
  cdp: Object.freeze({
    host: '127.0.0.1',
    port: null, // null -> discover via DevToolsActivePort or common local ports
    reconnectIntervalMs: 2500,
    autoRelaunch: true, // Cold-start (<30s) graceful relaunch with --remote-debugging-port=0
  }),
});

export function getDefaultDataDir(env = process.env, homedir = os.homedir()) {
  if (env.ANTIGRAVITY_CUSTOM_DATA_DIR) {
    return path.resolve(env.ANTIGRAVITY_CUSTOM_DATA_DIR);
  }
  return path.join(homedir, '.gemini', 'antigravity', 'sidecar_data', 'antigravity-custom');
}

export function getConfigPath(dataDir = getDefaultDataDir()) {
  return path.join(dataDir, 'config.json');
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function clampInt(value, fallback, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitizeHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeLoopbackHost(value, fallback = '127.0.0.1') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().toLowerCase();
  if (trimmed === '127.0.0.1' || trimmed === 'localhost' || trimmed === '::1') {
    return trimmed;
  }
  return fallback;
}

function sanitizeHttpUrl(value, fallback) {
  if (typeof value !== 'string') return fallback;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // ignore invalid URL
  }
  return fallback;
}

export function normalizeConfig(raw = {}) {
  const src = isPlainObject(raw) ? raw : {};
  const features = isPlainObject(src.features) ? src.features : {};
  const theme = isPlainObject(src.theme) ? src.theme : {};
  const translate = isPlainObject(src.translate) ? src.translate : {};
  const google = isPlainObject(translate.google) ? translate.google : {};
  const openai = isPlainObject(translate.openai) ? translate.openai : {};
  const cdp = isPlainObject(src.cdp) ? src.cdp : {};

  const mode = TRANSLATE_MODES.includes(translate.mode)
    ? translate.mode
    : DEFAULT_CONFIG.translate.mode;

  const portNum = cdp.port === null || cdp.port === undefined || cdp.port === ''
    ? null
    : clampInt(cdp.port, null, 1, 65535);

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_CONFIG.enabled,
    features: {
      sidebarKo: typeof features.sidebarKo === 'boolean'
        ? features.sidebarKo
        : DEFAULT_CONFIG.features.sidebarKo,
      contextGauge: typeof features.contextGauge === 'boolean'
        ? features.contextGauge
        : DEFAULT_CONFIG.features.contextGauge,
      statusTranslate: typeof features.statusTranslate === 'boolean'
        ? features.statusTranslate
        : DEFAULT_CONFIG.features.statusTranslate,
    },
    theme: {
      accentColor: sanitizeHexColor(theme.accentColor, DEFAULT_CONFIG.theme.accentColor),
    },
    translate: {
      mode,
      timeoutMs: clampInt(translate.timeoutMs, DEFAULT_CONFIG.translate.timeoutMs, 500, 15000),
      minIntervalMs: clampInt(translate.minIntervalMs, DEFAULT_CONFIG.translate.minIntervalMs, 50, 5000),
      maxCacheEntries: clampInt(translate.maxCacheEntries, DEFAULT_CONFIG.translate.maxCacheEntries, 20, 2000),
      google: {
        endpoint: sanitizeHttpUrl(google.endpoint, DEFAULT_CONFIG.translate.google.endpoint),
        targetLang: typeof google.targetLang === 'string' && /^[a-zA-Z-]{2,10}$/.test(google.targetLang.trim())
          ? google.targetLang.trim()
          : DEFAULT_CONFIG.translate.google.targetLang,
      },
      openai: {
        baseUrl: sanitizeHttpUrl(openai.baseUrl, DEFAULT_CONFIG.translate.openai.baseUrl),
        model: typeof openai.model === 'string' && openai.model.trim()
          ? openai.model.trim()
          : DEFAULT_CONFIG.translate.openai.model,
        apiKey: typeof openai.apiKey === 'string' ? openai.apiKey.trim() : '',
      },
    },
    cdp: {
      host: sanitizeLoopbackHost(cdp.host, DEFAULT_CONFIG.cdp.host),
      port: portNum,
      reconnectIntervalMs: clampInt(
        cdp.reconnectIntervalMs,
        DEFAULT_CONFIG.cdp.reconnectIntervalMs,
        500,
        30000,
      ),
      autoRelaunch: typeof cdp.autoRelaunch === 'boolean'
        ? cdp.autoRelaunch
        : DEFAULT_CONFIG.cdp.autoRelaunch,
    },
  };
}

export function loadConfig({ configPath = getConfigPath(), env = process.env } = {}) {
  let fileData = {};
  if (fs.existsSync(configPath)) {
    try {
      fileData = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch {
      fileData = {};
    }
  }

  const normalized = normalizeConfig(fileData);

  if (env.ANTIGRAVITY_CUSTOM_TRANSLATE_MODE && TRANSLATE_MODES.includes(env.ANTIGRAVITY_CUSTOM_TRANSLATE_MODE)) {
    normalized.translate.mode = env.ANTIGRAVITY_CUSTOM_TRANSLATE_MODE;
  }
  if (env.ANTIGRAVITY_CUSTOM_OPENAI_API_KEY && !normalized.translate.openai.apiKey) {
    normalized.translate.openai.apiKey = env.ANTIGRAVITY_CUSTOM_OPENAI_API_KEY.trim();
  }
  if (env.ANTIGRAVITY_CUSTOM_CDP_PORT) {
    const parsedPort = Number(env.ANTIGRAVITY_CUSTOM_CDP_PORT);
    if (Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535) {
      normalized.cdp.port = parsedPort;
    }
  }

  return normalized;
}

export function saveConfig(config, { configPath = getConfigPath() } = {}) {
  const normalized = normalizeConfig(config);
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(configPath, `${JSON.stringify(normalized, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  return normalized;
}

export function redactConfigForLog(config) {
  const normalized = normalizeConfig(config);
  return {
    ...normalized,
    translate: {
      ...normalized.translate,
      openai: {
        ...normalized.translate.openai,
        apiKey: normalized.translate.openai.apiKey ? '***redacted***' : '',
      },
    },
  };
}

export function isExternalTranslationEnabled(config) {
  const normalized = normalizeConfig(config);
  if (!normalized.enabled || !normalized.features.statusTranslate) return false;
  return normalized.translate.mode === 'google' || normalized.translate.mode === 'openai';
}
