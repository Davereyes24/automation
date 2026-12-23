import fs from 'node:fs'; import path from 'node:path';
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.otf': 'font/otf', '.ttf': 'font/ttf', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4' };
/** fallbacks: names tried when the path isn't a file; "/x.html" at the end means single-page app */
export function serveFile(res, root, urlPath, fallbacks) {
  let p; try { p = decodeURIComponent(urlPath); } catch { res.writeHead(400); return res.end(); }
  const base = path.resolve(root); const isFile = (f) => (f === base || f.startsWith(base + path.sep)) && fs.existsSync(f) && fs.statSync(f).isFile(); const f0 = path.resolve(base, '.' + path.posix.normalize('/' + p));
  const tries = [f0, ...fallbacks.map((x) => (x.startsWith('/') ? (path.extname(p) ? '' : path.join(base, x)) : x.startsWith('.') ? f0 + x : path.join(f0, x)))]; const f = tries.find((x) => x && isFile(x));
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': T[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(res);
}
