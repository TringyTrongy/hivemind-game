// Plays a scripted input in a real browser and saves pictures.
// node tools/shot.mjs out-prefix [--level id] [--size 1280x720] [--script file.mjs] [--at 0.5,2,4] [--touch]
// The script exports default (t, sim) => partial input. Time is stepped by hand, so slow machines give the same pictures.
import { createRequire } from 'node:module'; import path from 'node:path'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] ?? true; };
const out = process.argv[2] || '/tmp/shot', [w, h] = arg('size', '1280x720').split('x').map(Number), times = arg('at', '0.2,1.5').split(',').map(Number);
const { port, close } = await serve();
const b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: w, height: h }, hasTouch: process.argv.includes('--touch') });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.text()); });
await page.goto(`http://localhost:${port}/?manual&level=${arg('level', '')}&${arg('query', '')}`); await page.waitForFunction(() => window.game?.sim);
const script = arg('script', null); if (script) await page.addScriptTag({ type: 'module', content: `import f from '/${path.relative(new URL('..', import.meta.url).pathname, path.resolve(script))}'; window.__script = f;` });
if (script) await page.waitForFunction(() => window.__script);
let t = 0;
for (const at of times) {
  await page.evaluate(([from, to]) => {
    const g = window.game, idle = { mx: 0, my: 0, ax: g.sim.creature.x + 3, ay: g.sim.creature.y };
    g.play(); if (window.__script) g.input.sample = (v, s) => ({ ...idle, ax: s.creature.x + 3, ay: s.creature.y, ...window.__script(window.__t, s) });
    for (let q = from; q < to; q += 1 / 30) { window.__t = q; if (q + 1 / 30 < to - 0.2) { const r = g.renderer.frame; g.renderer.frame = () => {}; g.advance(1 / 30); g.renderer.frame = r; } else g.advance(1 / 30); }
  }, [t, at]);
  t = at; const file = `${out}-${at}.png`; await page.screenshot({ path: file }); console.log(file);
}
await b.close(); close();
