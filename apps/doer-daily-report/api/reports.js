// Read-only feed of Daily Report submissions for Make (and other internal tools).
// Auth: header "Authorization: Bearer <REPORTS_API_TOKEN>".
//
//   GET /api/reports?mode=missed            -> who submitted in the last 36 hours
//   GET /api/reports?mode=missed&date=YYYY-MM-DD -> every submission for that shift date (backfills)
//   GET /api/reports?mode=new&after=<ISO>   -> full reports submitted after <ISO>, oldest first, max 500
//
// Both return { n, items } where items is a JSON *string* (the Make code modules parse it).
const { db, ensureSchema } = require('../lib/db');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const token = process.env.REPORTS_API_TOKEN;
  if (!token || req.headers.authorization !== `Bearer ${token}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const mode = String(req.query.mode || '');
  try {
    await ensureSchema();
    const q = db();

    if (mode === 'missed') {
      // Optional ?date=YYYY-MM-DD: every submission for that shift date (backfills); default = last 36 hours.
      const date = String(req.query.date || '').trim();
      if (date) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
          return res.status(400).json({ error: 'date must be YYYY-MM-DD' });
        }
        const rows = await q`
          SELECT COUNT(*)::int AS n,
                 COALESCE(json_agg(json_build_object('email', lower(email), 'date', shift_date::text))::text, '[]') AS items
          FROM daily_report_submissions
          WHERE shift_date = ${date}::date`;
        return res.status(200).json(rows[0]);
      }
      const rows = await q`
        SELECT COUNT(*)::int AS n,
               COALESCE(json_agg(json_build_object('email', lower(email), 'date', shift_date::text))::text, '[]') AS items
        FROM daily_report_submissions
        WHERE submitted_at >= now() - interval '36 hours'`;
      return res.status(200).json(rows[0]);
    }

    if (mode === 'new') {
      let after = String(req.query.after || '').trim() || '2026-12-03T00:00:00Z';
      if (Number.isNaN(Date.parse(after))) return res.status(400).json({ error: 'after must be an ISO timestamp' });
      // submitted_at is returned with microseconds so the cursor never re-selects the last row.
      const rows = await q`
        SELECT COUNT(*)::int AS n, COALESCE(json_agg(t ORDER BY t.submitted_at)::text, '[]') AS items FROM (
          SELECT to_char(submitted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS submitted_at,
                 email, founder_business, blueprint_phase, shift_date::text AS shift_date, work_types, tasks, total_minutes,
                 struggles, next_shift_plan, day_rating, day_hard_reason
          FROM daily_report_submissions
          WHERE submitted_at > ${after}::timestamptz
          ORDER BY submitted_at
          LIMIT 500) t`;
      return res.status(200).json(rows[0]);
    }

    return res.status(400).json({ error: 'mode must be "missed" or "new"' });
  } catch (e) {
    console.error('reports error', e);
    return res.status(500).json({ error: 'Server error' });
  }
};
