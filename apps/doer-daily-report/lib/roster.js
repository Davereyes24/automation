// Doer → DSL roster from the Master List (same sheet and columns the Make alerts and Zoho sync use).
// Env: GCP_SA_KEY (service-account JSON; share the Master List with its client_email as Viewer),
//      MASTER_LIST_SHEET_ID (optional), MASTER_LIST_RANGE (optional).
const DEFAULT_SHEET = 'YOUR_GOOGLE_SHEET_ID';
const DEFAULT_RANGE = "'Master List Draft'!A3:Y";

// Column positions (0-based) in 'Master List Draft'
const C = { id: 3, name: 4, email: 5, dslName: 6, dslEmail: 7, founder: 10, status: 11, separation: 13, match: 20, position: 24 };

// Doers are keyed by the part before @, like the other Daily Report automations
// (the same doer can submit from @example.net and @example.org).
const keyOf = (email) => String(email || '').toLowerCase().trim().split('@')[0];

function parseRoster(values, today) {
  const by = new Map();
  for (const r of values || []) {
    const cell = (i) => String(r[i] ?? '').trim();
    if (!/^doer$/i.test(cell(C.position))) continue;
    const email = cell(C.email).toLowerCase();
    if (!email.includes('@')) continue;
    const key = keyOf(email);
    const matched = /^matched$/i.test(cell(C.match));
    const sep = /^\d{4}-\d{2}-\d{2}/.test(cell(C.separation)) ? cell(C.separation).slice(0, 10) : '';
    const active = !/resign|terminat|separat|inactive|awol/i.test(cell(C.status)) && !(sep && today && sep <= today);
    const row = {
      doer_key: key,
      email,
      employee_id: cell(C.id),
      name: cell(C.name),
      dsl_name: cell(C.dslName),
      dsl_email: cell(C.dslEmail).toLowerCase(),
      founders: [],
      matched,
      active,
    };
    const cur = by.get(key);
    // Prefer an active, matched row for the doer's details; collect every founder.
    if (!cur || (!cur.matched && matched) || (!cur.active && active)) {
      if (cur) row.founders = cur.founders;
      by.set(key, row);
    }
    const f = cell(C.founder);
    const target = by.get(key);
    if (f && !target.founders.includes(f) && (matched || !target.matched)) target.founders.push(f);
  }
  return [...by.values()];
}

async function fetchMasterList({ fetchImpl = fetch } = {}) {
  if (!process.env.GCP_SA_KEY) throw new Error('GCP_SA_KEY is not set');
  const { JWT } = require('google-auth-library');
  const key = JSON.parse(process.env.GCP_SA_KEY);
  const jwt = new JWT({ email: key.client_email, key: key.private_key, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const { token } = await jwt.getAccessToken();
  const sheet = process.env.MASTER_LIST_SHEET_ID || DEFAULT_SHEET;
  const range = encodeURIComponent(process.env.MASTER_LIST_RANGE || DEFAULT_RANGE);
  const res = await fetchImpl(`https://sheets.googleapis.com/v4/spreadsheets/${sheet}/values/${range}`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30e3),
  });
  if (!res.ok) {
    const hint = res.status === 403 ? ` (share the Master List with ${key.client_email} as Viewer)` : '';
    throw new Error(`Master List read failed: HTTP ${res.status}${hint}`);
  }
  return (await res.json()).values || [];
}

module.exports = { parseRoster, fetchMasterList, keyOf, C };
