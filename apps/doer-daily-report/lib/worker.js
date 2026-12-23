// Builds one doer's summary: read reports for the window + comparison window, compute metrics, ask Claude, save.
const { compute, delta } = require('./metrics');
const { period: periodOf } = require('./periods');
const { summarize } = require('./summarize');
const store = require('./summary-db');

const MAX_ATTEMPTS = 3;

async function processOne(row, deps = {}) {
  const s = { ...store, summarize, ...deps };
  const p = periodOf(row.kind, row.period_start);
  let stored = null; // the numbers don't depend on the AI, so they are kept even if the summary fails
  try {
    const all = await s.reportsFor(row.doer_key, p.cmpStart, p.end);
    const current = all.filter((r) => r.shift_date >= p.start);
    const previous = all.filter((r) => r.shift_date <= p.cmpEnd);
    const metrics = compute(current);
    const prevMetrics = compute(previous);
    const deltaMetrics = delta(metrics, prevMetrics);
    stored = { ...metrics, comparison: prevMetrics, change: deltaMetrics };
    if (!current.length) {
      await s.saveDone(row, { metrics: stored, summary: null, status: 'no_reports' });
      return 'no_reports';
    }
    const roster = (await s.rosterFor(row.doer_key)) || {};
    const doer = { name: roster.name || '', email: roster.email || row.email, founders: roster.founders || [] };
    const out = await s.summarize({ kind: p.kind, period: p, doer, current, previous, metrics, prevMetrics, deltaMetrics });
    await s.saveDone(row, { metrics: stored, summary: out.summary, model: out.model, usage: out.usage });
    return 'done';
  } catch (e) {
    const retry = e.retryable !== false && row.attempts < MAX_ATTEMPTS;
    console.error('summary failed', row.kind, row.period_start, row.doer_key, `attempt ${row.attempts}`, e.message);
    await s.saveError(row, e.message, retry, stored);
    return retry ? 'retry' : 'error';
  }
}

// Run fn over items with at most `limit` in flight, stopping new starts after `deadline` (ms timestamp).
async function pool(items, limit, fn, deadline = Infinity) {
  const results = [];
  let i = 0;
  const next = async () => {
    while (i < items.length && Date.now() < deadline) {
      const k = i++;
      results[k] = await fn(items[k]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, next));
  return results;
}

module.exports = { processOne, pool, MAX_ATTEMPTS };
