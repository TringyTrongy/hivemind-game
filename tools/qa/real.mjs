// The real page, the real loop, and somebody hammering on it: random keys, clicks and drags on every deck. Nothing may throw, and nothing may pile up.
// node tools/qa/real.mjs quality [deck ...] [--seconds 30]
import { createRequire } from 'node:module'; import { serve } from '../serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const args = process.argv.slice(2), at = args.indexOf('--seconds'), seconds = at < 0 ? 30 : +args.splice(at, 2)[1], [q = '0', ...some] = args;
const { port, close } = await serve(), b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
let bad = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)];
const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyD', 'KeyW', 'KeyE', 'KeyF', 'KeyQ', 'Space', 'ShiftLeft', 'KeyR', 'KeyX', 'KeyC', 'KeyD', 'KeyA', 'KeyS', 'KeyW', 'KeyD', 'KeyE', 'KeyF', 'Tab'];
const page = await b.newPage({ viewport: { width: 640, height: 360 } }); page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', (e.stack || e.message).slice(0, 600)); }); page.on('console', (m) => { if (/error|warn/.test(m.type()) && !/GPU stall|AudioContext/.test(m.text())) { bad++; console.log(m.type(), m.text().slice(0, 400)); } });
await page.goto(`http://localhost:${port}/?q=${q}`); await page.waitForFunction(() => window.game?.ui?.screen);
const decks = some.length ? some : await page.evaluate(() => game.flow.decks().map((l) => l.id));
const cdp = await page.context().newCDPSession(page); await cdp.send('HeapProfiler.enable');
const count = async () => { await cdp.send('HeapProfiler.collectGarbage'); return page.evaluate(() => { // every list we keep, by name, with how long it is
  const out = {}, seen = new Set(), walk = (o, name, deep) => { if (!o || typeof o !== 'object' || seen.has(o) || deep > 3 || o instanceof Node || ArrayBuffer.isView(o) || (typeof AudioNode !== 'undefined' && o instanceof AudioNode)) return; seen.add(o); const n = Array.isArray(o) ? o.length : o instanceof Map || o instanceof Set ? o.size : -1; if (n >= 0) { out[name] = n; return; } if (o.isObject3D || o.isMaterial || o.isTexture || o.isBufferGeometry) return; for (const k of Object.keys(o)) if (!['game', 'sim', 'parent', 'shared', 'ui', 'renderer'].includes(k)) walk(o[k], name + '.' + k, deep + 1); };
  const g = window.game, r = g.renderer; walk(g.sim, 'sim', 1); walk(r.actors, 'actors', 0); walk(r.world, 'world', 1); walk(r.moments, 'moments', 1); walk(r.light, 'light', 1); walk(g.ui, 'ui', 0); walk(g.input, 'input', 1); walk(g.audio, 'audio', 0); walk(g.events, 'events', 1);
  out.dom = document.querySelectorAll('*').length; out.geometries = r.gl.info.memory.geometries; out.textures = r.gl.info.memory.textures; out.programs = r.gl.info.programs.length; return { out, t: g.sim.t, status: g.sim.status, frames: r.gl.info.render.frame, eaten: g.sim.stats.eaten, q: r.quality, heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6) };
}); };
for (const id of decks) {
  await page.evaluate(([id, q]) => { game.settings.quality = q; const l = game.levels.find((d) => d.id === id); game.flow.begin(l, { powers: ['reach', 'hum', 'thread', 'surge', 'dim', 'chorus'], mass: 7 }, null); }, [id, +q]);
  const marks = []; const end = Date.now() + seconds * 1000; let next = Date.now() + seconds * 330;
  while (Date.now() < end) {
    const n = rnd(); if (n < 0.5) { const k = pick(KEYS); await page.keyboard.down(k); await page.waitForTimeout(80 + rnd() * 500); await page.keyboard.up(k); }
    else if (n < 0.9) { const button = pick(['left', 'right', 'right']); await page.mouse.move(rnd() * 640, rnd() * 360); await page.mouse.down({ button }); await page.mouse.move(rnd() * 640, rnd() * 360, { steps: 3 }); await page.waitForTimeout(rnd() * 700); await page.mouse.up({ button }); }
    else await page.waitForTimeout(300);
    await page.evaluate(() => { if (game.ui.scene.on) game.ui.scene.press(true); if (game.ui.screen) game.ui.closeAll(); if (game.sim.status === 'exit') game.sim.status = 'play'; });
    if (Date.now() > next) { marks.push(await count()); next += seconds * 330; }
  }
  marks.push(await count()); const [a, m, z] = marks, last = marks.at(-1), grows = Object.keys(last.out).filter((k) => m && last.out[k] > 24 && last.out[k] > m.out[k] * 1.25 && m.out[k] > a.out[k] * 1.25);
  if (grows.length) bad++;
  console.log(id, 'quality ' + last.q, `${last.t.toFixed(0)} s on the clock, ${last.frames - a.frames} draws, eaten ${last.eaten}, dom ${marks.map((k) => k.out.dom)}, geometries ${marks.map((k) => k.out.geometries)}, textures ${marks.map((k) => k.out.textures)}, heap ${marks.map((k) => k.heap)} MB`, grows.length ? 'GROWS ' + grows.map((k) => `${k} ${marks.map((v) => v.out[k])}`).join('; ') : 'steady');
}
console.log(bad ? bad + ' problems' : 'all fine'); await b.close(); close(); process.exitCode = bad ? 1 : 0;
