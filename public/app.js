const rows = document.querySelector('#rows');
const cards = document.querySelector('#cards');
const statusEl = document.querySelector('#status');
const symbolsInput = document.querySelector('#symbols');
const btn = document.querySelector('#analyzeBtn');

const recClass = (rec) => {
  if (rec.includes('BUY')) return 'buy';
  if (rec === 'HOLD') return 'hold';
  return 'avoid';
};

function render(data) {
  const sorted = [...data].sort((a, b) => b.analysis.scores.total - a.analysis.scores.total);
  rows.innerHTML = sorted
    .map(
      (s) => `<tr>
        <td>${s.symbol}</td>
        <td>₹${Number(s.price ?? 0).toFixed(2)}</td>
        <td>${(s.dayChangePct ?? 0).toFixed(2)}%</td>
        <td>${s.analysis.scores.total.toFixed(1)}</td>
        <td><span class="tag ${recClass(s.analysis.recommendation)}">${s.analysis.recommendation}</span></td>
        <td>${s.analysis.confidence}%</td>
      </tr>`
    )
    .join('');

  cards.innerHTML = sorted
    .slice(0, 6)
    .map(
      (s) => `<article class="card">
        <h3>${s.shortName} (${s.symbol})</h3>
        <p><strong>Signal:</strong> <span class="tag ${recClass(s.analysis.recommendation)}">${s.analysis.recommendation}</span></p>
        <p>Score: ${s.analysis.scores.total.toFixed(1)} | RSI: ${(s.analysis.technicals.rsi14 ?? 0).toFixed(1)}</p>
        <p>Momentum(1M): ${(s.analysis.technicals.monthMomentumPct ?? 0).toFixed(2)}%</p>
        <ul>${s.analysis.patterns.map((p) => `<li>${p}</li>`).join('') || '<li>No strong chart pattern detected</li>'}</ul>
      </article>`
    )
    .join('');
}

async function analyze() {
  const symbols = symbolsInput.value.trim();
  statusEl.textContent = 'Loading market data from Yahoo Finance...';
  btn.disabled = true;
  try {
    const res = await fetch(`/api/analyze?symbols=${encodeURIComponent(symbols)}`);
    const payload = await res.json();
    render(payload.data);
    const mode = payload.usedSimulatedFallback ? ' (Yahoo unreachable → showing simulated fallback for failed symbols)' : '';
    statusEl.textContent = `Updated ${payload.count} symbols at ${new Date(payload.generatedAt).toLocaleTimeString()}.${mode}`;
  } catch (err) {
    statusEl.textContent = `Failed to analyze: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
}

btn.addEventListener('click', analyze);
analyze();
setInterval(analyze, 60000);
