#!/usr/bin/env node
/**
 * Diagnostic helper for S02: verifies local CDP connectivity and inspects only
 * structural UI metadata (sidebar labels, composer toolbar, status banner tags,
 * and numeric context-usage keys) without reading or printing conversation text.
 */
import { CdpSession, discoverCdpTargets, readDiscoveredPorts } from '../src/cdp-client.mjs';
import { loadConfig } from '../src/config.mjs';

const SIDEBAR_LABELS = [
  'New Conversation',
  'Automations',
  'Customizations',
  'Projects',
  'Conversations',
  'Settings',
];

async function main() {
  const cfg = loadConfig();
  const discoveredFiles = readDiscoveredPorts();
  console.log('[inspect] DevToolsActivePort candidates found:', discoveredFiles.length);

  const found = await discoverCdpTargets({ host: cfg.cdp.host, port: cfg.cdp.port });
  if (!found) {
    console.log('[inspect] No active Antigravity CDP target found on loopback.');
    process.exitCode = 2;
    return;
  }

  console.log(`[inspect] Connected candidate port=${found.port} targets=${found.targets.length}`);
  const target = found.targets[0];
  console.log(`  * target id=${target.id} title=${JSON.stringify(target.title)}`);

  const session = new CdpSession(target.webSocketDebuggerUrl);
  await session.connect();

  try {
    await session.send('Runtime.enable');
    const summary = await session.evaluate(`(() => {
      const labels = ${JSON.stringify(SIDEBAR_LABELS)};
      const matchedSidebar = {};
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const el = node.parentElement;
        if (!el || el.closest('pre, code, textarea, input, [contenteditable="true"]')) continue;
        const text = (node.nodeValue || '').trim();
        if (labels.includes(text)) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.left < 340) {
            matchedSidebar[text] = {
              tag: el.tagName,
              className: String(el.className || '').slice(0, 120),
              x: Math.round(rect.x),
              y: Math.round(rect.y),
              w: Math.round(rect.width),
            };
          }
        }
      }

      // Inspect status/tool summary containers (structural metadata only, short English labels only)
      const statusSamples = [];
      const statusNodes = document.querySelectorAll('[aria-live], [role="status"], button, span, div');
      for (const el of statusNodes) {
        if (statusSamples.length >= 12) break;
        if (el.closest('pre, code, textarea, [contenteditable="true"]')) continue;
        if (el.children.length > 0) continue;
        const txt = (el.textContent || '').trim();
        if (!txt || txt.length > 80) continue;
        if (/^(Thought for|Worked for|Running|Reading|Editing|Writing|Inspecting|Checking|Analyzing|Thinking|Working|Ran \d|Read \d|Edited \d)/i.test(txt)) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          statusSamples.push({
            sample: txt.slice(0, 48),
            tag: el.tagName,
            className: String(el.className || '').slice(0, 100),
            parentTag: el.parentElement?.tagName || null,
            parentClass: String(el.parentElement?.className || '').slice(0, 100),
            x: Math.round(r.x),
            y: Math.round(r.y),
          });
        }
      }

      // Resource paths (pathnames only, no query/ids)
      const resourcePaths = [...new Set(
        performance
          .getEntriesByType('resource')
          .map((e) => {
            try {
              const u = new URL(e.name);
              if (u.origin !== location.origin) return null;
              return u.pathname;
            } catch {
              return null;
            }
          })
          .filter((p) => p && !/\.(js|css|svg|png|woff2?|ico)$/i.test(p))
      )].slice(0, 30);

      // Scan React fiber tree for numeric context/token fields only (never read string content)
      const rootEl = document.getElementById('root') || document.body.firstElementChild;
      const fiberKey = rootEl
        ? Object.keys(rootEl).find((k) => k.startsWith('__reactContainer') || k.startsWith('__reactFiber'))
        : null;
      const tokenHits = [];
      const hitSigs = new Set();
      if (fiberKey && rootEl[fiberKey]) {
        const visited = new Set();
        const stack = [rootEl[fiberKey]];
        let steps = 0;
        const TOKEN_KEY_RE = /(estimatedTokens|maxContext|contextWindow|contextLength|tokenCount|tokensUsed|usedTokens|maxTokens|promptToken|totalToken|inputToken|outputToken|usageMetadata|contextUsage)/i;
        while (stack.length > 0 && steps < 25000 && tokenHits.length < 25) {
          steps++;
          const cur = stack.pop();
          if (!cur || typeof cur !== 'object' || visited.has(cur)) continue;
          visited.add(cur);
          if (cur instanceof Node) continue;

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
            if (TOKEN_KEY_RE.test(k)) {
              if (typeof v === 'number' && Number.isFinite(v)) {
                const sig = k + ':' + v;
                if (!hitSigs.has(sig)) {
                  hitSigs.add(sig);
                  tokenHits.push({ key: k, value: v, siblingNumericKeys: keys.filter((sk) => typeof cur[sk] === 'number').slice(0, 10) });
                }
              } else if (v && typeof v === 'object' && !Array.isArray(v)) {
                const numFields = {};
                for (const sk of Object.keys(v).slice(0, 20)) {
                  if (typeof v[sk] === 'number') numFields[sk] = v[sk];
                }
                const sig = k + ':' + JSON.stringify(numFields);
                if (Object.keys(numFields).length > 0 && !hitSigs.has(sig)) {
                  hitSigs.add(sig);
                  tokenHits.push({ key: k, numFields });
                }
              }
            }
            if (v && typeof v === 'object' && !visited.has(v)) {
              stack.push(v);
            }
          }
        }
      }

      const input = document.querySelector('[aria-label="Message input"]');
      const placeholderMatches = [];
      const pw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let pn;
      while ((pn = pw.nextNode())) {
        const t = (pn.nodeValue || '').trim();
        if (t.includes('Ask anything')) {
          const el = pn.parentElement;
          placeholderMatches.push({
            text: t,
            tag: el?.tagName,
            className: String(el?.className || '').slice(0, 120),
            inContentEditable: Boolean(el?.closest('[contenteditable="true"]')),
          });
        }
      }
      const autoBtn = document.querySelector('button[aria-label^="Agent permissions preset:"]');
      const composerMeta = {
        placeholderMatches,
        inputAttrs: input ? Array.from(input.attributes).map((a) => [a.name, a.value]) : [],
        inputParentSiblingTexts: input?.parentElement
          ? Array.from(input.parentElement.children).map((ch) => ({
              tag: ch.tagName,
              className: String(ch.className || '').slice(0, 100),
              text: (ch.textContent || '').trim().slice(0, 60),
            }))
          : [],
        autoBtn: autoBtn
          ? {
              text: (autoBtn.textContent || '').trim(),
              ariaLabel: autoBtn.getAttribute('aria-label'),
              rect: {
                x: Math.round(autoBtn.getBoundingClientRect().x),
                y: Math.round(autoBtn.getBoundingClientRect().y),
                w: Math.round(autoBtn.getBoundingClientRect().width),
                h: Math.round(autoBtn.getBoundingClientRect().height),
              },
            }
          : null,
      };

      return {
        matchedSidebar,
        composerMeta,
        statusSamples,
        resourcePaths,
        tokenHits,
      };
    })()`);

    console.log('[inspect] Detailed structural summary:');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    session.close();
  }
}

main().catch((err) => {
  console.error('[inspect] Error:', err.message);
  process.exitCode = 1;
});
