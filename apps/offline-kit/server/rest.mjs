// A small PostgREST-compatible API over the local Postgres: the part of Supabase's Data API these apps use.
// Queries run as the signed-in user's database role, so the apps' own row-level security rules still apply.
export class ApiError extends Error { constructor(status, code, message, extra = {}) { super(message); this.status = status; this.code = code; this.details = extra.details ?? null; this.hint = extra.hint ?? null; } }
const id = (s) => '"' + String(s).replace(/"/g, '""') + '"';
const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns', 'and', 'or']);
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'like', ilike: 'ilike', match: '~', imatch: '~*', cs: '@>', cd: '<@', ov: '&&' };

export async function loadCatalog(db) {
  const cols = (await db.query(`select c.relname t, a.attname c, format_type(a.atttypid,a.atttypmod) ty from pg_class c join pg_namespace n on n.oid=c.relnamespace
    join pg_attribute a on a.attrelid=c.oid where n.nspname='public' and c.relkind in ('r','v','m','p') and a.attnum>0 and not a.attisdropped order by a.attnum`)).rows;
  const tables = {};
  for (const r of cols) (tables[r.t] ||= {})[r.c] = r.ty;
  const fks = (await db.query(`select k.conname name, c.relname src, f.relname dst,
      (select array_agg(a.attname::text order by x.o) from unnest(k.conkey) with ordinality x(n,o) join pg_attribute a on a.attrelid=k.conrelid and a.attnum=x.n) sc,
      (select array_agg(a.attname::text order by x.o) from unnest(k.confkey) with ordinality x(n,o) join pg_attribute a on a.attrelid=k.confrelid and a.attnum=x.n) dc,
      exists(select 1 from pg_constraint u where u.conrelid=k.conrelid and u.contype in ('p','u') and u.conkey <@ k.conkey) uniq
    from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_class f on f.oid=k.confrelid join pg_namespace n on n.oid=c.relnamespace join pg_namespace fn on fn.oid=f.relnamespace
    where k.contype='f' and n.nspname='public' and fn.nspname='public'`)).rows;
  const fns = {};
  for (const f of (await db.query(`select p.proname name, p.proretset setof, t.typtype tt, t.typname rt, p.pronargs n, p.pronargdefaults nd, p.proargnames names,
      (select array_agg(format_type(x.t,null) order by x.o) from unnest(p.proargtypes) with ordinality x(t,o)) types
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace join pg_type t on t.oid=p.prorettype where n.nspname='public' and p.prokind='f'`)).rows) (fns[f.name] ||= []).push(f);
  const pks = {};
  for (const r of (await db.query(`select c.relname t, a.attname c from pg_index i join pg_class c on c.oid=i.indrelid join pg_namespace n on n.oid=c.relnamespace
    join pg_attribute a on a.attrelid=c.oid and a.attnum=any(i.indkey) where i.indisprimary and n.nspname='public'`)).rows) (pks[r.t] ||= []).push(r.c);
  return { tables, fks, fns, pks };
}

function splitTop(s, sep = ',') {
  const out = []; let depth = 0, q = false, cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { cur += ch; if (ch === '\\') cur += s[++i] ?? ''; else if (ch === '"') q = false; continue; }
    if (ch === '"') q = true;
    if (ch === '(' || ch === '{') depth++;
    if (ch === ')' || ch === '}') depth--;
    if (ch === sep && !depth) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur !== '' || out.length) out.push(cur);
  return out;
}
const unquote = (s) => (/^".*"$/s.test(s) ? s.slice(1, -1).replace(/\\(.)/g, '$1') : s);

class Q {
  constructor(cat) { this.cat = cat; this.p = []; this.n = 0; }
  bind(v) { this.p.push(v); return '$' + this.p.length; }
  alias() { return 'e' + ++this.n; }
  type(t, c) { const ty = this.cat.tables[t]?.[c]; if (!ty) throw new ApiError(400, '42703', `column ${t}.${c} does not exist`); return ty; }
  cond(t, a, col, expr) {
    let neg = false, e = expr;
    while (e.startsWith('not.')) { neg = !neg; e = e.slice(4); }
    const i = e.indexOf('.'); const op = e.slice(0, i), raw = e.slice(i + 1);
    const ty = this.type(t, col); const lhs = `${a}.${id(col)}`; let sql;
    if (op === 'is') {
      if (!['null', 'true', 'false', 'unknown', 'not_null'].includes(raw)) throw new ApiError(400, 'PGRST100', 'bad "is" filter');
      sql = `${lhs} is ${raw === 'not_null' ? 'not null' : raw}`;
    } else if (op === 'in') {
      const vals = splitTop(raw.replace(/^\(/, '').replace(/\)$/, '')).map(unquote);
      sql = vals.length ? `${lhs} in (${vals.map((v) => `${this.bind(v)}::text::${ty}`).join(',')})` : 'false';
    } else if (OPS[op]) {
      const v = unquoteMaybe(raw);
      if (['like', 'ilike', 'match', 'imatch'].includes(op)) sql = `${lhs}::text ${OPS[op]} ${this.bind(op.endsWith('like') ? v.replace(/\*/g, '%') : v)}::text`;
      else sql = `${lhs} ${OPS[op]} ${this.bind(v)}::text::${ty}`;
    } else throw new ApiError(400, 'PGRST100', `unsupported filter "${op}"`);
    return neg ? `not (${sql})` : sql;
  }
  logic(t, a, kind, body) {
    const parts = splitTop(body.replace(/^\(/, '').replace(/\)$/, '')).map((x) => {
      const m = /^(not\.)?(and|or)(\(.*\))$/s.exec(x);
      if (m) return `${m[1] ? 'not ' : ''}(${this.logic(t, a, m[2], m[3])})`;
      const i = x.indexOf('.'); return this.cond(t, a, x.slice(0, i), quoteAware(x.slice(i + 1)));
    });
    return parts.length ? parts.join(` ${kind} `) : 'true';
  }
  // one embedded relation: alias:target!hint(cols)
  embed(t, a, spec, params) {
    const { target, hint, inner, sel, name } = spec; const { fks, tables } = this.cat;
    let c = fks.filter((f) => (f.src === t && (f.dst === target || f.name === target || f.sc[0] === target)) || (f.dst === t && (f.src === target || f.name === target)));
    if (hint) c = c.filter((f) => f.name === hint || f.sc.includes(hint) || f.dst === hint || f.src === hint);
    if (c.length > 1) { const own = c.filter((f) => f.src === t); if (own.length === 1 && !c.some((f) => f.dst === t)) c = own; }
    if (!c.length) throw new ApiError(400, 'PGRST200', `Could not find a relationship between '${t}' and '${target}' in the schema cache`);
    if (c.length > 1) throw new ApiError(300, 'PGRST201', `Could not embed because more than one relationship was found for '${t}' and '${target}'`);
    const f = c[0], one = f.src === t, rel = one ? f.dst : f.src, x = this.alias();
    if (!tables[rel]) throw new ApiError(400, 'PGRST200', `unknown relation ${rel}`);
    const on = f.sc.map((s, i) => (one ? `${x}.${id(f.dc[i])}=${a}.${id(s)}` : `${x}.${id(s)}=${a}.${id(f.dc[i])}`));
    const sub = this.read(rel, x, sel, params, name + '.');
    const where = [...on, ...sub.where].join(' and ');
    const expr = one || f.uniq ? `(select ${sub.obj} from public.${id(rel)} ${x} where ${where} limit 1)`
      : `(select coalesce(json_agg(z.o),'[]'::json) from (select ${sub.obj} o from public.${id(rel)} ${x} where ${where}${sub.tail}) z)`;
    return { expr, exists: inner ? `exists(select 1 from public.${id(rel)} ${x} where ${where})` : null };
  }
  // -> {obj: json row expression, where: [], tail: order/limit sql}
  read(t, a, select, params, prefix = '') {
    if (!this.cat.tables[t]) throw new ApiError(404, 'PGRST205', `Could not find the table 'public.${t}' in the schema cache`);
    const cols = [], where = [];
    for (let part of splitTop((select || '*').replace(/\s+/g, ''))) {
      if (!part) continue;
      const m = /^(?:([^:()!]+):)?([^:()!]+)((?:![^!()]+)*)\((.*)\)$/s.exec(part);
      if (m) {
        const mods = m[3].split('!').filter(Boolean); const name = m[1] || m[2];
        const e = this.embed(t, a, { target: m[2], name, hint: mods.find((x) => x !== 'inner' && x !== 'left'), inner: mods.includes('inner'), sel: m[4] }, params);
        cols.push([name, e.expr]); if (e.exists) where.push(e.exists); continue;
      }
      if (part === '*') { for (const c of Object.keys(this.cat.tables[t])) cols.push([c, `${a}.${id(c)}`]); continue; }
      const mm = /^(?:([^:]+):)?([^:]+?)(?:::(\w+))?$/.exec(part); this.type(t, mm[2]);
      cols.push([mm[1] || mm[2], `${a}.${id(mm[2])}${mm[3] ? '::' + mm[3] : ''}`]);
    }
    const order = []; let limit = '', offset = '';
    for (const [k, v] of params) {
      if (!k.startsWith(prefix)) continue; const key = k.slice(prefix.length);
      if (key === 'order') for (const o of v.split(',')) { const [c, ...r] = o.split('.'); this.type(t, c); order.push(`${a}.${id(c)} ${r.includes('desc') ? 'desc' : 'asc'}${r.includes('nullsfirst') ? ' nulls first' : r.includes('nullslast') ? ' nulls last' : ''}`); }
      else if (key === 'limit') limit = ` limit ${Math.max(0, parseInt(v, 10) || 0)}`;
      else if (key === 'offset') offset = ` offset ${Math.max(0, parseInt(v, 10) || 0)}`;
      else if (key === 'and' || key === 'or') where.push(`(${this.logic(t, a, key, v)})`);
      else if (key === 'not.and' || key === 'not.or') where.push(`not (${this.logic(t, a, key.slice(4), v)})`);
      else if (RESERVED.has(key) || key.includes('.')) continue;
      else where.push(this.cond(t, a, key, v));
    }
    // json_build_object takes at most 100 arguments, so long rows go through a lateral row instead
    const obj = `(select row_to_json(r) from (select ${cols.map(([n, e]) => `${e} as ${id(n)}`).join(',') || '1'}) r)`;
    return { obj, where, tail: (order.length ? ' order by ' + order.join(',') : '') + limit + offset };
  }
}
const unquoteMaybe = (v) => v;
const quoteAware = (e) => { const m = /^((?:not\.)?\w+\.)(".*")$/s.exec(e); return m ? m[1] + unquote(m[2]) : e; };

const PG_STATUS = { 42501: 403, 23505: 409, 23503: 409, 23502: 400, 23514: 400, '22P02': 400, P0001: 400, '42P01': 404, 42883: 404 };
export function toApiError(e, claims) {
  if (e instanceof ApiError) return e;
  const status = e.code === '42501' && claims.role === 'anon' ? 401 : PG_STATUS[e.code] || (e.code ? 400 : 500);
  return Object.assign(new ApiError(status, e.code || 'XX000', e.message, { details: e.detail, hint: e.hint }));
}

/** Runs one request. ctx: {db, cat, claims:{role,sub,email,...}, afterWrite} -> {status, headers, body} */
export async function handleRest(ctx, method, path, params, headers, body) {
  const { db, cat, claims } = ctx; const q = new Q(cat);
  const prefer = headers.prefer || '', single = /vnd\.pgrst\.object/.test(headers.accept || '');
  const count = /count=(exact|planned|estimated)/.test(prefer), rep = /return=representation/.test(prefer);
  let sql, status = 200, countSql = null, countParams = null, write = false;

  if (path.startsWith('rpc/')) {
    const name = path.slice(4), args = method === 'POST' ? body || {} : Object.fromEntries(params); const keys = Object.keys(args);
    const fn = (cat.fns[name] || []).find((f) => keys.every((k) => (f.names || []).slice(0, f.n).includes(k)) && keys.length >= f.n - f.nd);
    if (!fn) throw new ApiError(404, 'PGRST202', `Could not find the function public.${name}(${keys.join(', ')}) in the schema cache`);
    const defs = keys.map((k) => `${id(k)} ${fn.types[fn.names.indexOf(k)]}`);
    const from = keys.length ? `json_to_record(${q.bind(JSON.stringify(args))}::text::json) as a(${defs.join(',')}), lateral ` : '';
    const call = `public.${id(name)}(${keys.map((k) => `${id(k)} => a.${id(k)}`).join(',')})`;
    const composite = fn.tt === 'c' || fn.rt === 'record';
    if (fn.rt === 'void') sql = `select null::text body from ${from}${call} v`;
    else if (fn.setof) sql = `select coalesce(json_agg(${composite ? 'row_to_json(v)' : 'v'}),'[]')::text body from ${from}${call} v`;
    else sql = composite ? `select row_to_json(v)::text body from ${from}${call} v` : `select to_json(v)::text body from ${from}${call} v`;
    status = fn.rt === 'void' ? 204 : 200; write = true;
    const out = await run(); return { status, headers: {}, body: out.rows[0]?.body ?? (status === 204 ? '' : 'null') };
  }

  const t = decodeURIComponent(path); if (!cat.tables[t]) throw new ApiError(404, 'PGRST205', `Could not find the table 'public.${t}' in the schema cache`);
  const sel = params.find(([k]) => k === 'select')?.[1] || '*';
  if (method === 'GET' || method === 'HEAD') {
    const range = /^(\d+)-(\d*)$/.exec(headers.range || '');
    const ps = range ? [...params, ['offset', range[1]], ...(range[2] ? [['limit', String(+range[2] - +range[1] + 1)]] : [])] : params;
    const r = q.read(t, 'b', sel, ps);
    sql = `select coalesce(json_agg(z.o),'[]')::text body, count(*)::int n from (select ${r.obj} o from public.${id(t)} b${r.where.length ? ' where ' + r.where.join(' and ') : ''}${r.tail}) z`;
    if (count) { const c = new Q(cat); const cr = c.read(t, 'b', sel, params.filter(([k]) => !['order', 'limit', 'offset'].includes(k))); countSql = `select count(*)::int n from (select ${cr.obj} o from public.${id(t)} b${cr.where.length ? ' where ' + cr.where.join(' and ') : ''}) z`; countParams = c.p; }
  } else {
    write = true; let cte;
    if (method === 'POST') {
      const rows = Array.isArray(body) ? body : [body || {}]; const list = params.find(([k]) => k === 'columns')?.[1];
      const keys = list ? list.split(',').map(unquote) : [...new Set(rows.flatMap((r) => Object.keys(r)))]; keys.forEach((k) => q.type(t, k));
      const cols = keys.map(id).join(',');
      cte = keys.length ? `insert into public.${id(t)} (${cols}) select ${cols} from json_populate_recordset(null::public.${id(t)}, ${q.bind(JSON.stringify(rows))}::text::json)` : `insert into public.${id(t)} default values`;
      const res = /resolution=(merge|ignore)-duplicates/.exec(prefer);
      if (res) {
        const conf = (params.find(([k]) => k === 'on_conflict')?.[1]?.split(',') || cat.pks[t] || []).map((c) => c.trim()); const upd = keys.filter((k) => !conf.includes(k));
        cte += ` on conflict (${conf.map(id).join(',')}) do ${res[1] === 'ignore' || !keys.length ? 'nothing' : `update set ${(upd.length ? upd : conf).map((k) => `${id(k)}=excluded.${id(k)}`).join(',')}`}`;
      }
      status = 201;
    } else {
      const r = q.read(t, 'b', '*', params.filter(([k]) => !['select', 'order', 'limit', 'offset', 'columns'].includes(k))); const where = r.where.length ? r.where.join(' and ') : 'true';
      if (method === 'PATCH') {
        const keys = Object.keys(body || {}); if (!keys.length) return { status: rep ? 200 : 204, headers: {}, body: rep ? '[]' : '' };
        keys.forEach((k) => q.type(t, k));
        cte = `update public.${id(t)} b set ${keys.map((k) => `${id(k)}=v.${id(k)}`).join(',')} from json_populate_record(null::public.${id(t)}, ${q.bind(JSON.stringify(body))}::text::json) v where ${where}`;
      } else if (method === 'DELETE') cte = `delete from public.${id(t)} b where ${where}`;
      else throw new ApiError(405, 'PGRST117', `Unsupported HTTP method: ${method}`);
    }
    if (rep) { const r = q.read(t, 'w', sel, []); cte += ` returning ${method === 'POST' ? '*' : 'b.*'}`; sql = `with w as (${cte}) select coalesce(json_agg(${r.obj}),'[]')::text body, count(*)::int n from w`; }
    else { sql = cte; if (status !== 201) status = 204; }
  }

  async function run() {
    const out = await db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims',$1,true)`, [JSON.stringify(claims)]);
      await tx.exec(`set local role ${claims.role === 'service_role' ? 'service_role' : claims.role === 'authenticated' ? 'authenticated' : 'anon'}`);
      const r = await tx.query(sql, q.p); const c = countSql ? (await tx.query(countSql, countParams)).rows[0].n : null;
      if (single && r.rows[0] && r.rows[0].n !== undefined && r.rows[0].n !== 1) throw new ApiError(406, 'PGRST116', 'Cannot coerce the result to a single JSON object', { details: `The result contains ${r.rows[0].n} rows` });
      return { rows: r.rows, count: c };
    });
    if (write) await ctx.afterWrite?.();
    return out;
  }
  const out = await run(); const h = {}; const row = out.rows[0];
  if (method === 'GET' || method === 'HEAD' || count) { const off = +(params.find(([k]) => k === 'offset')?.[1] || 0); h['content-range'] = `${row?.n ? `${off}-${off + row.n - 1}` : '*'}/${out.count ?? '*'}`; }
  let text = sql.startsWith('with w') || method === 'GET' || method === 'HEAD' ? row?.body ?? '[]' : '';
  if (single && text) text = JSON.stringify(JSON.parse(text)[0]);
  return { status, headers: h, body: method === 'HEAD' ? '' : text };
}
