// What a picture costs: node tools/perf.mjs [level ...] [--q 2] [--size 1280x720]
// Load time by part, first picture, programs, then the busiest view of the deck: draw calls, triangles, lights, script time and garbage of a frame.
// Times of the graphics card mean nothing here (it is drawn by the processor); the counts and the script times do.
import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const args = process.argv.slice(2), opt = { q: '2', size: '1280x720' }; for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) { opt[args[i].slice(2)] = args[i + 1]; args.splice(i--, 2); }
const levels = args.length ? args : ['tank', 'quarters', 'engine', 'hold', 'dive', 'weather', 'bridge', 'moonpool'], [w, h] = opt.size.split('x').map(Number);
const { port, close } = await serve(), b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await b.newPage({ viewport: { width: w, height: h } }); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); page.on('console', (m) => { if (/error|warning/.test(m.type()) && !/404|GPU stall/.test(m.text())) console.log(m.text().slice(0, 800)); });
await page.goto(`http://localhost:${port}/?manual&level=${levels[0]}&q=${opt.q}`); await page.waitForFunction(() => window.game?.ui && window.game.renderer.actors, null, { timeout: 60000 });
const cdp = await page.context().newCDPSession(page); await cdp.send('HeapProfiler.enable');
for (const id of levels) {
  const r = await page.evaluate(async (id) => {
    const g = window.game, R = g.renderer, now = () => performance.now(), out = {}, px = new Uint8Array(4), gl = R.gl.getContext(), done = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    const parts = { light: R.light, world: R.world, actors: R.actors }, spent = {}; for (const [n, p] of Object.entries(parts)) { const f = p.setLevel; p.setLevel = (s) => { const t = now(); f.call(p, s); spent[n] = Math.round(now() - t); p.setLevel = f; }; }
    let t = now(); g.load(id); out.load = Math.round(now() - t); out.parts = spent; g.play(); t = now(); g.advance(1 / 60); done(); out.first = Math.round(now() - t); t = now(); g.advance(1 / 60); done(); out.second = Math.round(now() - t); out.programs = R.gl.info.programs.length;
    // The busiest view: most light area on the screen.
    const s = g.sim, k = R.lastView.scale, vw = R.lastView.w / k, vh = R.lastView.h / k; let best = [-1]; for (let y = 4; y < s.grid.h; y += 5) for (let x = 5; x < s.grid.w; x += 6) { let n = 0; for (const l of s.lamps) if (l.on && Math.abs(l.x - x) < vw / 2 + l.r && Math.abs(l.y - y) < vh / 2 + l.r) n += Math.min(l.r, 14) ** 2 / 100 + 0.2; for (const m of s.humans) if (Math.abs(m.x - x) < vw / 2 && Math.abs(m.y - y) < vh / 2) n += 0.4; if (n > best[0]) best = [n, x, y]; }
    out.at = best.slice(1); const view = { ...R.lastView, x: best[1], y: best[2] }, frame = () => R.frame(s, [], 1 / 60, view); for (let i = 0; i < 6; i++) frame(); done();
    let ms = 0; for (let i = 0; i < 12; i++) { t = now(); frame(); ms += now() - t; done(); } out.script = +(ms / 12).toFixed(2);
    out.calls = R.gl.info.render.calls; out.tris = R.gl.info.render.triangles; out.lights = R.light.count; out.casts = R.light.casts; out.field = `${R.light.rt.width}x${R.light.rt.height}`; out.geometries = R.gl.info.memory.geometries; out.textures = R.gl.info.memory.textures;
    // The same picture without the card: only the script.
    const real = R.gl.render; R.gl.render = () => {}; gc(); const m0 = performance.memory.usedJSHeapSize; t = now(); for (let i = 0; i < 300; i++) frame(); out.scriptOnly = +((now() - t) / 300).toFixed(3); out.garbageKB = +((performance.memory.usedJSHeapSize - m0) / 300 / 1024).toFixed(1); R.gl.render = real; out.heapMB = Math.round(m0 / 1e6);
    window.__spin = () => { R.gl.render = () => {}; for (let i = 0; i < 600; i++) frame(); R.gl.render = real; };
    return out;
  }, id);
  console.log(id.padEnd(9), JSON.stringify(r));
  if ('who' in opt) { await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await page.evaluate(() => window.__spin()); const { profile } = await cdp.send('HeapProfiler.stopSampling'), by = {}; (function walk(n) { const f = n.callFrame, k = `${f.functionName}@${f.url.split('/').pop()}:${f.lineNumber + 1}`; by[k] = (by[k] || 0) + n.selfSize; n.children.forEach(walk); })(profile.head); console.log(Object.entries(by).sort((a, c) => c[1] - a[1]).slice(0, 14).map(([k, v]) => `   ${(v / 600 / 1024).toFixed(2)} KB ${k}`).join('\n')); }
}
await b.close(); close();
