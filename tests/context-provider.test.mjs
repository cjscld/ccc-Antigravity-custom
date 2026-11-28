import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractContextUsageFromPayload,
  formatContextStats,
  formatTokenCount,
} from '../src/context-provider.mjs';

test('formatTokenCount formats tokens cleanly for k and M ranges', () => {
  assert.equal(formatTokenCount(850), '850');
  assert.equal(formatTokenCount(248000), '248k');
  assert.equal(formatTokenCount(475000), '475k');
  assert.equal(formatTokenCount(1250000), '1.3M');
});

test('formatContextStats produces clean single-line Korean tooltip strings and tones', () => {
  const mid = formatContextStats({ usedTokens: 248000, maxTokens: 475000 });
  assert.equal(mid.available, true);
  assert.equal(mid.percent, 52);
  assert.equal(mid.tone, 'normal');
  assert.equal(mid.tooltipTitle, '컨텍스트 길이:');
  assert.equal(mid.tooltipPercent, '52% 참');
  assert.equal(mid.tooltipDetail, '248k/475k 토큰 사용');
  assert.doesNotMatch(mid.tooltipDetail, /\n/);

  assert.equal(formatContextStats({ usedTokens: 80000, maxTokens: 100000 }).tone, 'warning');
  assert.equal(formatContextStats({ usedTokens: 92000, maxTokens: 100000 }).tone, 'critical');
  assert.equal(formatContextStats(null).available, false);
});

test('extractContextUsageFromPayload recognizes common payload shapes without fabricating data', () => {
  assert.deepEqual(
    extractContextUsageFromPayload({ estimatedTokensUsed: 12000, maxContextTokens: 200000 }),
    { usedTokens: 12000, maxTokens: 200000 },
  );
  assert.deepEqual(
    extractContextUsageFromPayload({ usage: { usedTokens: 5000, maxTokens: 100000 } }),
    { usedTokens: 5000, maxTokens: 100000 },
  );
  assert.equal(extractContextUsageFromPayload({ usedTokens: 5000 }), null);
  assert.equal(extractContextUsageFromPayload(null), null);
});
