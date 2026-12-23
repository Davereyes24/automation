// Local stand-in for one Supabase project: Postgres (PGlite), Data API, sign-in, functions and live updates.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { PGlite } from '@electric-sql/pglite'; import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'; import { WebSocketServer } from 'ws';
import { ApiError, handleRest, loadCatalog, toApiError } from './rest.mjs';

const BOOT = `create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema extensions; create schema storage; create schema realtime; create schema offline;
create extension if not exists pgcrypto with schema extensions; create publication supabase_realtime;
create table auth.users(id uuid primary key default gen_random_uuid(), email text unique not null, encrypted_password text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}',
  email_confirmed_at timestamptz default now(), last_sign_in_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now());
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;
create function auth.email() returns text language sql stable as $$ select auth.jwt()->>'email' $$;
create table storage.buckets(id text primary key, name text, public boolean);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
create table realtime.changes(id bigserial primary key, tbl text, type text, new jsonb, old jsonb, at timestamptz default now());
create function realtime.capture() returns trigger language plpgsql security definer as $$ begin
  insert into realtime.changes(tbl,type,new,old) values (tg_table_name, tg_op, case when tg_op<>'DELETE' then to_jsonb(new) end, case when tg_op<>'INSERT' then to_jsonb(old) end); return null; end $$;
create table offline.meta(key text primary key, value text);
grant usage on schema public, auth, extensions, storage to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`;

const b64 = (x) => Buffer.from(x).toString('base64url');
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const readBody = async (req) => { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c).toString('utf8'); };
const hashPw = (pw) => { const s = crypto.randomBytes(16); return `${b64(s)}.${b64(crypto.scryptSync(pw, s, 32))}`; };
const checkPw = (pw, h) => { if (!h) return false; const [s, k] = h.split('.'); return crypto.timingSafeEqual(crypto.scryptSync(pw, Buffer.from(s, 'base64url'), 32), Buffer.from(k, 'base64url')); };

export async function startSupabase({ name, port, dataDir, sqlDir, secret, serviceKey, realtimeTables = [], seed, picker, functions = {}, log }) {
  fs.mkdirSync(path.dirname(dataDir), { recursive: true });
  const open = async () => { const d = await PGlite.create({ dataDir, extensions: { pgcrypto } }); await d.exec(`set timezone to 'UTC'`); return d; };
  let db = await open();
  const ready = (await db.query(`select to_regclass('offline.meta') is not null as ok`)).rows[0].ok && (await db.query(`select 1 from offline.meta where key='ready'`)).rows.length;

  // ---- sign-in ----
  const sign = (p) => { const d = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify(p))}`; return `${d}.${crypto.createHmac('sha256', secret).update(d).digest('base64url')}`; };
  const verify = (t) => { const [a, b, c] = String(t || '').split('.'); if (!c) return null; const want = crypto.createHmac('sha256', secret).update(`${a}.${b}`).digest('base64url'); if (want.length !== c.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(c))) return null; try { const p = JSON.parse(Buffer.from(b, 'base64url')); return p.exp * 1000 > Date.now() ? p : null; } catch { return null; } };
  const userJson = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.email_confirmed_at, confirmed_at: u.email_confirmed_at, last_sign_in_at: u.last_sign_in_at, app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: u.raw_user_meta_data || {}, identities: [], created_at: u.created_at, updated_at: u.updated_at, is_anonymous: false });
  const find = async (k, v) => (await db.query(`select * from auth.users where ${k === 'id' ? 'id=$1::uuid' : 'lower(email)=lower($1)'}`, [v])).rows[0];
  const createUser = async ({ email, password, meta = {} }) => (await db.query(`insert into auth.users(email,encrypted_password,raw_user_meta_data) values (lower($1),$2,$3::jsonb) returning *`, [email, password ? hashPw(password) : null, JSON.stringify(meta)])).rows[0];
  const session = async (u) => {
    await db.query('update auth.users set last_sign_in_at=now() where id=$1', [u.id]); const now = Math.floor(Date.now() / 1000), ttl = 7 * 86400; const sid = crypto.randomUUID();
    const base = { iss: `http://localhost:${port}/auth/v1`, sub: u.id, aud: 'authenticated', email: u.email, role: 'authenticated', aal: 'aal1', session_id: sid, user_metadata: u.raw_user_meta_data || {}, app_metadata: { provider: 'email' }, is_anonymous: false, iat: now };
    return { access_token: sign({ ...base, exp: now + ttl }), refresh_token: sign({ sub: u.id, use: 'refresh', exp: now + 365 * 86400 }), token_type: 'bearer', expires_in: ttl, expires_at: now + ttl, user: userJson(u) };
  };
  const claimsOf = (req) => {
    const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, ''); const key = req.headers.apikey || '';
    if (bearer === serviceKey || (!bearer && key === serviceKey)) return { role: 'service_role' };
    const p = verify(bearer); if (p && p.use !== 'refresh') return p;
    if (bearer.split('.').length === 3) throw new ApiError(401, 'PGRST301', 'JWT expired or invalid');
    return { role: 'anon' };
  };

  // ---- first run: build the database from the project's own migrations ----
  const api = { db, createUser, hashPw, find };
  if (!ready) {
    log(`${name}: first start, building the database…`);
    await db.close(); fs.rmSync(dataDir, { recursive: true, force: true }); db = api.db = await open(); // also clears a first start that was interrupted
    await db.exec(BOOT);
    for (const f of fs.readdirSync(sqlDir).filter((x) => x.endsWith('.sql')).sort()) {
      try { await db.exec(`begin;\n${fs.readFileSync(path.join(sqlDir, f), 'utf8')}\n;commit;`); } catch (e) { await db.exec('rollback').catch(() => {}); throw new Error(`${name}: ${f}: ${e.message}`); }
    }
    for (const t of realtimeTables) await db.exec(`create trigger offline_rt after insert or update or delete on public."${t}" for each row execute function realtime.capture()`);
    await db.exec(`select set_config('request.jwt.claims','{"role":"service_role"}',false)`); await seed?.(api); await db.exec(`select set_config('request.jwt.claims','',false)`);
    await db.exec(`delete from realtime.changes; insert into offline.meta values ('ready', now()::text)`);
  }
  const cat = await loadCatalog(db);

  // ---- live updates ----
  const socks = new Set(); let draining = Promise.resolve();
  const send = (s, topic, event, payload, ref = null, joinRef = null) => { if (s.ws.readyState === 1) s.ws.send(JSON.stringify(s.v2 ? [joinRef, ref, topic, event, payload] : { topic, event, payload, ref, join_ref: joinRef })); };
  const drain = () => (draining = draining.then(async () => {
    const rows = (await db.query('delete from realtime.changes returning *')).rows.sort((a, b) => Number(a.id) - Number(b.id));
    for (const r of rows) for (const s of socks) for (const [topic, ch] of s.topics) {
      const ids = [];
      for (const w of ch.subs) {
        if (w.table !== r.tbl || (w.event !== '*' && w.event !== r.type)) continue; const rec = r.type === 'DELETE' ? r.old : r.new;
        const m = /^(\w+)=eq\.(.*)$/.exec(w.filter || ''); if (m && String(rec[m[1]]) !== m[2]) continue; ids.push(w.id);
      }
      if (!ids.length) continue;
      if (r.type !== 'DELETE') { // only people allowed to read the row hear about it
        const claims = verify(ch.token) || { role: 'anon' };
        const ok = await handleRest({ db, cat, claims }, 'GET', r.tbl, [['select', 'id'], ['id', `eq.${r.new.id}`]], {}, null).then((x) => x.body !== '[]').catch(() => false); if (!ok) continue;
      }
      const columns = Object.entries(cat.tables[r.tbl]).map(([n, type]) => ({ name: n, type: type === 'boolean' ? 'bool' : 'text' }));
      send(s, topic, 'postgres_changes', { ids, data: { type: r.type, schema: 'public', table: r.tbl, commit_timestamp: r.at, columns, record: r.new || {}, old_record: r.type === 'DELETE' ? { id: r.old.id } : r.old || {}, errors: null } }, null, ch.joinRef);
    }
  }).catch((e) => log(`${name}: live update failed: ${e.message}`)));

  const oauthPage = async (redirect) => {
    const people = await picker(api, redirect);
    return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Offline sign-in</title><style>body{font:15px/1.5 "Segoe UI",system-ui,sans-serif;background:#f4f5f7;color:#1c2430;margin:0;padding:40px 16px}main{max-width:460px;margin:auto;background:#fff;border:1px solid #dfe3e8;border-radius:12px;padding:28px}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 18px;color:#55606e}button,input{font:inherit}button.p{display:block;width:100%;text-align:left;background:#fff;border:1px solid #dfe3e8;border-radius:8px;padding:10px 14px;margin:0 0 8px;cursor:pointer}button.p:hover,button.p:focus-visible{border-color:#2457c5;background:#f3f6fd}small{color:#55606e;display:block}label{display:block;margin:18px 0 6px;font-weight:600}input{width:100%;box-sizing:border-box;padding:10px;border:1px solid #b9c1cb;border-radius:8px}.go{margin-top:10px;background:#2457c5;color:#fff;border:0;border-radius:8px;padding:10px 16px;cursor:pointer}</style>
<main><h1>Offline sign-in</h1><p>This replaces Google sign-in on this computer. Pick a demo person.</p>${people.map((x) => `<form method="post" action="/auth/v1/offline-signin"><input type="hidden" name="redirect_to" value="${esc(redirect)}"><input type="hidden" name="email" value="${esc(x.email)}"><button class="p"><b>${esc(x.name)}</b><small>${esc(x.note)} · ${esc(x.email)}</small></button></form>`).join('')}
<form method="post" action="/auth/v1/offline-signin"><input type="hidden" name="redirect_to" value="${esc(redirect)}"><label for="e">Or use any email</label><input id="e" name="email" type="email" required placeholder="name@example.com"><button class="go">Sign in</button></form></main>`;
  };

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin; const u = new URL(req.url, `http://localhost:${port}`);
    const cors = origin && LOCAL.test(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin', 'access-control-allow-headers': req.headers['access-control-request-headers'] || '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,HEAD,OPTIONS', 'access-control-expose-headers': 'content-range,x-supabase-api-version', 'access-control-max-age': '600' } : {};
    const out = (status, body, h = {}) => { res.writeHead(status, { ...(status === 204 ? {} : { 'content-type': 'application/json; charset=utf-8' }), 'cache-control': 'no-store', ...cors, ...h }); res.end(status === 204 ? undefined : typeof body === 'string' ? body : JSON.stringify(body)); };
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '') || (origin && origin !== 'null' && !LOCAL.test(origin))) return out(403, { message: 'This offline copy only answers this computer' });
    if (req.method === 'OPTIONS') return out(204, '');
    let claims = { role: 'anon' };
    try {
      const raw = ['GET', 'HEAD'].includes(req.method) ? '' : await readBody(req);
      if (u.pathname === '/auth/v1/authorize' || u.pathname === '/auth/v1/offline-signin') {
        const form = new URLSearchParams(raw); const back = u.searchParams.get('redirect_to') || form.get('redirect_to') || ''; let ok = false; try { ok = LOCAL.test(new URL(back).origin); } catch { /* bad address */ }
        if (!ok) return out(400, { error: 'redirect_to must be a local address' });
        if (req.method === 'GET') return out(200, await oauthPage(back), { 'content-type': 'text/html; charset=utf-8' });
        const email = String(form.get('email') || '').trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+$/.test(email)) return out(400, { error: 'Enter an email address' });
        const user = (await find('email', email)) || (await createUser({ email, meta: { full_name: (await picker(api, back)).find((p) => p.email === email)?.name || email.split('@')[0].split(/[._]/).map((w) => w[0]?.toUpperCase() + w.slice(1)).join(' ') } }));
        const s = await session(user); const to = new URL(back); to.hash = new URLSearchParams({ access_token: s.access_token, expires_at: s.expires_at, expires_in: s.expires_in, refresh_token: s.refresh_token, token_type: 'bearer' }).toString();
        return out(303, '', { location: to.href });
      }
      let body = null; if (raw) try { body = JSON.parse(raw); } catch { throw new ApiError(400, 'PGRST102', 'Body is not valid JSON'); }
      if (u.pathname.startsWith('/auth/v1/')) {
        const p = u.pathname.slice(9); const bad = (st, code, msg) => out(st, { code: st, error_code: code, msg });
        if (p === 'token') {
          if (u.searchParams.get('grant_type') === 'refresh_token') { const t = verify(body?.refresh_token); const x = t?.use === 'refresh' && (await find('id', t.sub)); return x ? out(200, await session(x)) : bad(400, 'refresh_token_not_found', 'Invalid Refresh Token'); }
          const x = await find('email', body?.email || ''); return x && checkPw(body?.password || '', x.encrypted_password) ? out(200, await session(x)) : bad(400, 'invalid_credentials', 'Invalid login credentials');
        }
        if (p === 'signup') { if (await find('email', body?.email || '')) return bad(422, 'user_already_exists', 'User already registered'); if ((body?.password || '').length < 6) return bad(422, 'weak_password', 'Password should be at least 6 characters.'); return out(200, await session(await createUser({ email: body.email, password: body.password, meta: body.data || {} }))); }
        if (p === 'recover') { log(`${name}: password reset asked for ${body?.email} (no email is sent offline; an admin can reset it in the app)`); return out(200, {}); }
        if (p === 'settings') return out(200, { external: { google: true, email: true }, disable_signup: false });
        claims = claimsOf(req); if (p === 'logout') return out(204, '');
        if (p === 'user') {
          const x = claims.sub && (await find('id', claims.sub)); if (!x) return bad(403, 'bad_jwt', 'invalid claim: missing sub claim');
          if (req.method === 'PUT') { if (body?.password) await db.query('update auth.users set encrypted_password=$2 where id=$1', [x.id, hashPw(body.password)]); if (body?.data) await db.query('update auth.users set raw_user_meta_data=raw_user_meta_data||$2::jsonb where id=$1', [x.id, JSON.stringify(body.data)]); return out(200, userJson(await find('id', x.id))); }
          return out(200, userJson(x));
        }
        return bad(404, 'not_found', 'Not available in the offline copy');
      }
      claims = claimsOf(req);
      if (u.pathname.startsWith('/functions/v1/')) {
        const fn = functions[u.pathname.slice(14)]; if (!fn) return out(404, { error: 'Function not available offline' });
        try { const r = await fn({ ...api, claims, body: body || {} }); await drain(); return out(200, r); } catch (e) { return out(400, { error: e.message }); }
      }
      if (u.pathname.startsWith('/rest/v1/')) { const r = await handleRest({ db, cat, claims, afterWrite: drain }, req.method, u.pathname.slice(9), [...u.searchParams], req.headers, body); return out(r.status, r.body, r.headers); }
      return out(404, { message: 'Not available in the offline copy' });
    } catch (e) { const x = toApiError(e, claims); if (x.status >= 500) log(`${name}: ${req.method} ${u.pathname}: ${e.stack}`); return out(x.status, { code: x.code, message: x.message, details: x.details, hint: x.hint }); }
  });
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, sock, head) => {
    if (!req.url.startsWith('/realtime/v1/') || (req.headers.origin && !LOCAL.test(req.headers.origin))) return sock.destroy();
    wss.handleUpgrade(req, sock, head, (ws) => {
      const s = { ws, topics: new Map(), v2: /vsn=2/.test(req.url) }; socks.add(s); ws.on('close', () => socks.delete(s)); ws.on('error', () => {});
      ws.on('message', (d, bin) => {
        if (bin) return; let m; try { m = JSON.parse(d); } catch { return; } const [jr, ref, topic, event, payload] = Array.isArray(m) ? m : [m.join_ref, m.ref, m.topic, m.event, m.payload]; let response = {};
        if (event === 'phx_join') { const subs = (payload?.config?.postgres_changes || []).map((w) => ({ ...w, id: crypto.randomInt(1, 2 ** 31) })); s.topics.set(topic, { subs, token: payload?.access_token, joinRef: jr ?? ref }); response = { postgres_changes: subs }; }
        else if (event === 'phx_leave') s.topics.delete(topic);
        else if (event === 'access_token') { const c = s.topics.get(topic); if (c) c.token = payload?.access_token; return; }
        else if (event !== 'heartbeat') return;
        send(s, topic, 'phx_reply', { status: 'ok', response }, ref, jr);
        if (event === 'phx_join' && response.postgres_changes.length) send(s, topic, 'system', { status: 'ok', extension: 'postgres_changes', channel: topic.replace(/^realtime:/, ''), message: 'Subscribed to PostgreSQL' }, null, jr);
      });
    });
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok));
  return { ...api, close: async () => { server.closeAllConnections?.(); server.close(); await db.close(); } };
}
