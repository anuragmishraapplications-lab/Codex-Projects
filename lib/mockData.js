import { scoreStock } from './analyzer.js';

const seedMap = {
  'RELIANCE.BO': { base: 2920, drift: 0.35, roe: 0.11, margin: 0.09, growth: 0.07, debt: 0.45, pe: 25 },
  'TCS.BO': { base: 4180, drift: 0.25, roe: 0.42, margin: 0.21, growth: 0.1, debt: 0.05, pe: 29 },
  'HDFCBANK.BO': { base: 1680, drift: 0.28, roe: 0.16, margin: 0.23, growth: 0.12, debt: 0.9, pe: 19 },
  'INFY.BO': { base: 1850, drift: 0.22, roe: 0.33, margin: 0.18, growth: 0.09, debt: 0.08, pe: 27 },
  'ICICIBANK.BO': { base: 1240, drift: 0.31, roe: 0.18, margin: 0.24, growth: 0.14, debt: 0.95, pe: 20 },
  'SBIN.BO': { base: 840, drift: 0.3, roe: 0.16, margin: 0.14, growth: 0.11, debt: 1.2, pe: 12 }
};

function synthPrices(base, drift) {
  let px = base;
  const closes = [];
  for (let i = 0; i < 130; i += 1) {
    const seasonal = Math.sin(i / 8) * base * 0.002;
    const noise = ((i % 7) - 3) * base * 0.0007;
    px = px * (1 + drift / 1000) + seasonal + noise;
    closes.push(Number(px.toFixed(2)));
  }
  return closes;
}

export function buildMockStock(symbol) {
  const template = seedMap[symbol] ?? { base: 900, drift: 0.2, roe: 0.1, margin: 0.08, growth: 0.06, debt: 1, pe: 22 };
  const closes = synthPrices(template.base, template.drift);
  const fundamentals = {
    roe: template.roe,
    profitMargin: template.margin,
    revenueGrowth: template.growth,
    debtToEquity: template.debt,
    trailingPE: template.pe
  };
  const analysis = scoreStock({ closes, fundamentals });
  return {
    symbol,
    shortName: `${symbol.replace('.BO', '')} (simulated)`,
    sector: 'N/A',
    price: closes.at(-1),
    dayChangePct: ((closes.at(-1) - closes.at(-2)) / closes.at(-2)) * 100,
    marketCap: null,
    fundamentals,
    analysis,
    simulated: true
  };
}
