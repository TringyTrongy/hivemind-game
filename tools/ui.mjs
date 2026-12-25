// Walks through the interface like a player and saves pictures. node tools/ui.mjs [desktop|big|land|port|tablet|input ...] [real]
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const want = process.argv.slice(2), out = new URL('../shots/ui/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const SIZES = { desktop: [1280, 720], big: [1920, 1080], land: [844, 390, true], port: [390, 844, true], tablet: [820, 1180, true] };
const { port, close } = await serve();
const b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : more); };

// Flat drawing and no sound, so that a run is quick and tests only the interface. Add `real` for the whole game.
const plain = async (p) => {
  await p.route('**/src/render/renderer.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export { DebugRenderer as Renderer } from './debug.js';" }));
  await p.route('**/src/audio/audio.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export class AudioEngine { async start() {} setLevel() {} frame() {} setVolume() {} suspend() {} resume() {} }' }));
};

async function page(w, h, touch, query = '') {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 1 }), p = await ctx.newPage();
  p.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.stack || e.message); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('console', m.text()); } });
  if (!want.includes('real')) await plain(p);
  await p.goto(`http://localhost:${port}/${query}`); await p.waitForFunction(() => window.game?.sim);
  return p;
}

// Title, new game, move, pause, options, map, back.
async function flow(name) {
  const [w, h, touch] = SIZES[name], p = await page(w, h, touch, '?q=0'), shot = async (n) => { // a big picture never settles in software drawing, so the loop waits meanwhile
    await p.waitForTimeout(350); await p.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.__next = f; return 0; }; }); await p.waitForTimeout(60);
    await p.screenshot({ path: `${out}${name}-${n}.png` }); await p.evaluate(() => { window.requestAnimationFrame = window.__raf; if (window.__next) window.requestAnimationFrame(window.__next); window.__next = null; });
  };
  const at = () => p.evaluate(() => window.game.ui.screen?.dataset.name || null), press = async (label) => { const l = p.locator('.screen button', { hasText: label }).first(); if (touch) await l.tap(); else await l.click(); };
  await p.waitForFunction(() => window.game.ui.screen); await p.waitForTimeout(500);
  check(`${name} opens on the title`, (await at()) === 'title'); await shot('1title');
  await press('New game'); await p.waitForFunction(() => window.game.mode === 'play' && !window.game.ui.screen); await p.waitForTimeout(1200); await shot('2start');
  const x0 = await p.evaluate(() => window.game.sim.creature.x);
  if (touch) await p.evaluate(([w, h]) => { const c = document.getElementById('view'), f = (t, x, y) => (t === 'pointerdown' ? c : window).dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })); f('pointerdown', w * 0.2, h * 0.75); f('pointermove', w * 0.2 + 60, h * 0.75 - 20); window.__up = () => f('pointerup', 0, 0); }, [w, h]);
  else await p.keyboard.down('KeyD');
  await p.waitForTimeout(1300); await shot('3move'); if (touch) await p.evaluate(() => window.__up()); else await p.keyboard.up('KeyD');
  check(`${name} moves`, Math.abs((await p.evaluate(() => window.game.sim.creature.x)) - x0) > 0.5);
  if (touch) await p.locator('.topkeys button').nth(1).tap(); else await p.keyboard.press('Escape');
  await p.waitForTimeout(100); check(`${name} pauses`, (await at()) === 'pause' && await p.evaluate(() => window.game.paused)); await shot('4pause');
  await press('Options'); check(`${name} options`, (await at()) === 'options'); await shot('5options');
  for (const t of ['Picture', 'Controls', 'Assist']) { await press(t); await shot('5' + t.toLowerCase()); }
  await press('Back'); check(`${name} back to pause`, (await at()) === 'pause');
  await press('The ship'); await p.waitForTimeout(200); check(`${name} map`, (await at()) === 'map'); await shot('6map');
  await press('Close'); await press('Go on'); check(`${name} resumes`, (await at()) === null && !(await p.evaluate(() => window.game.paused)));
  await p.reload(); await p.waitForFunction(() => window.game?.ui?.screen); check(`${name} offers to continue`, (await p.locator('.screen button', { hasText: 'Continue' }).count()) === 1); await shot('7continue');
  await p.context().close();
}

// ---- every way to play, checked against the input struct ----
async function input() {
  const p = await page(960, 540, false, '?manual&level=test&q=0'), key = (type, code) => p.evaluate(([t, c]) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true, cancelable: true })), [type, code]);
  await p.evaluate(() => {
    const g = window.game; g.play(); g.sim.canSee = () => false; g.sim.noise = () => {}; g.renderer.frame = () => {}; g.audio.frame = () => {};
    window.__at = (o, dy = 0) => { const s = g.sim, w = innerWidth, h = innerHeight, k = Math.min(h / 15, w / 17) * s.camera.zoom, hw = w / k / 2, hh = h / k / 2, cx = Math.min(Math.max(s.camera.x, hw), s.grid.w - hw), cy = s.grid.h > hh * 2 ? Math.min(Math.max(s.camera.y, hh), s.grid.h - hh) : s.grid.h / 2; return [(o.x - cx) * k + w / 2, (o.y - dy - cy) * k + h / 2]; };
    // Puts the body beside something and the cursor on it.
    window.visit = (o, dx, dy, up = 0) => { if (o.home) Object.assign(o, { x: o.home.x, y: o.home.y, vx: 0, vy: 0, state: 'idle', path: null, stun: 0, alert: 0, alive: true, hp: 2 }); // an earlier throw may have hit them
      const c = g.sim.creature; c.x = o.x + dx; c.y = o.y + dy; c.vx = c.vy = 0; for (const n of c.nodes) { n.x = c.x; n.y = c.y; } g.sim.camera.x = o.x; g.sim.camera.y = o.y - 2; window.look(3); const [x, y] = window.__at(o, up); window.ptr('pointermove', 1, 'mouse', x, y); };
    window.look = (n = 1) => { for (let i = 0; i < n; i++) { g.advance(1 / 60); for (const e of g.sim.events) if (/thread|death/.test(e.type)) (window.why ||= []).push(e.type + (e.why || '')); } const o = {}; for (const [k, v] of Object.entries(g.lastInput)) if (v) o[k] = typeof v === 'number' ? +v.toFixed(2) : v; o.mode = g.sim.control.mode; return o; };
    window.ptr = (type, id, kind, x, y, more = {}) => { const c = document.getElementById('view'), to = more.on || (type === 'pointerdown' ? c : window); delete more.on; to.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: kind, clientX: x, clientY: y, bubbles: true, cancelable: true, ...more })); };
  });
  const look = (n) => p.evaluate((k) => window.look(k), n);
  // Keyboard
  await key('keydown', 'KeyD'); await key('keydown', 'ArrowUp'); let i = await look(); check('keys move', i.mx === 1 && i.my === -1, JSON.stringify(i)); await key('keyup', 'KeyD'); await key('keyup', 'ArrowUp');
  for (const [code, name] of [['KeyR', 'grab'], ['KeyE', 'thread'], ['Space', 'surge'], ['ShiftLeft', 'dim'], ['KeyQ', 'hum']]) { await key('keydown', code); i = await look(); check(`${code} is ${name}`, i[name] === true, JSON.stringify(i)); await key('keyup', code); i = await look(); check(`${code} up`, !i[name]); }
  await key('keydown', 'KeyQ'); await key('keyup', 'KeyQ'); i = await look(); check('a tap between two frames counts', i.hum === true); i = await look(2); check('and only once', !i.hum);
  await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await key('keydown', 'KeyD'); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); i = await look(); check('losing the window lets go of keys', !i.mx);
  // Mouse
  await p.evaluate(() => { window.ptr('pointermove', 1, 'mouse', 700, 200); window.ptr('pointerdown', 1, 'mouse', 700, 200, { button: 0, buttons: 1 }); }); i = await look(); const far = Math.hypot(i.mx || 0, i.my || 0); check('left button flows toward the cursor', far > 0.95, JSON.stringify(i));
  await p.evaluate(() => window.ptr('pointermove', 1, 'mouse', 700, 201, { button: 2, buttons: 3 })); i = await look(); check('right button added while the left is held', i.grab === true && Math.hypot(i.mx || 0, i.my || 0) > 0.9, JSON.stringify(i));
  await p.evaluate(() => window.ptr('pointerup', 1, 'mouse', 700, 201, { buttons: 0 })); i = await look(); check('both released', !i.grab && !i.mx);
  await p.evaluate(() => window.ptr('pointerdown', 1, 'mouse', 700, 200, { button: 0, buttons: 1, ctrlKey: true })); i = await look(); check('ctrl and click is reach', i.grab === true && !i.mx); await p.evaluate(() => window.ptr('pointerup', 1, 'mouse', 700, 200, { buttons: 0 }));
  // Toggles and new keys
  await p.evaluate(() => { window.game.settings.reach = 'toggle'; window.visit(window.game.sim.props.find((o) => o.kind === 'crate'), 1.5, -2.5); }); await key('keydown', 'KeyR'); await key('keyup', 'KeyR'); i = await look(3); check('toggled reach stays', i.grab === true, JSON.stringify(i) + await p.evaluate(() => JSON.stringify([window.game.sim.creature.grab, window.game.input.latch, window.game.sim.creature.surge]))); await key('keydown', 'KeyR'); await key('keyup', 'KeyR'); i = await look(2); check('a second press ends it', !i.grab); await look(30); await p.evaluate(() => { window.game.settings.reach = 'hold'; });
  await p.evaluate(async () => { const m = await import('/src/input.js'); m.rebind(window.game.settings, 'hum', 'KeyE'); }); await key('keydown', 'KeyE'); i = await look(); check('a new key works', i.hum === true && !i.thread); await key('keyup', 'KeyE'); await key('keydown', 'KeyQ'); i = await look(); check('and swaps with the old one', i.thread === true); await key('keyup', 'KeyQ'); await p.evaluate(() => { window.game.settings.keys = {}; }); await look(5);
  // Becoming someone: the held button must not act twice
  await p.evaluate(() => window.visit(window.game.sim.byId('ann'), 1.5, -3, 1));
  await key('keydown', 'KeyE'); let used = 0; for (let n = 0; n < 90; n++) { i = await look(); if (i.use) used++; } check('E threads the person under the cursor', i.mode === 'host', JSON.stringify(i) + await p.evaluate(() => { const { sim } = window.game, h = sim.byId('ann'), c = sim.creature; return JSON.stringify([window.why, c.mass, c.x, c.y, c.thread, c.grab, h.x, h.y, h.state, h.alive]); })); check('E held through the change does not also use', used === 0); await key('keyup', 'KeyE');
  await key('keydown', 'KeyF'); i = await look(); check('F uses as a host', i.use === true); await key('keyup', 'KeyF'); await key('keydown', 'Tab'); i = await look(2); check('Tab goes back to the body while a mind is held', i.mode === 'body', JSON.stringify(i)); await key('keyup', 'Tab'); await look(2);
  await key('keydown', 'Tab'); i = await look(2); await key('keyup', 'Tab'); check('and to the mind again', i.mode === 'host'); await key('keydown', 'KeyQ'); let hum = 0; for (let n = 0; n < 20; n++) { i = await look(); if (i.hum) hum++; } await key('keyup', 'KeyQ'); check('Q lets go and does not hum', i.mode === 'body' && hum === 0, JSON.stringify(i));
  // Eat with one key
  const eaten = await p.evaluate(() => window.game.sim.stats.eaten); await p.evaluate(() => { const s = window.game.sim, h = s.byId('ann'); s.creature.x = h.x + 1.2; s.creature.y = h.y - 2; }); await key('keydown', 'KeyF'); await look(3); await key('keyup', 'KeyF'); await look(120); check('F takes and eats the person beside you', await p.evaluate(() => window.game.sim.stats.eaten) === eaten + 1);
  // Touch
  await p.evaluate(() => { window.ptr('pointerdown', 11, 'touch', 150, 400); window.ptr('pointermove', 11, 'touch', 204, 400); }); i = await look(); check('left thumb moves', i.mx > 0.9 && Math.abs(i.my || 0) < 0.1, JSON.stringify(i));
  await p.evaluate(() => window.ptr('pointerdown', 12, 'touch', 760, 200)); i = await look(); check('second finger reaches while moving', i.grab === true && i.mx > 0.9);
  await p.evaluate(() => window.ptr('pointerup', 11, 'touch', 204, 400)); i = await look(); check('lifting the thumb stops only the thumb', i.grab === true && !i.mx); await p.evaluate(() => window.ptr('pointerup', 12, 'touch', 760, 200)); i = await look(); check('lifting the finger lets go', !i.grab);
  await look(12); for (const [n, name] of [['surge', 'surge'], ['hum', 'hum'], ['dim', 'dim']]) { await p.evaluate((n) => { const b = document.querySelector(`.tb[data-name=${n}]`); window.ptr('pointerdown', 20, 'touch', 0, 0, { on: b }); }, n); i = await look(); check(`${name} button`, i[name] === true, JSON.stringify(i)); await p.evaluate((n) => { const b = document.querySelector(`.tb[data-name=${n}]`); window.ptr('pointerup', 20, 'touch', 0, 0, { on: b }); }, n); i = await look(); if (n === 'dim') { await p.evaluate(() => { window.game.input.lift('Touch:dim'); const b = document.querySelector('.tb[data-name=dim]'); b.classList.remove('on'); window.look(60); window.ptr('pointerdown', 20, 'touch', 0, 0, { on: b }); window.ptr('pointerup', 20, 'touch', 0, 0, { on: b }); }); i = await look(); check('a tap on dim stays', i.dim === true, JSON.stringify(i)); await look(400); i = await look(); check('until breath runs out', !i.dim); } else check(`${name} button up`, !i[name]); }
  const got = await p.evaluate(() => { const s = window.game.sim; s.assist.noDamage = true; /* the guard on this deck shoots, and a body that is shot dead swallows nobody */ window.visit(s.byId('bo'), 0.5, -3.5, 1); window.ptr('pointerdown', 13, 'touch', 700, 100); window.look(120); window.ptr('pointerup', 13, 'touch', 700, 100); return s.stats.eaten; }); check('touch beside someone and keep still: they are drawn in', got === eaten + 2, String(got));
  // Gamepad
  await p.evaluate(() => { const b = () => Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); window.pad = { id: 'test', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: b() }; navigator.getGamepads = () => [window.pad]; });
  const padBtn = (n, v) => p.evaluate(([n, v]) => { window.pad.buttons[n] = { pressed: v > 0.5, value: v }; }, [n, v]);
  await p.evaluate(() => { window.pad.axes[0] = 1; }); i = await look(); check('left stick moves', i.mx > 0.95 && await p.evaluate(() => window.game.input.device === 'pad')); await p.evaluate(() => { window.pad.axes[0] = 0.1; }); i = await look(); check('and has a dead zone', !i.mx); await p.evaluate(() => { window.pad.axes = [0, 0, 0, -1]; }); i = await look(40); const c = await p.evaluate(() => window.game.sim.creature); check('right stick aims around the body', c.y - i.ay > 4, JSON.stringify([c.y, i.ay])); await p.evaluate(() => { window.pad.axes = [0, 0, 0, 0]; });
  for (const [n, name] of [[7, 'grab'], [6, 'thread'], [0, 'surge'], [3, 'hum'], [4, 'dim']]) { await padBtn(n, 1); i = await look(); check(`pad ${n} is ${name}`, i[name] === true, JSON.stringify(i)); await padBtn(n, 0); await look(30); await p.evaluate(() => window.game.sim.releaseAll()); await look(2); }
  await padBtn(1, 1); i = await look(5); check('a tap on B sheds nothing', !i.shed); i = await look(20); check('holding B does', i.shed === true); await padBtn(1, 0);
  await padBtn(9, 1); await look(); await padBtn(9, 0); check('Start pauses', await p.evaluate(() => window.game.ui.screen?.dataset.name) === 'pause'); await look(); const f = () => p.evaluate(() => document.activeElement.textContent); const first = await f(); await padBtn(13, 1); await look(); await padBtn(13, 0); await look(); check('the cross moves the choice', (await f()) !== first); await padBtn(0, 1); await look(); await padBtn(0, 0); await look(); check('A opens the map', await p.evaluate(() => window.game.ui.screen?.dataset.name) === 'map'); await padBtn(1, 1); await look(); await padBtn(1, 0); await look(); check('B goes back', await p.evaluate(() => window.game.ui.screen?.dataset.name) === 'pause'); await padBtn(9, 1); await look(); await padBtn(9, 0); i = await look(); check('Start goes on', await p.evaluate(() => !window.game.ui.screen && !window.game.paused));
  await p.context().close();
}

// ---- places kept, decks in a row, damaged saves, no WebGL ----
async function saves() {
  const p = await page(960, 540, false), at = () => p.evaluate(() => window.game.ui.screen?.dataset.name || null), idle = () => p.waitForFunction(() => !window.game.flow.busy && !window.game.ui.screen);
  const press = async (label) => { await p.locator('.screen button', { hasText: label }).first().click(); };
  await p.waitForFunction(() => window.game.ui.screen); await press('New game'); await idle(); await p.waitForTimeout(400);
  const spot = await p.evaluate(async () => { const s = window.game.sim, c = s.creature; c.x += 1.5; const { gainLight } = await import('/src/sim/creature.js'); gainLight(s, 2, 'Nilo Dacanay'); s.flags.probe = 1; s.checkpoint(); window.game.events.push(...s.events); await new Promise((r) => setTimeout(r, 200)); return { x: s.saved.creature.x, mass: s.saved.creature.mass, id: s.level.id }; });
  await p.reload(); await p.waitForFunction(() => window.game?.ui?.screen); await press('Continue'); await idle(); await p.waitForTimeout(100);
  const back = await p.evaluate(() => { const s = window.game.sim; return { x: s.creature.x, mass: s.creature.mass, id: s.level.id, flag: s.flags.probe, ttl: s.pickups.every((q) => typeof q.ttl === 'number'), map: s.map instanceof Uint8Array }; });
  check('a reload goes on from the checkpoint', back.id === spot.id && Math.abs(back.x - spot.x) < 0.6 && back.mass === spot.mass && back.flag === 1 && back.ttl && back.map, JSON.stringify([spot, back]));
  await p.evaluate(() => { window.game.sim.stats.eaten += 2; window.game.sim.run([['exit', null]]); }); await p.waitForFunction(() => window.game.ui.screen?.dataset.name === 'complete'); check('a finished deck shows its list', true); await press('Go on'); await idle();
  const next = await p.evaluate(() => ({ id: window.game.sim.level.id, mass: window.game.sim.creature.mass, eaten: window.game.sim.stats.eaten })); check('and leads to the next one with what you are', next.id !== spot.id && next.mass >= spot.mass && next.eaten >= 2, JSON.stringify(next));
  await p.evaluate(() => { const g = window.game, d = g.flow.decks(); g.flow.startDeck(d[d.length - 1]); }); await idle(); await p.evaluate(() => { window.game.sim.flags['ending.release'] = true; window.game.sim.run([['exit', null]]); }); await p.waitForFunction(() => window.game.ui.screen?.dataset.name === 'ending'); await press('Go on'); check('the last deck ends in the credits', (await at()) === 'credits'); await press('To the surface'); await p.waitForFunction(() => window.game.ui.screen?.dataset.name === 'title'); check('and back at the title nothing is left to continue', (await p.locator('.screen button', { hasText: 'Continue' }).count()) === 0);
  for (const junk of ['{{{', '{"v":1,"data":{"level":"tank","profile":7,"checkpoint":{"creature":null}}}', '{"v":99}', 'null', '{"v":1,"data":[1,2]}']) { await p.evaluate((j) => { for (const k of ['run', 'settings', 'progress']) localStorage.setItem('with-all-hands.' + k, j); }, junk); await p.reload(); await p.waitForFunction(() => window.game?.ui?.screen); const c = p.locator('.screen button', { hasText: /Continue|New game/ }).first(); await c.click(); await p.waitForFunction(() => !window.game.flow.busy && (!window.game.ui.screen || window.game.ui.screen.dataset.name === 'sure')); check('damaged save ' + junk.slice(0, 24), await p.evaluate(() => Number.isFinite(window.game.sim.creature.x) && window.game.settings.volume.master <= 1)); }
  await p.context().close();
  const q = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(); await q.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : f.call(this, t, ...a); }; });
  await q.goto(`http://localhost:${port}/`); await q.waitForSelector('.screen.error'); check('no WebGL 2: says so', /WebGL 2/.test(await q.textContent('.screen.error'))); await q.screenshot({ path: out + 'error.png' }); await q.context().close();
}

try {
  if (want.includes('saves')) await saves();
  if (want.includes('input')) await input();
  for (const n of Object.keys(SIZES)) if (want.includes(n)) await flow(n);
} finally { await b.close(); close(); }
console.log(bad ? `${bad} problems` : 'all fine'); process.exitCode = bad ? 1 : 0;
