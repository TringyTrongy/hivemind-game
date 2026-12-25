// Draws a whole level, or a part of it, to one picture with the debug renderer.
// node tools/overview.mjs tank shots/levels/tank.png [--scale 12] [--area x0,y0,x1,y1] [--names]
import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const [, , id, out] = process.argv, { port, close } = await serve();
const b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox'] }), page = await b.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.route('**/overview.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><canvas id="c"></canvas>' }));
await page.goto(`http://localhost:${port}/overview.html`);
const size = await page.evaluate(async ({ id, scale, area, names }) => {
  const [{ LEVELS }, { createSim }, { DebugRenderer }] = await Promise.all([import('/src/levels/index.js'), import('/src/sim/sim.js'), import('/src/render/debug.js')]);
  const sim = createSim(LEVELS.find((l) => l.id === id)), [x0, y0, x1, y1] = area || [0, 0, sim.grid.w, sim.grid.h], w = (x1 - x0) * scale, h = (y1 - y0) * scale, c = document.getElementById('c');
  for (let i = 0; i < 20; i++) sim.step({});
  c.width = w; c.height = h; new DebugRenderer(c).frame(sim, [], 0, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, scale, w, h });
  const g = c.getContext('2d'), S = scale; g.setTransform(S, 0, 0, S, -x0 * S, -y0 * S); g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '0.9px sans-serif'; for (let x = Math.ceil(x0 / 10) * 10; x < x1; x += 10) g.fillText(x, x + 0.5, y0 + 0.9); for (let y = Math.ceil(y0 / 5) * 5; y < y1; y += 5) g.fillText(y, x0 + 0.8, y + 0.8);
  if (names) { g.font = '0.75px sans-serif'; const put = (o, y, col) => { g.fillStyle = col; g.fillText(o.id, o.x, y); }; sim.humans.forEach((o) => put(o, o.y - o.h - 0.2, '#ffd8a8')); sim.devices.forEach((o) => put(o, o.y - 0.6, '#f4e37a')); sim.doors.forEach((o) => put(o, o.y, '#c8f0ff')); g.strokeStyle = '#ffffff33'; g.lineWidth = 0.06; sim.zones.forEach((o) => { g.strokeRect(o.x - o.w / 2, o.y - o.h / 2, o.w, o.h); put(o, o.y - o.h / 2 + 0.7, '#8fdc9a'); }); sim.deco.forEach((o) => { g.fillStyle = '#ffffff55'; g.fillText(o.kind, o.x, (o.bottom ?? o.y) - 0.1); }); sim.pickups.forEach((o) => { g.fillStyle = '#ffd27a'; g.fillText(o.key || o.kind, o.x, o.y - 0.4); }); }
  return [w, h];
}, { id, scale: +arg('scale', 12), area: arg('area', null)?.split(',').map(Number), names: process.argv.includes('--names') });
await page.setViewportSize({ width: size[0], height: size[1] });
await page.locator('#c').screenshot({ path: out }); console.log(out, size.join('x'));
await b.close(); close();
