import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeConfig } from '../src/config.mjs';
import {
  StatusTranslator,
  shouldSkipExternalTranslation,
  translateLocal,
} from '../src/translator.mjs';

test('translateLocal translates common agent statuses and preserves identifiers', () => {
  assert.equal(translateLocal('Thinking...'), '생각하는 중...');
  assert.equal(translateLocal('Thinking for 13s'), '생각 중 13초');
  assert.equal(translateLocal('Thinking for 1m 5s', { exactOnly: true }), '생각 중 1분 5초');
  assert.equal(translateLocal('Working for 20s', { exactOnly: true }), '작업 중 20초');
  assert.equal(translateLocal('Thought for 12s'), '12초 동안 생각함');
  assert.equal(translateLocal('Thought for 2m'), '2분 동안 생각함');
  assert.equal(translateLocal('Worked for 7m'), '7분 동안 작업함');
  assert.equal(translateLocal('Worked for 1m 20s'), '1분 20초 동안 작업함');
  assert.equal(translateLocal('Reading src/daemon.mjs'), 'src/daemon.mjs 읽는 중');
  assert.equal(translateLocal('Running npm test...'), 'npm test 실행 중...');
  assert.equal(translateLocal('Read 3 files'), '파일 3개 읽음');
  assert.equal(translateLocal('Ran 2 commands'), '명령 2개 실행함');
  assert.equal(translateLocal('Edited'), '수정됨');
  assert.equal(translateLocal('Created'), '생성됨');
  assert.equal(translateLocal('Analyzed'), '분석함');
  assert.equal(translateLocal('2m 50s'), '2분 50초');
  assert.equal(translateLocal('55s'), '55초');
  assert.equal(translateLocal('Inspecting live DOM', { exactOnly: true }), null);
  assert.equal(translateLocal('Unmatched custom tool phrase'), null);
});

test('shouldSkipExternalTranslation protects Korean text, filenames, bare paths, and long prose', () => {
  assert.equal(shouldSkipExternalTranslation('이미 한글 상태'), true);
  assert.equal(shouldSkipExternalTranslation('inspect-status-dom.mjs'), true);
  assert.equal(shouldSkipExternalTranslation('overlay.js'), true);
  assert.equal(shouldSkipExternalTranslation('SPEC.md'), true);
  assert.equal(shouldSkipExternalTranslation('/Users/alice/app.js'), true);
  assert.equal(shouldSkipExternalTranslation('https://example.com'), true);
  assert.equal(shouldSkipExternalTranslation('A'.repeat(250)), true);
  assert.equal(shouldSkipExternalTranslation('Checking database migration status'), false);
});

test('StatusTranslator never calls network in local mode', async () => {
  let called = 0;
  const translator = new StatusTranslator(normalizeConfig({ translate: { mode: 'local' } }), {
    fetchImpl: async () => {
      called += 1;
      throw new Error('must not call fetch in local mode');
    },
  });

  const localHit = await translator.translate('Reading package.json');
  assert.equal(localHit.text, 'package.json 읽는 중');
  assert.equal(localHit.source, 'local');

  const miss = await translator.translate('Rebuilding shader pipeline');
  assert.equal(miss.text, 'Rebuilding shader pipeline');
  assert.equal(miss.translated, false);
  assert.equal(called, 0);
});

test('StatusTranslator supports opt-in google mode with caching and graceful fallback', async () => {
  let calls = 0;
  const translator = new StatusTranslator(
    normalizeConfig({ translate: { mode: 'google', minIntervalMs: 50 } }),
    {
      fetchImpl: async (url) => {
        calls += 1;
        assert.match(url, /translate\.googleapis\.com/);
        return {
          ok: true,
          json: async () => [[['셰이더 파이프라인 다시 빌드 중', 'Rebuilding shader pipeline']]],
        };
      },
    },
  );

  const first = await translator.translate('Rebuilding shader pipeline');
  assert.equal(first.text, '셰이더 파이프라인 다시 빌드 중');
  assert.equal(first.source, 'google');

  const second = await translator.translate('Rebuilding shader pipeline');
  assert.equal(second.text, '셰이더 파이프라인 다시 빌드 중');
  assert.equal(second.source, 'google:cache');
  assert.equal(calls, 1);

  const failing = new StatusTranslator(
    normalizeConfig({ translate: { mode: 'google', minIntervalMs: 50 } }),
    {
      fetchImpl: async () => ({ ok: false, status: 429 }),
    },
  );
  const fallback = await failing.translate('Compiling native addon');
  assert.equal(fallback.text, 'Compiling native addon');
  assert.equal(fallback.source, 'fallback');
});

test('StatusTranslator supports opt-in openai mode and skips without apiKey', async () => {
  const noKey = new StatusTranslator(
    normalizeConfig({ translate: { mode: 'openai', openai: { apiKey: '' } } }),
    {
      fetchImpl: async () => {
        throw new Error('should not call without key');
      },
    },
  );
  const noKeyRes = await noKey.translate('Compiling native addon');
  assert.equal(noKeyRes.text, 'Compiling native addon');

  const withKey = new StatusTranslator(
    normalizeConfig({
      translate: {
        mode: 'openai',
        minIntervalMs: 50,
        openai: {
          baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
          model: 'gemini-2.5-flash-lite',
          apiKey: 'sk-dummy',
        },
      },
    }),
    {
      fetchImpl: async (url, init) => {
        assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
        assert.equal(init.headers.Authorization, 'Bearer sk-dummy');
        return {
          ok: true,
          json: async () => ({
            choices: [{ message: { content: '네이티브 애드온 컴파일 중' } }],
          }),
        };
      },
    },
  );

  const okRes = await withKey.translate('Compiling native addon');
  assert.equal(okRes.text, '네이티브 애드온 컴파일 중');
  assert.equal(okRes.source, 'openai');
});
