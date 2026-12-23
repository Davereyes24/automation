// Turns a doer's reports + metrics into a coaching summary with Claude (structured output via a strict tool call).
// Env: ANTHROPIC_API_KEY (required), SUMMARY_MODEL (optional, default below), SUMMARY_EFFORT (optional, default 'low').
const formConfig = require('./form-config.json');
const recs = require('./recommendations.json');
const { latestPerDay, dateOf, tasksOf } = require('./metrics');
const { pretty, label } = require('./periods');

const DEFAULT_MODEL = 'claude-haiku-5-5'; // was claude-sonnet-5-5 until 23 Dec 2026; switched to cut cost
const PHASES = formConfig.blueprintPhases.map((p) => p.label);

// Output tokens cost the most, so every field carries a word budget and lists are short.
const str = { type: 'string' };
const words = (n, what = '') => ({ type: 'string', description: `${what}${what ? ' ' : ''}Max ${n} words.` });
const CAPS = {};
const list = (items, max, key) => { if (key) CAPS[key] = max; return { type: 'array', items, description: `At most ${max} items.` }; };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });

const WEEKLY_PROPS = {
  headline: words(30, 'One sentence a DSL can read in 5 seconds: output level, biggest positive, biggest concern.'),
  work_done: list(words(18, 'Date + concrete output.'), 4, 'work_done'),
  volume_vs_time: words(45, 'Is the logged time plausible for the output described? Name only the tasks where minutes look off.'),
  qa_pointers: list(obj({ date: { type: 'string', description: 'YYYY-MM-DD, or empty' }, issue: { type: 'string', enum: ['vague', 'repeated', 'no_output', 'time_mismatch', 'other'] }, detail: words(18) }), 4, 'qa_pointers'),
  plan_vs_done: {
    ...obj({ summary: words(35), followed_through: list(words(12), 3, 'followed_through'), not_followed_through: list(words(12), 3, 'not_followed_through') }),
    description: 'Compare what the doer said they would do (plans and struggles from the comparison window, and earlier days of this window) with what they reported doing.',
  },
  blockers: list(words(12), 3, 'blockers'),
  wellbeing: words(30, 'Low day ratings and any difficult reason the doer gave for a rating. Empty string if nothing to note.'),
  coaching_points: list(words(20), 3, 'coaching_points'),
  data_gaps: words(30, 'What the reports did not let you assess. Empty string if none.'),
};
const MONTHLY_PROPS = {
  ...WEEKLY_PROPS,
  month_trend: words(40, 'How this month compares with the previous month.'),
  recommendations: {
    type: 'object',
    properties: {
      next_blueprint_step: {
        type: 'object',
        properties: { phase: { type: 'string', enum: [...PHASES, 'Not enough information'] }, why: words(25) },
        required: ['phase', 'why'],
        additionalProperties: false,
      },
      playbooks: list(str, 3, 'playbooks'),
      du_courses: list(str, 3, 'du_courses'),
      unproductive_flag: obj({ flag: { type: 'boolean' }, reason: words(25) }),
      second_doer_flag: obj({ flag: { type: 'boolean' }, reason: words(25) }),
    },
    required: ['next_blueprint_step', 'playbooks', 'du_courses', 'unproductive_flag', 'second_doer_flag'],
    additionalProperties: false,
  },
};
const required = (props) => Object.keys(props);

function tool(kind) {
  const props = kind === 'monthly' ? MONTHLY_PROPS : WEEKLY_PROPS;
  // strict: the API guarantees the input matches the schema (no stringified objects or missing fields).
  return { name: 'save_summary', description: 'Save the coaching summary for this doer.', strict: true, input_schema: { type: 'object', properties: props, required: required(props), additionalProperties: false } };
}

const clip = (s, n) => {
  s = String(s || '').trim();
  return s.length > n ? `${s.slice(0, n)}… [cut]` : s;
};

function reportText(rows, answerCap, founders = []) {
  // Founder and phase are only repeated on a day when they differ from the window's (they're stated once above).
  const oneFounder = founders.length === 1 ? String(founders[0]).toLowerCase() : null;
  let lastPhase = null;
  return latestPerDay(rows).map((r) => {
    const f = r.founder_business && String(r.founder_business).toLowerCase() !== oneFounder ? ` – founder: ${r.founder_business}` : '';
    const ph = r.blueprint_phase && r.blueprint_phase !== lastPhase ? ` – phase: ${r.blueprint_phase}` : '';
    lastPhase = r.blueprint_phase || lastPhase;
    const lines = [`### ${dateOf(r.shift_date)} – rating ${r.day_rating ?? '?'}/5${f}${ph}`];
    for (const t of tasksOf(r)) {
      const mins = Number.isFinite(t.minutes) ? `${t.minutes} min` : 'no minutes';
      lines.push(`- ${t.work_type} / ${t.task} (${mins}): ${clip(t.answer, answerCap) || '(no answer)'}`);
    }
    if (r.struggles) lines.push(`Struggles: ${clip(r.struggles, answerCap)}`);
    if (r.next_shift_plan) lines.push(`Plan: ${clip(r.next_shift_plan, answerCap)}`);
    if (r.day_hard_reason) lines.push(`Reason for rating: ${clip(r.day_hard_reason, answerCap)}`);
    return lines.join('\n');
  }).join('\n\n');
}

const SYSTEM = `You write coaching summaries of a remote assistant's ("doer's") daily reports for their Doer Success Lead (DSL). The DSL reads this right before a 30-minute coaching session, then opens the daily ticket for detail.

Rules:
- Use only what is in the reports and the metrics. Never invent tasks, results, numbers, courses or playbooks. All numbers you quote must come from the metrics block.
- Be specific: name the task and the date. Plain, neutral language; no praise padding.
- A vague answer says an activity happened without saying what was produced (e.g. "worked on social media", "did tasks"). Repeated answers are the same text on several days. Flag both in qa_pointers with the date.
- The founder's business brief is not available to you. Judge fit only against the founder name and the Blueprint Phase the doer selected, and say so in data_gaps if it limits the summary.
- If the comparison window has no reports, say the plan-vs-done comparison only covers days inside this window.
- Wellbeing: mention low day ratings (1 or 2) and any difficult "Reason for rating" factually and briefly. A positive reason is not a wellbeing concern.`;

// Only the metric fields the summary uses (the full set is still stored and shown on the page).
const pick = (m, keys) => Object.fromEntries(keys.filter((k) => m && m[k] !== undefined).map((k) => [k, m[k]]));
const hoursBy = (m) => Object.fromEntries(Object.entries((m && m.by_work_type) || {}).map(([k, v]) => [k, v.hours]));
const brief = (m) => ({ ...pick(m, ['days_reported', 'total_hours', 'avg_hours_per_day', 'task_entries', 'tasks_missing_minutes', 'rating_avg', 'rating_min', 'low_rating_days', 'thin_answers', 'repeated_answers']), hours_by_work_type: hoursBy(m) });
const briefPrev = (m) => pick(m, ['days_reported', 'total_hours', 'avg_hours_per_day', 'rating_avg', 'thin_answers', 'repeated_answers']);

function buildPrompt({ kind, period, doer, current, previous, metrics, prevMetrics, deltaMetrics }) {
  const cap = kind === 'monthly' ? 350 : 700;
  const parts = [
    `Doer: ${doer.name || doer.email} (${doer.email})`,
    `Founder(s) on record: ${(doer.founders && doer.founders.length ? doer.founders : metrics.founders).join(', ') || 'unknown'}`,
    `Summary: ${label(period)} (${period.start} to ${period.end}). Comparison window: ${period.cmpStart} to ${period.cmpEnd}.`,
    '',
    `Blueprint phase: ${metrics.blueprint_phase || 'not selected'}`,
    '## Metrics (this window)',
    JSON.stringify(brief(metrics)),
    '## Metrics (comparison window)',
    JSON.stringify(briefPrev(prevMetrics)),
    '## Change vs comparison window',
    JSON.stringify(deltaMetrics),
    '',
    '## Comparison window: plans and struggles (what the doer said they would do)',
    latestPerDay(previous).map((r) => `- ${dateOf(r.shift_date)}: plan: ${clip(r.next_shift_plan, 250)} | struggles: ${clip(r.struggles, 150)}`).join('\n') || '(no reports in the comparison window)',
    '',
    '## Daily reports in this window',
    reportText(current, cap, (doer.founders && doer.founders.length ? doer.founders : metrics.founders) || []) || '(none)',
  ];
  if (kind === 'monthly') {
    const pb = Object.entries(recs.playbooks).map(([ph, items]) => `- ${ph}: ${items.length ? items.map((p) => p.title || p).join('; ') : '(none listed yet)'}`).join('\n');
    parts.push(
      '',
      '## For recommendations',
      `Blueprint phases in order: ${PHASES.join(' → ')}`,
      `Playbooks you may name (only these):\n${pb}`,
      `DU courses you may name (only these): ${recs.duCourses.length ? recs.duCourses.map((c) => c.title || c).join('; ') : '(none listed yet: return an empty list)'}`,
      'unproductive_flag: true only if the reports show little concrete output across most of the month (not just one bad week). second_doer_flag: true only if the reports show more founder work than one doer can cover (e.g. repeated overflow, backlog, or the doer saying they cannot keep up).',
    );
  }
  parts.push('', 'Call save_summary once. Keep to the word and item limits in the schema.');
  return parts.join('\n');
}

// Trim lists to their caps and reject anything incomplete, so a broken reply is retried instead of saved.
function normalize(summary, kind) {
  if (!summary || typeof summary !== 'object') return null;
  const clipLists = (o) => {
    for (const [k, v] of Object.entries(o)) {
      if (Array.isArray(v) && CAPS[k]) o[k] = v.slice(0, CAPS[k]);
      else if (v && typeof v === 'object' && !Array.isArray(v)) clipLists(v);
    }
    return o;
  };
  const props = tool(kind).input_schema.properties;
  for (const [k, def] of Object.entries(props)) {
    const v = summary[k];
    if (def.type === 'string' && typeof v !== 'string') return null;
    if (def.type === 'array' && !Array.isArray(v)) return null;
    if (def.type === 'object' && (!v || typeof v !== 'object' || Array.isArray(v))) return null;
  }
  return clipLists(summary);
}

async function summarize(input, { apiKey = process.env.ANTHROPIC_API_KEY, model = process.env.SUMMARY_MODEL || DEFAULT_MODEL, fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
  const t = tool(input.kind);
  const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model,
      // A ceiling, not a target: only tokens actually used are billed. Haiku hit the old 2,500 on 7 of 10 live tests
      // (23 Dec 2026), and every cut-off reply is paid for and then thrown away.
      max_tokens: input.kind === 'monthly' ? 8000 : 6000,
      // Low effort = no hidden thinking. At the default, ~1,100 output tokens per doer went on thinking
      // and summaries were cut off at max_tokens.
      output_config: { effort: process.env.SUMMARY_EFFORT || 'low' },
      // Haiku still thinks at low effort: ~2,050 of ~3,300 billed output tokens per summary (10 live tests, 23 Dec 2026).
      ...(/haiku/.test(model) ? { thinking: { type: 'disabled' } } : {}),
      system: SYSTEM,
      tools: [t],
      // Forced tool_choice ('tool'/'any') isn't supported by this model; the prompt asks for save_summary.
      tool_choice: { type: 'auto' },
      messages: [{ role: 'user', content: buildPrompt(input) }],
    }),
    signal: AbortSignal.timeout(120e3),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Anthropic ${res.status}: ${body?.error?.message || 'request failed'}`);
    err.retryable = res.status === 429 || res.status >= 500;
    throw err;
  }
  if (body.stop_reason === 'max_tokens') {
    const u = body.usage || {};
    throw Object.assign(new Error(`Summary cut off (max_tokens: ${u.output_tokens ?? '?'} output, ${u.output_tokens_details?.thinking_tokens ?? '?'} thinking)`), { retryable: true });
  }
  const block = (body.content || []).find((c) => c.type === 'tool_use' && c.name === t.name);
  if (!block) throw Object.assign(new Error('No summary returned'), { retryable: true });
  const summary = normalize(block.input, input.kind);
  if (!summary) throw Object.assign(new Error('Summary incomplete'), { retryable: true });
  return { summary, model: body.model || model, usage: body.usage || null };
}

module.exports = { summarize, buildPrompt, tool, reportText, normalize, DEFAULT_MODEL, CAPS };
