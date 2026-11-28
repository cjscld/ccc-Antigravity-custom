const EXACT_STATUS_MAP = new Map([
  ['Thinking', '생각하는 중'],
  ['Thinking...', '생각하는 중...'],
  ['Working', '작업 중'],
  ['Working...', '작업 중...'],
  ['Planning', '계획 세우는 중'],
  ['Planning...', '계획 세우는 중...'],
  ['Analyzing', '분석 중'],
  ['Analyzing...', '분석 중...'],
  ['Searching', '검색 중'],
  ['Searching...', '검색 중...'],
  ['Loading', '불러오는 중'],
  ['Loading...', '불러오는 중...'],
  ['Preparing', '준비 중'],
  ['Preparing...', '준비 중...'],
  ['Finishing', '마무리 중'],
  ['Finishing...', '마무리 중...'],
  ['Generating', '생성 중'],
  ['Generating...', '생성 중...'],
  ['Waiting', '대기 중'],
  ['Waiting...', '대기 중...'],
  ['Waiting for approval', '승인 대기 중'],
  ['Waiting for response', '응답 대기 중'],
  ['Running command', '명령 실행 중'],
  ['Running commands', '명령 실행 중'],
  ['Reading file', '파일 읽는 중'],
  ['Reading files', '파일 읽는 중'],
  ['Editing file', '파일 수정 중'],
  ['Editing files', '파일 수정 중'],
  ['Writing file', '파일 작성 중'],
  ['Searching codebase', '코드베이스 검색 중'],
  ['Searching files', '파일 검색 중'],
  ['Searching the web', '웹 검색 중'],
  ['Running tests', '테스트 실행 중'],
  ['Running unit tests', '단위 테스트 실행 중'],
  ['Checking git status', 'Git 상태 확인 중'],
  ['Git status check', 'Git 상태 확인 중'],
  ['Done', '완료'],
  ['Completed', '완료됨'],
  ['Cancelled', '취소됨'],
  ['Canceled', '취소됨'],
  ['Failed', '실패함'],
  ['Created', '생성됨'],
  ['Edited', '수정됨'],
  ['Wrote', '작성됨'],
  ['Read', '읽음'],
  ['Ran', '실행됨'],
  ['Running', '실행 중'],
  ['Reading', '읽는 중'],
  ['Editing', '수정 중'],
  ['Writing', '작성 중'],
  ['Deleted', '삭제됨'],
  ['Removed', '삭제됨'],
  ['Searched', '검색함'],
  ['Analyzed', '분석함'],
  ['Checked', '확인함'],
  ['Inspected', '살펴봄'],
  ['Updated', '업데이트함'],
  ['Installed', '설치함'],
  ['Built', '빌드함'],
  ['Tested', '테스트함'],
  ['Verified', '검증함'],
  ['Reviewed', '검토함'],
  ['Fetched', '가져옴'],
  ['Cloned', '복제함'],
  ['Listed', '목록 확인함'],
  ['Compared', '비교함'],
  ['Opened', '열음'],
  ['Saved', '저장함'],
  ['Moved', '이동함'],
  ['Copied', '복사함'],
  ['Renamed', '이름 변경함'],
  ['Executed', '실행됨'],
  ['Viewed', '조회함'],
  ['Found', '찾음'],
  ['Explored', '탐색함'],
  ['Thought', '생각함'],
  ['Killed task', '작업 종료됨'],
  ['Explored, ran commands, edited files', '탐색·명령 실행·파일 수정함'],
]);

const VERB_PREFIX_PATTERNS = [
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
  [/^Cloning\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 복제 중${m[2] || ''}`],
  [/^Listing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 목록 확인 중${m[2] || ''}`],
  [/^Comparing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 비교 중${m[2] || ''}`],
  [/^Planning\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 계획 중${m[2] || ''}`],
  [/^Implementing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 구현 중${m[2] || ''}`],
  [/^Fixing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 수정 중${m[2] || ''}`],
  [/^Debugging\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 디버깅 중${m[2] || ''}`],
  [/^Opening\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 여는 중${m[2] || ''}`],
  [/^Saving\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 저장 중${m[2] || ''}`],
  [/^Starting\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 시작 중${m[2] || ''}`],
  [/^Stopping\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 중지 중${m[2] || ''}`],
  [/^Preparing\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 준비 중${m[2] || ''}`],
  [/^Loading\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 불러오는 중${m[2] || ''}`],
  [/^Generating\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 생성 중${m[2] || ''}`],
  [/^Applying\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 적용 중${m[2] || ''}`],
  [/^Adding\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 추가 중${m[2] || ''}`],
  [/^Configuring\s+(.+?)(\.{3})?$/i, (m) => `${m[1]} 구성 중${m[2] || ''}`],
];

const PAST_AND_DURATION_PATTERNS = [
  [
    /^Thinking for\s+(\d+)\s*m\s+(\d+)\s*s$/i,
    (m) => `생각 중 ${m[1]}분 ${m[2]}초`,
  ],
  [
    /^Thinking for\s+(\d+)\s*m(?:in(?:utes?)?)?$/i,
    (m) => `생각 중 ${m[1]}분`,
  ],
  [
    /^Thinking for\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i,
    (m) => `생각 중 ${m[1]}초`,
  ],
  [
    /^Working for\s+(\d+)\s*m\s+(\d+)\s*s$/i,
    (m) => `작업 중 ${m[1]}분 ${m[2]}초`,
  ],
  [
    /^Working for\s+(\d+)\s*m(?:in(?:utes?)?)?$/i,
    (m) => `작업 중 ${m[1]}분`,
  ],
  [
    /^Working for\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i,
    (m) => `작업 중 ${m[1]}초`,
  ],
  [
    /^Thought for\s+(\d+)\s*m\s+(\d+)\s*s$/i,
    (m) => `${m[1]}분 ${m[2]}초 동안 생각함`,
  ],
  [
    /^Thought for\s+(\d+)\s*m(?:in(?:utes?)?)?$/i,
    (m) => `${m[1]}분 동안 생각함`,
  ],
  [
    /^Thought for\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i,
    (m) => `${m[1]}초 동안 생각함`,
  ],
  [
    /^Worked for\s+(\d+)\s*h\s+(\d+)\s*m$/i,
    (m) => `${m[1]}시간 ${m[2]}분 동안 작업함`,
  ],
  [
    /^Worked for\s+(\d+)\s*m\s+(\d+)\s*s$/i,
    (m) => `${m[1]}분 ${m[2]}초 동안 작업함`,
  ],
  [
    /^Worked for\s+(\d+)\s*m(?:in(?:utes?)?)?$/i,
    (m) => `${m[1]}분 동안 작업함`,
  ],
  [
    /^Worked for\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i,
    (m) => `${m[1]}초 동안 작업함`,
  ],
  [/^Read\s+(\d+)\s+files?$/i, (m) => `파일 ${m[1]}개 읽음`],
  [/^Edited\s+(\d+)\s+files?$/i, (m) => `파일 ${m[1]}개 수정함`],
  [/^Wrote\s+(\d+)\s+files?$/i, (m) => `파일 ${m[1]}개 작성함`],
  [/^Ran\s+(\d+)\s+commands?$/i, (m) => `명령 ${m[1]}개 실행함`],
  [/^Searched\s+(\d+)\s+files?$/i, (m) => `파일 ${m[1]}개 검색함`],
  [/^Used\s+(\d+)\s+tools?$/i, (m) => `도구 ${m[1]}개 사용함`],
  [/^(\d+)\s+steps?\s+completed$/i, (m) => `${m[1]}단계 완료`],
  [/^(\d+)\s*h\s+(\d+)\s*m$/i, (m) => `${m[1]}시간 ${m[2]}분`],
  [/^(\d+)\s*m\s+(\d+)\s*s$/i, (m) => `${m[1]}분 ${m[2]}초`],
  [/^(\d+)\s*m$/i, (m) => `${m[1]}분`],
  [/^(\d+(?:\.\d+)?)\s*s$/i, (m) => `${m[1]}초`],
];

const HANGUL_RE = /[가-힣]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/;
const FILENAME_OR_PATH_RE = /^[\w@.~/-]+\.[a-zA-Z0-9]{1,10}(?::\d+(?:-\d+)?)?$/;
const BARE_PATH_RE = /^[/.~][\w./-]+$/;

export function shouldSkipExternalTranslation(text) {
  if (typeof text !== 'string') return true;
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (trimmed.length > 220) return true; // Never send long prose or chat bodies
  if (HANGUL_RE.test(trimmed)) return true; // Already localized
  if (!LATIN_WORD_RE.test(trimmed)) return true; // Numbers, symbols, paths only
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (BARE_PATH_RE.test(trimmed)) return true; // Bare file path
  if (!/\s/.test(trimmed) && FILENAME_OR_PATH_RE.test(trimmed)) return true; // Filenames like inspect-status-dom.mjs
  return false;
}

export function translateLocal(text, { exactOnly = false } = {}) {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (EXACT_STATUS_MAP.has(trimmed)) {
    return EXACT_STATUS_MAP.get(trimmed);
  }

  for (const [pattern, formatter] of PAST_AND_DURATION_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) return formatter(match);
  }

  if (exactOnly) return null;

  for (const [pattern, formatter] of VERB_PREFIX_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) return formatter(match);
  }

  return null;
}

export class StatusTranslator {
  constructor(config, { fetchImpl = globalThis.fetch } = {}) {
    this.config = config;
    this.fetchImpl = fetchImpl;
    this.cache = new Map();
    this.inFlight = new Map();
    this.lastExternalCallAt = 0;
  }

  updateConfig(config) {
    const prevMode = this.config?.translate?.mode;
    this.config = config;
    if (prevMode !== config?.translate?.mode) {
      this.cache.clear();
    }
  }

  #getCache(key) {
    if (!this.cache.has(key)) return undefined;
    const val = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }

  #setCache(key, value) {
    const maxEntries = this.config?.translate?.maxCacheEntries || 300;
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    this.cache.set(key, value);
    while (this.cache.size > maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
  }

  async translate(rawText) {
    if (typeof rawText !== 'string') {
      return { text: '', translated: false, source: 'none' };
    }
    const trimmed = rawText.trim();
    if (!trimmed) {
      return { text: rawText, translated: false, source: 'none' };
    }

    const mode = this.config?.translate?.mode || 'local';
    // When external translation is enabled, only short-circuit exact labels/durations locally
    // so full English sentences get translated cleanly as a whole.
    const localHit = translateLocal(trimmed, { exactOnly: mode !== 'local' });
    if (localHit) {
      return { text: localHit, translated: true, source: 'local' };
    }

    if (mode === 'local' || shouldSkipExternalTranslation(trimmed)) {
      return { text: trimmed, translated: false, source: 'local' };
    }

    const cacheKey = `${mode}:${trimmed}`;
    const cached = this.#getCache(cacheKey);
    if (cached !== undefined) {
      return { text: cached, translated: cached !== trimmed, source: `${mode}:cache` };
    }

    if (this.inFlight.has(cacheKey)) {
      return this.inFlight.get(cacheKey);
    }

    const promise = this.#translateExternal(mode, trimmed, cacheKey).finally(() => {
      this.inFlight.delete(cacheKey);
    });
    this.inFlight.set(cacheKey, promise);
    return promise;
  }

  async #throttle() {
    const minInterval = this.config?.translate?.minIntervalMs ?? 350;
    const elapsed = Date.now() - this.lastExternalCallAt;
    if (elapsed < minInterval) {
      await new Promise((resolve) => setTimeout(resolve, minInterval - elapsed));
    }
    this.lastExternalCallAt = Date.now();
  }

  async #translateExternal(mode, text, cacheKey) {
    if (typeof this.fetchImpl !== 'function') {
      return { text, translated: false, source: 'fallback' };
    }

    try {
      await this.#throttle();
      const translated = mode === 'google'
        ? await this.#callGoogle(text)
        : mode === 'openai'
          ? await this.#callOpenAi(text)
          : null;

      if (translated && translated.trim()) {
        const clean = translated.trim();
        this.#setCache(cacheKey, clean);
        return { text: clean, translated: clean !== text, source: mode };
      }
    } catch {
      // Quiet fallback to original text on network/rate-limit errors
    }

    return { text, translated: false, source: 'fallback' };
  }

  async #callGoogle(text) {
    const { endpoint, targetLang } = this.config.translate.google;
    const timeoutMs = this.config.translate.timeoutMs || 3500;
    const url = new URL(endpoint);
    url.searchParams.set('client', 'gtx');
    url.searchParams.set('sl', 'auto');
    url.searchParams.set('tl', targetLang || 'ko');
    url.searchParams.set('dt', 't');
    url.searchParams.set('q', text);

    const res = await this.fetchImpl(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    return data[0]
      .map((segment) => (Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : ''))
      .join('')
      .trim();
  }

  async #callOpenAi(text) {
    const { baseUrl, model, apiKey } = this.config.translate.openai;
    if (!apiKey) return null;
    const timeoutMs = this.config.translate.timeoutMs || 3500;
    const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 96,
        messages: [
          {
            role: 'system',
            content:
              'Translate this short coding-agent UI status phrase into natural concise Korean. Preserve file paths, commands, and code identifiers. Reply with the Korean translation only.',
          },
          {
            role: 'user',
            content: text,
          },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' ? content.trim() : null;
  }
}
