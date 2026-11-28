/* Browser-side injected overlay for Antigravity Custom (clean-room, zero deps). */
(function initAntigravityCustom(globalScope) {
  const INSTANCE_KEY = '__antigravityCustom';

  if (globalScope[INSTANCE_KEY] && typeof globalScope[INSTANCE_KEY].unmount === 'function') {
    try {
      globalScope[INSTANCE_KEY].unmount();
    } catch {
      // ignore previous cleanup errors
    }
  }

  const SIDEBAR_MAP = Object.freeze({
    'New Conversation': '새 채팅',
    Automations: '예약',
    Customizations: '플러그인',
    Projects: '프로젝트',
    Conversations: '최근',
    Settings: '설정',
  });

  const COMPOSER_PLACEHOLDER_MAP = Object.freeze({
    'Ask anything, @ to mention, / for actions': 'Gemini와 함께 작업하세요',
  });

  const LOCAL_STATUS_EXACT = Object.freeze({
    Thinking: '생각하는 중',
    'Thinking...': '생각하는 중...',
    Working: '작업 중',
    'Working...': '작업 중...',
    Planning: '계획 세우는 중',
    'Planning...': '계획 세우는 중...',
    Analyzing: '분석 중',
    'Analyzing...': '분석 중...',
    Searching: '검색 중',
    'Searching...': '검색 중...',
    Loading: '불러오는 중',
    'Loading...': '불러오는 중...',
    Preparing: '준비 중',
    'Preparing...': '준비 중...',
    Finishing: '마무리 중',
    'Finishing...': '마무리 중...',
    Generating: '생성 중',
    'Generating...': '생성 중...',
    'Waiting for approval': '승인 대기 중',
    'Running command': '명령 실행 중',
    'Reading file': '파일 읽는 중',
    'Editing file': '파일 수정 중',
    'Writing file': '파일 작성 중',
    'Searching codebase': '코드베이스 검색 중',
    'Searching the web': '웹 검색 중',
    'Running tests': '테스트 실행 중',
    Done: '완료',
    Completed: '완료됨',
    Created: '생성됨',
    Edited: '수정됨',
    Wrote: '작성됨',
    Read: '읽음',
    Ran: '실행됨',
    Running: '실행 중',
    Reading: '읽는 중',
    Editing: '수정 중',
    Writing: '작성 중',
    Deleted: '삭제됨',
    Removed: '삭제됨',
    Searched: '검색함',
    Analyzed: '분석함',
    Checked: '확인함',
    Inspected: '살펴봄',
    Updated: '업데이트함',
    Installed: '설치함',
    Built: '빌드함',
    Tested: '테스트함',
    Verified: '검증함',
    Reviewed: '검토함',
    Fetched: '가져옴',
    Cloned: '복제함',
    Listed: '목록 확인함',
    Compared: '비교함',
    Opened: '열음',
    Saved: '저장함',
    Moved: '이동함',
    Copied: '복사함',
    Renamed: '이름 변경함',
    Executed: '실행됨',
    Viewed: '조회함',
    Found: '찾음',
    Explored: '탐색함',
    Thought: '생각함',
    'Killed task': '작업 종료됨',
    'Explored, ran commands, edited files': '탐색·명령 실행·파일 수정함',
  });

  const LOCAL_DURATION_PATTERNS = [
    [/^Thinking for\s+(\d+)\s*m\s+(\d+)\s*s$/i, (m) => `생각 중 ${m[1]}분 ${m[2]}초`],
    [/^Thinking for\s+(\d+)\s*m(?:in(?:utes?)?)?$/i, (m) => `생각 중 ${m[1]}분`],
    [/^Thinking for\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i, (m) => `생각 중 ${m[1]}초`],
    [/^Working for\s+(\d+)\s*m\s+(\d+)\s*s$/i, (m) => `작업 중 ${m[1]}분 ${m[2]}초`],
    [/^Working for\s+(\d+)\s*m(?:in(?:utes?)?)?$/i, (m) => `작업 중 ${m[1]}분`],
    [/^Working for\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i, (m) => `작업 중 ${m[1]}초`],
    [/^Thought for\s+(\d+)\s*m\s+(\d+)\s*s$/i, (m) => `${m[1]}분 ${m[2]}초 동안 생각함`],
    [/^Thought for\s+(\d+)\s*m(?:in(?:utes?)?)?$/i, (m) => `${m[1]}분 동안 생각함`],
    [/^Thought for\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i, (m) => `${m[1]}초 동안 생각함`],
    [/^Worked for\s+(\d+)\s*h\s+(\d+)\s*m$/i, (m) => `${m[1]}시간 ${m[2]}분 동안 작업함`],
    [/^Worked for\s+(\d+)\s*m\s+(\d+)\s*s$/i, (m) => `${m[1]}분 ${m[2]}초 동안 작업함`],
    [/^Worked for\s+(\d+)\s*m(?:in(?:utes?)?)?$/i, (m) => `${m[1]}분 동안 작업함`],
    [/^Worked for\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i, (m) => `${m[1]}초 동안 작업함`],
    [/^Read\s+(\d+)\s+files?$/i, (m) => `파일 ${m[1]}개 읽음`],
    [/^Edited\s+(\d+)\s+files?$/i, (m) => `파일 ${m[1]}개 수정함`],
    [/^Ran\s+(\d+)\s+commands?$/i, (m) => `명령 ${m[1]}개 실행함`],
    [/^(\d+)\s*h\s+(\d+)\s*m$/i, (m) => `${m[1]}시간 ${m[2]}분`],
    [/^(\d+)\s*m\s+(\d+)\s*s$/i, (m) => `${m[1]}분 ${m[2]}초`],
    [/^(\d+)\s*m$/i, (m) => `${m[1]}분`],
    [/^(\d+(?:\.\d+)?)\s*s$/i, (m) => `${m[1]}초`],
  ];

  const LOCAL_VERB_PATTERNS = [
    [/^Reading\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 읽는 중${m[2] || ''}`],
    [/^Editing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 수정 중${m[2] || ''}`],
    [/^Writing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 작성 중${m[2] || ''}`],
    [/^Creating\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 생성 중${m[2] || ''}`],
    [/^(?:Deleting|Removing)\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 삭제 중${m[2] || ''}`],
    [/^Running\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 실행 중${m[2] || ''}`],
    [/^Searching(?:\s+for)?\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 검색 중${m[2] || ''}`],
    [/^Checking\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 확인 중${m[2] || ''}`],
    [/^Inspecting\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 살펴보는 중${m[2] || ''}`],
    [/^Analyzing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 분석 중${m[2] || ''}`],
    [/^Updating\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 업데이트 중${m[2] || ''}`],
    [/^Installing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 설치 중${m[2] || ''}`],
    [/^Building\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 빌드 중${m[2] || ''}`],
    [/^Testing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 테스트 중${m[2] || ''}`],
    [/^Verifying\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 검증 중${m[2] || ''}`],
    [/^Reviewing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 검토 중${m[2] || ''}`],
    [/^Fetching\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 가져오는 중${m[2] || ''}`],
    [/^Starting\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 시작 중${m[2] || ''}`],
    [/^Stopping\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 중지 중${m[2] || ''}`],
    [/^Preparing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 준비 중${m[2] || ''}`],
    [/^Loading\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 불러오는 중${m[2] || ''}`],
    [/^Generating\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 생성 중${m[2] || ''}`],
    [/^Applying\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 적용 중${m[2] || ''}`],
    [/^Adding\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 추가 중${m[2] || ''}`],
    [/^Configuring\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 구성 중${m[2] || ''}`],
  ];

  const STYLE_ID = 'ag-custom-style';
  const GAUGE_ID = 'ag-custom-context-gauge';
  const SETTINGS_TAB_ID = 'ag-custom-settings-tab';
  const SETTINGS_PANEL_ID = 'ag-custom-settings-panel';
  const RING_RADIUS = 7.4;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  function translateLocalStatus(text, { exactOnly = false } = {}) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return null;
    if (Object.prototype.hasOwnProperty.call(LOCAL_STATUS_EXACT, trimmed)) {
      return LOCAL_STATUS_EXACT[trimmed];
    }
    for (const [re, fmt] of LOCAL_DURATION_PATTERNS) {
      const m = trimmed.match(re);
      if (m) return fmt(m);
    }
    if (exactOnly) return null;
    for (const [re, fmt] of LOCAL_VERB_PATTERNS) {
      const m = trimmed.match(re);
      if (m) return fmt(m);
    }
    return null;
  }

  const FILENAME_OR_PATH_RE = /^[\w@.~/-]+\.[a-zA-Z0-9]{1,10}(?::\d+(?:-\d+)?)?$/;
  const BARE_PATH_RE = /^[/.~][\w./-]+$/;

  function isFilenameLike(text) {
    if (!text || /\s/.test(text)) return false;
    return FILENAME_OR_PATH_RE.test(text) || BARE_PATH_RE.test(text);
  }

  function isProtectedElement(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest(`#${GAUGE_ID}, #${SETTINGS_TAB_ID}, #${SETTINGS_PANEL_ID}`)) return true;
    return Boolean(
      el.closest('pre, code, textarea, input, select, [contenteditable="true"], .monaco-editor, .xterm, .context-scope-mention'),
    );
  }

  function isSidebarElement(el) {
    if (!el || isProtectedElement(el)) return false;
    if (el.closest('aside, nav, [role="navigation"]')) return true;
    if (typeof el.getBoundingClientRect === 'function') {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.left >= 0 && rect.right <= 340;
    }
    return false;
  }

  function isComposerPlaceholderElement(el) {
    if (!el || isProtectedElement(el)) return false;
    if (el.tagName !== 'P' && !el.classList?.contains('pointer-events-none')) return false;
    const parent = el.parentElement;
    if (!parent) return false;
    return Boolean(parent.querySelector('[aria-label="Message input"], [data-lexical-editor="true"]'));
  }

  function isLikelyStatusElement(el) {
    if (!el || isProtectedElement(el)) return false;
    if (isSidebarElement(el)) return false;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'SVG' || tag === 'PATH') return false;

    if (
      el.classList?.contains('shimmer-text-content') ||
      el.closest('.shimmer-text-mask, .shimmer-text-content')
    ) {
      return true;
    }

    // Do not translate filenames or diff badges inside tool log rows
    if (el.closest('.context-scope-mention, .select-text, .text-green-500, .text-red-500')) {
      return false;
    }

    if (el.closest('button.tabular-nums') && el.classList?.contains('text-muted-foreground')) {
      return true;
    }

    // Tool execution rows ("Created", "Edited", "Ran", "Running" + task summary span)
    if (
      el.classList?.contains('text-muted-foreground') &&
      el.closest('div.whitespace-nowrap.overflow-hidden')
    ) {
      return true;
    }

    const statusContainer = el.closest(
      '[aria-live], [role="status"], [data-testid*="status"], [data-testid*="tool"], [data-testid*="step"], [data-testid*="thought"], [class*="status"], [class*="spinner"], [class*="progress"], [class*="thinking"], [class*="tool-call"], [class*="toolCall"], [class*="summary"]',
    );
    if (statusContainer) return true;

    const parent = el.parentElement;
    if (parent && parent.querySelector('svg[class*="spin"], svg[class*="animate"], [class*="spinner"]')) {
      return true;
    }
    return false;
  }

  function createController(initialConfig = {}) {
    let config = {
      enabled: true,
      features: {
        sidebarKo: true,
        contextGauge: true,
        statusTranslate: true,
      },
      theme: {
        accentColor: '#0585FF',
      },
      translate: {
        mode: 'local',
      },
      ...initialConfig,
    };

    const originalTexts = new WeakMap();
    const trackedNodes = new Set();
    const pendingExternal = new WeakSet();
    const externalCache = new Map();
    const pendingCallbacks = new Map();

    let observer = null;
    let resizeObserver = null;
    let observedAnchor = null;
    let positionSyncTimer = null;
    let lastPosKey = '';
    let lastCssText = '';
    let lastGaugeRenderKey = '';
    let scanTimer = null;
    let gaugeEl = null;
    let settingsTabActive = false;
    let savedToastTimer = null;
    const configCallbacks = new Map();
    let lastContextStats = {
      available: false,
      ratio: 0,
      percent: 0,
      tone: 'idle',
      tooltipTitle: '컨텍스트 길이:',
      tooltipPercent: '측정 대기 중',
      tooltipDetail: '토큰 사용량 확인 중',
    };

    function applyTextReplacement(textNode, nextValue) {
      if (!originalTexts.has(textNode)) {
        originalTexts.set(textNode, textNode.nodeValue);
        trackedNodes.add(textNode);
      }
      if (textNode.nodeValue !== nextValue) {
        textNode.nodeValue = nextValue;
      }
    }

    function restoreAllTextNodes() {
      for (const node of trackedNodes) {
        if (originalTexts.has(node)) {
          const orig = originalTexts.get(node);
          if (node.nodeValue !== orig) {
            node.nodeValue = orig;
          }
          originalTexts.delete(node);
        }
      }
      trackedNodes.clear();
    }

    function ensureStyle() {
      if (typeof document === 'undefined') return;
      const accent = config.theme?.accentColor || '#0585FF';
      const cssText = `
        #${GAUGE_ID} {
          position: fixed;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 26px;
          height: 26px;
          border-radius: 999px;
          cursor: default;
          user-select: none;
          z-index: 9990;
          color: currentColor;
          --ag-accent: ${accent};
        }
        #${GAUGE_ID}[data-hidden="true"] {
          display: none;
        }
        #${GAUGE_ID} svg {
          width: 16px;
          height: 16px;
          display: block;
          transform: rotate(-90deg);
        }
        #${GAUGE_ID} .ag-ring-track {
          fill: none;
          stroke: rgba(128, 128, 136, 0.24);
          stroke-width: 2.35;
        }
        #${GAUGE_ID} .ag-ring-progress {
          fill: none;
          stroke: rgba(96, 96, 106, 0.88);
          stroke-width: 2.35;
          stroke-linecap: round;
          transition: stroke-dashoffset 220ms ease, stroke 180ms ease;
        }
        .theme-dark #${GAUGE_ID} .ag-ring-progress {
          stroke: rgba(212, 212, 220, 0.85);
        }
        #${GAUGE_ID}:hover .ag-ring-progress {
          stroke: var(--ag-accent);
        }
        #${GAUGE_ID}[data-tone="warning"] .ag-ring-progress {
          stroke: #F59E0B;
        }
        #${GAUGE_ID}[data-tone="critical"] .ag-ring-progress {
          stroke: #EF4444;
        }
        #${GAUGE_ID}[data-tone="idle"] .ag-ring-progress {
          stroke: rgba(128, 128, 136, 0.45);
        }
        #${GAUGE_ID} .ag-tooltip {
          position: absolute;
          bottom: calc(100% + 9px);
          left: 50%;
          padding: 8px 13px;
          border-radius: 10px;
          background: #141416;
          color: #F4F4F5;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
          border: 1px solid rgba(255, 255, 255, 0.08);
          font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Segoe UI", sans-serif;
          text-align: center;
          line-height: 1.48;
          white-space: nowrap;
          word-break: keep-all;
          pointer-events: none;
          opacity: 0;
          transform: translate(-50%, 3px);
          transition: opacity 140ms ease, transform 140ms ease;
          z-index: 99999;
        }
        #${GAUGE_ID}:hover .ag-tooltip,
        #${GAUGE_ID}:focus-visible .ag-tooltip {
          opacity: 1;
          transform: translate(-50%, 0);
        }
        #${GAUGE_ID} .ag-tip-title {
          font-size: 11px;
          color: rgba(244, 244, 245, 0.68);
          white-space: nowrap;
        }
        #${GAUGE_ID} .ag-tip-percent {
          font-size: 12.5px;
          font-weight: 600;
          color: #FFFFFF;
          white-space: nowrap;
        }
        #${GAUGE_ID} .ag-tip-detail {
          font-size: 11.5px;
          color: rgba(244, 244, 245, 0.9);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        #${SETTINGS_PANEL_ID} {
          position: absolute;
          inset: 0;
          z-index: 15;
          overflow-y: auto;
          padding: 36px 40px 48px;
          font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Segoe UI", sans-serif;
          --ag-accent: ${accent};
        }
        #${SETTINGS_PANEL_ID} .ag-sp-inner {
          max-width: 620px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-header {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-title {
          margin: 0;
          font-size: 22px;
          font-weight: 600;
          letter-spacing: -0.02em;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-sub {
          margin: 4px 0 0;
          font-size: 13px;
          opacity: 0.68;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-toast {
          font-size: 12px;
          font-weight: 500;
          color: var(--ag-accent);
          opacity: 0;
          transition: opacity 160ms ease;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-toast[data-visible="true"] {
          opacity: 1;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-card {
          border: 1px solid rgba(128, 128, 136, 0.22);
          border-radius: 12px;
          padding: 16px 18px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-card-title {
          margin: 0;
          font-size: 13px;
          font-weight: 600;
          opacity: 0.72;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-row-label {
          font-size: 14px;
          font-weight: 500;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-row-desc {
          font-size: 12px;
          opacity: 0.65;
          margin-top: 2px;
        }
        #${SETTINGS_PANEL_ID} .ag-switch {
          position: relative;
          width: 38px;
          height: 22px;
          border-radius: 999px;
          border: none;
          padding: 0;
          cursor: pointer;
          flex-shrink: 0;
          background: rgba(128, 128, 136, 0.34);
          transition: background 160ms ease;
        }
        #${SETTINGS_PANEL_ID} .ag-switch[aria-checked="true"] {
          background: var(--ag-accent);
        }
        #${SETTINGS_PANEL_ID} .ag-switch::after {
          content: "";
          position: absolute;
          top: 3px;
          left: 3px;
          width: 16px;
          height: 16px;
          border-radius: 999px;
          background: #FFFFFF;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
          transition: transform 160ms ease;
        }
        #${SETTINGS_PANEL_ID} .ag-switch[aria-checked="true"]::after {
          transform: translateX(16px);
        }
        #${SETTINGS_PANEL_ID} .ag-modes {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        #${SETTINGS_PANEL_ID} .ag-mode-btn {
          text-align: left;
          padding: 10px 12px;
          border-radius: 10px;
          border: 1px solid rgba(128, 128, 136, 0.24);
          background: transparent;
          color: inherit;
          cursor: pointer;
          transition: border-color 140ms ease, background 140ms ease;
        }
        #${SETTINGS_PANEL_ID} .ag-mode-btn:hover {
          border-color: rgba(128, 128, 136, 0.48);
        }
        #${SETTINGS_PANEL_ID} .ag-mode-btn[data-active="true"] {
          border-color: var(--ag-accent);
          background: rgba(5, 133, 255, 0.08);
        }
        #${SETTINGS_PANEL_ID} .ag-mode-name {
          font-size: 13px;
          font-weight: 600;
        }
        #${SETTINGS_PANEL_ID} .ag-mode-desc {
          font-size: 11.5px;
          opacity: 0.66;
          margin-top: 3px;
          line-height: 1.35;
        }
        #${SETTINGS_PANEL_ID} .ag-openai-box {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding-top: 6px;
          border-top: 1px solid rgba(128, 128, 136, 0.16);
        }
        #${SETTINGS_PANEL_ID} .ag-field {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        #${SETTINGS_PANEL_ID} .ag-field label {
          font-size: 12px;
          opacity: 0.72;
        }
        #${SETTINGS_PANEL_ID} .ag-field input {
          width: 100%;
          box-sizing: border-box;
          padding: 7px 10px;
          border-radius: 8px;
          border: 1px solid rgba(128, 128, 136, 0.28);
          background: transparent;
          color: inherit;
          font-size: 13px;
          outline: none;
        }
        #${SETTINGS_PANEL_ID} .ag-field input:focus {
          border-color: var(--ag-accent);
        }
        #${SETTINGS_PANEL_ID} .ag-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 2px;
        }
        #${SETTINGS_PANEL_ID} .ag-btn-primary {
          padding: 6px 14px;
          border-radius: 8px;
          border: none;
          background: var(--ag-accent);
          color: #FFFFFF;
          font-size: 12.5px;
          font-weight: 500;
          cursor: pointer;
        }
        #${SETTINGS_PANEL_ID} .ag-btn-ghost {
          padding: 6px 12px;
          border-radius: 8px;
          border: 1px solid rgba(128, 128, 136, 0.28);
          background: transparent;
          color: inherit;
          font-size: 12.5px;
          cursor: pointer;
        }
        #${SETTINGS_PANEL_ID} .ag-sp-foot {
          font-size: 12px;
          opacity: 0.6;
          line-height: 1.5;
        }
      `;
      let style = document.getElementById(STYLE_ID);
      if (!style) {
        style = document.createElement('style');
        style.id = STYLE_ID;
        document.head.appendChild(style);
      }
      if (lastCssText !== cssText || style.textContent !== cssText) {
        style.textContent = cssText;
        lastCssText = cssText;
      }
    }

    function createGaugeElement() {
      const wrap = document.createElement('div');
      wrap.id = GAUGE_ID;
      wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-label', '컨텍스트 윈도우 사용량');
      wrap.dataset.tone = 'idle';
      wrap.dataset.hidden = 'true';

      wrap.innerHTML = `
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle class="ag-ring-track" cx="10" cy="10" r="${RING_RADIUS}"></circle>
          <circle class="ag-ring-progress" cx="10" cy="10" r="${RING_RADIUS}"
            stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(2)}"
            stroke-dashoffset="${RING_CIRCUMFERENCE.toFixed(2)}"></circle>
        </svg>
        <div class="ag-tooltip" role="tooltip">
          <div class="ag-tip-title"></div>
          <div class="ag-tip-percent"></div>
          <div class="ag-tip-detail"></div>
        </div>
      `;
      return wrap;
    }

    function findAnchorElement() {
      if (typeof document === 'undefined') return null;

      // Most reliable anchor in both idle and running states:
      // right-hand control group inside .agy-composer-footer (starts at the Auto button).
      const footer = document.querySelector('.agy-composer-footer');
      if (footer && footer.lastElementChild) {
        const rightGroup = footer.lastElementChild;
        const r = rightGroup.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          return rightGroup;
        }
      }

      const presetBtn = document.querySelector('button[aria-label^="Agent permissions preset:"]');
      if (presetBtn) return presetBtn;
      return null;
    }

    function positionGauge() {
      if (!gaugeEl) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const anchor = findAnchorElement();
      if (!anchor) {
        if (gaugeEl.dataset.hidden !== 'true') {
          gaugeEl.dataset.hidden = 'true';
        }
        return;
      }

      const rect = anchor.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0 || rect.bottom <= 0 || rect.top >= window.innerHeight) {
        if (gaugeEl.dataset.hidden !== 'true') {
          gaugeEl.dataset.hidden = 'true';
        }
        return;
      }

      if (resizeObserver && observedAnchor !== anchor) {
        if (observedAnchor) {
          resizeObserver.unobserve(observedAnchor);
          if (observedAnchor.parentElement) resizeObserver.unobserve(observedAnchor.parentElement);
        }
        resizeObserver.observe(anchor);
        if (anchor.parentElement) resizeObserver.observe(anchor.parentElement);
        observedAnchor = anchor;
      }

      const size = 26;
      const gap = 8;
      const left = Math.max(8, Math.round(rect.left - size - gap));
      const top = Math.max(8, Math.round(rect.top + (rect.height - size) / 2));
      const posKey = `${left},${top}`;

      if (posKey !== lastPosKey) {
        gaugeEl.style.left = `${left}px`;
        gaugeEl.style.top = `${top}px`;
        lastPosKey = posKey;
      }
      if (gaugeEl.dataset.hidden !== 'false') {
        gaugeEl.dataset.hidden = 'false';
      }
    }

    function renderContextGauge(stats = lastContextStats) {
      lastContextStats = stats;
      if (!config.enabled || !config.features?.contextGauge) {
        if (gaugeEl) {
          gaugeEl.remove();
          gaugeEl = null;
          lastGaugeRenderKey = '';
        }
        return;
      }

      if (typeof document === 'undefined' || !document.body) return;
      ensureStyle();

      // Always keep the gauge mounted as a direct child of document.body (outside React #root)
      // so React reconciliation on image attachments or composer updates can never relocate it.
      if (!gaugeEl || gaugeEl.parentElement !== document.body) {
        const existing = document.getElementById(GAUGE_ID);
        if (existing && existing.parentElement !== document.body) {
          existing.remove();
        }
        gaugeEl = document.getElementById(GAUGE_ID) || createGaugeElement();
        if (gaugeEl.parentElement !== document.body) {
          document.body.appendChild(gaugeEl);
        }
        lastGaugeRenderKey = '';
      }

      const ratio = Math.max(0, Math.min(1, Number(stats.ratio) || 0));
      const offsetStr = (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2);
      const tone = stats.tone || 'idle';
      const nextTitle = stats.tooltipTitle || '컨텍스트 길이:';
      const nextPct = stats.tooltipPercent || '측정 대기 중';
      const nextDetail = stats.tooltipDetail || '토큰 사용량 확인 중';
      const renderKey = `${offsetStr}|${tone}|${nextTitle}|${nextPct}|${nextDetail}`;

      if (renderKey !== lastGaugeRenderKey) {
        lastGaugeRenderKey = renderKey;
        const progress = gaugeEl.querySelector('.ag-ring-progress');
        if (progress && progress.getAttribute('stroke-dashoffset') !== offsetStr) {
          progress.setAttribute('stroke-dashoffset', offsetStr);
        }
        if (gaugeEl.dataset.tone !== tone) {
          gaugeEl.dataset.tone = tone;
        }
        const titleEl = gaugeEl.querySelector('.ag-tip-title');
        const pctEl = gaugeEl.querySelector('.ag-tip-percent');
        const detailEl = gaugeEl.querySelector('.ag-tip-detail');
        if (titleEl && titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;
        if (pctEl && pctEl.textContent !== nextPct) pctEl.textContent = nextPct;
        if (detailEl && detailEl.textContent !== nextDetail) detailEl.textContent = nextDetail;
      }

      positionGauge();
    }

    function requestExternalTranslation(textNode, originalText) {
      const mode = config.translate?.mode || 'local';
      if (mode === 'local') return;
      if (typeof globalScope.__agCustomBridge !== 'function') return;
      if (pendingExternal.has(textNode)) return;

      const cacheKey = `${mode}:${originalText}`;
      if (externalCache.has(cacheKey)) {
        const hit = externalCache.get(cacheKey);
        if (hit && hit !== originalText) {
          applyTextReplacement(textNode, hit);
        }
        return;
      }

      pendingExternal.add(textNode);
      const reqId = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      pendingCallbacks.set(reqId, (translatedText) => {
        pendingExternal.delete(textNode);
        if (typeof translatedText === 'string' && translatedText.trim()) {
          externalCache.set(cacheKey, translatedText);
          if (textNode.isConnected) {
            const currentTrimmed = (originalTexts.get(textNode) || textNode.nodeValue || '').trim();
            if (currentTrimmed === originalText) {
              applyTextReplacement(textNode, translatedText);
            }
          }
        }
      });

      try {
        globalScope.__agCustomBridge(
          JSON.stringify({
            type: 'translate',
            id: reqId,
            text: originalText,
          }),
        );
      } catch {
        pendingCallbacks.delete(reqId);
        pendingExternal.delete(textNode);
      }
    }

    function processTextNode(textNode) {
      const parent = textNode.parentElement;
      if (!parent || isProtectedElement(parent)) return;

      const raw = textNode.nodeValue;
      if (!raw) return;
      const trimmed = raw.trim();
      if (!trimmed || trimmed.length > 160) return;

      if (config.features?.sidebarKo) {
        if (Object.prototype.hasOwnProperty.call(SIDEBAR_MAP, trimmed) && isSidebarElement(parent)) {
          const leading = raw.match(/^\s*/)[0];
          const trailing = raw.match(/\s*$/)[0];
          applyTextReplacement(textNode, `${leading}${SIDEBAR_MAP[trimmed]}${trailing}`);
          return;
        }

        if (
          Object.prototype.hasOwnProperty.call(COMPOSER_PLACEHOLDER_MAP, trimmed) &&
          isComposerPlaceholderElement(parent)
        ) {
          const leading = raw.match(/^\s*/)[0];
          const trailing = raw.match(/\s*$/)[0];
          applyTextReplacement(textNode, `${leading}${COMPOSER_PLACEHOLDER_MAP[trimmed]}${trailing}`);
          return;
        }
      }

      if (config.features?.statusTranslate && isLikelyStatusElement(parent)) {
        const useExternal = config.translate?.mode && config.translate.mode !== 'local';
        const localHit = translateLocalStatus(trimmed, { exactOnly: useExternal });
        if (localHit) {
          const leading = raw.match(/^\s*/)[0];
          const trailing = raw.match(/\s*$/)[0];
          applyTextReplacement(textNode, `${leading}${localHit}${trailing}`);
          return;
        }

        if (
          useExternal &&
          !isFilenameLike(trimmed) &&
          /[A-Za-z]{2,}/.test(trimmed) &&
          !/[가-힣]/.test(trimmed)
        ) {
          requestExternalTranslation(textNode, trimmed);
        }
      }
    }

    function sendConfigPatch(patch) {
      if (typeof globalScope.__agCustomBridge !== 'function') {
        updateConfig(patch);
        showSavedToast();
        return;
      }
      const reqId = `cfg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      configCallbacks.set(reqId, () => {
        showSavedToast();
      });
      try {
        globalScope.__agCustomBridge(
          JSON.stringify({
            type: 'updateConfig',
            id: reqId,
            patch,
          }),
        );
      } catch {
        configCallbacks.delete(reqId);
      }
    }

    function showSavedToast() {
      const panel = typeof document !== 'undefined' ? document.getElementById(SETTINGS_PANEL_ID) : null;
      const toast = panel?.querySelector('.ag-sp-toast');
      if (!toast) return;
      toast.dataset.visible = 'true';
      if (savedToastTimer) clearTimeout(savedToastTimer);
      savedToastTimer = setTimeout(() => {
        toast.dataset.visible = 'false';
      }, 1400);
    }

    function findSettingsParts() {
      if (typeof document === 'undefined') return null;
      const modal = document.querySelector('.settings-modal-container');
      if (!modal) return null;

      const navItems = Array.from(modal.querySelectorAll('[class*="group/nav-item"]'));
      if (navItems.length === 0) return null;

      let anchorItem = navItems.find((item) => (item.textContent || '').trim() === 'Browser');
      if (!anchorItem) anchorItem = navItems[Math.min(6, navItems.length - 1)];
      const navList = anchorItem.parentElement;
      if (!navList) return null;

      // Walk up from navList to find the left sidebar column whose next sibling is the right content area
      let sidebarCol = navList;
      let contentArea = null;
      for (let i = 0; i < 6 && sidebarCol && sidebarCol !== modal; i++) {
        const next = sidebarCol.nextElementSibling;
        if (next && next.getBoundingClientRect().width > 300) {
          contentArea = next;
          break;
        }
        sidebarCol = sidebarCol.parentElement;
      }

      if (!contentArea) return null;
      return { modal, anchorItem, navList, contentArea };
    }

    function closeCustomSettingsPanel() {
      settingsTabActive = false;
      const panel = typeof document !== 'undefined' ? document.getElementById(SETTINGS_PANEL_ID) : null;
      if (panel) panel.remove();
      const tabBtn = typeof document !== 'undefined' ? document.querySelector(`#${SETTINGS_TAB_ID} button`) : null;
      if (tabBtn) {
        tabBtn.classList.remove('bg-sidebar-secondary');
        tabBtn.classList.add('hover:bg-sidebar-muted');
      }
    }

    function renderSettingsPanelContent(panel) {
      const mode = config.translate?.mode || 'local';
      const openai = config.translate?.openai || {};
      const sidebarOn = Boolean(config.features?.sidebarKo);
      const gaugeOn = Boolean(config.features?.contextGauge);
      const translateOn = Boolean(config.features?.statusTranslate);
      const autoRelaunchOn = config.cdp?.autoRelaunch !== false;

      panel.innerHTML = `
        <div class="ag-sp-inner">
          <div class="ag-sp-header">
            <div>
              <h2 class="ag-sp-title">한글패치</h2>
              <p class="ag-sp-sub">Antigravity Custom · 원본 앱(app.asar) 무수정 · 로컬 전용</p>
            </div>
            <span class="ag-sp-toast" data-visible="false">저장됨</span>
          </div>

          <div class="ag-sp-card">
            <h3 class="ag-sp-card-title">기능</h3>
            <div class="ag-sp-row">
              <div>
                <div class="ag-sp-row-label">메인 화면 한글화</div>
                <div class="ag-sp-row-desc">좌측 사이드바 6개 항목과 입력창 안내문을 한글로 표시</div>
              </div>
              <button type="button" class="ag-switch" data-feature="sidebarKo" role="switch" aria-checked="${sidebarOn}"></button>
            </div>
            <div class="ag-sp-row">
              <div>
                <div class="ag-sp-row-label">원형 컨텍스트 게이지</div>
                <div class="ag-sp-row-desc">입력창 하단에 컨텍스트 점유율 링과 호버 상세 툴팁 표시</div>
              </div>
              <button type="button" class="ag-switch" data-feature="contextGauge" role="switch" aria-checked="${gaugeOn}"></button>
            </div>
            <div class="ag-sp-row">
              <div>
                <div class="ag-sp-row-label">현재 하는 일 번역</div>
                <div class="ag-sp-row-desc">도구 실행 로그·작업 요약·경과 시간을 한국어로 번역</div>
              </div>
              <button type="button" class="ag-switch" data-feature="statusTranslate" role="switch" aria-checked="${translateOn}"></button>
            </div>
            <div class="ag-sp-row">
              <div>
                <div class="ag-sp-row-label">앱 실행 시 자동 연결 (CDP 릴레이)</div>
                <div class="ag-sp-row-desc">일반 아이콘으로 실행 시 콜드스타트 1회만 자동으로 디버깅 플래그 연동</div>
              </div>
              <button type="button" class="ag-switch" data-cdp="autoRelaunch" role="switch" aria-checked="${autoRelaunchOn}"></button>
            </div>
          </div>

          <div class="ag-sp-card">
            <h3 class="ag-sp-card-title">작업 요약 번역 모드</h3>
            <div class="ag-modes">
              <button type="button" class="ag-mode-btn" data-mode="local" data-active="${mode === 'local'}">
                <div class="ag-mode-name">로컬 (오프라인)</div>
                <div class="ag-mode-desc">외부 전송 0 · 고정 라벨과 기본 패턴만 즉시 치환</div>
              </button>
              <button type="button" class="ag-mode-btn" data-mode="google" data-active="${mode === 'google'}">
                <div class="ag-mode-name">Google 번역</div>
                <div class="ag-mode-desc">키 없이 자유 영어 작업 요약까지 실시간 번역</div>
              </button>
              <button type="button" class="ag-mode-btn" data-mode="openai" data-active="${mode === 'openai'}">
                <div class="ag-mode-name">OpenAI 호환 API</div>
                <div class="ag-mode-desc">Gemini API · OpenAI · 로컬 LLM 직접 연결</div>
              </button>
            </div>

            ${
              mode === 'openai'
                ? `<div class="ag-openai-box">
                    <div class="ag-field">
                      <label>Base URL</label>
                      <input type="text" data-openai="baseUrl" value="${String(openai.baseUrl || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/"/g, '&quot;')}" />
                    </div>
                    <div class="ag-field">
                      <label>모델</label>
                      <input type="text" data-openai="model" value="${String(openai.model || 'gemini-2.5-flash-lite').replace(/"/g, '&quot;')}" />
                    </div>
                    <div class="ag-field">
                      <label>API 키 (로컬 0600 권한 저장)</label>
                      <input type="password" data-openai="apiKey" placeholder="${openai.hasApiKey ? '저장된 키 유지 (변경 시에만 입력)' : 'API 키 입력'}" />
                    </div>
                    <div class="ag-actions">
                      <button type="button" class="ag-btn-primary" data-action="save-openai">API 설정 저장</button>
                      ${openai.hasApiKey ? '<button type="button" class="ag-btn-ghost" data-action="clear-key">저장된 키 삭제</button>' : ''}
                    </div>
                  </div>`
                : ''
            }
          </div>

          <div class="ag-sp-foot">
            설정 파일은 로컬 <code>0600</code> 권한으로 저장되며, 파일명과 코드 블록은 번역하지 않습니다.
          </div>
        </div>
      `;

      panel.querySelectorAll('.ag-switch').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('aria-checked') !== 'true';
          btn.setAttribute('aria-checked', String(next));
          const featureKey = btn.getAttribute('data-feature');
          if (featureKey) {
            sendConfigPatch({ features: { [featureKey]: next } });
            return;
          }
          const cdpKey = btn.getAttribute('data-cdp');
          if (cdpKey) {
            sendConfigPatch({ cdp: { [cdpKey]: next } });
          }
        });
      });

      panel.querySelectorAll('.ag-mode-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextMode = btn.getAttribute('data-mode');
          if (!nextMode) return;
          config.translate = { ...config.translate, mode: nextMode };
          renderSettingsPanelContent(panel);
          sendConfigPatch({ translate: { mode: nextMode } });
        });
      });

      const saveOpenAiBtn = panel.querySelector('[data-action="save-openai"]');
      if (saveOpenAiBtn) {
        saveOpenAiBtn.addEventListener('click', () => {
          const baseUrl = panel.querySelector('[data-openai="baseUrl"]')?.value?.trim() || '';
          const model = panel.querySelector('[data-openai="model"]')?.value?.trim() || '';
          const apiKey = panel.querySelector('[data-openai="apiKey"]')?.value?.trim() || '';
          sendConfigPatch({
            translate: {
              mode: 'openai',
              openai: { baseUrl, model, apiKey },
            },
          });
        });
      }

      const clearKeyBtn = panel.querySelector('[data-action="clear-key"]');
      if (clearKeyBtn) {
        clearKeyBtn.addEventListener('click', () => {
          sendConfigPatch({
            translate: {
              openai: { clearApiKey: true },
            },
          });
        });
      }
    }

    function openCustomSettingsPanel(parts) {
      settingsTabActive = true;
      const { modal, contentArea } = parts;
      if (getComputedStyle(contentArea).position === 'static') {
        contentArea.style.position = 'relative';
      }

      // Visually deactivate other native nav buttons while our panel is open
      modal.querySelectorAll('[class*="group/nav-item"] button').forEach((b) => {
        if (!b.closest(`#${SETTINGS_TAB_ID}`)) {
          b.classList.remove('bg-sidebar-secondary');
        }
      });

      const tabBtn = document.querySelector(`#${SETTINGS_TAB_ID} button`);
      if (tabBtn) {
        tabBtn.classList.remove('hover:bg-sidebar-muted');
        tabBtn.classList.add('bg-sidebar-secondary');
      }

      let panel = document.getElementById(SETTINGS_PANEL_ID);
      if (!panel) {
        panel = document.createElement('div');
        panel.id = SETTINGS_PANEL_ID;
        panel.className = 'bg-background text-foreground';
        contentArea.appendChild(panel);
      }
      renderSettingsPanelContent(panel);
    }

    function syncSettingsTab() {
      const parts = findSettingsParts();
      if (!parts) {
        settingsTabActive = false;
        return;
      }
      const { modal, anchorItem, navList } = parts;

      if (!modal.dataset.agCustomBound) {
        modal.dataset.agCustomBound = 'true';
        modal.addEventListener(
          'click',
          (ev) => {
            const btn = ev.target?.closest?.('[class*="group/nav-item"] button');
            if (btn && !btn.closest(`#${SETTINGS_TAB_ID}`)) {
              closeCustomSettingsPanel();
            }
          },
          true,
        );
      }

      if (!document.getElementById(SETTINGS_TAB_ID)) {
        const wrapper = document.createElement('div');
        wrapper.id = SETTINGS_TAB_ID;
        wrapper.className = 'relative group/nav-item mx-2';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'flex items-center gap-1.5 w-full px-2 py-1 rounded-lg cursor-pointer border-none text-left transition-all outline-none ' +
          (settingsTabActive ? 'bg-sidebar-secondary' : 'hover:bg-sidebar-muted');
        btn.textContent = '한글패치';
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const fresh = findSettingsParts();
          if (fresh) openCustomSettingsPanel(fresh);
        });

        wrapper.appendChild(btn);
        if (anchorItem.nextSibling) {
          navList.insertBefore(wrapper, anchorItem.nextSibling);
        } else {
          navList.appendChild(wrapper);
        }
      }
    }

    function isOwnInjectedNode(node) {
      const el = node?.nodeType === 1 ? node : node?.parentElement;
      if (!el || typeof el.closest !== 'function') return false;
      return Boolean(el.closest(`#${GAUGE_ID}, #${STYLE_ID}, #${SETTINGS_TAB_ID}, #${SETTINGS_PANEL_ID}`));
    }

    function scanDom() {
      scanTimer = null;
      if (!config.enabled || typeof document === 'undefined' || !document.body) return;

      if (config.features?.sidebarKo || config.features?.statusTranslate) {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          processTextNode(node);
        }
      }

      if (config.features?.contextGauge) {
        if (!gaugeEl || !gaugeEl.isConnected) {
          renderContextGauge(lastContextStats);
        } else {
          positionGauge();
        }
      }
      syncSettingsTab();
      if (observer) observer.takeRecords();
    }

    function scheduleScan() {
      if (scanTimer) return;
      scanTimer = setTimeout(scanDom, 120);
    }

    function onWindowResize() {
      positionGauge();
    }

    function mount() {
      if (typeof document === 'undefined' || !document.body) return;
      ensureStyle();
      scanDom();
      if (!observer && typeof MutationObserver === 'function') {
        observer = new MutationObserver((mutations) => {
          let relevant = false;
          for (const m of mutations) {
            if (!isOwnInjectedNode(m.target)) {
              relevant = true;
              break;
            }
          }
          if (relevant) scheduleScan();
        });
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      }
      if (!resizeObserver && typeof ResizeObserver === 'function') {
        resizeObserver = new ResizeObserver(() => positionGauge());
        const root = document.getElementById('root') || document.body;
        resizeObserver.observe(root);
      }
      if (!positionSyncTimer && typeof setInterval === 'function') {
        positionSyncTimer = setInterval(positionGauge, 500);
      }
      if (typeof window !== 'undefined') {
        window.addEventListener('resize', onWindowResize);
        window.addEventListener('transitionend', onWindowResize, true);
      }
    }

    function updateConfig(nextConfig) {
      config = {
        ...config,
        ...nextConfig,
        features: { ...config.features, ...(nextConfig?.features || {}) },
        theme: { ...config.theme, ...(nextConfig?.theme || {}) },
        cdp: { ...(config.cdp || {}), ...(nextConfig?.cdp || {}) },
        translate: { ...config.translate, ...(nextConfig?.translate || {}) },
      };
      restoreAllTextNodes();
      externalCache.clear();
      if (!config.enabled) {
        unmount();
        return;
      }
      ensureStyle();
      scanDom();
      const openPanel = typeof document !== 'undefined' ? document.getElementById(SETTINGS_PANEL_ID) : null;
      if (openPanel && settingsTabActive) {
        renderSettingsPanelContent(openPanel);
      }
    }

    function resolveTranslation(reqId, translatedText) {
      const cb = pendingCallbacks.get(reqId);
      if (!cb) return;
      pendingCallbacks.delete(reqId);
      cb(translatedText);
    }

    function resolveConfigSaved(reqId, savedCfg) {
      const cb = configCallbacks.get(reqId);
      if (cb) {
        configCallbacks.delete(reqId);
        cb(savedCfg);
      }
    }

    function unmount() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
        observedAnchor = null;
      }
      if (positionSyncTimer) {
        clearInterval(positionSyncTimer);
        positionSyncTimer = null;
      }
      if (scanTimer) {
        clearTimeout(scanTimer);
        scanTimer = null;
      }
      if (savedToastTimer) {
        clearTimeout(savedToastTimer);
        savedToastTimer = null;
      }
      lastPosKey = '';
      lastCssText = '';
      lastGaugeRenderKey = '';
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onWindowResize);
        window.removeEventListener('transitionend', onWindowResize, true);
      }
      restoreAllTextNodes();
      pendingCallbacks.clear();
      configCallbacks.clear();
      closeCustomSettingsPanel();
      if (gaugeEl) {
        gaugeEl.remove();
        gaugeEl = null;
      }
      if (typeof document !== 'undefined') {
        const orphan = document.getElementById(GAUGE_ID);
        if (orphan) orphan.remove();
        const tab = document.getElementById(SETTINGS_TAB_ID);
        if (tab) tab.remove();
        const style = document.getElementById(STYLE_ID);
        if (style) style.remove();
      }
    }

    return {
      mount,
      unmount,
      scanDom,
      updateConfig,
      updateContext: renderContextGauge,
      resolveTranslation,
      resolveConfigSaved,
      getSidebarMap: () => SIDEBAR_MAP,
      getComposerPlaceholderMap: () => COMPOSER_PLACEHOLDER_MAP,
      translateLocalStatus,
    };
  }

  const controller = createController(globalScope.__AG_CUSTOM_INIT_CONFIG__ || {});
  globalScope[INSTANCE_KEY] = controller;
  if (typeof document !== 'undefined' && document.body) {
    controller.mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
