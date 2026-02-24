import test from 'node:test';
import assert from 'node:assert/strict';
import { calcRSI, calcSMA, scoreStock } from '../lib/analyzer.js';

test('SMA computes correctly', () => {
  assert.equal(calcSMA([1, 2, 3, 4, 5], 5), 3);
});

test('RSI stays within expected bounds', () => {
  const rsi = calcRSI([1,2,3,4,5,6,7,8,9,10,9,8,9,10,11], 14);
  assert.ok(rsi >= 0 && rsi <= 100);
});

test('scoreStock returns recommendation', () => {
  const closes = Array.from({ length: 100 }, (_, i) => 100 + i * 0.6);
  const scored = scoreStock({
    closes,
    fundamentals: {
      roe: 0.2,
      profitMargin: 0.15,
      revenueGrowth: 0.12,
      debtToEquity: 0.7,
      trailingPE: 22
    }
  });
  assert.equal(scored.recommendation, 'STRONG BUY');
  assert.ok(scored.confidence > 50);
});
