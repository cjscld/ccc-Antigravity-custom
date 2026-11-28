#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CdpSession, discoverCdpTargets } from './cdp-client.mjs';
import { getConfigPath, loadConfig, normalizeConfig, redactConfigForLog, saveConfig } from './config.mjs';
import { extractContextUsageFromPayload, formatContextStats } from './context-provider.mjs';
import { maybeAutoRelaunchCdp } from './relaunch.mjs';
import { StatusTranslator } from './translator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OVERLAY_PATH = path.join(__dirname, 'injected', 'overlay.js');

export class AntigravityCustomDaemon {
  constructor({ configPath = getConfigPath(), logger = console } = {}) {
    this.configPath = configPath;
    this.pidPath = path.join(path.dirname(configPath), 'daemon.pid');
    this.logger = logger;
    this.config = loadConfig({ configPath });
    this.translator = new StatusTranslator(this.config);
    this.sessions = new Map();
    this.lastContextKeyBySession = new WeakMap();
    this.stopped = false;
    this.pollTimer = null;
    this.contextTimer = null;
    this.relaunchTimer = null;
    this.configWatcher = null;
    this.checkedColdStartRelaunch = false;
  }

  #acquirePidFile() {
    const dir = path.dirname(this.pidPath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (fs.existsSync(this.pidPath)) {
      try {
        const existingPid = Number(fs.readFileSync(this.pidPath, 'utf8').trim());
        if (Number.isInteger(existingPid) && existingPid > 0 && existingPid !== process.pid) {
          process.kill(existingPid, 0);
          // Existing live daemon found — request graceful replacement so newest version wins
          try {
            process.kill(existingPid, 'SIGTERM');
          } catch {
            // ignore
          }
        }
      } catch {
        // Stale PID file
      }
    }
    fs.writeFileSync(this.pidPath, `${process.pid}\n`, { encoding: 'utf8', mode: 0o600 });
  }

  #releasePidFile() {
    try {
      if (fs.existsSync(this.pidPath)) {
        const current = Number(fs.readFileSync(this.pidPath, 'utf8').trim());
        if (current === process.pid) {
          fs.unlinkSync(this.pidPath);
        }
      }
    } catch {
      // ignore
    }
  }

  getOverlaySource() {
    return fs.readFileSync(OVERLAY_PATH, 'utf8');
  }

  getClientConfig() {
    return {
      enabled: this.config.enabled,
      features: this.config.features,
      theme: this.config.theme,
      cdp: {
        autoRelaunch: this.config.cdp.autoRelaunch,
      },
      translate: {
        mode: this.config.translate.mode,
        openai: {
          baseUrl: this.config.translate.openai.baseUrl,
          model: this.config.translate.openai.model,
          hasApiKey: Boolean(this.config.translate.openai.apiKey),
        },
      },
    };
  }

  applyConfigPatch(patch = {}) {
    const current = this.config;
    const nextOpenAi = { ...current.translate.openai };
    const patchOpenAi = patch?.translate?.openai;
    if (patchOpenAi && typeof patchOpenAi === 'object') {
      if (typeof patchOpenAi.baseUrl === 'string') nextOpenAi.baseUrl = patchOpenAi.baseUrl;
      if (typeof patchOpenAi.model === 'string') nextOpenAi.model = patchOpenAi.model;
      if (patchOpenAi.clearApiKey === true) {
        nextOpenAi.apiKey = '';
      } else if (typeof patchOpenAi.apiKey === 'string' && patchOpenAi.apiKey.trim()) {
        nextOpenAi.apiKey = patchOpenAi.apiKey.trim();
      }
    }

    const merged = normalizeConfig({
      ...current,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
      features: {
        ...current.features,
        ...(patch.features && typeof patch.features === 'object' ? patch.features : {}),
      },
      theme: {
        ...current.theme,
        ...(patch.theme && typeof patch.theme === 'object' ? patch.theme : {}),
      },
      cdp: {
        ...current.cdp,
        ...(patch.cdp && typeof patch.cdp === 'object' ? patch.cdp : {}),
      },
      translate: {
        ...current.translate,
        mode: typeof patch?.translate?.mode === 'string' ? patch.translate.mode : current.translate.mode,
        openai: nextOpenAi,
      },
    });

    this.config = saveConfig(merged, { configPath: this.configPath });
    this.translator.updateConfig(this.config);
    return this.getClientConfig();
  }

  async start() {
    this.stopped = false;
    this.#acquirePidFile();
    this.logger.log('[antigravity-custom] Starting daemon:', JSON.stringify(redactConfigForLog(this.config)));
    this.#watchConfig();
    await this.#scanAndAttach();
    this.pollTimer = setInterval(() => {
      if (!this.stopped) {
        this.#scanAndAttach().catch(() => {});
      }
    }, this.config.cdp.reconnectIntervalMs);

    this.contextTimer = setInterval(() => {
      if (!this.stopped) {
        this.#refreshAllContexts().catch(() => {});
      }
    }, 6000);

    // Wait briefly so normal DevToolsActivePort initialization can finish before checking cold-start relay
    this.relaunchTimer = setTimeout(() => {
      if (this.stopped || this.checkedColdStartRelaunch || this.sessions.size > 0) return;
      this.checkedColdStartRelaunch = true;
      maybeAutoRelaunchCdp({
        enabled: this.config.enabled && this.config.cdp.autoRelaunch,
        dataDir: path.dirname(this.configPath),
        logger: this.logger,
      });
    }, 2500);
  }

  #watchConfig() {
    const dir = path.dirname(this.configPath);
    try {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      this.configWatcher = fs.watch(dir, (_, filename) => {
        if (filename && filename !== path.basename(this.configPath)) return;
        this.reloadConfig().catch(() => {});
      });
    } catch {
      // Optional live reload
    }
  }

  async reloadConfig() {
    this.config = loadConfig({ configPath: this.configPath });
    this.translator.updateConfig(this.config);
    const clientCfg = JSON.stringify(this.getClientConfig());
    for (const session of this.sessions.values()) {
      await session
        .evaluate(`window.__antigravityCustom && window.__antigravityCustom.updateConfig(${clientCfg})`)
        .catch(() => {});
    }
  }

  async #scanAndAttach() {
    const discovered = await discoverCdpTargets({
      host: this.config.cdp.host,
      port: this.config.cdp.port,
    });
    if (!discovered) return;

    for (const target of discovered.targets) {
      if (this.sessions.has(target.id)) continue;
      await this.#attachTarget(target).catch(() => {});
    }
  }

  async #attachTarget(target) {
    const session = new CdpSession(target.webSocketDebuggerUrl);
    await session.connect();
    this.sessions.set(target.id, session);

    session.on('close', () => {
      this.sessions.delete(target.id);
    });

    await session.send('Runtime.enable');
    await session.send('Page.enable').catch(() => {});
    await session.send('Runtime.addBinding', { name: '__agCustomBridge' });

    session.on('Runtime.bindingCalled', async (params) => {
      if (params?.name !== '__agCustomBridge') return;
      let msg;
      try {
        msg = JSON.parse(params.payload);
      } catch {
        return;
      }
      if (msg?.type === 'translate' && typeof msg.text === 'string' && typeof msg.id === 'string') {
        const result = await this.translator.translate(msg.text);
        await session
          .evaluate(
            `window.__antigravityCustom && window.__antigravityCustom.resolveTranslation(${JSON.stringify(msg.id)}, ${JSON.stringify(result.text)})`,
          )
          .catch(() => {});
        return;
      }

      if (msg?.type === 'updateConfig' && msg.patch && typeof msg.patch === 'object') {
        const clientCfg = this.applyConfigPatch(msg.patch);
        const serialized = JSON.stringify(clientCfg);
        for (const s of this.sessions.values()) {
          await s
            .evaluate(`window.__antigravityCustom && window.__antigravityCustom.updateConfig(${serialized})`)
            .catch(() => {});
        }
        if (typeof msg.id === 'string') {
          await session
            .evaluate(
              `window.__antigravityCustom && window.__antigravityCustom.resolveConfigSaved(${JSON.stringify(msg.id)}, ${serialized})`,
            )
            .catch(() => {});
        }
      }
    });

    session.on('Page.frameNavigated', () => {
      this.#injectIntoSession(session).catch(() => {});
    });

    await this.#injectIntoSession(session);
    this.logger.log(`[antigravity-custom] Attached to target ${target.id} (${target.title || 'Antigravity'})`);
  }

  async #injectIntoSession(session) {
    const clientCfg = JSON.stringify(this.getClientConfig());
    const script = `window.__AG_CUSTOM_INIT_CONFIG__ = ${clientCfg};\n${this.getOverlaySource()}`;
    await session.evaluate(script, { awaitPromise: false, returnByValue: false });
    await this.#refreshContext(session);
  }

  async #refreshAllContexts() {
    for (const session of this.sessions.values()) {
      await this.#refreshContext(session).catch(() => {});
    }
  }

  async #refreshContext(session) {
    if (!this.config.enabled || !this.config.features.contextGauge) return;

    const raw = await session
      .evaluate(`(() => {
        if (window.__AG_CUSTOM_CONTEXT_OVERRIDE__) return window.__AG_CUSTOM_CONTEXT_OVERRIDE__;
        const el = document.querySelector('[data-context-used][data-context-max]');
        if (el) {
          return {
            usedTokens: Number(el.getAttribute('data-context-used')),
            maxTokens: Number(el.getAttribute('data-context-max')),
          };
        }

        // Read live contextWindowUsage from Antigravity's React tree (numbers only, no text read)
        const rootEl = document.getElementById('root') || document.body?.firstElementChild;
        if (!rootEl) return null;
        const fiberKey = Object.keys(rootEl).find(
          (k) => k.startsWith('__reactContainer') || k.startsWith('__reactFiber'),
        );
        if (!fiberKey || !rootEl[fiberKey]) return null;

        const visited = new Set();
        const stack = [rootEl[fiberKey]];
        let steps = 0;
        let best = null;

        while (stack.length > 0 && steps < 25000) {
          steps++;
          const cur = stack.pop();
          if (!cur || typeof cur !== 'object' || visited.has(cur)) continue;
          visited.add(cur);
          if (cur instanceof Node) continue;

          if (
            typeof cur.estimatedTokensUsed === 'number' &&
            typeof cur.maxContextTokens === 'number' &&
            cur.maxContextTokens > 0
          ) {
            const stepScore = typeof cur.lastStepIndex === 'number' ? cur.lastStepIndex : 0;
            if (!best || stepScore >= best.stepScore) {
              best = {
                estimatedTokensUsed: cur.estimatedTokensUsed,
                maxContextTokens: cur.maxContextTokens,
                stepScore,
              };
            }
          }

          if (Array.isArray(cur)) {
            for (let i = 0; i < Math.min(cur.length, 30); i++) {
              if (cur[i] && typeof cur[i] === 'object') stack.push(cur[i]);
            }
            continue;
          }

          let keys;
          try {
            keys = Object.keys(cur);
          } catch {
            continue;
          }
          for (const k of keys) {
            if (k === 'return' || k === '_owner' || k === 'window' || k === 'document') continue;
            let v;
            try {
              v = cur[k];
            } catch {
              continue;
            }
            if (v && typeof v === 'object' && !visited.has(v)) {
              stack.push(v);
            }
          }
        }

        return best;
      })()`)
      .catch(() => null);

    const extracted = extractContextUsageFromPayload(raw);
    const stats = formatContextStats(extracted);
    const nextKey = `${stats.available}|${stats.usedTokens}|${stats.maxTokens}`;
    if (this.lastContextKeyBySession.get(session) === nextKey) {
      return;
    }
    this.lastContextKeyBySession.set(session, nextKey);
    await session
      .evaluate(`window.__antigravityCustom && window.__antigravityCustom.updateContext(${JSON.stringify(stats)})`)
      .catch(() => {});
  }

  async stop() {
    this.stopped = true;
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.contextTimer) clearInterval(this.contextTimer);
    if (this.relaunchTimer) clearTimeout(this.relaunchTimer);
    if (this.configWatcher) this.configWatcher.close();

    for (const session of this.sessions.values()) {
      await session
        .evaluate('window.__antigravityCustom && window.__antigravityCustom.unmount()')
        .catch(() => {});
      session.close();
    }
    this.sessions.clear();
    this.#releasePidFile();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const daemon = new AntigravityCustomDaemon();
  const shutdown = async () => {
    await daemon.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  daemon.start().catch((err) => {
    console.error('[antigravity-custom] Fatal error:', err.message);
    process.exit(1);
  });
}
