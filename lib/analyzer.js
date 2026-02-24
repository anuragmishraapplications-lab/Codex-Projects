const safe = (value, fallback = null) => (Number.isFinite(value) ? value : fallback);

export function calcSMA(closes, period) {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  const sum = slice.reduce((acc, x) => acc + x, 0);
  return sum / period;
}

export function calcRSI(closes, period = 14) {
  if (closes.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = closes.length - period; i < closes.length; i += 1) {
    const delta = closes[i] - closes[i - 1];
    if (delta >= 0) gains += delta;
    else losses += Math.abs(delta);
  }
  if (losses === 0) return 100;
  const rs = gains / losses;
  return 100 - 100 / (1 + rs);
}

export function detectPatterns(closes, sma20, sma50) {
  const patterns = [];
  if (closes.length < 60) return patterns;

  const latest = closes[closes.length - 1];
  const prev = closes[closes.length - 2];
  const recentHigh = Math.max(...closes.slice(-20, -1));

  if (sma20 && sma50 && sma20 > sma50) patterns.push('Golden-cross momentum (SMA20 > SMA50)');
  if (latest > recentHigh) patterns.push('20-day breakout');
  if (sma20 && prev < sma20 && latest > sma20) patterns.push('Bullish pullback reclaim of SMA20');

  return patterns;
}

export function scoreStock({ closes, fundamentals }) {
  const latest = closes.at(-1);
  const prevMonth = closes.at(-21) ?? closes[0];
  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const rsi14 = calcRSI(closes, 14);

  const momentumScore = latest && prevMonth ? Math.max(-20, Math.min(20, ((latest - prevMonth) / prevMonth) * 100)) : 0;
  let technicalScore = 0;
  if (sma20 && sma50 && latest > sma20 && sma20 > sma50) technicalScore += 25;
  if (rsi14 && rsi14 >= 45 && rsi14 <= 70) technicalScore += 12;
  if (rsi14 && rsi14 > 75) technicalScore -= 8;

  let fundamentalScore = 0;
  const { roe, profitMargin, revenueGrowth, debtToEquity, trailingPE } = fundamentals;
  if (roe !== null) fundamentalScore += roe > 15 ? 18 : roe > 10 ? 9 : -5;
  if (profitMargin !== null) fundamentalScore += profitMargin > 0.12 ? 14 : profitMargin > 0.06 ? 8 : -6;
  if (revenueGrowth !== null) fundamentalScore += revenueGrowth > 0.1 ? 14 : revenueGrowth > 0.03 ? 6 : -5;
  if (debtToEquity !== null) fundamentalScore += debtToEquity < 0.8 ? 10 : debtToEquity < 1.5 ? 4 : -8;
  if (trailingPE !== null) fundamentalScore += trailingPE > 0 && trailingPE < 30 ? 8 : -4;

  const patternNotes = detectPatterns(closes, sma20, sma50);
  const patternScore = patternNotes.length * 6;

  const total = safe(technicalScore + fundamentalScore + patternScore + momentumScore, 0);

  let recommendation = 'HOLD';
  if (total >= 55) recommendation = 'STRONG BUY';
  else if (total >= 40) recommendation = 'BUY';
  else if (total < 20) recommendation = 'AVOID';

  return {
    technicals: {
      sma20: safe(sma20),
      sma50: safe(sma50),
      rsi14: safe(rsi14),
      monthMomentumPct: safe(momentumScore)
    },
    scores: {
      technical: safe(technicalScore, 0),
      fundamental: safe(fundamentalScore, 0),
      pattern: safe(patternScore, 0),
      total: safe(total, 0)
    },
    patterns: patternNotes,
    recommendation,
    confidence: Math.max(5, Math.min(98, Math.round(45 + total / 1.8)))
  };
}
