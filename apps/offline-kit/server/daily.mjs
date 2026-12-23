// Runs the Daily Report's own api/ handlers locally, with a local Postgres in place of Neon.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { createRequire } from 'node:module';
import { PGlite } from '@electric-sql/pglite'; import { serveFile } from './static.mjs'; import { summaryFor, themeFor } from './offline-ai.mjs';

export async function startDaily({ appDir, dataDir, port, log }) {
  fs.mkdirSync(path.dirname(dataDir), { recursive: true });
  const db = await PGlite.create({ dataDir }); await db.exec(`set timezone to 'UTC'`);
  // same calling style as @neondatabase/serverless: q`...` and q.transaction([...])
  const neon = () => { const q = (s, ...v) => { const text = s.reduce((a, x, i) => a + '$' + i + x); const go = (c) => c.query(text, v).then((r) => r.rows); return { go, then: (a, b) => go(db).then(a, b), catch: (b) => go(db).catch(b) }; }; q.transaction = (list) => db.transaction(async (tx) => { const o = []; for (const x of list) o.push(await x.go(tx)); return o; }); return q; };
  globalThis.__offlineNeon = neon;
  const require = createRequire(path.join(appDir, 'package.json')); const lib = (n) => require(path.join(appDir, 'lib', n));
  const store = lib('summary-db.js'), mood = lib('mood-db.js'), periods = lib('periods.js'), { processOne } = lib('worker.js'), { buildRow } = lib('report.js'), { insertReport } = lib('db.js'), { autoInsights } = lib('mood-actions.js');
  await mood.ensureMoodSchema();

  if (!(await db.query('select 1 from doer_roster limit 1')).rows.length) { log('Daily Report: first start, adding sample reports…'); await db.exec('truncate daily_report_submissions, doer_summaries, mood_reasons, mood_insights'); await seed(); }
  async function catchUp() { // what the live site's scheduled jobs do
    const rows = await mood.unsorted(5000); for (let i = 0; i < rows.length; i += 200) await mood.saveThemes(rows.slice(i, i + 200).map((r) => ({ submission_id: r.submission_id, theme: themeFor(r.day_hard_reason) })));
    await store.enqueue(periods.lastCompleted('weekly')); await store.enqueue(periods.lastCompleted('monthly'));
    for (;;) { const c = await store.claim(20); if (!c.length) break; for (const r of c) await processOne(r, { summarize: summaryFor }); }
    await autoInsights();
  }
  async function seed() {
    const dsl = [['Dana Reyes', 'dana.reyes@example.com'], ['Miguel Tan', 'miguel.tan@example.com']];
    const people = [['Lara Cruz', 0, 'Bright Path Coaching', 'nurture'], ['Paolo Lim', 0, 'Harbor Realty', 'capture'], ['Tess Ramos', 0, 'Greenleaf Goods', 'attract'], ['Enzo Garcia', 1, 'Summit Advisory', 'convert'], ['Mika Flores', 1, 'Coastal Fitness', 'attract'], ['Jonas Uy', 1, 'Little Oak Studio', 'deliver'], ['Bea Santos', 1, 'Northstar Bookkeeping', 'capture']]
      .map(([name, d, founder, phase], i) => ({ name, founder, phase, i, email: name.toLowerCase().replace(' ', '.') + '@example.org', dsl: dsl[d] }));
    const roster = () => store.replaceRoster(people.map((p) => ({ doer_key: p.email.split('@')[0], email: p.email, employee_id: `DEMO-${p.i + 1}`, name: p.name, dsl_name: p.dsl[0], dsl_email: p.dsl[1], founders: [p.founder], matched: true, active: true })));
    const work = [['c1', 'c12', ['Scheduled 5 Facebook and Instagram posts for next week and wrote the captions; the founder approved 4 of them.', 'Made 3 carousel graphics in Canva and queued them for Tuesday to Thursday.', 'worked on posts']], ['c5', 'c26', ['Wrote and loaded 2 nurture emails into the sequence, then tested both links.', 'Rewrote the subject lines on the welcome series and set up an A/B test.']], ['c6', 'c33', ['Pulled the monthly website traffic numbers and listed the top 5 pages in the tracker.', 'Checked analytics']], ['c2', 'c20', ['Fixed the mobile menu and replaced the header image on the home page.', 'Updated 6 product descriptions and compressed the images.']], ['c10', 'c43', ['Wrote the SOP for onboarding a new client, 9 steps with screenshots.', 'Cleaned up the project board and closed 14 old tasks.']], ['c4', 'c24', ['Finished the lead magnet draft (8 pages) and sent it for review.', 'Connected the opt-in form to the email list and tested it.']]];
    const reasons = { 1: ['Power cut for half of the shift and the laptop would not charge'], 2: ['Waiting on the founder for approval, no reply all day', 'Too many urgent tasks at the same time', 'Internet kept dropping during uploads', 'Founder changed the instructions late in the day'], 3: ['The new automation was hard to set up, first time using the tool', 'Not many tasks today, idle for two hours', 'Login to the website was not working', 'Still waiting for feedback from the founder', 'Rushed to meet two deadlines'], 4: [null, 'Productive day, finished everything on the list', null], 5: ['Great meeting with the founder', 'Finished everything early', null] };
    const today = periods.todayPH(); const start = periods.monthly(periods.monthly(today).cmpStart).cmpStart; let k = 0;
    for (let d = start; d < today; d = periods.addDays(d, 1)) {
      if ([0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay())) continue;
      for (const p of people) {
        k++; if ((k * 7 + p.i) % 17 === 0) continue; // some days have no report
        const picks = [work[(k + p.i) % 6], work[(k * 5 + p.i + 1) % 6]].filter((x, i, a) => a.indexOf(x) === i); const rating = [4, 3, 5, 4, 2, 4, 3, 5, 3, 4, 2, 4, 1][(k * 3 + p.i * 5) % 13];
        const { row, errors } = buildRow({ submissionId: crypto.randomUUID(), email: p.email, founder: p.founder, blueprintPhase: p.phase, shiftDate: d, workTypes: picks.map((x) => x[0]), taskChoices: Object.fromEntries(picks.map((x) => [x[0], [x[1]]])), tasks: Object.fromEntries(picks.map((x, i) => [x[1], { answer: x[2][(k + i) % x[2].length], minutes: 120 + ((k * 13 + i * 40) % 9) * 15 }])), struggles: rating < 4 ? 'Waiting on access and approvals.' : 'None today.', plan: ['Finish the email sequence and send it for approval.', 'Schedule next week\'s posts.', 'Update the tracker and close open tasks.'][k % 3], dayRating: rating, dayHard: reasons[rating][k % reasons[rating].length] || '' }, { now: new Date(`${d}T09:30:00Z`), newId: crypto.randomUUID() });
        if (errors) throw new Error('sample report: ' + JSON.stringify(errors)); await insertReport({ ...row, source: 'offline_sample' });
      }
    }
    await roster(); const last = periods.lastCompleted('weekly'); for (const n of [0, 7, 14, 21]) await store.enqueue(periods.weekly(periods.addDays(last.start, -n)));
  }
  await catchUp();

  const types = Object.fromEntries(['config', 'mood', 'reports', 'session', 'submit', 'summaries', 'summaries-plan'].map((n) => ['/api/' + n, require(path.join(appDir, 'api', n + '.js'))]));
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, `http://localhost:${port}`);
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '')) { res.writeHead(403); return res.end(); }
    if (!u.pathname.startsWith('/api/')) return serveFile(res, path.join(appDir, 'public'), u.pathname, ['index.html', '.html']);
    const fn = types[u.pathname]; res.status = (c) => { res.statusCode = c; return res; }; res.json = (o) => { res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res; }; res.send = (o) => (typeof o === 'object' ? res.json(o) : (res.end(o), res));
    if (!fn) return res.status(404).json({ error: 'This runs on a schedule on the live site and is not needed offline.' });
    // the cookie is marked Secure for the live site; plain http on this computer can't use that
    const set = res.setHeader.bind(res); res.setHeader = (k, v) => set(k, k.toLowerCase() === 'set-cookie' ? String(v).replace(/; Secure/i, '') : v);
    try {
      const c = []; for await (const x of req) c.push(x); const raw = Buffer.concat(c).toString(); req.query = Object.fromEntries(u.searchParams); try { req.body = raw ? JSON.parse(raw) : undefined; } catch { req.body = raw; }
      await fn(req, res); if (['/api/submit', '/api/summaries-plan'].includes(u.pathname) && req.method === 'POST' && res.statusCode < 300) await catchUp();
    } catch (e) { log('Daily Report: ' + e.stack); if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok));
  return { db, close: async () => { server.closeAllConnections?.(); server.close(); await db.close(); } };
}
