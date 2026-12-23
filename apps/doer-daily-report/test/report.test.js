const assert = require('assert');
const { buildRow: build0, config, shiftDateWindow } = require('../lib/report');
// Tests run as if it were 3 Dec 2026, 10:00 AM in Manila
const NOW = new Date('2026-12-03T02:00:00Z');
const buildRow = (b, meta = {}) => build0(b, { now: NOW, ...meta });

const base = {
  submissionId: '11111111-2222-4333-8444-555555555555',
  email: 'Ana@example.net', founder: 'Bloom Dental', blueprintPhase: 'convert', shiftDate: '2026-12-02',
  workTypes: ['c1', 'c11'], taskChoices: { c1: ['c12', 'c19'] },
  tasks: { c12: { answer: '5 posts', minutes: '90' }, c19: { answer: '', minutes: '' }, other: { answer: 'Fixed CRM', minutes: 30 } },
  struggles: 'Nothing', plan: 'More posts', dayRating: 4, dayHard: '',
};

// happy path
let r = buildRow(base, { newId: 'x' });
assert.strictEqual(r.errors, null, JSON.stringify(r.errors));
assert.strictEqual(r.row.email, 'ana@example.net');
assert.deepStrictEqual(r.row.work_types, ['Social Media', 'Other']);
assert.strictEqual(r.row.tasks.length, 3);
assert.strictEqual(r.row.total_minutes, 120);
assert.strictEqual(r.row.tasks[1].minutes, null); // optional follow-up left blank, like Typeform
assert.strictEqual(r.row.submission_id, base.submissionId);
assert.strictEqual(r.row.blueprint_phase, 'Convert to Cash');

// each work-email domain accepted, others rejected
for (const d of config.allowedDomains) assert.strictEqual(buildRow({ ...base, email: `a@${d}` }).errors, null);
for (const e of ['a@gmail.com', 'a@example.net.evil.com', 'a@xexample.com', 'nope']) {
  assert.ok(buildRow({ ...base, email: e }).errors.email, e);
}

// a work type ticked with no tasks is an error; "Other" needs its answer and minutes
r = buildRow({ ...base, workTypes: ['c2', 'c11'], tasks: {} });
assert.ok(r.errors['taskChoices.c2']);
assert.ok(r.errors['tasks.other.answer'] && r.errors['tasks.other.minutes']);

// tasks for unticked work types are ignored
r = buildRow({ ...base, workTypes: ['c11'] });
assert.strictEqual(r.row.tasks.length, 1);

// required fields and ranges
r = buildRow({ ...base, struggles: ' ', plan: '', dayRating: 6, shiftDate: '02/12/2026' });
assert.ok(r.errors.struggles && r.errors.plan && r.errors.dayRating && r.errors.shiftDate);
r = buildRow({ ...base, tasks: { ...base.tasks, c12: { answer: 'x', minutes: -5 } } });
assert.ok(r.errors['tasks.c12.minutes']);

// bad submission id gets replaced
r = buildRow({ ...base, submissionId: 'abc' }, { newId: 'new-id' });
assert.strictEqual(r.row.submission_id, 'new-id');

// every task in the config has a follow-up question (38 incl. Other)
assert.strictEqual(config.workTypes.reduce((n, t) => n + t.tasks.length, 0), 38);


// shift date window: today back to 7 days ago, Philippine time
assert.deepStrictEqual(shiftDateWindow(NOW), { min: '2026-11-26', max: '2026-12-03' });
assert.deepStrictEqual(shiftDateWindow(new Date('2026-12-03T16:30:00Z')), { min: '2026-11-27', max: '2026-12-04' }); // 00:30 PHT on 4 Dec
for (const d of ['2026-12-03', '2026-12-02', '2026-11-26']) assert.strictEqual(buildRow({ ...base, shiftDate: d }).errors, null, d);
for (const d of ['2026-12-04', '2027-12-02', '2026-11-25', '2026-04-12', '1997-12-02']) assert.ok(buildRow({ ...base, shiftDate: d }).errors.shiftDate, d);
assert.match(buildRow({ ...base, shiftDate: '2026-12-04' }).errors.shiftDate, /future/);


// Blueprint Phase: required, one of the 7 phases, stored as its label
assert.deepStrictEqual(config.blueprintPhases.map((p) => p.label), ['Attract traffic', 'Capture Leads', 'Nurture Relationships',
  'Convert to Cash', 'Deliver and delight', 'Upsell and cross sell', 'Referrals and testimonials']);
for (const p of config.blueprintPhases) assert.strictEqual(buildRow({ ...base, blueprintPhase: p.id }).row.blueprint_phase, p.label);
for (const v of [undefined, '', 'Convert to Cash', 'other']) assert.ok(buildRow({ ...base, blueprintPhase: v }).errors.blueprintPhase, String(v));

console.log('all tests passed');
