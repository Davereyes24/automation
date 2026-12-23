import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { spawn } from 'node:child_process';
import { startSupabase } from './supabase.mjs'; import { startDaily } from './daily.mjs'; import { serveFile } from './static.mjs'; import { seedDoerGo, seedPlaybook, playbookFunctions, doerPicker } from './seed.mjs'; import { anthropicReply, makeReply } from './offline-ai.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const DATA = path.join(ROOT, 'data'); const P = { home: 4700, daily: 4701, doer: 4702, playbook: 4703, sbDoer: 4711, sbPlay: 4712 };
const log = (m) => console.log(m); const openPage = (url) => { if (process.env.NO_OPEN) return; const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]; spawn(c, a, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); };
const fail = (m) => { console.error('\nCould not start: ' + m + '\n'); process.exit(1); };

// Already running? Just open the page.
if (await fetch(`http://127.0.0.1:${P.home}/ping`, { signal: AbortSignal.timeout(1500) }).then((r) => r.text()).then((t) => t === 'example-offline').catch(() => false)) { log('Already running. Opening it in your browser.'); openPage(`http://localhost:${P.home}`); process.exit(0); }
if (process.argv.includes('--reset')) { fs.rmSync(DATA, { recursive: true, force: true }); log('Offline data cleared. Fresh sample data will be created.'); }
try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, '.write-test'), ''); fs.rmSync(path.join(DATA, '.write-test')); } catch { fail('this folder is read-only. Extract the whole zip to a normal folder such as Documents first.'); }

// Nothing here may reach the live services: only this computer is allowed, and the AI service gets a local answer.
const outbox = path.join(DATA, 'blocked-and-unsent.log'); const note = (what, x) => fs.appendFileSync(outbox, `${new Date().toISOString()} ${what} ${JSON.stringify(x).slice(0, 4000)}\n`);
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url); if (['localhost', '127.0.0.1'].includes(url.hostname)) return realFetch(input, init);
  if (url.hostname === 'api.anthropic.com') { const r = anthropicReply(JSON.parse(init?.body || '{}')); return new Response(JSON.stringify(r.json), { status: r.status, headers: { 'content-type': 'application/json' } }); }
  note('BLOCKED', { host: url.hostname }); throw new Error(`Offline copy: ${url.hostname} was not contacted`);
};

const keyFile = path.join(DATA, 'local-key.txt'); if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
const secret = fs.readFileSync(keyFile, 'utf8').trim(); const serviceKey = 'sb_secret_' + crypto.createHmac('sha256', secret).update('service').digest('hex');
for (const k of ['MAKE_WEBHOOK_URL', 'GCP_SA_KEY', 'GOOGLE_SERVICE_ACCOUNT_KEY', 'DATABASE_URL', 'REPORTS_API_TOKEN', 'SUMMARIES_API_TOKEN', 'SUMMARY_MODEL', 'MOOD_MODEL', 'MOOD_INSIGHTS_MODEL', 'LOVABLE_CRON_SECRET']) delete process.env[k];
Object.assign(process.env, { EXAMPLE_OFFLINE: '1', SUPABASE_URL: `http://localhost:${P.sbDoer}`, SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_offline', SUPABASE_SERVICE_ROLE_KEY: serviceKey, MAKE_AI_WEBHOOK_URL: `http://localhost:${P.home}/offline/ai`, DAILY_REPORT_WEBHOOK_URL: `http://localhost:${P.home}/offline/outbox`,
  DATABASE_URL: 'local', SESSION_SECRET: secret, ADMIN_EMAILS: 'admin@example.com', ANTHROPIC_API_KEY: 'offline', SUMMARIES_FROM: '2020-01-01', CRON_SECRET: secret, NITRO_PORT: String(P.doer), PORT: String(P.doer), NITRO_HOST: '127.0.0.1', HOST: '127.0.0.1' });

const page = () => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Example Co offline copies</title><style>body{font:16px/1.55 "Segoe UI",system-ui,sans-serif;background:#f4f5f7;color:#1c2430;margin:0;padding:48px 20px}main{max-width:720px;margin:auto}h1{font-size:28px;margin:0 0 6px}main>p{color:#55606e;margin:0 0 28px}section{background:#fff;border:1px solid #dfe3e8;border-radius:12px;padding:22px 24px;margin:0 0 14px}h2{font-size:19px;margin:0 0 4px}section p{margin:0 0 12px}a{color:#2457c5}a.o{display:inline-block;background:#2457c5;color:#fff;text-decoration:none;border-radius:8px;padding:9px 16px;margin:0 8px 0 0}a.o.s{background:#fff;color:#2457c5;border:1px solid #2457c5}small{color:#55606e;display:block;margin-top:12px}code{background:#eef0f3;padding:1px 5px;border-radius:4px}</style><main><h1>Example Co offline copies</h1><p>Everything here runs on this computer with sample data. Nothing is sent to the live systems.</p>
<section><h2>Doer Daily Report</h2><p>The report form, plus the DSL summaries and mood dashboard.</p><a class="o" href="http://localhost:${P.daily}/">Open the form</a><a class="o s" href="http://localhost:${P.daily}/summaries.html">Open summaries</a><small>In the form, use any @example.org, @example.com or @example.net email.</small></section>
<section><h2>Doer GO (Journey Hub)</h2><p>The trainer workspace and the learner app.</p><a class="o" href="http://localhost:${P.doer}/auth">Open Doer GO</a><small>Pick a trainer, an admin or a learner on the sign-in page.</small></section>
<section><h2>Playbook Hub</h2><p>Playbooks, doing teams, messages and the admin page.</p><a class="o" href="http://localhost:${P.playbook}/auth">Open Playbook Hub</a><small>Sign in with <code>founder@demo.local</code>, <code>doer@demo.local</code>, <code>team@demo.local</code> or <code>admin@demo.local</code>. The password is <code>offline123</code> for all four.</small></section></main></html>`;
const json = (res, o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
const listen = (server, port) => new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok));
const running = [];
try {
  await listen(http.createServer(async (req, res) => {
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '')) { res.writeHead(403); return res.end(); }
    if (req.url === '/ping') return res.end('example-offline'); const c = []; for await (const x of req) c.push(x); const raw = Buffer.concat(c).toString();
    if (req.url === '/offline/ai') return json(res, makeReply(JSON.parse(raw || '{}')));
    if (req.url.startsWith('/offline/outbox')) { note('NOT SENT (n8n report)', { url: req.url, raw }); return json(res, { ok: true }); }
    res.writeHead(req.url === '/' ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); res.end(req.url === '/' ? page() : 'Not found');
  }), P.home);
  log('Starting the offline copies. The first start takes up to a minute.');
  running.push(await startSupabase({ name: 'Doer GO', port: P.sbDoer, dataDir: path.join(DATA, 'doer-go'), sqlDir: path.join(ROOT, 'db', 'doer-go'), secret, serviceKey, realtimeTables: ['attendance_records'], seed: seedDoerGo, picker: doerPicker(P.daily), log }));
  running.push(await startSupabase({ name: 'Playbook Hub', port: P.sbPlay, dataDir: path.join(DATA, 'playbook-hub'), sqlDir: path.join(ROOT, 'db', 'playbook-hub'), secret, serviceKey, realtimeTables: ['user_playbooks', 'direct_messages', 'messages', 'doing_projects', 'notifications'], seed: seedPlaybook, picker: async (api) => (await api.db.query(`select email, full_name as name, role::text as note from public.profiles order by role`)).rows, functions: playbookFunctions(note), log }));
  running.push(await startDaily({ appDir: path.join(ROOT, 'apps', 'daily-report'), dataDir: path.join(DATA, 'daily-report'), port: P.daily, log }));
  await listen(http.createServer((req, res) => serveFile(res, path.join(ROOT, 'apps', 'playbook-hub'), new URL(req.url, 'http://x').pathname, ['index.html', '/index.html'])), P.playbook);
  await import(pathToFileURL(path.join(ROOT, 'apps', 'doer-go', 'server', 'index.mjs')).href);
  for (let i = 0; ; i++) { if (await realFetch(`http://127.0.0.1:${P.doer}/auth`).then((r) => r.ok, () => false)) break; if (i > 60) throw new Error('Doer GO did not start'); await new Promise((r) => setTimeout(r, 250)); }
} catch (e) { fail(e.code === 'EADDRINUSE' ? `another program is using port ${e.port}. Close it and try again.` : e.stack); }
log(`\nReady: http://localhost:${P.home}\nKeep this window open while you use the apps. Close it to stop them.\n`); openPage(`http://localhost:${P.home}`);
let closing = false; const stop = async () => { if (closing) return; closing = true; for (const r of running) await r.close().catch(() => {}); process.exit(0); }; for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) try { process.on(s, stop); } catch { /* not on this system */ }
