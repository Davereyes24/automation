// Mood dashboard (signed-in DSLs and admins, same access as /api/summaries). Counts only, never comments.
//   GET  /api/mood?kind=weekly&period=2026-12-14[&dsl=<dsl email>|__none]
//   POST /api/mood {kind, period}  -> admins: (re)write the suggested actions for that period (one Claude call)
const { viewer } = require('../lib/session');
const { isDsl } = require('../lib/summary-db');
const { period: periodOf, label, mondayOf, addDays } = require('../lib/periods');
const { moodData, insightsFor } = require('../lib/mood-db');
const { writeInsights } = require('../lib/mood-actions');
const { aggregate } = require('../lib/mood');

const DATA_FROM = process.env.SUMMARIES_FROM || '2026-12-01';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'GET or POST only' });
  const v = viewer(req);
  if (!v) return res.status(401).json({ error: 'Sign in first' });
  if (req.method === 'POST') {
    if (!v.admin) return res.status(403).json({ error: 'Admins only' });
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
    try {
      await writeInsights(periodOf(String(b?.kind || 'weekly'), String(b?.period || '')));
      return res.status(200).json({ ok: true });
    } catch (e) {
      console.error('mood actions failed', e.message);
      return res.status(/must be/.test(e.message) ? 400 : 502).json({ error: e.message });
    }
  }
  try {
    if (!v.admin && !(await isDsl(v.email))) return res.status(403).json({ error: 'Only DSLs in the Master List can open the mood dashboard' });
    const p = periodOf(String(req.query.kind || 'weekly'), String(req.query.period || ''));
    const dsl = String(req.query.dsl || '').toLowerCase();
    const eightWeeks = addDays(mondayOf(p.end), -49);
    const [data, ins] = await Promise.all([moodData(p, dsl, eightWeeks < DATA_FROM ? DATA_FROM : eightWeeks), insightsFor(p.kind, p.start)]);
    return res.status(200).json({ period: { ...p, label: label(p) }, ...aggregate({ ...data, dsl }),
      insights: ins && ins.data ? { ...ins.data, updated_at: ins.updated_at } : null });
  } catch (e) {
    if (/must be/.test(e.message)) return res.status(400).json({ error: e.message });
    console.error('mood api failed', e);
    return res.status(500).json({ error: 'Server error' });
  }
};
