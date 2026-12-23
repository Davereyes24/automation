// Every 5 minutes (vercel.json): works through queued summaries until ~4 minutes have passed.
// Env: ANTHROPIC_API_KEY, SUMMARY_MODEL (optional), SUMMARY_CONCURRENCY (optional, default 6), CRON_SECRET.
const { claim, release } = require('../lib/summary-db');
const { processOne, pool } = require('../lib/worker');

const BUDGET_MS = 240e3; // stop starting new summaries after 4 min (function limit is 5)

module.exports = async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ ok: false, error: 'Unauthorized' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(200).json({ ok: true, skipped: 'ANTHROPIC_API_KEY not set' });

  const started = Date.now();
  const deadline = started + BUDGET_MS;
  const concurrency = Math.max(1, Math.min(20, parseInt(process.env.SUMMARY_CONCURRENCY || '6', 10)));
  const counts = { done: 0, no_reports: 0, retry: 0, error: 0 };
  try {
    while (Date.now() < deadline - 60e3) {
      const rows = await claim(concurrency * 2);
      if (!rows.length) break;
      const results = await pool(rows, concurrency, (r) => processOne(r), deadline);
      for (const r of results) if (r) counts[r]++;
      const unstarted = rows.filter((_, i) => results[i] === undefined);
      if (unstarted.length) { await release(unstarted); break; }
    }
  } catch (e) {
    console.error('summaries-work failed', e);
    return res.status(500).json({ ok: false, ...counts, error: e.message });
  }
  console.log('summaries-work', JSON.stringify(counts), `${Math.round((Date.now() - started) / 1000)}s`);
  return res.status(200).json({ ok: true, ...counts });
};
