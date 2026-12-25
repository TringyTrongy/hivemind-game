// Phones, turning, lost graphics context, automatic quality: node tools/device.mjs [outdir]
// Prints ok or FAIL for each; pictures go to outdir if given.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const out = process.argv[2]; if (out) fs.mkdirSync(out, { recursive: true });
const { port, close } = await serve(), b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), page = await ctx.newPage(); let bad = 0;
page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.message); }); page.on('console', (m) => { if (/shader|GL_INVALID|INVALID_/i.test(m.text()) && !/delete/.test(m.text())) { bad++; console.log(m.text().slice(0, 400)); } });
const ok = (name, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name, more); };
await page.goto(`http://localhost:${port}/?manual&level=quarters&q=1`); await page.waitForFunction(() => window.game?.ui && window.game.renderer.actors, null, { timeout: 60000 });
// Mean brightness and size of what is really on the canvas.
const look = () => page.evaluate(() => { const g = window.game, R = g.renderer; g.play(); R.light.warm = 48; for (let i = 0; i < 3; i++) { R.post.fade = 0; g.advance(1 / 30); } const c = R.gl.getContext(), w = c.drawingBufferWidth, h = c.drawingBufferHeight, px = new Uint8Array(w * h * 4); c.bindFramebuffer(c.FRAMEBUFFER, null); c.readPixels(0, 0, w, h, c.RGBA, c.UNSIGNED_BYTE, px); let s = 0; for (let i = 0; i < px.length; i += 16) s += px[i] + px[i + 1] + px[i + 2]; return { w, h, mean: Math.round(s / (px.length / 16) / 3), q: R.quality, css: [g.canvas.clientWidth, g.canvas.clientHeight] }; });
const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${n}.png`, timeout: 90000 }); }, fits = (r) => Math.abs(r.w / r.h - r.css[0] / r.css[1]) < 0.02;
let r = await look(); ok('portrait, 3 device pixels', fits(r) && r.mean > 8 && r.w * r.h < 1e6, JSON.stringify(r)); await shot('portrait');
await page.setViewportSize({ width: 844, height: 390 }); r = await look(); ok('turned', fits(r) && r.mean > 8, JSON.stringify(r)); await shot('landscape');
const before = r.mean;
await page.evaluate(() => { const c = window.game.renderer.gl.getContext(); (window.__lose = c.getExtension('WEBGL_lose_context')).loseContext(); }); await page.waitForTimeout(400);
ok('lost', await page.evaluate(() => { window.game.advance(1 / 30); return window.game.renderer.lost === true; }));
await page.evaluate(() => window.__lose.restoreContext()); await page.waitForTimeout(600); r = await look(); ok('restored', Math.abs(r.mean - before) < before * 0.35, JSON.stringify(r)); await shot('restored');
for (const q of [0, 3, 2]) { r = await page.evaluate((q) => { window.game.renderer.applyQuality(q); }, q).then(look); ok('quality ' + q, r.mean > 8, JSON.stringify(r)); if (q === 0) await shot('q0'); }
// The automatic quality on a clock of our own: 12 pictures a second, then a fast card.
const auto = await page.evaluate(() => { const R = window.game.renderer, real = performance.now, log = {}; let t = 1e6; performance.now = () => t; const size = R.applyQuality; R.applyQuality = (q) => { R.quality = R.shared.quality = Math.max(0, Math.min(3, q)); }; const run = (ms, secs) => { for (let s = 0; s < secs * 1000; s += ms) { t += ms; if (R.auto.on) R.watchSpeed(); } return R.quality; };
  const reset = (q) => { R.quality = q; R.auto = { on: true, slow: 0, fast: 0, last: t, ceiling: 3, mean: 16, trial: null, settle: 0 }; };
  reset(2); let s = 0; while (R.quality === 2 && s < 9000) { t += 80; s += 80; R.watchSpeed(); } log.slowAfter = s; log.slowTo = R.quality; reset(2); s = 0; while (R.quality === 2 && s < 9000) { t += 30; s += 30; R.watchSpeed(); } log.thirtyAfter = s; run(16, 3); log.then = R.quality; run(16, 30); log.never = R.quality; reset(1); log.fast = run(16, 40); reset(2); run(33, 8); log.capped = R.quality; performance.now = real; R.applyQuality = size; return log; });
ok('automatic quality', auto.slowAfter <= 2000 && auto.thirtyAfter <= 2000 && auto.slowTo === 0 && auto.then === 1 && auto.never === 1 && auto.fast === 3 && auto.capped === 2, JSON.stringify(auto));
await b.close(); close(); process.exit(bad ? 1 : 0);
