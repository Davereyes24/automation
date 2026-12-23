-- Run once in the BigQuery console (project example-project) before going live.
CREATE TABLE IF NOT EXISTS `example-project.doer_reports.daily_report_submissions` (
  submission_id     STRING    NOT NULL,
  submitted_at      TIMESTAMP NOT NULL,
  email             STRING    NOT NULL,
  founder_business  STRING,
  blueprint_phase   STRING,
  shift_date        DATE,
  work_types        ARRAY<STRING>,
  tasks             ARRAY<STRUCT<
                      work_type STRING,
                      task      STRING,
                      question  STRING,
                      answer    STRING,
                      minutes   INT64>>,
  total_minutes     INT64,
  struggles         STRING,
  next_shift_plan   STRING,
  day_rating        INT64,
  day_hard_reason   STRING,
  user_agent        STRING,
  source            STRING
)
PARTITION BY DATE(submitted_at)
CLUSTER BY email
OPTIONS (description = 'Doer Daily Report submissions from the Vercel form (replaces Typeform fChnGZJU).');

-- Handy view for the missed-report check: one row per Doer per shift date.
CREATE OR REPLACE VIEW `example-project.doer_reports.v_daily_report_latest` AS
SELECT * EXCEPT(rn) FROM (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY email, shift_date ORDER BY submitted_at DESC) rn
  FROM `example-project.doer_reports.daily_report_submissions`
) WHERE rn = 1;
