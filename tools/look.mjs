// Pictures of places in a level, without playing it: node tools/look.mjs outdir "level:x,y[,zoom]" ... [--size 960x540] [--query q=3] [--eval "sim => ..."] [--t seconds]
// Several places in one level share one page, so a batch is quick.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const args = process.argv.slice(2), opt = {}; for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) { opt[args[i].slice(2)] = args[i + 1]; args.splice(i--, 2); }
const [out, ...spots] = args, [w, h] = (opt.size || '960x540').split('x').map(Number); fs.mkdirSync(out, { recursive: true });
const { port, close } = await serve(), b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: w, height: h } });
page.on('pageerror', (e) => console.log('PAGE ERROR', (e.stack || e.message).slice(0, 900))); page.on('console', (m) => { if (/error|warning/.test(m.type()) && !/404|GPU stall/.test(m.text())) console.log(m.text().slice(0, 1500)); });
let current = null, n = 0;
for (const s of spots) {
  const [level, at] = s.split(':'), [x, y, zoom = 1] = at.split(',').map(Number);
  if (level !== current) { const t0 = Date.now(); for (let k = 0; ; k++) { await page.goto(`http://localhost:${port}/?manual&level=${level}&${opt.query || ''}`); const ok = await page.waitForFunction(() => window.game?.ui && window.game.renderer.actors, null, { timeout: 12000 }).catch(() => null); if (ok) break; if (k > 3) throw new Error('page does not start'); } current = level; console.log(level, 'load', Date.now() - t0, 'ms'); }
  const info = await page.evaluate(([x, y, zoom, extra, wait, passes]) => {
    const g = window.game, r = g.renderer, sim = g.sim; g.play(); document.getElementById('ui').style.display = 'none';
    if (extra) (0, eval)('(' + extra + ')')(sim, g);
    const frame = r.frame; r.frame = () => {}; for (let q = 0; q < wait; q += 1 / 30) g.advance(1 / 30); r.frame = frame; g.pause();
    Object.assign(sim.camera, { x, y, zoom, override: null }); r.light.warm = 48; for (let i = 0; i < 5; i++) { r.post.fade = 0; g.advance(1 / 30); }
    const c = r.gl.getContext(), px = new Uint8Array(4), time = () => { let best = 1e9; for (let i = 0; i < 2; i++) { const t = performance.now(); r.frame(sim, [], 1 / 60, { ...r.lastView }); c.bindFramebuffer(c.FRAMEBUFFER, null); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px); best = Math.min(best, performance.now() - t); } return Math.round(best); };
    const res = { ms: time(), calls: r.calls, tris: r.gl.info.render.triangles, lights: r.light.count };
    if (passes) { res.without = {}; for (const p of ['light', 'opaque', 'over', 'bloom', 'final']) { r.off.add(p); res.without[p] = time(); r.off.delete(p); } r.frame(sim, [], 1 / 60, { ...r.lastView }); }
    return res;
  }, [x, y, zoom, opt.eval, +(opt.t || 0), !!opt.passes]);
  const file = `${out}/${level}-${n++}.png`; await page.screenshot({ path: file, timeout: 90000 }); console.log(file, JSON.stringify(info));
}
await b.close(); close();
