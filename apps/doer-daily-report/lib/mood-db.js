// Neon queries for the mood dashboard. mood_reasons holds one theme per report that has a comment;
// mood_insights holds the suggested actions, one row per week or month.
const { db } = require('./db');
const { ensureSummarySchema } = require('./summary-db');

let ready;
function ensureMoodSchema() {
  if (!ready) {
    ready = (async () => {
      await ensureSummarySchema();
      await db()`CREATE TABLE IF NOT EXISTS mood_reasons (
        submission_id uuid PRIMARY KEY,
        theme         text NOT NULL,
        created_at    timestamptz NOT NULL DEFAULT now()
      )`;
      await db()`CREATE TABLE IF NOT EXISTS mood_insights (
        kind         text NOT NULL,
        period_start date NOT NULL,
        data         jsonb,
        model        text,
        usage        jsonb,
        error        text,
        attempts     integer NOT NULL DEFAULT 0,
        updated_at   timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (kind, period_start)
      )`;
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// Newest first, so the week people are looking at is sorted before the backlog.
async function unsorted(limit) {
  await ensureMoodSchema();
  return db()`SELECT s.submission_id::text AS submission_id, s.day_rating, s.day_hard_reason
    FROM daily_report_submissions s LEFT JOIN mood_reasons m ON m.submission_id = s.submission_id
    WHERE m.submission_id IS NULL AND s.day_rating BETWEEN 1 AND 5 AND s.day_hard_reason IS NOT NULL
    ORDER BY s.submitted_at DESC LIMIT ${limit}`;
}

async function saveThemes(rows) {
  if (!rows.length) return;
  await db()`INSERT INTO mood_reasons (submission_id, theme)
    SELECT * FROM unnest(${rows.map((r) => r.submission_id)}::uuid[], ${rows.map((r) => r.theme)}::text[])
    ON CONFLICT (submission_id) DO NOTHING`;
}

// One rating per doer per shift date (the latest submission), like the summaries.
async function moodData(p, dsl, trendFrom) {
  await ensureMoodSchema();
  const q = db();
  const [cells, prev, trend, doers] = await Promise.all([
    q`WITH r AS (
        SELECT DISTINCT ON (split_part(lower(email), '@', 1), shift_date) split_part(lower(email), '@', 1) AS k, submission_id, day_rating, day_hard_reason
        FROM daily_report_submissions WHERE shift_date BETWEEN ${p.start}::date AND ${p.end}::date
        ORDER BY split_part(lower(email), '@', 1), shift_date, submitted_at DESC)
      SELECT coalesce(lower(d.dsl_email), '') AS dsl_email, max(d.dsl_name) AS dsl_name, r.day_rating::int AS rating,
             CASE WHEN r.day_hard_reason IS NULL THEN 'none' ELSE m.theme END AS theme, count(*)::int AS n
      FROM r LEFT JOIN doer_roster d ON d.doer_key = r.k LEFT JOIN mood_reasons m ON m.submission_id = r.submission_id
      WHERE r.day_rating BETWEEN 1 AND 5 GROUP BY 1, 3, 4`,
    q`WITH r AS (
        SELECT DISTINCT ON (split_part(lower(email), '@', 1), shift_date) split_part(lower(email), '@', 1) AS k, day_rating
        FROM daily_report_submissions WHERE shift_date BETWEEN ${p.cmpStart}::date AND ${p.cmpEnd}::date
        ORDER BY split_part(lower(email), '@', 1), shift_date, submitted_at DESC)
      SELECT r.day_rating::int AS rating, count(*)::int AS n FROM r LEFT JOIN doer_roster d ON d.doer_key = r.k
      WHERE r.day_rating BETWEEN 1 AND 5 AND (${dsl} = '' OR coalesce(lower(d.dsl_email), '') = CASE WHEN ${dsl} = '__none' THEN '' ELSE ${dsl} END) GROUP BY 1`,
    q`WITH r AS (
        SELECT DISTINCT ON (split_part(lower(email), '@', 1), shift_date) split_part(lower(email), '@', 1) AS k, shift_date, day_rating
        FROM daily_report_submissions WHERE shift_date BETWEEN ${trendFrom}::date AND ${p.end}::date
        ORDER BY split_part(lower(email), '@', 1), shift_date, submitted_at DESC)
      SELECT date_trunc('week', r.shift_date)::date::text AS week, r.day_rating::int AS rating, count(*)::int AS n
      FROM r LEFT JOIN doer_roster d ON d.doer_key = r.k
      WHERE r.day_rating BETWEEN 1 AND 5 AND (${dsl} = '' OR coalesce(lower(d.dsl_email), '') = CASE WHEN ${dsl} = '__none' THEN '' ELSE ${dsl} END) GROUP BY 1, 2`,
    q`SELECT count(DISTINCT split_part(lower(s.email), '@', 1))::int AS n
      FROM daily_report_submissions s LEFT JOIN doer_roster d ON d.doer_key = split_part(lower(s.email), '@', 1)
      WHERE s.shift_date BETWEEN ${p.start}::date AND ${p.end}::date AND s.day_rating BETWEEN 1 AND 5
        AND (${dsl} = '' OR coalesce(lower(d.dsl_email), '') = CASE WHEN ${dsl} = '__none' THEN '' ELSE ${dsl} END)`,
  ]);
  return { cells, prev, trend, doers: doers[0].n };
}

// Sorted comments of a period (latest report per doer per shift date), without who wrote them.
async function commentsFor(p) {
  await ensureMoodSchema();
  return db()`WITH r AS (
      SELECT DISTINCT ON (split_part(lower(email), '@', 1), shift_date) submission_id, day_rating, day_hard_reason
      FROM daily_report_submissions WHERE shift_date BETWEEN ${p.start}::date AND ${p.end}::date
      ORDER BY split_part(lower(email), '@', 1), shift_date, submitted_at DESC)
    SELECT m.theme, r.day_rating::int AS rating, r.day_hard_reason AS text
    FROM r JOIN mood_reasons m ON m.submission_id = r.submission_id
    WHERE m.theme <> 'none' AND r.day_rating BETWEEN 1 AND 5 ORDER BY r.day_rating, r.submission_id`;
}

async function insightsFor(kind, start) {
  await ensureMoodSchema();
  const rows = await db()`SELECT data, model, error, attempts, updated_at FROM mood_insights WHERE kind = ${kind} AND period_start = ${start}::date`;
  return rows[0] || null;
}

// A failed refresh keeps the last good suggestions.
async function saveInsights(kind, start, { data = null, model = null, usage = null, error = null }) {
  await db()`INSERT INTO mood_insights (kind, period_start, data, model, usage, error, attempts)
    VALUES (${kind}, ${start}::date, ${data ? JSON.stringify(data) : null}::jsonb, ${model}, ${usage ? JSON.stringify(usage) : null}::jsonb, ${error}, 1)
    ON CONFLICT (kind, period_start) DO UPDATE SET data = coalesce(EXCLUDED.data, mood_insights.data), model = coalesce(EXCLUDED.model, mood_insights.model),
      usage = coalesce(EXCLUDED.usage, mood_insights.usage), error = EXCLUDED.error, attempts = mood_insights.attempts + 1, updated_at = now()`;
}

module.exports = { ensureMoodSchema, unsorted, saveThemes, moodData, commentsFor, insightsFor, saveInsights };
