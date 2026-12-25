// Pictures of actors in small staged scenes: node tools/actors.mjs scene,scene [--size 960x540] [--real] [--out shots/actors]
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const [w, h] = arg('size', '960x540').split('x').map(Number), out = arg('out', 'shots/actors'); mkdirSync(out, { recursive: true });
const { port, close } = await serve();
const b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: w, height: h } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.text().slice(0, 1500)); });
await page.goto(`http://localhost:${port}/tools/actors.html?${process.argv.includes('--real') ? 'real' : ''}&${process.argv.includes('--snap') ? 'snap' : ''}`); await page.waitForFunction(() => window.ready, null, { timeout: 15000 });
for (const name of process.argv[2].split(',')) {
  const at = await page.evaluate((n) => window.start(n), name);
  for (const t of at) { const s = Date.now(), info = await page.evaluate((v) => window.advance(v), t), file = `${out}/${name}-${t}.png`; await page.screenshot({ path: file }); console.log(file, JSON.stringify(info), Date.now() - s + 'ms'); }
}
await b.close(); close();
