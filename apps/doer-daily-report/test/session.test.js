// Sign-in for /summaries: Supabase access token (Google via Doer GO's Supabase project) → work email.
const assert = require('assert');
const { verifySupabase, authConfig, makeToken, viewer, COOKIE } = require('../lib/session');

const fake = (status, body, seen) => async (url, opts) => { if (seen) { seen.url = url; seen.headers = opts.headers; } return { ok: status < 300, status, json: async () => body }; };

(async () => {
  // defaults to Doer GO's project
  const cfg = authConfig();
  assert.strictEqual(cfg.url, 'https://your-project-ref.supabase.co');
  assert.ok(cfg.key.startsWith('sb_publishable_'));

  // valid work account
  const seen = {};
  const email = await verifySupabase('tok123', { fetchImpl: fake(200, { email: 'Ana.Cruz@example.org', email_confirmed_at: '2026-12-01T00:00:00Z' }, seen) });
  assert.strictEqual(email, 'ana.cruz@example.org');
  assert.strictEqual(seen.url, `${cfg.url}/auth/v1/user`);
  assert.strictEqual(seen.headers.Authorization, 'Bearer tok123');
  assert.strictEqual(seen.headers.apikey, cfg.key);

  // personal Gmail is refused
  await assert.rejects(verifySupabase('t', { fetchImpl: fake(200, { email: 'someone@gmail.com', email_confirmed_at: 'x' }) }), (e) => e.status === 403);
  // bad / expired token
  await assert.rejects(verifySupabase('t', { fetchImpl: fake(401, { msg: 'invalid JWT' }) }), (e) => e.status === 401);
  // unconfirmed email
  await assert.rejects(verifySupabase('t', { fetchImpl: fake(200, { email: 'a@example.com' }) }), (e) => e.status === 401);
  // missing token: no network call
  let called = false;
  await assert.rejects(verifySupabase('', { fetchImpl: async () => { called = true; } }), (e) => e.status === 401);
  assert.strictEqual(called, false);

  // the session cookie still works end to end
  process.env.SESSION_SECRET = 'x'.repeat(40); process.env.ADMIN_EMAILS = 'boss@example.com';
  const tok = makeToken({ email: 'boss@example.com' }, process.env.SESSION_SECRET);
  assert.deepStrictEqual(viewer({ headers: { cookie: `${COOKIE}=${tok}` } }), { email: 'boss@example.com', admin: true });
  console.log('session tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
