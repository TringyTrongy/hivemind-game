// Measures every sound and a set of scenes without anybody listening. Writes WAVs, spectrograms and a table to shots/audio/.
// node tools/audio.mjs [effects[:filter] | live | all | scene names...]   e.g. node tools/audio.mjs effects one twelve fight bot_tank
import { createRequire } from 'node:module'; import { mkdir, writeFile } from 'node:fs/promises'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const { chromium } = createRequire(process.env.PW || '/opt/node22/lib/node_modules/')('playwright');
const out = fileURLToPath(new URL('../shots/audio/', import.meta.url)), save = (name, b64) => writeFile(out + name, Buffer.from(b64, 'base64'));
let want = process.argv.slice(2); await mkdir(out, { recursive: true });
const { port, close } = await serve(), b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }), page = await b.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.text()); });
await page.goto(`http://localhost:${port}/tools/audio.html`); await page.waitForFunction(() => window.ready);
if (!want.length || want[0] === 'all') want = ['effects', 'live', ...(await page.evaluate(() => bench.names()))];
const loops = /_loop|slither|swim|burn/;
const table = (rows, cols) => { const w = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c] ?? '').length))); console.log(cols.map((c, i) => c.padEnd(w[i])).join(' ')); for (const r of rows) console.log(cols.map((c, i) => String(r[c] ?? '').padEnd(w[i])).join(' ')); };
const scenes = [];
for (const name of want) {
  if (name.startsWith('effects')) {
    const f = name.split(':')[1] || '', rows = await page.evaluate((q) => bench.effects(q), f);
    for (const r of rows) r.flags = [r.nan && 'NAN', r.peak < 0.004 && 'SILENT', r.over > 30 && 'CLIP', Math.abs(r.dc) > 0.003 && 'DC', !loops.test(r.name) && r.start > 0.12 && 'CLICK-IN', !loops.test(r.name) && r.end > 0.05 && 'CLICK-OUT'].filter(Boolean).join(' ');
    table(rows, ['name', 'sec', 'peak', 'max', 'centroid', 'low', 'dc', 'raw', 'ms', 'flags']); await writeFile(out + 'effects.json', JSON.stringify(rows, null, 1));
    for (let i = 0, n = 0; i < rows.length; i += 20, n++) await save(`sheet${f && '-' + f}-${n}.png`, await page.evaluate((k) => bench.sheet(k, k + 20), i));
    if (f) for (let i = 0; i < rows.length; i++) await save(rows[i].name.replace('#', '-') + '.wav', await page.evaluate((k) => bench.cellWav(k), i));
  } else if (name === 'mb') console.log(await page.evaluate(() => Object.entries(bench.mb()).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', ')));
  else if (name.startsWith('chord:')) console.log(name, await page.evaluate((t) => bench.partials(t), +name.slice(6)));
  else if (name === 'live') console.log('live', await page.evaluate(() => bench.live(25)));
  else { const info = await page.evaluate((n) => bench.scene(n), name); scenes.push({ name, ...info }); if (info.complaints.length) console.log(name, info.complaints.join('\n')); const file = name.replace(':', '-'); await save(file + '.png', await page.evaluate(() => bench.picture())); await save(file + '.wav', await page.evaluate(() => bench.wav())); }
}
if (scenes.length) table(scenes, ['name', 'sec', 'peak', 'max', 'avg', 'centroid', 'low', 'quiet', 'dc', 'nan', 'over', 'voices', 'singers', 'mb']);
await b.close(); close();
