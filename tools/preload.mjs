// Lists every module the page will need in index.html, so that the browser fetches them side by side instead of finding them one import at a time.
// node tools/preload.mjs          rewrites the block between the two preload comments
// node tools/preload.mjs --check  only says whether it is up to date (exit code 1 if not)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), START = 'src/main.js', page = path.join(root, 'index.html');
const IMPORT = /(?:^|[;\s}])(?:import|export)\s*(?:[\w$*{][^'"`;]*?from\s*)?['"](\.{1,2}\/[^'"]+)['"]|\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;

// Breadth first: what is needed soonest comes first. Workers are not modules of the page and are left out by themselves.
const LAZY = new Set(['src/audio/dsp/render.js']); // fetched only where a worker cannot do its job
const found = [START];
for (const file of found) {
  if (file.startsWith('vendor/')) continue; // the library has no imports of its own
  for (const m of readFileSync(path.join(root, file), 'utf8').matchAll(IMPORT)) {
    const to = path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1] || m[2]));
    if (!found.includes(to) && !LAZY.has(to)) { if (!existsSync(path.join(root, to))) throw new Error(`${file} imports ${to}, which is not there`); found.push(to); }
  }
}
const big = (f) => (f.startsWith('vendor/') ? 0 : 1); found.sort((a, b) => big(a) - big(b)); // the one large file starts at once
const html = readFileSync(page, 'utf8'), block = `<!-- preload: written by tools/preload.mjs -->\n${found.map((f) => `<link rel="modulepreload" href="${f}">`).join('\n')}\n<!-- /preload -->`;
const next = html.replace(/<!-- preload:[\s\S]*?<!-- \/preload -->/, () => block), same = next === html;
if (process.argv.includes('--check')) { console.log(same ? 'preload list is up to date' : 'preload list is out of date: run node tools/preload.mjs'); process.exitCode = same ? 0 : 1; }
else { if (!same) writeFileSync(page, next); console.log(`${found.length} modules${same ? ', nothing changed' : ' written to index.html'}`); }
