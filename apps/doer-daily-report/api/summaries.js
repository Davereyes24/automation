// Read API for the summaries view (signed-in DSLs and admins; Bearer SUMMARIES_API_TOKEN = admin).
//   GET /api/summaries                                   -> periods available
//   GET /api/summaries?kind=weekly&period=2026-12-07     -> doers in that period the viewer can see
//   GET /api/summaries?kind=weekly&period=...&doer=key   -> one doer's summary + the daily reports behind it
const { viewer } = require('../lib/session');
const { periods, listFor, getFor, reportsFor, dslEmailFor } = require('../lib/summary-db');
const { period: periodOf, label } = require('../lib/periods');
const { latestPerDay } = require('../lib/metrics');
const recs = require('../lib/recommendations.json');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const signedIn = viewer(req);
  if (!signedIn) return res.status(401).json({ error: 'Sign in first' });

  try {
    // DSL = named as a DSL in the Master List. DSLs see every bucket (buddy cover); the page defaults to their own.
    const own = await dslEmailFor(signedIn.email); // the viewer's own bucket, as the Master List spells it
    const v = { ...signedIn, dsl: !signedIn.admin && !!own, dsl_email: own };
    const kind = String(req.query.kind || '');
    if (!kind) {
      const rows = await periods();
      return res.status(200).json({ viewer: v, periods: rows.map((r) => ({ ...r, label: label({ kind: r.kind, start: r.period_start }) })) });
    }
    const p = periodOf(kind, String(req.query.period || ''));
    const doer = String(req.query.doer || '').toLowerCase();
    if (!doer) {
      const items = await listFor(kind, p.start, v);
      return res.status(200).json({ viewer: v, period: { ...p, label: label(p) }, items });
    }
    const item = await getFor(kind, p.start, doer, v);
    if (!item) return res.status(404).json({ error: v.admin || v.dsl ? 'Not found' : 'Only DSLs in the Master List can open summaries' });
    const reports = latestPerDay(await reportsFor(doer, p.cmpStart, p.end));
    return res.status(200).json({ period: { ...p, label: label(p) }, item, reports, playbooks: recs.playbooks });
  } catch (e) {
    if (/must be|kind must/.test(e.message)) return res.status(400).json({ error: e.message });
    console.error('summaries api failed', e);
    return res.status(500).json({ error: 'Server error' });
  }
};
