// Hourly (vercel.json "crons"): copies reports not yet in BigQuery from Neon,
// then marks them synced. Safe to re-run: BigQuery insertId = submission_id, and
// the v_daily_report_latest view keeps one row per Doer per shift date.
// Env vars:
//   GCP_SA_KEY   service-account JSON with BigQuery Data Editor on the dataset (sync is skipped until set)
//   BQ_TABLE     optional, default example-project.doer_reports.daily_report_submissions
//   CRON_SECRET  recommended; Vercel sends it as "Authorization: Bearer <secret>" on cron calls
const { BigQuery } = require('@google-cloud/bigquery');
const { unsyncedBatch, markSynced } = require('../lib/db');

const BATCH = 500; // rows per BigQuery insert call

function toBq(r) {
  const iso = (d) => (d instanceof Date ? d.toISOString() : d);
  // Postgres DATE comes back as local midnight; use local parts so the day never shifts.
  const pad = (n) => String(n).padStart(2, '0');
  const day = (d) => (d instanceof Date ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : d);
  return {
    submission_id: r.submission_id,
    submitted_at: iso(r.submitted_at),
    email: r.email,
    founder_business: r.founder_business,
    blueprint_phase: r.blueprint_phase,
    shift_date: day(r.shift_date),
    work_types: r.work_types || [],
    tasks: (typeof r.tasks === 'string' ? JSON.parse(r.tasks) : r.tasks) || [],
    total_minutes: r.total_minutes,
    struggles: r.struggles,
    next_shift_plan: r.next_shift_plan,
    day_rating: r.day_rating,
    day_hard_reason: r.day_hard_reason,
    user_agent: r.user_agent,
    source: r.source,
  };
}

module.exports = async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  if (!process.env.GCP_SA_KEY) {
    console.log('sync-bigquery: GCP_SA_KEY not set, skipping');
    return res.status(200).json({ ok: true, skipped: 'GCP_SA_KEY not set' });
  }

  const key = JSON.parse(process.env.GCP_SA_KEY);
  const [project, dataset, tbl] = (process.env.BQ_TABLE || 'example-project.doer_reports.daily_report_submissions').split('.');
  const table = new BigQuery({ projectId: key.project_id, credentials: key }).dataset(dataset, { projectId: project }).table(tbl);

  let synced = 0;
  try {
    // Keep going until caught up (bounded so one run can't exceed the function time limit).
    for (let round = 0; round < 10; round++) {
      const rows = await unsyncedBatch(2000);
      if (!rows.length) break;
      for (let i = 0; i < rows.length; i += BATCH) {
        const chunk = rows.slice(i, i + BATCH);
        await table.insert(chunk.map((r) => ({ insertId: r.submission_id, json: toBq(r) })), { raw: true });
        await markSynced(chunk.map((r) => r.submission_id));
        synced += chunk.length;
      }
      if (rows.length < 2000) break;
    }
  } catch (e) {
    console.error('sync-bigquery failed after', synced, 'rows:', JSON.stringify(e.errors?.slice?.(0, 3) || e.message));
    return res.status(500).json({ ok: false, synced, error: 'BigQuery sync failed; unsynced rows will retry next hour' });
  }

  console.log('sync-bigquery: synced', synced);
  return res.status(200).json({ ok: true, synced });
};
