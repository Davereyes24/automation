// POST /api/submit — validates a Daily Report and saves it to Neon Postgres.
// BigQuery gets it from the hourly sync (api/sync-bigquery.js).
// Env vars:
//   DATABASE_URL      set by the Neon integration
//   MAKE_WEBHOOK_URL  optional; each saved report is also POSTed here (reminders, Zoho sync, email copy)
const crypto = require('crypto');
const { buildRow } = require('../lib/report');
const { insertReport } = require('../lib/db');

async function notifyWebhook(row) {
  const url = process.env.MAKE_WEBHOOK_URL;
  if (!url) return 'skipped';
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(8000),
    });
    return r.ok ? 'sent' : `http_${r.status}`;
  } catch {
    return 'failed';
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }

  const { errors, row } = buildRow(body, {
    newId: crypto.randomUUID(),
    userAgent: req.headers['user-agent'],
  });
  if (errors) return res.status(400).json({ ok: false, errors });

  try {
    await insertReport(row);
  } catch (e) {
    console.error('Neon insert failed', e.message);
    return res.status(500).json({ ok: false, error: 'Your report could not be saved. Please try again in a minute.' });
  }

  const webhook = await notifyWebhook(row);
  if (webhook !== 'sent' && webhook !== 'skipped') console.error('Webhook', webhook, row.submission_id);

  return res.status(200).json({ ok: true, submissionId: row.submission_id });
};
