// The picture that links to the game show: the real title page at 1200x630, without its menu. node tools/cover.mjs [out.jpg]
import { createRequire } from 'node:module'; import { mkdirSync, statSync } from 'node:fs'; import path from 'node:path'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const out = process.argv[2] || new URL('../media/cover.jpg', import.meta.url).pathname; mkdirSync(path.dirname(out), { recursive: true });
const { port, close } = await serve(), b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1200, height: 630 } }); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`http://localhost:${port}/?q=2`); await page.waitForFunction(() => window.game?.ui?.screen && window.game.renderer.actors && window.game.sim.t > 0.3);
await page.addStyleTag({ content: '.title nav, .title .foot, .title .draft, .title .tide { display: none !important; } .title { justify-content: center !important; padding-left: 70px !important; } .title h1 { font-size: 118px !important; } .title .tagline { font-size: 25px !important; margin-top: 1.2em !important; }' });
await page.evaluate(async () => { // drawn by hand from here on: the page's own loop waits
  window.requestAnimationFrame = () => 0; await new Promise((ok) => setTimeout(ok, 300)); const { strike } = await import('/src/camera.js'); strike({ zoom: 2.35, x: 0.7, y: 0.5 }); window.game.renderer.opts.star = 0; // its own light, as in the game
  const g = window.game, draw = g.renderer.frame; g.renderer.frame = () => {}; for (let i = 0; i < 260; i++) g.advance(1 / 30); g.renderer.frame = draw; g.renderer.post.fade = 0; g.renderer.light.warm = 48; for (let i = 0; i < 4; i++) g.advance(1 / 30);
});
await page.waitForTimeout(400); let quality = 88; do { await page.screenshot({ path: out, type: 'jpeg', quality, timeout: 60000 }); quality -= 6; } while (statSync(out).size > 240e3 && quality > 40);
console.log(out, Math.round(statSync(out).size / 1024), 'KB'); await b.close(); close();
