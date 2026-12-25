// Plays a recording from play.mjs --record in a real browser and saves pictures, or a run of frames for a video.
// node tools/replay.mjs shots/tank.json shots/tank [--at 5,20,61] [--every 0.0333 --from 10 --to 20] [--size 1280x720] [--settle 24 steps drawn before a picture] [--bare without the interface] [--query q=1]
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const [, , file, out] = process.argv, rec = JSON.parse(readFileSync(file)), [w, h] = arg('size', '1280x720').split('x').map(Number);
const every = +arg('every', 0), end = rec.ticks / 60, times = every ? Array.from({ length: Math.ceil((+arg('to', end) - +arg('from', 0)) / every) }, (_, i) => +arg('from', 0) + i * every) : arg('at', '1').split(',').map(Number);
const { port, close } = await serve();
const b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); }); page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack || e.message));
await page.goto(`http://localhost:${port}/?manual&level=${rec.level}&${arg('query', '')}`); await page.waitForFunction(() => window.game?.sim, null, { timeout: 120000 });
await page.evaluate(async ([rec, settle, bare]) => {
  if (bare) document.getElementById('ui').style.display = 'none';
  const { createSim } = await import('/src/sim/sim.js'), { makeView } = await import('/src/camera.js'), g = window.game, def = g.levels.find((l) => l.id === rec.level);
  g.play(); g.sim = createSim(def, { seed: rec.simSeed, profile: rec.profile }); g.renderer.setLevel(g.sim); g.audio.setLevel(g.sim);
  const list = rec.runs.flatMap(([n, mx, my, ax, ay, keys]) => Array(n).fill({ mx, my, ax, ay, ...Object.fromEntries(keys.split(' ').filter(Boolean).map((k) => [k, true])) }));
  let i = 0, fresh = true;
  // Steps to a time without drawing, then draws the last moments so that effects and light settle.
  window.__to = (t) => {
    fresh = true;
    const last = Math.min(list.length, Math.round(t * 60)), canvas = document.getElementById('view');
    while (i < last) { const events = []; const n = last - i > settle + 16 ? last - i - settle : Math.min(4, last - i), show = n <= 4; for (let k = 0; k < n; k++) { g.sim.step(list[i++]); if (show) events.push(...g.sim.events); } if (show) { if (fresh) { g.renderer.light.warm = 48; Object.assign(g.renderer.post, { fade: 0, hurt: 0, dim: 0, trauma: 0, mind: g.sim.control.mode === 'body' ? 0 : 1 }); } fresh = false; g.renderer.frame(g.sim, events, n / 60, makeView(g.sim, canvas.clientWidth, canvas.clientHeight)); g.ui.frame(g.sim, events, n / 60); } }
  };
}, [rec, +arg('settle', 24), process.argv.includes('--bare')]);
for (const [i, t] of times.entries()) { await page.evaluate((x) => window.__to(x), t); const name = `${out}-${every ? String(i).padStart(5, '0') : t}.png`; await page.screenshot({ path: name, timeout: 120000 }); if (!every) console.log(name, arg('eval', '') ? JSON.stringify(await page.evaluate(arg('eval', ''))) : ''); }
await b.close(); close();
