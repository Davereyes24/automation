const assert = require('assert');
const { isEmptyReason, classify, aggregate, TOOL } = require('../lib/mood');

(async () => {
  for (const s of ['None', 'n/a', 'N/A.', 'Nothing.', 'nothing so far', 'none so far', 'N', '', '-', 'All good!', 'Okay', null]) assert.ok(isEmptyReason(s), `empty: ${s}`);
  for (const s of ['Migraine', 'Nothing major, but the founder was late', 'None so far. Founder is sick', 'pagod']) assert.ok(!isEmptyReason(s), `reason: ${s}`);

  const rows = [1, 2, 3].map((n) => ({ submission_id: `id${n}`, day_rating: n, day_hard_reason: `comment ${n}` }));
  const reply = (items) => ({ ok: true, status: 200, json: async () => ({ content: items ? [{ type: 'tool_use', name: TOOL.name, input: { items } }] : [] }) });
  // a skipped number and an unknown theme stay unsorted
  assert.deepStrictEqual(await classify(rows, { apiKey: 'k', fetchImpl: async () => reply([{ n: 1, theme: 'workload' }, { n: 2, theme: 'bogus' }]) }), [{ submission_id: 'id1', theme: 'workload' }]);
  // one comment that gets no reply can't block the others
  const picky = async (u, o) => { const c = JSON.parse(o.body).messages[0].content; if (c.includes('comment 2')) return reply(null); return reply(c.split('\n').map((_, i) => ({ n: i + 1, theme: 'tools_access' }))); };
  assert.deepStrictEqual((await classify(rows, { apiKey: 'k', fetchImpl: picky })).map((x) => x.theme), ['tools_access', 'other', 'tools_access']);
  await assert.rejects(classify(rows, { apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'credit' } }) }) }), /400: credit/);

  const a = { dsl_email: 'a@x', dsl_name: 'Ann' }, b = { dsl_email: '', dsl_name: null };
  const cells = [{ ...a, rating: 5, theme: 'none', n: 6 }, { ...a, rating: 3, theme: 'workload', n: 4 }, { ...a, rating: 1, theme: 'health_personal', n: 1 }, { ...b, rating: 2, theme: null, n: 5 }];
  const all = aggregate({ cells, prev: [{ rating: 4, n: 2 }], trend: [{ week: '2026-12-14', rating: 5, n: 1 }, { week: '2026-12-07', rating: 3, n: 1 }], doers: 9 });
  assert.strictEqual(all.reports, 16);
  assert.strictEqual(all.avg, 3.3); // (30 + 12 + 1 + 10) / 16
  assert.strictEqual(all.change, -0.7);
  assert.deepStrictEqual(all.reasons.map((r) => r.key), ['workload']); // one health comment is never named
  assert.strictEqual(all.small[1], 1);
  assert.strictEqual(all.no_reason[5], 6);
  assert.strictEqual(all.unsorted, 5);
  assert.deepStrictEqual(all.trend.map((t) => t.week), ['2026-12-07', '2026-12-14']);
  assert.strictEqual(aggregate({ cells, dsl: 'a@x' }).reports, 11);
  assert.strictEqual(aggregate({ cells, dsl: '__none' }).reports, 5);
  assert.strictEqual(aggregate({ cells, dsl: 'a@x' }).dsls.length, 2); // the DSL list stays complete when filtered
  assert.strictEqual(aggregate({}).avg, null);
  // ---------- suggested actions ----------
  const { suggest, sample, scrub } = require('../lib/mood-insights');
  const { writeInsights, autoInsights } = require('../lib/mood-actions');
  assert.strictEqual(scrub('ask  bob@x.com at https://a.b/c now'), 'ask [email] at [link] now');
  const many = [...Array(30)].map((_, i) => ({ theme: 'workload', rating: 5 - (i % 5), text: `w${i}` }));
  const smp = sample([...many, { theme: 'health_personal', rating: 1, text: 'secret illness' }], ['workload', 'health_personal']);
  assert.strictEqual(smp.workload.length, 20);
  assert.strictEqual(smp.workload[0].rating, 1);
  assert.ok(!smp.health_personal);
  const stats = aggregate({ cells: [{ ...a, rating: 3, theme: 'workload', n: 9 }, { ...a, rating: 2, theme: 'health_personal', n: 4 }, { ...a, rating: 5, theme: 'went_well', n: 8 }] });
  const act = (theme) => ({ theme, finding: 'f', action: 'do x', owner: 'DSL', when: 'This week' });
  let asked, asks = 0, replyActions = [act('health_personal'), act('workload'), act('workload'), act('went_well')];
  const ai = async (u, o) => { asked = JSON.parse(o.body); asks++; return { ok: true, status: 200, json: async () => ({ content: [{ type: 'tool_use', name: 'save_actions', input: { analysis: 'A', actions: replyActions, keep_doing: 'K' } }] }) }; };
  const out = await suggest({ label: 'W', stats, comments: [...many, { theme: 'health_personal', rating: 2, text: 'secret illness' }] }, { apiKey: 'k', fetchImpl: ai });
  assert.deepStrictEqual(out.data.actions.map((x) => x.label), ['Workload or deadlines', 'Health or personal']); // biggest first; duplicates and went_well dropped
  asks = 0; replyActions = [act('workload')];
  await assert.rejects(suggest({ label: 'W', stats, comments: many }, { apiKey: 'k', fetchImpl: ai }), /left out: Health or personal/); // a big reason can't be skipped
  assert.strictEqual(asks, 2);
  assert.ok(!JSON.stringify(asked).includes('secret illness'));
  assert.deepStrictEqual(asked.thinking, { type: 'disabled' });
  await assert.rejects(suggest({ label: 'W', stats: aggregate({}), comments: [] }, { apiKey: 'k', fetchImpl: ai }), /Not enough reasons/);
  // the hourly job writes each period once and gives up after 3 failures
  const savedIns = []; let have = null;
  const d = { moodData: async () => ({ cells, prev: [], trend: [], doers: 1 }), commentsFor: async () => [], insightsFor: async () => have, saveInsights: async (k, st, x) => savedIns.push([k, st, x]), suggest: async () => ({ data: { analysis: 'A' } }) };
  await assert.rejects(writeInsights({ kind: 'weekly', start: '2026-12-14', end: '2026-12-20', cmpStart: '2026-12-07', cmpEnd: '2026-12-13' }, d), /still being sorted/);
  assert.ok(savedIns[0][2].error);
  d.moodData = async () => ({ cells: cells.filter((c) => c.theme), prev: [], trend: [], doers: 1 });
  const at = new Date('2026-12-23T00:00:00Z');
  assert.deepStrictEqual(await autoInsights(d, at), { weekly: 'written' }); // November is before the data starts
  have = { data: null, attempts: 3 };
  assert.deepStrictEqual(await autoInsights(d, at), {});
  have = { data: { analysis: 'A' }, attempts: 1 };
  assert.deepStrictEqual(await autoInsights(d, at), {});

  console.log('mood tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
