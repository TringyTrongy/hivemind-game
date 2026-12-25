// Tiny static server: node tools/serve.mjs [port]
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const root = fileURLToPath(new URL('..', import.meta.url)), types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
export function serve(port = 0) {
  const server = http.createServer(async (req, res) => {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)), file = p.endsWith('/') ? p + 'index.html' : p;
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body); } catch { res.writeHead(404).end(); }
  });
  return new Promise((ok) => server.listen(port, () => ok({ port: server.address().port, close: () => server.close() })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('http://localhost:' + (await serve(+process.argv[2] || 8080)).port);
