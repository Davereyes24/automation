const assert = require('assert');
const periods = require('../lib/periods');
const { compute, delta } = require('../lib/metrics');
const { parseRoster, C } = require('../lib/roster');
const { makeToken, readToken, viewer } = require('../lib/session');
const { buildPrompt, summarize, tool } = require('../lib/summarize');
const { processOne, pool } = require('../lib/worker');

(async () => {
  // ---------- periods (Manila time) ----------
  // Mon 14 Dec 2026, 06:05 Manila = Sun 13 Dec 22:05 UTC -> last week is Mon 7 – Sun 13 Dec, compared with 30 Nov – 6 Dec
  const now = new Date('2026-12-13T22:05:00Z');
  assert.strictEqual(periods.todayPH(now), '2026-12-14');
  assert.deepStrictEqual(periods.lastCompleted('weekly', now), { kind: 'weekly', start: '2026-12-07', end: '2026-12-13', cmpStart: '2026-11-30', cmpEnd: '2026-12-06' });
  assert.deepStrictEqual(periods.lastCompleted('monthly', now), { kind: 'monthly', start: '2026-11-01', end: '2026-11-30', cmpStart: '2026-10-01', cmpEnd: '2026-10-31' });
  // any date in the week/month maps to the same period; year boundary
  assert.strictEqual(periods.period('weekly', '2026-12-10').start, '2026-12-07');
  assert.strictEqual(periods.period('weekly', '2027-01-01').start, '2026-12-28');
  assert.deepStrictEqual(periods.period('monthly', '2027-01-15'), { kind: 'monthly', start: '2027-01-01', end: '2027-01-31', cmpStart: '2026-12-01', cmpEnd: '2026-12-31' });
  assert.strictEqual(periods.lastCompleted('monthly', new Date('2027-01-01T01:00:00Z')).start, '2026-12-01');
  assert.throws(() => periods.period('daily', '2026-12-07'));
  assert.throws(() => periods.period('weekly', '07/12/2026'));
  assert.strictEqual(periods.label(periods.weekly('2026-12-07')), 'Week of 7 Dec 2026');
  assert.strictEqual(periods.label(periods.monthly('2026-11-01')), 'Nov 2026');

  // ---------- metrics ----------
  const long = 'x'.repeat(300);
  const rep = (d, rating, tasks, extra = {}) => ({ shift_date: d, submitted_at: `${d}T12:00:00Z`, day_rating: rating, tasks, founder_business: 'Bloom Dental', blueprint_phase: 'Capture Leads', struggles: 's', next_shift_plan: 'p', ...extra });
  const rows = [
    rep('2026-12-07', 4, [{ work_type: 'Social Media', task: 'Posts', answer: long, minutes: 120 }, { work_type: 'Admin/Projects', task: 'Inbox', answer: 'Cleared inbox today', minutes: 60 }]),
    rep('2026-12-08', 2, [{ work_type: 'Social Media', task: 'Posts', answer: 'Cleared inbox today', minutes: 90 }, { work_type: 'Other', task: 'Other', answer: 'misc', minutes: null }]),
    // resubmission for 8 Dec, later -> replaces the first one
    rep('2026-12-08', 1, [{ work_type: 'Social Media', task: 'Posts', answer: 'Cleared inbox today', minutes: 30 }], { submitted_at: '2026-12-08T15:00:00Z', blueprint_phase: 'Nurture Relationships' }),
  ];
  const m = compute(rows);
  assert.strictEqual(m.days_reported, 2);
  assert.deepStrictEqual(m.shift_dates, ['2026-12-07', '2026-12-08']);
  assert.strictEqual(m.total_minutes, 210);
  assert.strictEqual(m.total_hours, 3.5);
  assert.strictEqual(m.avg_hours_per_day, 1.8);
  assert.strictEqual(m.task_entries, 3);
  assert.deepStrictEqual(m.by_work_type['Social Media'], { entries: 2, minutes: 150, hours: 2.5 });
  assert.strictEqual(m.rating_avg, 2.5);
  assert.strictEqual(m.rating_min, 1);
  assert.deepStrictEqual(m.low_rating_days, ['2026-12-08']);
  assert.strictEqual(m.answers_under_quality_gate, 2);
  assert.strictEqual(m.thin_answers, 2);
  assert.strictEqual(m.repeated_answers, 1); // "Cleared inbox today" on 7 and 8 Dec
  assert.strictEqual(m.blueprint_phase, 'Nurture Relationships');
  assert.deepStrictEqual(m.founders, ['Bloom Dental']);
  assert.strictEqual(m.top_tasks[0].task, 'Social Media: Posts');
  const empty = compute([]);
  assert.strictEqual(empty.days_reported, 0);
  assert.strictEqual(empty.rating_avg, null);
  assert.deepStrictEqual(delta(m, empty).rating_avg, null);
  assert.strictEqual(delta(m, empty).total_hours, 3.5);
  // tasks stored as a JSON string and Date shift dates (as Neon can return them) also work
  const m2 = compute([{ ...rows[0], tasks: JSON.stringify(rows[0].tasks), shift_date: new Date(2026, 11, 7) }]);
  assert.strictEqual(m2.shift_dates[0], '2026-12-07');
  assert.strictEqual(m2.total_minutes, 180);

  // ---------- roster ----------
  const row = (o) => { const r = Array(25).fill(''); for (const [k, v] of Object.entries(o)) r[C[k]] = v; return r; };
  const roster = parseRoster([
    row({ id: '101', name: 'Ana Cruz', email: 'Ana.Cruz@example.org', dslName: 'Dee Sell', dslEmail: 'Dee@example.org', founder: 'Bloom Dental', match: 'Matched', position: 'Doer' }),
    row({ id: '101', name: 'Ana Cruz', email: 'ana.cruz@example.org', dslName: 'Dee Sell', dslEmail: 'dee@example.org', founder: 'Peak Fitness', match: 'Matched', position: 'Doer' }),
    row({ id: '102', name: 'Ben Old', email: 'ben@example.org', dslName: 'Dee Sell', dslEmail: 'dee@example.org', founder: 'X', match: 'Matched', position: 'Doer', status: 'Resigned' }),
    row({ id: '103', name: 'Cy Left', email: 'cy@example.org', founder: 'Y', match: 'Matched', position: 'Doer', separation: '2026-12-01' }),
    row({ id: '104', name: 'A DSL', email: 'dee@example.org', position: 'DSL' }),
    row({ id: '105', name: 'Bench Doer', email: 'bench@example.org', match: 'Bench', position: 'Doer' }),
  ], '2026-12-14');
  assert.strictEqual(roster.length, 4);
  const ana = roster.find((r) => r.doer_key === 'ana.cruz');
  assert.deepStrictEqual(ana.founders, ['Bloom Dental', 'Peak Fitness']);
  assert.strictEqual(ana.dsl_email, 'dee@example.org');
  assert.ok(ana.active && ana.matched);
  assert.strictEqual(roster.find((r) => r.doer_key === 'ben').active, false);
  assert.strictEqual(roster.find((r) => r.doer_key === 'cy').active, false);
  assert.strictEqual(roster.find((r) => r.doer_key === 'bench').matched, false);

  // ---------- session ----------
  const t = makeToken({ email: 'dee@example.org' }, 'secret', 0);
  assert.strictEqual(readToken(t, 'secret', 1000).email, 'dee@example.org');
  assert.strictEqual(readToken(t, 'other', 1000), null);
  assert.strictEqual(readToken(t, 'secret', 13 * 3600e3), null); // expired after 12h
  assert.strictEqual(readToken(t.replace(/^./, 'x'), 'secret', 1000), null);
  process.env.SESSION_SECRET = 'secret';
  process.env.ADMIN_EMAILS = 'boss@example.org, eli@example.org';
  process.env.SUMMARIES_API_TOKEN = 'tok';
  const ck = (email) => ({ headers: { cookie: `a=1; ddr_session=${makeToken({ email }, 'secret')}` } });
  assert.deepStrictEqual(viewer(ck('dee@example.org')), { email: 'dee@example.org', admin: false });
  assert.strictEqual(viewer(ck('eli@example.org')).admin, true);
  assert.strictEqual(viewer({ headers: {} }), null);
  assert.strictEqual(viewer({ headers: { authorization: 'Bearer tok' } }).admin, true);
  assert.strictEqual(viewer({ headers: { authorization: 'Bearer nope' } }), null);

  // ---------- prompt + Claude call (mocked) ----------
  const p = periods.weekly('2026-12-07');
  const prev = [rep('2026-12-04', 4, [], { next_shift_plan: 'Finish the lead magnet PDF' })];
  const input = { kind: 'weekly', period: p, doer: { name: 'Ana Cruz', email: 'ana.cruz@example.org', founders: ['Bloom Dental'] }, current: rows, previous: prev, metrics: m, prevMetrics: compute(prev), deltaMetrics: delta(m, compute(prev)) };
  const prompt = buildPrompt(input);
  assert.ok(prompt.includes('Finish the lead magnet PDF'));
  assert.ok(prompt.includes('### 2026-12-08'));
  assert.ok(!prompt.includes('Cleared inbox today\n- Other')); // the replaced 8 Dec submission is not sent
  assert.ok(!prompt.includes('Playbooks you may name'));
  const mp = buildPrompt({ ...input, kind: 'monthly', period: periods.monthly('2026-12-01') });
  assert.ok(mp.includes('Playbooks you may name') && mp.includes('return an empty list'));
  assert.ok(tool('monthly').input_schema.properties.recommendations);
  assert.ok(!tool('weekly').input_schema.properties.recommendations);
  // strict tool: no maxItems anywhere (the API rejects it), closed objects, caps enforced in code
  for (const k of ['weekly', 'monthly']) {
    const js = JSON.stringify(tool(k));
    assert.ok(tool(k).strict === true && !js.includes('maxItems'));
    assert.strictEqual(tool(k).input_schema.additionalProperties, false);
  }
  // prompt stays lean: no full comparison metrics, founder not repeated on every day
  assert.ok(!prompt.includes('shift_dates') && !prompt.includes('top_tasks'));
  // every property is required, so the view never meets a missing section
  for (const k of ['weekly', 'monthly']) {
    const s = tool(k).input_schema;
    assert.deepStrictEqual([...s.required].sort(), Object.keys(s.properties).sort());
  }

  const full = { headline: 'H', work_done: ['a', 'b', 'c', 'd', 'e', 'f'], volume_vs_time: 'ok', qa_pointers: [], plan_vs_done: { summary: 's', followed_through: ['1', '2', '3', '4'], not_followed_through: [] }, blockers: [], wellbeing: '', coaching_points: ['x'], data_gaps: '' };
  let sent;
  const ok = async (url, opts) => { sent = { url, body: JSON.parse(opts.body), headers: opts.headers };
    return { ok: true, status: 200, json: async () => ({ model: 'claude-test', usage: { input_tokens: 1 }, stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'save_summary', input: JSON.parse(JSON.stringify(full)) }] }) }; };
  const out = await summarize(input, { apiKey: 'k', fetchImpl: ok });
  assert.strictEqual(out.summary.headline, 'H');
  assert.strictEqual(out.model, 'claude-test');
  assert.strictEqual(sent.headers['x-api-key'], 'k');
  assert.deepStrictEqual(sent.body.tool_choice, { type: 'auto' });
  assert.deepStrictEqual(sent.body.thinking, { type: 'disabled' }); // default model is Haiku
  await summarize(input, { apiKey: 'k', model: 'claude-sonnet-5-5', fetchImpl: ok });
  assert.strictEqual(sent.body.thinking, undefined);
  await assert.rejects(summarize(input, { apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 529, json: async () => ({ error: { message: 'overloaded' } }) }) }),
    (e) => e.retryable === true && /529/.test(e.message));
  await assert.rejects(summarize(input, { apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({}) }) }), (e) => e.retryable === false);
  await assert.rejects(summarize(input, { apiKey: '' }), /ANTHROPIC_API_KEY/);

  // ---------- worker (store + Claude mocked) ----------
  const saved = [];
  const deps = (over = {}) => ({
    reportsFor: async () => [...prev, ...rows],
    rosterFor: async () => ({ name: 'Ana Cruz', email: 'ana.cruz@example.org', founders: ['Bloom Dental'] }),
    summarize: async (i) => { assert.strictEqual(i.current.length, 3); assert.strictEqual(i.previous.length, 1); return { summary: { headline: 'H' }, model: 'm' }; },
    saveDone: async (r, x) => saved.push(['done', x]),
    saveError: async (r, msg, retry, metrics) => saved.push(['error', msg, retry, metrics]),
    ...over,
  });
  const job = { kind: 'weekly', period_start: '2026-12-07', doer_key: 'ana.cruz', email: 'ana.cruz@example.org', attempts: 1 };
  assert.strictEqual(await processOne(job, deps()), 'done');
  assert.strictEqual(saved[0][1].metrics.days_reported, 2);
  assert.strictEqual(saved[0][1].metrics.comparison.days_reported, 1);
  assert.strictEqual(saved[0][1].metrics.change.days_reported, 1);
  assert.strictEqual(await processOne(job, deps({ reportsFor: async () => prev })), 'no_reports');
  assert.strictEqual(saved[1][1].status, 'no_reports');
  const boom = async () => { throw Object.assign(new Error('overloaded'), { retryable: true }); };
  assert.strictEqual(await processOne(job, deps({ summarize: boom })), 'retry');
  assert.strictEqual(await processOne({ ...job, attempts: 3 }, deps({ summarize: boom })), 'error');
  // a failed summary still keeps the doer's numbers (the list used to show 0 days / 0 hours)
  assert.strictEqual(saved[saved.length - 1][3].days_reported, 2);
  assert.strictEqual(await processOne(job, deps({ summarize: async () => { throw Object.assign(new Error('bad request'), { retryable: false }); } })), 'error');

  // ---------- pool: concurrency cap + deadline ----------
  let inFlight = 0, peak = 0;
  const res = await pool([1, 2, 3, 4, 5, 6, 7], 3, async (x) => { inFlight++; peak = Math.max(peak, inFlight); await new Promise((r) => setTimeout(r, 5)); inFlight--; return x * 2; });
  assert.deepStrictEqual(res, [2, 4, 6, 8, 10, 12, 14]);
  assert.strictEqual(peak, 3);
  const late = await pool([1, 2, 3], 2, async (x) => x, Date.now() - 1);
  assert.strictEqual(late.filter((x) => x !== undefined).length, 0);

  console.log('summaries tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
