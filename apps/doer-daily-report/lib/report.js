// Validates a Daily Report submission against the form config and turns it
// into one BigQuery row. Used by api/submit.js; kept separate so it can be tested.
const config = require('./form-config.json');

const MAX_TEXT = 5000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Shift dates must fall within the last SHIFT_DAYS_BACK days up to today, in Philippine time
// (blocks future dates and typos like 12/04 for 4 Dec or a wrong year).
const SHIFT_DAYS_BACK = 7;
const PH_OFFSET_MS = 8 * 3600e3;
function shiftDateWindow(now = new Date()) {
  const ph = new Date(now.getTime() + PH_OFFSET_MS);
  const today = Date.UTC(ph.getUTCFullYear(), ph.getUTCMonth(), ph.getUTCDate());
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  return { min: iso(today - SHIFT_DAYS_BACK * 864e5), max: iso(today) };
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clean(v) {
  return typeof v === 'string' ? v.trim().slice(0, MAX_TEXT) : '';
}

function isWorkEmail(email) {
  const m = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/.exec(email);
  return !!m && config.allowedDomains.includes(m[1].toLowerCase());
}

// Returns { errors: {field: message}, row }
function buildRow(body, meta = {}) {
  const errors = {};
  const b = body && typeof body === 'object' ? body : {};

  const email = clean(b.email).toLowerCase();
  if (!email) errors.email = 'Required';
  else if (!isWorkEmail(email)) errors.email = config.wrongEmail.text;

  const founder = clean(b.founder);
  if (!founder) errors.founder = 'Required';

  // Single choice from the config list (stored as its label, e.g. "Convert to Cash").
  const phase = config.blueprintPhases.find((p) => p.id === clean(b.blueprintPhase));
  if (!phase) errors.blueprintPhase = 'Please pick the current Blueprint Phase (refresh the page if you don\'t see this question)';

  const shiftDate = clean(b.shiftDate);
  const win = shiftDateWindow(meta.now || new Date());
  if (!DATE_RE.test(shiftDate) || isNaN(Date.parse(shiftDate))) errors.shiftDate = 'Pick a valid date';
  else if (shiftDate > win.max) errors.shiftDate = 'The shift date cannot be in the future';
  else if (shiftDate < win.min) errors.shiftDate = `Pick a date from the last ${SHIFT_DAYS_BACK} days`;

  const typeIds = Array.isArray(b.workTypes) ? b.workTypes : [];
  const types = config.workTypes.filter((t) => typeIds.includes(t.id));
  if (!types.length) errors.workTypes = 'Pick at least one';

  const tasksIn = b.tasks && typeof b.tasks === 'object' ? b.tasks : {};
  const items = [];
  for (const t of types) {
    // "Other" has no "Which tasks?" question: its single follow-up is always shown.
    const picked = t.noTaskQuestion
      ? t.tasks
      : t.tasks.filter((k) => Array.isArray(b.taskChoices?.[t.id]) && b.taskChoices[t.id].includes(k.id));
    if (!picked.length) errors[`taskChoices.${t.id}`] = 'Pick at least one';
    for (const k of picked) {
      const a = tasksIn[k.id] || {};
      const answer = clean(a.answer);
      const rawMin = a.minutes === '' || a.minutes == null ? null : Number(a.minutes);
      if (k.required && !answer) errors[`tasks.${k.id}.answer`] = 'Required';
      if (rawMin !== null && (!Number.isFinite(rawMin) || rawMin < 0 || rawMin > 1440)) {
        errors[`tasks.${k.id}.minutes`] = 'Enter minutes between 0 and 1440';
      }
      if (k.required && rawMin === null) errors[`tasks.${k.id}.minutes`] = 'Required';
      items.push({
        work_type: t.label,
        task: k.label,
        question: k.question,
        answer: answer || null,
        minutes: rawMin === null ? null : Math.round(rawMin),
      });
    }
  }

  const struggles = clean(b.struggles);
  if (!struggles) errors.struggles = 'Required';
  const plan = clean(b.plan);
  if (!plan) errors.plan = 'Required';
  const rating = Number(b.dayRating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.dayRating = 'Pick 1 to 5';
  const dayHard = clean(b.dayHard);

  const submissionId = UUID_RE.test(String(b.submissionId || '')) ? b.submissionId : meta.newId;

  if (Object.keys(errors).length) return { errors };

  const totalMinutes = items.reduce((s, i) => s + (i.minutes || 0), 0);
  return {
    errors: null,
    row: {
      submission_id: submissionId,
      submitted_at: (meta.now || new Date()).toISOString(),
      email,
      founder_business: founder,
      blueprint_phase: phase.label,
      shift_date: shiftDate,
      work_types: types.map((t) => t.label),
      tasks: items,
      total_minutes: totalMinutes,
      struggles,
      next_shift_plan: plan,
      day_rating: rating,
      day_hard_reason: dayHard || null,
      user_agent: clean(meta.userAgent).slice(0, 500) || null,
      source: 'vercel_form',
    },
  };
}

module.exports = { buildRow, isWorkEmail, config, shiftDateWindow, SHIFT_DAYS_BACK };
