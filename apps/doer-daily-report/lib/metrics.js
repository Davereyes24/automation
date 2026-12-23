// Numbers for a doer's summary, worked out in code so the AI never does the arithmetic.
// Input: report rows (one per shift date, latest submission wins) with the Neon column names.
const QUALITY_GATE_CHARS = 250; // The suggested suggested minimum (action 13, not yet decided)
const THIN_CHARS = 60; // answers this short almost never say what was done

const dateOf = (v) => {
  if (v instanceof Date) {
    // Postgres DATE arrives as local midnight; use local parts so the day never shifts.
    const p = (n) => String(n).padStart(2, '0');
    return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())}`;
  }
  return String(v || '').slice(0, 10);
};
const tasksOf = (r) => (typeof r.tasks === 'string' ? JSON.parse(r.tasks) : r.tasks) || [];
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const round1 = (n) => Math.round(n * 10) / 10;

// Keep one report per shift date: the latest submission.
function latestPerDay(rows) {
  const by = new Map();
  for (const r of rows) {
    const d = dateOf(r.shift_date);
    const prev = by.get(d);
    if (!prev || new Date(r.submitted_at) > new Date(prev.submitted_at)) by.set(d, r);
  }
  return [...by.values()].sort((a, b) => dateOf(a.shift_date).localeCompare(dateOf(b.shift_date)));
}

function compute(rowsIn) {
  const rows = latestPerDay(rowsIn);
  const m = {
    days_reported: rows.length,
    shift_dates: rows.map((r) => dateOf(r.shift_date)),
    total_minutes: 0,
    total_hours: 0,
    avg_hours_per_day: 0,
    task_entries: 0,
    tasks_missing_minutes: 0,
    by_work_type: {},
    top_tasks: [],
    rating_avg: null,
    rating_min: null,
    low_rating_days: [],
    answers: 0,
    answer_avg_chars: 0,
    answers_under_quality_gate: 0,
    thin_answers: 0,
    repeated_answers: 0,
    founders: [],
    blueprint_phase: null,
  };
  if (!rows.length) return m;

  const taskCount = new Map();
  const seenAnswer = new Map(); // normalized answer -> set of dates
  const founders = new Map();
  let chars = 0;
  let ratingSum = 0;
  let ratingN = 0;

  for (const r of rows) {
    const d = dateOf(r.shift_date);
    for (const t of tasksOf(r)) {
      m.task_entries++;
      const mins = Number.isFinite(t.minutes) ? t.minutes : null;
      if (mins === null) m.tasks_missing_minutes++;
      m.total_minutes += mins || 0;
      const wt = (m.by_work_type[t.work_type] ||= { entries: 0, minutes: 0 });
      wt.entries++;
      wt.minutes += mins || 0;
      const key = `${t.work_type}: ${t.task}`;
      taskCount.set(key, (taskCount.get(key) || 0) + 1);
      if (t.answer) {
        const a = String(t.answer);
        m.answers++;
        chars += a.length;
        if (a.length < QUALITY_GATE_CHARS) m.answers_under_quality_gate++;
        if (a.length < THIN_CHARS) m.thin_answers++;
        const n = norm(a);
        if (n.length >= 10) {
          if (!seenAnswer.has(n)) seenAnswer.set(n, new Set());
          seenAnswer.get(n).add(d);
        }
      }
    }
    if (Number.isInteger(r.day_rating)) {
      ratingSum += r.day_rating;
      ratingN++;
      m.rating_min = m.rating_min === null ? r.day_rating : Math.min(m.rating_min, r.day_rating);
      if (r.day_rating <= 2) m.low_rating_days.push(d);
    }
    const f = String(r.founder_business || '').trim();
    if (f) founders.set(f, (founders.get(f) || 0) + 1);
    if (r.blueprint_phase) m.blueprint_phase = r.blueprint_phase; // latest wins (rows are date-sorted)
  }

  for (const dates of seenAnswer.values()) if (dates.size >= 2) m.repeated_answers++;
  m.total_hours = round1(m.total_minutes / 60);
  m.avg_hours_per_day = round1(m.total_minutes / 60 / rows.length);
  for (const v of Object.values(m.by_work_type)) v.hours = round1(v.minutes / 60);
  m.top_tasks = [...taskCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([task, entries]) => ({ task, entries }));
  m.rating_avg = ratingN ? round1(ratingSum / ratingN) : null;
  m.answer_avg_chars = m.answers ? Math.round(chars / m.answers) : 0;
  m.founders = [...founders.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  return m;
}

// Change from the comparison window, for the handful of numbers DSLs look at first.
function delta(cur, prev) {
  const d = (a, b) => (a === null || b === null || b === undefined ? null : round1(a - b));
  return {
    days_reported: d(cur.days_reported, prev.days_reported),
    total_hours: d(cur.total_hours, prev.total_hours),
    avg_hours_per_day: d(cur.avg_hours_per_day, prev.avg_hours_per_day),
    task_entries: d(cur.task_entries, prev.task_entries),
    rating_avg: d(cur.rating_avg, prev.rating_avg),
    answer_avg_chars: d(cur.answer_avg_chars, prev.answer_avg_chars),
  };
}

module.exports = { compute, delta, latestPerDay, dateOf, tasksOf, QUALITY_GATE_CHARS, THIN_CHARS };
