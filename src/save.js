// What is remembered between visits: settings, progress and the last checkpoint.
// Every call works without storage (private mode, full disk): then things only last until the tab closes.
const PREFIX = 'with-all-hands.', VERSION = 1;

export const DEFAULTS = {
  volume: { master: 0.9, music: 0.8, sfx: 1, voice: 1 },
  shake: 1, flashes: true, text: 1, contrast: false, brightness: 1, soundCaptions: false, quality: 'auto',
  keys: {}, reach: 'hold', thread: 'hold', dim: 'hold', sensitivity: 1, vibrate: true,
  assist: { noDamage: false, soft: false, slowCrew: false, extraLights: false },
};
const FRESH = { unlocked: [], arrivals: {}, records: {}, keepsakes: [], taught: {}, endings: [], totals: { eaten: 0, spared: 0, deaths: 0, t: 0 } };

const memory = new Map(); // the fallback when storage is missing

// JSON cannot carry typed arrays or Infinity, and a checkpoint has both.
const pack = (key, v) => {
  if (v instanceof Uint8Array) return { $bytes: Array.from(v, (n) => n.toString(36)).join('') };
  return v === Infinity ? { $inf: 1 } : v;
};
const unpack = (key, v) => {
  if (v && typeof v.$bytes === 'string') return Uint8Array.from(v.$bytes, (ch) => parseInt(ch, 36));
  return v && v.$inf ? Infinity : v;
};
export const encode = (data) => JSON.stringify({ v: VERSION, data }, pack);
export function decode(raw) {
  const box = JSON.parse(raw, unpack);
  return box && box.v === VERSION ? box.data : null;
}

function read(name) {
  try { return decode(localStorage.getItem(PREFIX + name) || 'null'); } catch { return memory.get(name) || null; }
}
function write(name, data) {
  memory.set(name, data);
  try { localStorage.setItem(PREFIX + name, encode(data)); return true; } catch { return false; }
}
function forget(name) {
  memory.delete(name);
  try { localStorage.removeItem(PREFIX + name); } catch { /* nothing was stored */ }
}

// Fills gaps from the defaults and drops values of the wrong type, so an old or damaged save cannot break anything.
function merge(base, saved) {
  if (saved === null || typeof saved !== 'object' || Array.isArray(saved)) return structuredClone(base);
  const out = structuredClone(base);
  for (const [k, v] of Object.entries(saved)) {
    if (!(k in base)) { if (!Object.keys(base).length) out[k] = v; continue; }
    if (k === 'brightness') { if (v >= 0.7 && v <= 1.6) out[k] = +v; }
    else if (k === 'quality') { if (v === 'auto' || [0, 1, 2, 3].includes(v)) out[k] = v; }
    else if (Array.isArray(base[k])) { if (Array.isArray(v)) out[k] = v; }
    else if (typeof base[k] === 'object') out[k] = merge(base[k], v);
    else if (typeof v === typeof base[k] && v === v) out[k] = v;
  }
  return out;
}

export const loadSettings = () => {
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return merge(calm ? { ...DEFAULTS, shake: 0, flashes: false } : DEFAULTS, read('settings'));
};
export const saveSettings = (s) => write('settings', s);

export const loadProgress = () => merge(FRESH, read('progress'));
export const saveProgress = (p) => write('progress', p);

// A level that has been edited since the save cannot be continued from the middle.
export function fingerprint(def) {
  let h = 5381;
  for (const ch of JSON.stringify([def.map, def.legend, def.rules, def.entities])) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h;
}

// The run: which deck, how you arrived there, and the last checkpoint on it.
export const saveRun = (def, profile, checkpoint) => write('run', { level: def.id, print: fingerprint(def), profile, checkpoint });
export const forgetRun = () => forget('run');
export function loadRun(levels) {
  const run = read('run'), def = run && levels.find((l) => l.id === run.level);
  if (!def) return null;
  return { def, profile: run.profile || {}, checkpoint: run.print === fingerprint(def) ? run.checkpoint : null };
}
