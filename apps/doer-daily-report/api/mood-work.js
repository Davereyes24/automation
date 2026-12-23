// Hourly (vercel.json): sorts new day-rating comments into themes for the mood dashboard, then writes the
// suggested actions once for the last completed week and month.
const { unsorted, saveThemes } = require('../lib/mood-db');
const { classify, isEmptyReason, BATCH } = require('../lib/mood');
const { pool } = require('../lib/worker');
const { autoInsights } = require('../lib/mood-actions');

const BUDGET_MS = 200e3;

module.exports = async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ ok: false, error: 'Unauthorized' });
  const deadline = Date.now() + BUDGET_MS;
  const counts = { no_reason: 0, sorted: 0 };
  try {
    while (Date.now() < deadline) {
      const rows = await unsorted(800);
      if (!rows.length) break;
      const empty = rows.filter((r) => isEmptyReason(r.day_hard_reason));
      await saveThemes(empty.map((r) => ({ submission_id: r.submission_id, theme: 'none' })));
      counts.no_reason += empty.length;
      const rest = rows.filter((r) => !isEmptyReason(r.day_hard_reason));
      if (rest.length && !process.env.ANTHROPIC_API_KEY) return res.status(200).json({ ok: true, ...counts, skipped: 'ANTHROPIC_API_KEY not set' });
      const batches = [];
      for (let i = 0; i < rest.length; i += BATCH) batches.push(rest.slice(i, i + BATCH));
      let saved = 0;
      await pool(batches, 3, async (b) => { const t = await classify(b); await saveThemes(t); saved += t.length; }, deadline);
      counts.sorted += saved;
      if (!empty.length && !saved) break; // no progress: leave the rest for the next run
    }
  } catch (e) {
    console.error('mood-work failed', e.message);
    return res.status(500).json({ ok: false, ...counts, error: e.message });
  }
  try { counts.actions = await autoInsights(); } catch (e) { console.error('mood actions failed', e.message); }
  console.log('mood-work', JSON.stringify(counts));
  return res.status(200).json({ ok: true, ...counts });
};
