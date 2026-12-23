# Doer Daily Report — Vercel form → Neon Postgres → BigQuery (hourly)

Replaces Typeform `fChnGZJU`. Same questions, same branching (work type → "Which tasks?" for each
selected type → one detail screen per selected task), same work-email rule
(@example.org, @example.com, @example.net). No response cap. Typeform-style one-question view.

```
Doer ──► /api/submit ──► Neon Postgres (daily_report_submissions)   ← source of truth, live immediately
                                   │
                    hourly cron ───┴──► /api/sync-bigquery ──► example-project.doer_reports.daily_report_submissions
```

```
public/index.html        the form (no build step)
api/config.js            GET  /api/config   – questions + branching (lib/form-config.json)
api/submit.js            POST /api/submit   – validates, inserts into Neon, optional Make webhook
api/sync-bigquery.js     hourly cron        – copies unsynced rows to BigQuery, marks them synced
lib/db.js                Neon access; creates the table + indexes on first use
lib/report.js            validation + row shape (tested)
lib/form-config.json     generated from the Typeform – edit here to change questions
sql/create_table.sql     BigQuery table + view (run once before turning the sync on)
```

## Setup

1. **Neon** – Vercel project → Storage → Create → Neon (Postgres) → connect to this project
   (Production + Preview). That sets `DATABASE_URL`. Redeploy. The table is created automatically on the first submission.
2. **CRON_SECRET** – add any random 32+ character string as an env var. Vercel sends it with each cron call;
   the sync endpoint rejects calls without it.
3. **BigQuery (can come later)** – run `sql/create_table.sql`, then add `GCP_SA_KEY` (service-account JSON with
   BigQuery Data Editor on `doer_reports`). Until it's set the hourly sync just skips; reports keep landing in Neon.
4. Optional: `MAKE_WEBHOOK_URL` – every saved report is also POSTed here (reminders, Zoho sync, email copy).

## Data

Neon row = BigQuery row: `submission_id, submitted_at, email, founder_business, shift_date, work_types[],
tasks[{work_type, task, question, answer, minutes}], total_minutes, struggles, next_shift_plan, day_rating,
day_hard_reason, user_agent, source` (+ `synced_to_bq_at` in Neon only).

- Duplicate-safe end to end: `submission_id` is the Postgres primary key and the BigQuery insertId.
- A failed sync leaves rows unsynced; the next hour picks them up.
- Missed-report checks can query Neon directly (live) or BigQuery `v_daily_report_latest` (≤ 1 h behind).

## Read feed for Make (`/api/reports`)

Make's PostgreSQL connector can't connect to Neon, so Make reads reports over HTTP instead.
Set `REPORTS_API_TOKEN` in Vercel (Production). Requests need `Authorization: Bearer <REPORTS_API_TOKEN>`.

- `GET /api/reports?mode=missed` – emails and shift dates submitted in the last 36 hours (missed-report alerts)
- `GET /api/reports?mode=new&after=<ISO timestamp>` – full reports after the cursor, oldest first, max 500 (Zoho Desk sync)

## Doer summaries (weekly + monthly, for DSLs) — `/summaries`

AI coaching summaries per doer, generated from the daily reports (project plan actions 9 and 11). DSLs sign in with
their work Google account (Google sign-in through Doer GO's Supabase project, the same as Doer GO) and see the doers the Master List assigns to them; admins see everyone.

```
06:05 Manila daily ── /api/summaries-plan ──► Master List → doer_roster (Doer → DSL)
                                         └──► queue last week + last month in doer_summaries (idempotent)
every 5 min ───────── /api/summaries-work ──► per doer: reports (Neon) → metrics (code) → Claude → doer_summaries
DSL / admin ───────── /summaries  (+ /api/session, /api/summaries)
```

- **Windows (V1):** weekly = last Mon–Sun, compared with the week before (working days 1–5 vs 6–10); monthly = last
  calendar month vs the month before. Switch to "since last coaching session" once Zoho coaching dates are available (action 17).
- **What's in a summary:** work done, volume vs time, QA pointers (vague / repeated / no output / time mismatch), plan vs
  done (what the doer said they'd do in their "plan for next shift" answers against what they reported), blockers,
  wellbeing, coaching points. Monthly adds the month trend and recommendations: next Blueprint step, playbooks, DU courses,
  unproductive-doer and second-doer flags.
- **Numbers come from code, not the AI** (`lib/metrics.js`): days reported, hours, hours/day, ratings and low-rating days,
  answers under 250 characters (The suggested proposed gate), thin and repeated answers, time per work type, change vs the comparison window.
- **Playbooks and DU courses** are only ever named from `lib/recommendations.json`; while it is empty the summaries say none are listed.
- Doers are keyed by the part of the email before `@` (same as the Make automations), so @example.net and
  @example.org reports from one doer are merged. Doers who are active + Matched in the Master List but have no
  reports in the period are listed as "No reports" without an AI call.
- Monthly summaries are queued from the 1st (first automatic one: December, on 1 Jan). Periods before `SUMMARIES_FROM`
  (default 2026-12-01, when Neon data starts) are skipped by the daily run. An admin can generate the current week or month
  early for a demo; those summaries are redone automatically once the period is over.

### Setup (Vercel → Settings → Environment Variables, Production)

| Variable | What |
| --- | --- |
| `ANTHROPIC_API_KEY` | Claude API key. Until it's set the worker skips. |
| `SUMMARY_MODEL` | optional, default `claude-haiku-5-5` (`claude-sonnet-5-5` until 23 Dec 2026) |
| `SUMMARY_CONCURRENCY` | optional, default 6 summaries in parallel |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Optional. Default to Doer GO's Supabase project (public values). In that project, Authentication → URL Configuration → Redirect URLs must include `https://doer-daily-report.vercel.app/summaries` |
| `SESSION_SECRET` | any random string of 32+ characters |
| `ADMIN_EMAILS` | comma-separated emails that see every doer and can (re-)generate |
| `GCP_SA_KEY` | already used by the BigQuery sync. Share the Master List sheet with its `client_email` as **Viewer** for the roster. |
| `SUMMARIES_API_TOKEN` | optional; `Authorization: Bearer <token>` gives read access to `/api/summaries` (e.g. an internal RAG) |

Run on demand (admin, signed in on `/summaries`, or `Authorization: Bearer <CRON_SECRET>`):

```
POST /api/summaries-plan  {"kind":"weekly","period":"2026-12-07","doers":["ana.cruz@example.org"],"force":true,"syncRoster":true}
```

The worker picks queued rows up within 5 minutes. Tables (`doer_roster`, `doer_summaries`) are created on first use.

## Mood dashboard — `/summaries#mood`

Average day rating, 1–5 breakdown, weekly trend, reasons per rating and a DSL breakdown, for the same people who can open the summaries.

- `/api/mood` counts one rating per doer per shift date, live from Neon. It doesn't depend on the AI summaries.
- `/api/mood-work` (hourly) sorts each "What's the main reason for your rating?" comment into one theme from `lib/mood.js` and saves only the theme in `mood_reasons`.
  "None", "N/A" and similar are settled in code; the rest go to Claude in batches of 40. Env: `ANTHROPIC_API_KEY`, `MOOD_MODEL` (optional, default `claude-haiku-5-5`).
- The form tells doers that DSLs and Doer Success admins read their answer, so the dashboard shows counts only, and a reason needs at least 3 reports in a rating to be named.
- Every DSL can see every team (buddy cover), but Summaries and Mood both open on the DSL's own team. DSLs are matched on the part of the email before `@`, so it doesn't matter which work domain they sign in with.
- **Suggested actions:** once a week or month is over and its comments are sorted, `/api/mood-work` makes one Claude call for the whole period
  (`lib/mood-insights.js`) and saves the result in `mood_insights`. Admins can write them again from the page. Claude gets the totals and up to
  20 comments per reason, without names or emails; health and personal comments are never sent, only their count. Env: `MOOD_INSIGHTS_MODEL` (optional, default `claude-haiku-5-5`).
