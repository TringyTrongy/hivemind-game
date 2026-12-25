// Leaves a restless player alone with every deck: random keys, mouse or thumbs through the page's own loop. Fails on any
// exception, a stalled clock, or anything that keeps growing (page nodes, voices, arrays, maps).
// node tools/soak.mjs [tank quarters ...] [--seconds 60] [--speed 3] [--touch] [--real]
import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; import { LEVELS } from '../src/levels/index.js';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const args = process.argv.slice(2), has = (n) => args.includes('--' + n), arg = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : +args[i + 1]; };
const ids = args.filter((a, i) => LEVELS.some((l) => l.id === a) && !args[i - 1]?.startsWith('--s')), seconds = arg('seconds', 60), speed = arg('speed', 3), touch = has('touch');
const { port, close } = await serve(), b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0; const fail = (...m) => { bad++; console.log('FAIL', ...m); };

for (const id of ids.length ? ids : LEVELS.map((l) => l.id).filter((x) => x !== 'test')) {
  const p = await (await b.newContext({ viewport: touch ? { width: 844, height: 390 } : { width: 960, height: 540 }, hasTouch: touch, isMobile: touch })).newPage();
  p.on('pageerror', (e) => fail(id, e.stack || e.message)); p.on('console', (m) => { if (m.type() === 'error' || /audio:|story /.test(m.text())) fail(id, m.text().slice(0, 400)); });
  if (!has('real')) await p.route('**/src/render/renderer.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export { DebugRenderer as Renderer } from './debug.js';" }));
  await p.goto(`http://localhost:${port}/?level=${id}`); await p.waitForFunction(() => window.game?.sim, null, { timeout: 90000 });
  const r = await p.evaluate(async ([seconds, speed, touch]) => {
    const g = window.game, W = innerWidth, H = innerHeight, c = document.getElementById('view'), rnd = Math.random, one = (l) => l[Math.floor(rnd() * l.length)], held = new Set(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const key = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, key: code, bubbles: true, cancelable: true })), ptr = (t, id, x, y, more = {}) => (more.on || (t === 'pointerdown' ? c : window)).dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: touch ? 'touch' : 'mouse', clientX: x, clientY: y, bubbles: true, cancelable: true, ...more }));
    g.wake(); g.slow = speed;
    const near = () => { const s = g.sim, l = s.humans.filter((h) => h.alive && !h.gone).sort((a, d) => Math.hypot(a.x - s.creature.x, a.y - s.creature.y) - Math.hypot(d.x - s.creature.x, d.y - s.creature.y))[0], v = g.ui.captions.view; return l && v && rnd() < 0.6 ? Object.values(v.toScreen(l.x, l.y - 1)) : [rnd() * W, rnd() * H]; };
    const act = () => {
      if (g.ui.scene.on) { key('keydown', 'Enter'); key('keyup', 'Enter'); return; }
      if (g.ui.screen) { const l = [...g.ui.screen.querySelectorAll('button')].filter((x) => !/Leave|again|Yes|Full screen|Keys|key$/.test(x.textContent)); if (rnd() < 0.5 || !l.length) { key('keydown', 'Escape'); key('keyup', 'Escape'); } else one(l).click(); if (g.ui.screen?.dataset.name === 'complete') g.ui.screen.querySelector('button').click(); return; }
      if (touch) {
        const n = 1 + Math.floor(rnd() * 3), [x, y] = near(); if (n === 1) { ptr('pointerdown', 1, W * 0.2, H * 0.6); ptr('pointermove', 1, W * 0.2 + rnd() * 140 - 70, H * 0.6 + rnd() * 140 - 70); if (rnd() < 0.3) ptr('pointerup', 1, 0, 0); } else if (n === 2) { ptr('pointerdown', 2, x, y); ptr('pointermove', 2, rnd() * W, rnd() * H); if (rnd() < 0.6) ptr('pointerup', 2, x, y); }
        else { const t = one([...document.querySelectorAll('.arc.show .tb.show')]); if (t) { ptr('pointerdown', 3, 0, 0, { on: t }); if (rnd() < 0.8) setTimeout(() => ptr('pointerup', 3, 0, 0, { on: t }), 60 + rnd() * 500); } }
        return;
      }
      const code = rnd() < 0.03 ? one(['Escape', 'KeyM']) : one(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyD', 'KeyA', 'Space', 'KeyQ', 'KeyE', 'KeyE', 'KeyF', 'KeyF', 'KeyR', 'ShiftLeft', 'KeyX', 'KeyC', 'Tab']);
      if (held.has(code)) { held.delete(code); key('keyup', code); } else { held.add(code); key('keydown', code); if (rnd() < 0.5) setTimeout(() => { held.delete(code); key('keyup', code); }, 80 + rnd() * 700); }
      const [x, y] = near(), bits = one([0, 0, 1, 2, 2, 3]); ptr(bits ? 'pointerdown' : 'pointermove', 1, x, y, { button: bits ? 0 : -1, buttons: bits }); if (!bits) ptr('pointerup', 1, x, y, { buttons: 0 });
    };
    // Every array, map and set the game holds, by path.
    const sizes = () => { const out = {}, seen = new Set(), walk = (o, path, deep) => { if (!o || typeof o !== 'object' || seen.has(o) || deep > 7 || o.nodeType || ArrayBuffer.isView(o)) return; seen.add(o); if (o instanceof Map || o instanceof Set) { out[path] = o.size; return; } if (Array.isArray(o)) { out[path] = o.length; if (o.length < 80) o.forEach((v, i) => walk(v, path + '[]', deep + 1)); return; } for (const k of Object.keys(o)) { let v; try { v = o[k]; } catch { continue; } if (!/^(levels|level|ctx|canvas|parent|bank)$/.test(k)) walk(v, path + '.' + k, deep + 1); } }; walk(g.sim, 'sim', 0); walk(g.ui, 'ui', 0); walk(g.audio, 'audio', 0); walk(g.input, 'input', 0); walk(g.renderer, 'renderer', 0); return out; };
    const nodes = () => document.getElementsByTagName('*').length, marks = [], decks = new Set(); let t = 0, was = g.sim.t, sim = g.sim, still = 0;
    const end = performance.now() + 100000;
    while (t < seconds && performance.now() < end) { act(); await wait(40 + rnd() * 120); decks.add(g.sim.level.id); if (g.sim === sim) t += Math.max(0, g.sim.t - was); else sim = g.sim; still = g.sim.t === was ? still + 1 : 0; was = g.sim.t; if (still > 80) break; if (t > (marks.length + 1) * seconds / 4) marks.push({ sim: g.sim, n: nodes(), s: sizes(), a: g.audio.report?.() }); }
    const last = marks[marks.length - 1], first = marks[0], grown = first && last.sim === first.sim ? Object.entries(last.s).filter(([k, v]) => v > (first.s[k] ?? 0) + 60 && v > 1.6 * (marks[1].s[k] ?? 0)).map(([k, v]) => `${k} ${marks.map((m) => m.s[k] ?? 0).join('>')} (${v})`) : [];
    return { t: Math.round(t), still, decks: [...decks], nodes: marks.map((m) => m.n), audio: last?.a, voices: marks.map((m) => m.a?.voices), grown, deaths: g.sim.stats.deaths, eaten: g.sim.stats.eaten, threaded: g.sim.stats.threaded, mode: g.mode, sound: g.audio.ctx?.state, errors: g.audio.errors };
  }, [seconds, speed, touch]);
  console.log(id, JSON.stringify(r));
  if (r.still > 80) fail(id, 'the clock stopped'); if (r.nodes.some((n) => n > 700)) fail(id, 'page nodes', r.nodes); if (r.voices.some((n) => n > 30)) fail(id, 'voices', r.voices); if (r.grown.length) fail(id, 'grows:', r.grown.join(', ')); if (r.errors) fail(id, 'sound errors', r.errors);
  await p.context().close();
}
await b.close(); close(); console.log(bad ? `${bad} problems` : 'all fine'); process.exitCode = bad ? 1 : 0;
