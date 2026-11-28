export function formatTokenCount(count) {
  const value = Number(count);
  if (!Number.isFinite(value) || value < 0) return '0';
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `${millions >= 10 ? Math.round(millions) : Number(millions.toFixed(1))}M`;
  }
  if (value >= 1_000) {
    const thousands = value / 1_000;
    return `${thousands >= 10 ? Math.round(thousands) : Number(thousands.toFixed(1))}k`;
  }
  return String(Math.round(value));
}

export function formatContextStats(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      available: false,
      ratio: 0,
      percent: 0,
      tone: 'idle',
      usedTokens: 0,
      maxTokens: 0,
      usedLabel: '0',
      maxLabel: '0',
      tooltipTitle: '컨텍스트 길이:',
      tooltipPercent: '측정 대기 중',
      tooltipDetail: '토큰 사용량 확인 중',
    };
  }

  const used = Number(raw.usedTokens);
  const max = Number(raw.maxTokens);
  if (!Number.isFinite(used) || !Number.isFinite(max) || max <= 0 || used < 0) {
    return formatContextStats(null);
  }

  const ratio = Math.max(0, Math.min(1, used / max));
  const percent = Math.round(ratio * 100);
  const usedLabel = formatTokenCount(used);
  const maxLabel = formatTokenCount(max);

  let tone = 'normal';
  if (percent >= 90) {
    tone = 'critical';
  } else if (percent >= 75) {
    tone = 'warning';
  }

  return {
    available: true,
    ratio,
    percent,
    tone,
    usedTokens: Math.round(used),
    maxTokens: Math.round(max),
    usedLabel,
    maxLabel,
    tooltipTitle: '컨텍스트 길이:',
    tooltipPercent: `${percent}% 참`,
    tooltipDetail: `${usedLabel}/${maxLabel} 토큰 사용`,
  };
}

/**
 * Normalizes known Antigravity context usage payload shapes into { usedTokens, maxTokens }.
 * Never fabricates values when usage data is unavailable.
 */
export function extractContextUsageFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return null;

  const usedCandidates = [
    payload.estimatedTokensUsed,
    payload.usedTokens,
    payload.contextTokensUsed,
    payload.tokenCount,
    payload.inputTokens,
    payload.usage?.usedTokens,
    payload.usage?.estimatedTokensUsed,
    payload.contextUsage?.usedTokens,
  ];
  const maxCandidates = [
    payload.maxContextTokens,
    payload.maxTokens,
    payload.contextWindowSize,
    payload.contextLimit,
    payload.tokenLimit,
    payload.usage?.maxTokens,
    payload.usage?.maxContextTokens,
    payload.contextUsage?.maxTokens,
  ];

  const used = usedCandidates.find((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0);
  const max = maxCandidates.find((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);

  if (used === undefined || max === undefined) return null;
  return { usedTokens: used, maxTokens: max };
}
