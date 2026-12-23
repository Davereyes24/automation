// Sign-in for the DSL summaries view: Google sign-in through Supabase Auth, the same project and
// Google provider as Doer GO (work accounts only) → signed session cookie.
// Env: SESSION_SECRET (32+ random chars), SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY (optional; default to
//      Doer GO's project — both are public values that Doer GO already ships to the browser),
//      ADMIN_EMAILS (comma-separated; admins see every doer), SUMMARIES_API_TOKEN (optional Bearer = admin read access, e.g. for an internal RAG; kept separate from
//      REPORTS_API_TOKEN, which sits in plain text in the Make blueprints).
const crypto = require('crypto');
const { allowedDomains } = require('./form-config.json');

const COOKIE = 'ddr_session';
const TTL_S = 12 * 3600;

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const sign = (data, secret) => crypto.createHmac('sha256', secret).update(data).digest('base64url');

function makeToken(payload, secret, now = Date.now()) {
  const data = b64(JSON.stringify({ ...payload, exp: Math.floor(now / 1000) + TTL_S }));
  return `${data}.${sign(data, secret)}`;
}

function readToken(token, secret, now = Date.now()) {
  if (!token || !secret) return null;
  const [data, sig] = String(token).split('.');
  if (!data || !sig) return null;
  const expect = sign(data, secret);
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const p = JSON.parse(Buffer.from(data, 'base64url').toString());
    return p.exp * 1000 > now ? p : null;
  } catch {
    return null;
  }
}

function cookieOf(req, name = COOKIE) {
  const m = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(req.headers.cookie || '');
  return m ? m[1] : null;
}

const admins = () => String(process.env.ADMIN_EMAILS || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
const isWorkDomain = (email) => allowedDomains.includes(String(email).split('@')[1] || '');

// Who is calling: { email, admin } or null.
function viewer(req) {
  const auth = req.headers.authorization || '';
  const apiToken = process.env.SUMMARIES_API_TOKEN;
  if (apiToken && auth === `Bearer ${apiToken}`) return { email: 'api', admin: true };
  const p = readToken(cookieOf(req), process.env.SESSION_SECRET);
  if (!p) return null;
  return { email: p.email, admin: admins().includes(p.email) };
}

// Doer GO's Supabase project (public URL + publishable key).
const authConfig = () => ({
  url: (process.env.SUPABASE_URL || 'https://your-project-ref.supabase.co').replace(/\/+$/, ''),
  key: process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_YOUR_KEY',
});

// Verify a Supabase access token (from Google sign-in) with Supabase Auth and return the work email.
async function verifySupabase(accessToken, { fetchImpl = fetch } = {}) {
  if (!accessToken) throw Object.assign(new Error('Sign-in could not be verified'), { status: 401 });
  const { url, key } = authConfig();
  const res = await fetchImpl(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10e3),
  });
  const u = await res.json().catch(() => ({}));
  if (!res.ok || !u.email || !u.email_confirmed_at) throw Object.assign(new Error('Sign-in could not be verified'), { status: 401 });
  const email = String(u.email).toLowerCase();
  if (!isWorkDomain(email)) throw Object.assign(new Error('Use your work Google account'), { status: 403 });
  return email;
}

function setCookie(res, value, maxAge = TTL_S) {
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`);
}

module.exports = { makeToken, readToken, viewer, verifySupabase, authConfig, setCookie, cookieOf, admins, isWorkDomain, COOKIE };
