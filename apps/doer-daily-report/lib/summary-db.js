// Neon tables for the per-doer summaries.
//   doer_roster     Doer → DSL from the Master List (refreshed daily)
//   doer_summaries  one row per doer per period (weekly/monthly); doubles as the work queue
const { db, ensureSchema } = require('./db');

let ready;
function ensureSummarySchema() {
  if (!ready) {
    ready = (async () => {
      await ensureSchema();
      const q = db();
      await q`CREATE TABLE IF NOT EXISTS doer_roster (
        doer_key    text PRIMARY KEY,
        email       text NOT NULL,
        employee_id text,
        name        text,
        dsl_name    text,
        dsl_email   text,
        founders    text[],
        matched     boolean,
        active      boolean,
        synced_at   timestamptz NOT NULL DEFAULT now()
      )`;
      await q`CREATE INDEX IF NOT EXISTS doer_roster_dsl_idx ON doer_roster (dsl_email)`;
      await q`CREATE TABLE IF NOT EXISTS doer_summaries (
        kind         text NOT NULL,
        period_start date NOT NULL,
        doer_key     text NOT NULL,
        period_end   date NOT NULL,
        email        text,
        status       text NOT NULL DEFAULT 'pending',
        attempts     integer NOT NULL DEFAULT 0,
        claimed_at   timestamptz,
        metrics      jsonb,
        summary      jsonb,
        model        text,
        usage        jsonb,
        error        text,
        created_at   timestamptz NOT NULL DEFAULT now(),
        updated_at   timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (kind, period_start, doer_key)
      )`;
      await q`CREATE INDEX IF NOT EXISTS doer_summaries_queue_idx ON doer_summaries (status, created_at) WHERE status IN ('pending', 'running')`;
      // Shift-date lookups by doer key (the part before @)
      await q`CREATE INDEX IF NOT EXISTS drs_doer_key_idx ON daily_report_submissions ((split_part(lower(email), '@', 1)), shift_date)`;
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

async function replaceRoster(rows) {
  await ensureSummarySchema();
  if (!rows.length) return 0;
  const q = db();
  const col = (k) => rows.map((r) => r[k] ?? null);
  // founders travel as JSON (Postgres can't unnest an array of arrays into text[] rows)
  await q.transaction([
    q`INSERT INTO doer_roster (doer_key, email, employee_id, name, dsl_name, dsl_email, founders, matched, active, synced_at)
      SELECT k, e, i, n, dn, de, ARRAY(SELECT jsonb_array_elements_text(f)), m, a, now()
      FROM unnest(${col('doer_key')}::text[], ${col('email')}::text[], ${col('employee_id')}::text[], ${col('name')}::text[],
                  ${col('dsl_name')}::text[], ${col('dsl_email')}::text[], ${rows.map((r) => JSON.stringify(r.founders || []))}::jsonb[],
                  ${col('matched')}::boolean[], ${col('active')}::boolean[]) AS t(k, e, i, n, dn, de, f, m, a)
      ON CONFLICT (doer_key) DO UPDATE SET email = EXCLUDED.email, employee_id = EXCLUDED.employee_id, name = EXCLUDED.name,
        dsl_name = EXCLUDED.dsl_name, dsl_email = EXCLUDED.dsl_email, founders = EXCLUDED.founders, matched = EXCLUDED.matched,
        active = EXCLUDED.active, synced_at = now()`,
    q`DELETE FROM doer_roster WHERE doer_key <> ALL(${col('doer_key')}::text[])`,
  ]);
  return rows.length;
}

// Queue a period: every doer with a report in it, plus active matched roster doers with none (stored as no_reports, no AI call).
// keys + force: re-run those doers (demo / corrections).
async function enqueue(p, { keys = null, force = false } = {}) {
  await ensureSummarySchema();
  const q = db();
  const only = keys && keys.length ? keys : null;
  if (force && only) {
    await q`UPDATE doer_summaries SET status = 'pending', attempts = 0, error = NULL, claimed_at = NULL, updated_at = now()
            WHERE kind = ${p.kind} AND period_start = ${p.start}::date AND doer_key = ANY(${only}::text[])`;
  }
  const withReports = await q`
    INSERT INTO doer_summaries (kind, period_start, period_end, doer_key, email, status)
    SELECT ${p.kind}, ${p.start}::date, ${p.end}::date, k, max(e), 'pending' FROM (
      SELECT split_part(lower(email), '@', 1) AS k, lower(email) AS e FROM daily_report_submissions
      WHERE shift_date BETWEEN ${p.start}::date AND ${p.end}::date) s
    WHERE ${only}::text[] IS NULL OR k = ANY(${only}::text[])
    GROUP BY k
    ON CONFLICT (kind, period_start, doer_key) DO UPDATE SET status = 'pending', attempts = 0, error = NULL, updated_at = now()
      -- late first report, or a summary made before the period ended (on-demand demo of the current week/month)
      WHERE doer_summaries.status IN ('no_reports', 'error')
         -- saved before replies were validated: cut off or malformed (no data_gaps, or plan_vs_done not an object)
         OR (doer_summaries.status = 'done' AND (NOT (doer_summaries.summary ? 'data_gaps')
             OR jsonb_typeof(doer_summaries.summary->'plan_vs_done') IS DISTINCT FROM 'object'))
         OR (doer_summaries.status = 'done'
             AND doer_summaries.updated_at < ((doer_summaries.period_end + 1)::timestamp AT TIME ZONE 'Asia/Manila')
             AND now() >= ((doer_summaries.period_end + 1)::timestamp AT TIME ZONE 'Asia/Manila'))
    RETURNING doer_key`;
  const noReports = await q`
    INSERT INTO doer_summaries (kind, period_start, period_end, doer_key, email, status)
    SELECT ${p.kind}, ${p.start}::date, ${p.end}::date, doer_key, email, 'no_reports' FROM doer_roster
    WHERE active AND matched AND (${only}::text[] IS NULL OR doer_key = ANY(${only}::text[]))
    ON CONFLICT DO NOTHING
    RETURNING doer_key`;
  return { queued: withReports.length, no_reports: noReports.length };
}

// Claim up to n queued rows (stale 'running' rows older than 15 minutes are picked up again).
async function claim(n) {
  await ensureSummarySchema();
  return db()`
    UPDATE doer_summaries d SET status = 'running', claimed_at = now(), attempts = d.attempts + 1, updated_at = now()
    FROM (SELECT kind, period_start, doer_key FROM doer_summaries
          WHERE status = 'pending' OR (status = 'running' AND claimed_at < now() - interval '15 minutes')
          ORDER BY created_at LIMIT ${n} FOR UPDATE SKIP LOCKED) c
    WHERE d.kind = c.kind AND d.period_start = c.period_start AND d.doer_key = c.doer_key
    RETURNING d.kind, d.period_start::text AS period_start, d.period_end::text AS period_end, d.doer_key, d.email, d.attempts`;
}

// Put claimed-but-unstarted rows back without using up an attempt.
async function release(rows) {
  for (const r of rows) {
    await db()`UPDATE doer_summaries SET status = 'pending', claimed_at = NULL, attempts = greatest(attempts - 1, 0), updated_at = now()
      WHERE kind = ${r.kind} AND period_start = ${r.period_start}::date AND doer_key = ${r.doer_key} AND status = 'running'`;
  }
}

async function reportsFor(key, from, to) {
  return db()`
    SELECT submitted_at, email, founder_business, blueprint_phase, shift_date::text AS shift_date, work_types, tasks, total_minutes,
           struggles, next_shift_plan, day_rating, day_hard_reason
    FROM daily_report_submissions
    WHERE split_part(lower(email), '@', 1) = ${key} AND shift_date BETWEEN ${from}::date AND ${to}::date
    ORDER BY shift_date, submitted_at`;
}

async function rosterFor(key) {
  const rows = await db()`SELECT * FROM doer_roster WHERE doer_key = ${key}`;
  return rows[0] || null;
}

async function saveDone(row, { metrics, summary, model, usage, status = 'done' }) {
  await db()`UPDATE doer_summaries SET status = ${status}, metrics = ${JSON.stringify(metrics)}::jsonb,
      summary = ${summary ? JSON.stringify(summary) : null}::jsonb, model = ${model || null}, usage = ${usage ? JSON.stringify(usage) : null}::jsonb,
      error = NULL, updated_at = now()
    WHERE kind = ${row.kind} AND period_start = ${row.period_start}::date AND doer_key = ${row.doer_key}`;
}

async function saveError(row, message, retry, metrics = null) {
  await db()`UPDATE doer_summaries SET status = ${retry ? 'pending' : 'error'}, error = ${String(message).slice(0, 1000)},
      metrics = coalesce(${metrics ? JSON.stringify(metrics) : null}::jsonb, metrics), updated_at = now()
    WHERE kind = ${row.kind} AND period_start = ${row.period_start}::date AND doer_key = ${row.doer_key}`;
}

async function periods() {
  await ensureSummarySchema();
  return db()`SELECT kind, period_start::text AS period_start, period_end::text AS period_end, count(*)::int AS doers,
      count(*) FILTER (WHERE status IN ('pending', 'running'))::int AS in_progress
    FROM doer_summaries GROUP BY 1, 2, 3 ORDER BY period_start DESC, kind LIMIT 60`;
}

// Who may open the summaries: admins, and anyone the Master List names as a DSL. Every DSL can see every bucket
// (a buddy DSL covers for an absent one); the page opens on the viewer's own doers and has a DSL filter.
// Matched on the part before @ (sign-in only accepts our own domains): a DSL may sign in with @example.org
// while the Master List has @example.com. Returns the DSL email as the Master List has it, or null.
async function dslEmailFor(email) {
  await ensureSummarySchema();
  const key = String(email || '').toLowerCase().split('@')[0];
  if (!key) return null;
  const rows = await db()`SELECT lower(dsl_email) AS e FROM doer_roster WHERE split_part(lower(dsl_email), '@', 1) = ${key}
    GROUP BY 1 ORDER BY (lower(dsl_email) = ${String(email).toLowerCase()}) DESC, count(*) DESC LIMIT 1`;
  return rows.length ? rows[0].e : null;
}
const isDsl = async (email) => !!(await dslEmailFor(email));
const canSee = (v) => !!(v && (v.admin || v.dsl));

async function listFor(kind, start, v) {
  if (!canSee(v)) return [];
  await ensureSummarySchema();
  return db()`
    SELECT s.doer_key, coalesce(r.email, s.email) AS email, coalesce(r.name, s.email) AS name, r.dsl_name, r.dsl_email, r.founders,
           s.status, s.metrics, s.error, s.summary->>'headline' AS headline,
           s.summary->'recommendations'->'unproductive_flag'->>'flag' AS unproductive,
           s.summary->'recommendations'->'second_doer_flag'->>'flag' AS second_doer,
           CASE WHEN jsonb_typeof(s.summary->'qa_pointers') = 'array' THEN jsonb_array_length(s.summary->'qa_pointers') ELSE 0 END AS qa_count
    FROM doer_summaries s LEFT JOIN doer_roster r ON r.doer_key = s.doer_key
    WHERE s.kind = ${kind} AND s.period_start = ${start}::date
    ORDER BY r.dsl_name NULLS LAST, name`;
}

async function getFor(kind, start, key, v) {
  if (!canSee(v)) return null;
  await ensureSummarySchema();
  const rows = await db()`
    SELECT s.kind, s.period_start::text AS period_start, s.period_end::text AS period_end, s.doer_key, s.status, s.metrics, s.summary,
           s.model, s.usage, s.error, s.updated_at, coalesce(r.email, s.email) AS email, coalesce(r.name, s.email) AS name, r.dsl_name, r.dsl_email, r.founders
    FROM doer_summaries s LEFT JOIN doer_roster r ON r.doer_key = s.doer_key
    WHERE s.kind = ${kind} AND s.period_start = ${start}::date AND s.doer_key = ${key}
`;
  return rows[0] || null;
}

module.exports = { isDsl, dslEmailFor, ensureSummarySchema, replaceRoster, enqueue, claim, release, reportsFor, rosterFor, saveDone, saveError, periods, listFor, getFor };
