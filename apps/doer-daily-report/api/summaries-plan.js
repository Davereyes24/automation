// Daily cron (vercel.json, 06:05 Manila): refresh the Doer → DSL roster from the Master List,
// then queue the last completed week and month (idempotent; doers already queued are left alone).
//
// Manual run (demo / re-run), as an admin or with the cron secret:
//   POST /api/summaries-plan  {"kind":"weekly","period":"2026-12-07","doers":["ana.cruz"],"force":true}
//   kind: weekly | monthly; period: any date in the week/month; doers: emails or the part before @ (omit = everyone)
const { lastCompleted, period: periodOf } = require('../lib/periods');
const { fetchMasterList, parseRoster, keyOf } = require('../lib/roster');
const { replaceRoster, enqueue } = require('../lib/summary-db');
const { viewer } = require('../lib/session');
const { todayPH } = require('../lib/periods');

// Neon only has reports from the Vercel form (live 4 Dec 2026). The daily run skips periods that start earlier,
// so November isn't filled with "No reports". Admins can still queue any period by hand.
const DATA_FROM = process.env.SUMMARIES_FROM || '2026-12-01';

function authorized(req) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization === `Bearer ${secret}`) return true;
  const v = viewer(req);
  return !!(v && v.admin);
}

async function syncRoster() {
  try {
    const n = await replaceRoster(parseRoster(await fetchMasterList(), todayPH()));
    return { ok: true, doers: n };
  } catch (e) {
    console.error('roster sync failed:', e.message);
    return { ok: false, error: e.message }; // summaries still run; DSL filtering uses the last good roster
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!authorized(req)) return res.status(401).json({ ok: false, error: 'Unauthorized' });

  try {
    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
      b = b || {};
      const p = periodOf(String(b.kind || 'weekly'), String(b.period || lastCompleted(String(b.kind || 'weekly')).start));
      const keys = Array.isArray(b.doers) ? b.doers.map(keyOf).filter(Boolean) : null;
      const roster = b.syncRoster ? await syncRoster() : undefined;
      const queued = await enqueue(p, { keys, force: !!b.force });
      return res.status(200).json({ ok: true, period: p, roster, ...queued });
    }

    const roster = await syncRoster();
    const out = {};
    for (const kind of ['weekly', 'monthly']) {
      const p = lastCompleted(kind);
      out[kind] = p.start < DATA_FROM ? { period: p.start, skipped: `before ${DATA_FROM}` } : { period: p.start, ...(await enqueue(p)) };
    }
    console.log('summaries-plan', JSON.stringify({ roster, ...out }));
    return res.status(200).json({ ok: true, roster, ...out });
  } catch (e) {
    console.error('summaries-plan failed', e);
    return res.status(e.message?.includes('must be') ? 400 : 500).json({ ok: false, error: e.message });
  }
};
