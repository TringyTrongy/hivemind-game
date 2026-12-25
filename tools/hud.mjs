// Plays a deck with the bot, runs the whole interface over it and reports: every hint and line with its time, marks that
// overlap each other or leave the screen, and lines nobody had time to read.
// node tools/hud.mjs tank [--size 844x390] [--touch] [--at 5,20 --out shots/ui/x] [--from 0 --to 60] [--flat] [-v]
// Pictures (--at or --every) use the real renderer unless --flat is given. Needs no recording: the bot plays first, in Node.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import path from 'node:path'; import { serve } from './serve.mjs';
import { LEVELS } from '../src/levels/index.js'; import { playLevel } from './bot.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const args = process.argv.slice(2), has = (n) => args.includes('--' + n), arg = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const id = args[0], [w, h] = arg('size', '1280x720').split('x').map(Number), touch = has('touch') || w < 1000, out = arg('out', `shots/ui/${id}-${w}`), verbose = args.includes('-v');
const def = LEVELS.find((l) => l.id === id), walk = (await import(`../src/levels/walk/${id}.js`)).walkthrough, record = [];
const rep = playLevel(def, walk, { sloppy: +arg('sloppy', 0), seed: 1, simSeed: 7, profile: {}, limit: 1500, record });
console.log(`${id} ${w}x${h}${touch ? ' touch' : ''}: bot ${rep.ok ? 'passed' : 'FAILED'} in ${Math.round(record.length / 60)} s`);
const from = +arg('from', 0), to = Math.min(record.length / 60, +arg('to', 9999)), every = +arg('every', 0), at = every ? Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every) : arg('at', '').split(',').filter(Boolean).map(Number);
mkdirSync(path.dirname(out), { recursive: true });
const { port, close } = await serve(), b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 })).newPage();
let bad = 0; p.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.stack || e.message); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('console', m.text().slice(0, 300)); } });
if (has('flat') || !at.length) await p.route('**/src/render/renderer.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export { DebugRenderer as Renderer } from './debug.js';" }));
await p.goto(`http://localhost:${port}/?manual&level=${id}`); await p.waitForFunction(() => window.game?.sim, null, { timeout: 90000 });
await p.evaluate(async ([list, id]) => {
  const { createSim } = await import('/src/sim/sim.js'), { makeView } = await import('/src/camera.js'), g = window.game, ui = g.ui, c = document.getElementById('view');
  document.head.insertAdjacentHTML('beforeend', '<style>#ui * { transition: none !important; }</style>'); // the clock here is not the one CSS uses
  ui.reset(); g.play(); g.sim = createSim(g.levels.find((l) => l.id === id), { seed: 7, profile: {} }); g.renderer.setLevel(g.sim);
  let i = 0, pending = [...g.sim.events], seen = new Map(), last = {}; const log = [], clash = new Map(), born = new WeakMap(), W = innerWidth, H = innerHeight;
  const parts = { lights: null, objective: '.objective.show', saved: '.saved.show', lesson: '.lesson.show', choir: '.choir.show p', pa: '.pa.show', tag: '.tag.show', nope: '.nope.show', host: '.host.show', minds: '.minds.show', paper: '.paper.show:not(.aside)', card: '.deckcard.show', gift: '.gift.show', bubble: '.bubble', button: '.tb.show', keys: '.topkeys.show button' };
  const boxes = () => Object.entries(parts).flatMap(([k, q]) => (q ? [...document.querySelectorAll(q)] : []).filter((n) => n.offsetParent && n.textContent + n.innerHTML && getComputedStyle(n.parentNode).visibility !== 'hidden' && !(k === 'card' && +getComputedStyle(n).opacity < 0.1) && !(k === 'bubble' && +n.style.opacity < 0.5)).map((n) => { const q = document.createRange(); q.selectNodeContents(n); const r = (k === 'choir' ? q : n).getBoundingClientRect(); return { k, t: n.textContent.trim(), x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; }).filter((r) => r.x1 - r.x0 > 2));
  const note = (key, t, r) => { const c = clash.get(key) || { first: t, n: 0, r }; c.n++; clash.set(key, c); };
  const check = (t) => {
    const view = makeView(g.sim, W, H), cr = view.toScreen(g.sim.creature.x, g.sim.creature.y), bs = boxes();
    if (g.sim.control.mode === 'body' && !g.sim.playAs) bs.push({ k: 'BODY', t: '', x0: cr.x - 0.6 * view.scale, x1: cr.x + 0.6 * view.scale, y0: cr.y - 0.6 * view.scale, y1: cr.y + 0.6 * view.scale });
    for (const [n, a] of bs.entries()) {
      if (a.k !== 'BODY' && a.k !== 'button' && (a.x0 < -1 || a.y0 < -1 || a.x1 > W + 1 || a.y1 > H + 1)) note(`${a.k} off the screen`, t, a.t);
      for (const q of bs.slice(n + 1)) { const ox = Math.min(a.x1, q.x1) - Math.max(a.x0, q.x0), oy = Math.min(a.y1, q.y1) - Math.max(a.y0, q.y0); if (ox > 3 && oy > 3 && !(a.k === 'button' && q.k === 'BODY')) note(`${a.k} x ${q.k}`, t, `${a.t.slice(0, 50)} / ${q.t.slice(0, 50)}`); }
    }
    for (const [k, q] of [['lesson', '.lesson.show'], ['choir', '.choir.show'], ['pa', '.pa.show'], ['objective', '.objective.show'], ['gift', '.gift.show'], ['tag', '.tag.show'], ['host', '.host.show strong'], ['paper', '.paper.show']]) {
      const n = document.querySelector(q), s = k === 'pa' ? ui.captions.paNow?.line || '' : n ? n.textContent.trim() : '';
      if (s !== (last[k]?.s || '')) { if (last[k]?.s && k !== 'tag') log.push([last[k].t, +(t - last[k].t).toFixed(1), k, last[k].s.slice(0, 130)]); last[k] = { s, t }; }
    }
  };
  window.__to = (t) => {
    const end = Math.min(list.length, Math.round(t * 60));
    while (i < end) {
      const inp = list[i]; g.lastInput = inp; g.sim.step(inp); pending.push(...g.sim.events); i++;
      for (const e of g.sim.events) if (e.type === 'bark') log.push([i / 60, 0, 'bark', e.key]);
      if (i % 2 === 0) { const ev = pending; pending = []; window.__ev = (window.__ev || []).concat(ev).slice(-60); ui.frame(g.sim, ev, 1 / 30); }
      if (i % 12 === 0) { check(i / 60); for (const a of document.getAnimations()) if (a.animationName) { if (!born.has(a)) { born.set(a, i / 60); a.pause(); } a.currentTime = (i / 60 - born.get(a)) * 1000; } }
    }
  };
  window.__draw = () => { const v = makeView(g.sim, c.clientWidth, c.clientHeight); if (g.renderer.light) g.renderer.light.warm = 48; for (let k = 0; k < 5; k++) g.renderer.frame(g.sim, k ? [] : window.__ev || [], k ? 1 / 30 : 0.8, v); window.__ev = []; };
  window.__report = () => ({ log: log.concat(Object.entries(last).filter(([, v]) => v.s).map(([k, v]) => [v.t, 99, k, v.s])).sort((a, b) => a[0] - b[0]), clash: [...clash] });
}, [record, id]);
for (const t of at) { await p.evaluate((x) => { window.__to(x); window.__draw(); }, t); await p.waitForTimeout(500); await p.screenshot({ path: `${out}-${t}.png`, timeout: 120000 }); }
if (!at.length || verbose) for (let t = from; t < to + 5; t += 5) await p.evaluate((x) => window.__to(x), t);
const { log, clash } = await p.evaluate(() => window.__report());
if (verbose) for (const [t, d, k, s] of log) console.log(`${t.toFixed(1).padStart(6)}  ${d ? String(d).padStart(5) : '     '}  ${k.padEnd(9)} ${s}`);
for (const [k, c] of clash.sort((a, b) => b[1].n - a[1].n)) console.log(`OVERLAP ${k}  ${(c.n * 0.2).toFixed(1)} s, first at ${c.first.toFixed(1)} s: ${c.r}`);
await b.close(); close(); process.exitCode = bad ? 1 : 0;
