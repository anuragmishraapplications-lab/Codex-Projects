import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { scoreStock } from './lib/analyzer.js';
import { buildMockStock } from './lib/mockData.js';

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = join(process.cwd(), 'public');
const DEFAULT_SYMBOLS = ['RELIANCE.BO', 'TCS.BO', 'HDFCBANK.BO', 'INFY.BO', 'ICICIBANK.BO', 'SBIN.BO'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function sendJson(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function fetchYahooJson(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`Yahoo API failed: ${response.status}`);
  return response.json();
}

async function getStockData(symbol) {
  const [quoteData, chartData, summaryData] = await Promise.all([
    fetchYahooJson(`https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(symbol)}`),
    fetchYahooJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=6mo`),
    fetchYahooJson(`https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=defaultKeyStatistics,financialData,summaryDetail`)
  ]);

  const quote = quoteData?.quoteResponse?.result?.[0] ?? {};
  const chart = chartData?.chart?.result?.[0] ?? {};
  const closes = (chart?.indicators?.quote?.[0]?.close ?? []).filter((v) => Number.isFinite(v));

  const fundamentalsRaw = summaryData?.quoteSummary?.result?.[0] ?? {};
  const fundamentals = {
    roe: fundamentalsRaw?.financialData?.returnOnEquity?.raw ?? null,
    profitMargin: fundamentalsRaw?.defaultKeyStatistics?.profitMargins?.raw ?? null,
    revenueGrowth: fundamentalsRaw?.financialData?.revenueGrowth?.raw ?? null,
    debtToEquity: fundamentalsRaw?.financialData?.debtToEquity?.raw,
    trailingPE: fundamentalsRaw?.summaryDetail?.trailingPE?.raw ?? quote?.trailingPE ?? null
  };

  if (closes.length < 30) {
    throw new Error(`Not enough historical data for ${symbol}`);
  }

  const analysis = scoreStock({ closes, fundamentals });

  return {
    symbol,
    shortName: quote.shortName ?? symbol,
    sector: fundamentalsRaw?.defaultKeyStatistics?.sector?.fmt ?? 'N/A',
    price: quote.regularMarketPrice ?? closes.at(-1),
    dayChangePct: quote.regularMarketChangePercent ?? null,
    marketCap: quote.marketCap ?? null,
    fundamentals,
    analysis
  };
}

async function handleApi(req, res, url) {
  if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true });

  if (url.pathname === '/api/analyze') {
    const param = url.searchParams.get('symbols');
    const symbols = (param ? param.split(',') : DEFAULT_SYMBOLS)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 20);

    const settled = await Promise.allSettled(symbols.map((symbol) => getStockData(symbol)));
    const data = [];
    const errors = [];
    settled.forEach((s, index) => {
      if (s.status === 'fulfilled') data.push(s.value);
      else {
        const symbol = symbols[index];
        errors.push({ message: `${symbol}: ${s.reason.message}` });
        data.push(buildMockStock(symbol));
      }
    });

    return sendJson(res, 200, {
      generatedAt: new Date().toISOString(),
      count: data.length,
      data,
      errors,
      disclaimer:
        'Educational insights only, not SEBI-registered investment advice. Market investing includes risk.',
      usedSimulatedFallback: errors.length > 0
    });
  }

  sendJson(res, 404, { error: 'API route not found' });
}

async function serveStatic(req, res, url) {
  let relativePath = url.pathname === '/' ? '/index.html' : url.pathname;
  relativePath = relativePath.replace(/\.\./g, '');
  const filePath = join(PUBLIC_DIR, relativePath);
  try {
    const file = await readFile(filePath);
    const type = MIME_TYPES[extname(filePath)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(file);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, url);
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
    return;
  }

  await serveStatic(req, res, url);
}).listen(PORT, () => {
  console.log(`BSE analyzer running at http://localhost:${PORT}`);
});
