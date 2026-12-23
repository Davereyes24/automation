// Summary periods, in Philippine time (UTC+8, no DST).
//
// Weekly  = the last completed Mon–Sun week. Compared with the week before it
//           (the plan's V1 "fixed windows": working days 1–5 against days 6–10,
//           until last-coaching dates from Zoho are available).
// Monthly = the last completed calendar month, compared with the month before it.
const PH_OFFSET_MS = 8 * 3600e3;
const DAY = 864e5;

const iso = (t) => new Date(t).toISOString().slice(0, 10);
const utc = (s) => Date.parse(`${s}T00:00:00Z`);

function todayPH(now = new Date()) {
  return iso(now.getTime() + PH_OFFSET_MS);
}

function addDays(s, n) {
  return iso(utc(s) + n * DAY);
}

// Monday of the week containing date s (YYYY-MM-DD).
function mondayOf(s) {
  const dow = new Date(utc(s)).getUTCDay(); // 0 = Sun
  return addDays(s, -((dow + 6) % 7));
}

function weekly(start) {
  const s = mondayOf(start);
  return { kind: 'weekly', start: s, end: addDays(s, 6), cmpStart: addDays(s, -7), cmpEnd: addDays(s, -1) };
}

function monthly(start) {
  const d = new Date(utc(start));
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const s = iso(Date.UTC(y, m, 1));
  return {
    kind: 'monthly',
    start: s,
    end: iso(Date.UTC(y, m + 1, 0)),
    cmpStart: iso(Date.UTC(y, m - 1, 1)),
    cmpEnd: iso(Date.UTC(y, m, 0)),
  };
}

// The most recent completed period of each kind, as seen on `now`.
function lastCompleted(kind, now = new Date()) {
  const today = todayPH(now);
  if (kind === 'weekly') return weekly(addDays(mondayOf(today), -7));
  if (kind === 'monthly') {
    const d = new Date(utc(today));
    return monthly(iso(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)));
  }
  throw new Error(`unknown kind ${kind}`);
}

function period(kind, start) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(start || ''))) throw new Error('period start must be YYYY-MM-DD');
  if (kind === 'weekly') return weekly(start);
  if (kind === 'monthly') return monthly(start);
  throw new Error('kind must be weekly or monthly');
}

const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function pretty(s) {
  const d = new Date(utc(s));
  return `${d.getUTCDate()} ${M[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
function label(p) {
  if (p.kind === 'monthly') {
    const d = new Date(utc(p.start));
    return `${M[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }
  return `Week of ${pretty(p.start)}`;
}

module.exports = { todayPH, addDays, mondayOf, weekly, monthly, lastCompleted, period, pretty, label };
