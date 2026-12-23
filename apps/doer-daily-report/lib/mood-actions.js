// Writes the suggested actions for one period: totals + comments from Neon -> Claude -> mood_insights.
const { label, lastCompleted } = require('./periods');
const { aggregate } = require('./mood');
const { suggest } = require('./mood-insights');
const store = require('./mood-db');

const DATA_FROM = process.env.SUMMARIES_FROM || '2026-12-01';
const MAX_AUTO_ATTEMPTS = 3;

async function writeInsights(p, deps = {}) {
  const s = { ...store, suggest, ...deps };
  try {
    const stats = aggregate(await s.moodData(p, '', p.start));
    if (stats.unsorted) throw new Error('Comments are still being sorted. Try again after the next hourly run (20 past).');
    const out = await s.suggest({ label: label(p), stats, comments: await s.commentsFor(p) });
    await s.saveInsights(p.kind, p.start, out);
    return out;
  } catch (e) {
    await s.saveInsights(p.kind, p.start, { error: e.message.slice(0, 500) });
    throw e;
  }
}

// Hourly: write them once for the last completed week and month, giving up after a few failures.
async function autoInsights(deps = {}, now = new Date()) {
  const s = { ...store, ...deps };
  const out = {};
  for (const kind of ['weekly', 'monthly']) {
    const p = lastCompleted(kind, now);
    if (p.start < DATA_FROM) continue;
    const have = await s.insightsFor(kind, p.start);
    if (have && (have.data || have.attempts >= MAX_AUTO_ATTEMPTS)) continue;
    try { await writeInsights(p, deps); out[kind] = 'written'; } catch (e) { out[kind] = e.message; }
  }
  return out;
}

module.exports = { writeInsights, autoInsights, MAX_AUTO_ATTEMPTS };
