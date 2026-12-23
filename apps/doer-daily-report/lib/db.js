// Neon Postgres access. DATABASE_URL is set automatically when Neon is connected
// to the Vercel project (Storage → Neon). The table is created on first use.
const { neon } = require('@neondatabase/serverless');

let sql;
let ready;

function db() {
  if (!sql) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (connect Neon to this Vercel project)');
    sql = neon(process.env.DATABASE_URL);
  }
  return sql;
}

function ensureSchema() {
  if (!ready) {
    const q = db();
    ready = (async () => {
      await q`CREATE TABLE IF NOT EXISTS daily_report_submissions (
        submission_id    uuid PRIMARY KEY,
        submitted_at     timestamptz NOT NULL DEFAULT now(),
        email            text NOT NULL,
        founder_business text,
        shift_date       date,
        work_types       text[],
        tasks            jsonb,
        total_minutes    integer,
        struggles        text,
        next_shift_plan  text,
        day_rating       smallint,
        day_hard_reason  text,
        user_agent       text,
        source           text,
        synced_to_bq_at  timestamptz
      )`;
      // Added Dec 2026; older rows have no phase (NULL).
      await q`ALTER TABLE daily_report_submissions ADD COLUMN IF NOT EXISTS blueprint_phase text`;
      await q`CREATE INDEX IF NOT EXISTS drs_email_shift_idx ON daily_report_submissions (email, shift_date)`;
      await q`CREATE INDEX IF NOT EXISTS drs_unsynced_idx ON daily_report_submissions (submitted_at) WHERE synced_to_bq_at IS NULL`;
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// Insert one report. ON CONFLICT makes retries/double-clicks harmless.
async function insertReport(r) {
  await ensureSchema();
  const q = db();
  await q`INSERT INTO daily_report_submissions
    (submission_id, submitted_at, email, founder_business, blueprint_phase, shift_date, work_types, tasks, total_minutes,
     struggles, next_shift_plan, day_rating, day_hard_reason, user_agent, source)
    VALUES (${r.submission_id}, ${r.submitted_at}, ${r.email}, ${r.founder_business}, ${r.blueprint_phase}, ${r.shift_date},
     ${r.work_types}, ${JSON.stringify(r.tasks)}::jsonb, ${r.total_minutes}, ${r.struggles}, ${r.next_shift_plan},
     ${r.day_rating}, ${r.day_hard_reason}, ${r.user_agent}, ${r.source})
    ON CONFLICT (submission_id) DO NOTHING`;
}

async function unsyncedBatch(limit = 2000) {
  await ensureSchema();
  return db()`SELECT * FROM daily_report_submissions WHERE synced_to_bq_at IS NULL ORDER BY submitted_at LIMIT ${limit}`;
}

async function markSynced(ids) {
  if (!ids.length) return;
  await db()`UPDATE daily_report_submissions SET synced_to_bq_at = now() WHERE submission_id = ANY(${ids}::uuid[])`;
}

module.exports = { db, ensureSchema, insertReport, unsyncedBatch, markSynced };
