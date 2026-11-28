#!/usr/bin/env node
import { CdpSession, discoverCdpTargets } from './cdp-client.mjs';
import {
  TRANSLATE_MODES,
  getConfigPath,
  loadConfig,
  redactConfigForLog,
  saveConfig,
} from './config.mjs';

function printHelp() {
  console.log(`antigravity-custom CLI

Usage:
  node src/cli.mjs status
  node src/cli.mjs mode <local|google|openai>
  node src/cli.mjs toggle <sidebarKo|contextGauge|statusTranslate> <on|off>
  node src/cli.mjs openai --key <KEY> [--url <BASE_URL>] [--model <MODEL>]
  node src/cli.mjs unmount
  node src/cli.mjs reset
`);
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  const configPath = getConfigPath();

  if (!cmd || cmd === '-h' || cmd === '--help') {
    printHelp();
    return;
  }

  if (cmd === 'status') {
    const cfg = loadConfig({ configPath });
    const discovered = await discoverCdpTargets({ host: cfg.cdp.host, port: cfg.cdp.port }).catch(() => null);
    console.log('Config path:', configPath);
    console.log('Config:', JSON.stringify(redactConfigForLog(cfg), null, 2));
    console.log(
      'CDP status:',
      discovered ? `connected candidate on ${discovered.host}:${discovered.port} (${discovered.targets.length} targets)` : 'not connected (launch app with --remote-debugging-port=0)',
    );
    return;
  }

  if (cmd === 'mode') {
    const nextMode = rest[0];
    if (!TRANSLATE_MODES.includes(nextMode)) {
      console.error(`Invalid mode: ${nextMode}. Choose one of: ${TRANSLATE_MODES.join(', ')}`);
      process.exitCode = 1;
      return;
    }
    const cfg = loadConfig({ configPath });
    cfg.translate.mode = nextMode;
    saveConfig(cfg, { configPath });
    console.log(`Translate mode updated to "${nextMode}".`);
    return;
  }

  if (cmd === 'toggle') {
    const [feature, state] = rest;
    const allowed = ['sidebarKo', 'contextGauge', 'statusTranslate'];
    if (!allowed.includes(feature) || (state !== 'on' && state !== 'off')) {
      console.error(`Usage: toggle <${allowed.join('|')}> <on|off>`);
      process.exitCode = 1;
      return;
    }
    const cfg = loadConfig({ configPath });
    cfg.features[feature] = state === 'on';
    saveConfig(cfg, { configPath });
    console.log(`Feature "${feature}" set to ${state}.`);
    return;
  }

  if (cmd === 'openai') {
    const cfg = loadConfig({ configPath });
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === '--key' && rest[i + 1]) cfg.translate.openai.apiKey = rest[++i];
      else if (rest[i] === '--url' && rest[i + 1]) cfg.translate.openai.baseUrl = rest[++i];
      else if (rest[i] === '--model' && rest[i + 1]) cfg.translate.openai.model = rest[++i];
    }
    cfg.translate.mode = 'openai';
    saveConfig(cfg, { configPath });
    console.log('OpenAI-compatible translation settings saved (0600) and mode switched to "openai".');
    return;
  }

  if (cmd === 'unmount') {
    const cfg = loadConfig({ configPath });
    const discovered = await discoverCdpTargets({ host: cfg.cdp.host, port: cfg.cdp.port }).catch(() => null);
    if (!discovered) {
      console.log('No active Antigravity CDP target found; nothing to unmount.');
      return;
    }
    let unmounted = 0;
    for (const target of discovered.targets) {
      const session = new CdpSession(target.webSocketDebuggerUrl);
      try {
        await session.connect();
        await session.send('Runtime.enable');
        await session.evaluate('window.__antigravityCustom && window.__antigravityCustom.unmount()');
        unmounted += 1;
      } catch {
        // ignore unreachable targets
      } finally {
        session.close();
      }
    }
    console.log(`Unmounted overlay from ${unmounted} Antigravity window(s).`);
    return;
  }

  if (cmd === 'reset') {
    saveConfig({}, { configPath });
    console.log('Configuration reset to defaults (local mode).');
    return;
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exitCode = 1;
}

main(process.argv.slice(2)).catch((err) => {
  console.error('[cli] Error:', err.message);
  process.exitCode = 1;
});
