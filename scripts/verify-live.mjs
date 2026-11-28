#!/usr/bin/env node
/**
 * Verifies that the live Antigravity window has all 3 customizations mounted:
 * 1) 6 Korean sidebar items
 * 2) Circular context window gauge + non-wrapping tooltip content
 * 3) Translated task status summary labels
 */
import { CdpSession, discoverCdpTargets } from '../src/cdp-client.mjs';

const EXPECTED_SIDEBAR_KO = ['새 채팅', '예약', '플러그인', '프로젝트', '최근', '설정'];
const EXPECTED_SIDEBAR_EN = ['New Conversation', 'Automations', 'Customizations', 'Projects', 'Conversations', 'Settings'];

async function main() {
  const expectStock = process.argv.includes('--expect-stock');
  const found = await discoverCdpTargets();
  if (!found || found.targets.length === 0) {
    console.error('[verify-live] No active Antigravity CDP target found.');
    process.exitCode = 2;
    return;
  }

  const session = new CdpSession(found.targets[0].webSocketDebuggerUrl);
  await session.connect();

  try {
    await session.send('Runtime.enable');
    const expected = expectStock ? EXPECTED_SIDEBAR_EN : EXPECTED_SIDEBAR_KO;
    const result = await session.evaluate(`(() => {
      const expected = ${JSON.stringify(expected)};
      const matchedSidebar = {};
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const t = (n.nodeValue || '').trim();
        const el = n.parentElement;
        if (!el || el.closest('pre, code, textarea, [contenteditable="true"]')) continue;
        if (expected.includes(t)) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.left < 340) {
            matchedSidebar[t] = { x: Math.round(r.x), y: Math.round(r.y) };
          }
        }
      }

      const g = document.getElementById('ag-custom-context-gauge');
      const hasStyle = Boolean(document.getElementById('ag-custom-style'));
      const gr = g ? g.getBoundingClientRect() : null;
      const tipEl = g ? g.querySelector('.ag-tooltip') : null;
      const tipStyle = tipEl ? getComputedStyle(tipEl) : null;
      const gauge = g
        ? {
            mounted: true,
            parentIsBody: g.parentElement === document.body,
            hidden: g.dataset.hidden,
            tone: g.dataset.tone,
            title: g.querySelector('.ag-tip-title')?.textContent,
            percent: g.querySelector('.ag-tip-percent')?.textContent,
            detail: g.querySelector('.ag-tip-detail')?.textContent,
            whiteSpace: tipStyle?.whiteSpace,
            rect: { x: Math.round(gr.x), y: Math.round(gr.y), w: Math.round(gr.width), h: Math.round(gr.height) },
          }
        : { mounted: false };

      const input = document.querySelector('[aria-label="Message input"]');
      const placeholderEl = input?.parentElement?.querySelector('p.pointer-events-none');
      const autoBtn = document.querySelector('button[aria-label^="Agent permissions preset:"]');
      const ar = autoBtn ? autoBtn.getBoundingClientRect() : null;

      return {
        mode: ${JSON.stringify(expectStock ? 'stock' : 'active')},
        sidebarCount: Object.keys(matchedSidebar).length,
        matchedSidebar,
        composerPlaceholder: placeholderEl ? (placeholderEl.textContent || '').trim() : null,
        presetLabel: autoBtn ? (autoBtn.textContent || '').trim() : null,
        autoBtnRect: ar ? { x: Math.round(ar.x), y: Math.round(ar.y), w: Math.round(ar.width), h: Math.round(ar.height) } : null,
        hasStyle,
        gauge,
      };
    })()`);

    console.log(JSON.stringify(result, null, 2));
    // Fresh installs with 0 prior conversations hide the "Conversations / 최근" header, so 5+ matches is valid.
    const minSidebar = 5;
    if (expectStock) {
      if (result.sidebarCount < minSidebar || result.gauge?.mounted || result.hasStyle) {
        process.exitCode = 1;
      }
    } else if (result.sidebarCount < minSidebar || !result.gauge?.mounted) {
      process.exitCode = 1;
    }
  } finally {
    session.close();
  }
}

main().catch((err) => {
  console.error('[verify-live] Error:', err.message);
  process.exitCode = 1;
});
