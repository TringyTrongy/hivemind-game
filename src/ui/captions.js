import { el, put } from './dom.js';
import { text } from '../story/story.js';
import { SOUNDS } from './words.js';

const HUES = { hand: '#ffb46b', cook: '#ffe2b0', tech: '#d6f0dc', operator: '#cfe3a8', officer: '#a9c1f2', guard: '#e8b0a0', burner: '#ff9a66', suit: '#ffd76a', captain: '#ff8f84' };
const readTime = (s) => 1.4 + s.length * 0.056;

export const paper = (t) => [t.title ? el('h3', t.title) : null, ...t.lines.map((l) => el('p', l)), t.speaker ? el('p.owner', t.speaker) : null].filter(Boolean);

// Everything that is said: thoughts in the middle, speech over heads, the ship's loudspeakers on top, papers at the side.
export class Captions {
  constructor(layer, game) {
    this.game = game;
    this.choir = el('div.choir', { 'aria-live': 'polite' }); this.pa = el('div.pa', { 'aria-live': 'polite' }); this.paper = el('div.paper'); this.talk = el('div.talk'); this.noises = el('div.noises');
    layer.append(this.talk, this.pa, this.choir, this.paper, this.noises);
    this.reset();
  }

  reset() {
    this.queue = []; this.now = null; this.paQueue = []; this.paNow = null; this.paperT = 0; this.heard = new Map(); this.bubbles = new Map();
    this.talk.replaceChildren(); this.noises.replaceChildren();
    for (const n of [this.choir, this.pa, this.paper]) put(n, 'show', false);
  }

  // The words for a key, or null when the writer has none (then nothing is shown).
  words(key, sim, more) {
    if (!key) return null;
    let t = null;
    try { t = text(key, { ...sim.stats, deck: sim.level.deck, held: sim.hosts().map((h) => h.name || h.kind), alive: sim.humans.filter((h) => h.alive && !h.gone).length, ...more }); } catch (e) { console.warn('story', key, e.message); }
    const lines = (t?.lines || []).map((l) => (typeof l === 'string' ? l : l?.text)).filter((l) => l && l !== key);
    return lines.length ? { ...t, lines, raw: t.lines } : null;
  }

  events(sim, events) {
    for (const e of events) {
      if (e.type === 'say') this.say(e.key, sim, e);
      else if (e.type === 'thread_in' && e.id) this.say('mind.' + e.id, sim, e);
      else if (e.type === 'intercom') { const t = this.words(e.key, sim, e); if (t) this.paQueue.push(...t.lines.map((line) => ({ who: t.speaker || 'Intercom', line }))); }
      else if (e.type === 'bark') this.bark(sim, e);
      if (this.game.settings.soundCaptions && SOUNDS[e.type]) this.noise(e.type);
    }
  }

  // The sound of a line starts when the line appears.
  voice(kind, line, mood, id) { this.game.audio.line?.({ kind, text: line, mood, id }); }

  say(key, sim, e) {
    const t = this.words(key, sim, e);
    if (!t) return;
    if (t.voice === 'memory' || e.memory) { this.showPaper(key, t); return; }
    if (t.voice === 'intercom') { this.paQueue.push(...t.lines.map((line) => ({ who: t.speaker || 'Intercom', line }))); return; }
    // A long backlog of thoughts is worse than a missed one.
    if (this.queue.length > 5) this.queue.splice(0, this.queue.length - 5);
    t.raw.forEach((l) => { const o = typeof l === 'string' ? { text: l } : l; if (o?.text) this.queue.push({ line: o.text, who: o.speaker ?? t.speaker, voice: o.voice || t.voice || 'choir', mood: t.mood }); });
  }

  bark(sim, e) {
    const h = sim.byId(e.id), line = e.text || this.words(e.key, sim, { id: e.id, name: h?.name, kind: h?.kind, friend: e.friend, seed: e.seed })?.lines.join(' ');
    if (!h || !line) return;
    this.bubbles.get(e.id)?.node.remove();
    const loud = (h.fear || 0) > 0.8 || /!/.test(line), node = el('p.bubble' + (loud ? '.loud' : ''), { style: { color: HUES[h.kind] || HUES.hand } }, line);
    if (h.host) node.classList.add('ours');
    this.voice('bark', line, e.mood, e.id);
    this.talk.append(node); this.bubbles.set(e.id, { node, t: readTime(line), h, w: 0 });
    if (this.bubbles.size > 4) { const [id, b] = this.bubbles.entries().next().value; b.node.remove(); this.bubbles.delete(id); }
  }

  noise(type) {
    if (this.heard.get(type) > 0) return;
    this.heard.set(type, 2.5);
    const n = el('p', SOUNDS[type]); this.noises.append(n);
    if (this.noises.children.length > 3) this.noises.firstChild.remove();
    setTimeout(() => n.remove(), 2600);
  }

  showPaper(key, t) {
    this.paper.replaceChildren(...paper(t));
    this.voice('memory', t.lines.join(' '), t.mood); this.paperT = 5 + readTime(t.lines.join(' ')) * 1.2; this.paper.scrollTop = 0;
    if (!this.game.progress.keepsakes.includes(key)) this.game.progress.keepsakes.push(key);
  }

  frame(sim, view, dt, playing) {
    for (const [k, v] of this.heard) this.heard.set(k, v - dt);
    this.stepChoir(dt, playing); this.stepPa(dt, playing);
    put(this.paper, 'show', playing && (this.paperT -= playing ? dt : 0) > 0);
    this.stepBubbles(sim, view, dt, playing);
  }

  stepChoir(dt, playing) {
    if (!playing) { put(this.choir, 'show', false); return; }
    if (this.now) put(this.choir, 'show', true);
    if (this.now && (this.now.t -= dt) <= 0) { this.now = null; put(this.choir, 'show', false); this.gap = 0.35; }
    if (this.now || (this.gap = (this.gap || 0) - dt) > 0 || !this.queue.length) return;
    const n = this.now = this.queue.shift(); n.t = readTime(n.line) + 0.5; this.voice(n.voice === 'choir' ? 'say' : 'intercom', n.line, n.mood);
    this.choir.className = 'choir ' + (n.voice === 'choir' ? 'ours' : 'theirs') + (n.mood ? ' m-' + n.mood : ''); this.choir._put = {};
    // Our words arrive one by one, as if found.
    let i = 0;
    const words = n.line.split(/(\s+)/).map((w) => (w.trim() ? el('span', { style: { animationDelay: Math.min(1.4, i++ * 0.075) + 's' } }, w) : w));
    this.choir.replaceChildren(...(n.who ? [el('b', n.who)] : []), el('p', words));
    put(this.choir, 'show', true);
  }

  stepPa(dt, playing) {
    put(this.pa, 'show', playing && !!this.paNow);
    if (!playing) return;
    if (this.paNow && (this.paNow.t -= dt) <= 0) { this.paNow = null; put(this.pa, 'show', false); this.paGap = 0.3; }
    if (this.paNow) { this.paNow.shown = Math.min(this.paNow.line.length, this.paNow.shown + dt * 46); put(this.pa.lastChild, 'text', this.paNow.line.slice(0, Math.ceil(this.paNow.shown))); }
    if (this.paNow || (this.paGap = (this.paGap || 0) - dt) > 0 || !this.paQueue.length) return;
    const n = this.paNow = this.paQueue.shift(); n.t = readTime(n.line) + 1; n.shown = 0; this.voice('intercom', n.line);
    this.pa.replaceChildren(el('b', n.who), el('span'));
    put(this.pa, 'show', true);
  }

  // Speech follows the speaker, stays on screen, and moves up when two people talk at once.
  stepBubbles(sim, view, dt, playing) {
    put(this.talk, 'display', playing ? 'block' : 'none');
    const placed = [], safe = this.game.ui.safe, pad = 8;
    for (const [id, b] of this.bubbles) {
      const h = b.h;
      if ((b.t -= dt) <= 0 || h.gone || (!h.alive && b.t > 0.4 && !(b.t = 0.4))) { b.node.remove(); this.bubbles.delete(id); continue; }
      if (!b.w) { b.w = b.node.offsetWidth; b.h2 = b.node.offsetHeight; }
      const p = view.toScreen(h.x, h.y - h.h - 0.25), out = p.x < -60 || p.x > view.w + 60 || p.y < -40 || p.y > view.h + 80;
      let x = Math.min(view.w - b.w / 2 - pad - safe.right, Math.max(b.w / 2 + pad + safe.left, p.x)), y = Math.min(view.h - 120, Math.max(b.h2 + 44 + safe.top, p.y));
      for (const q of placed) if (Math.abs(q.x - x) < (q.w + b.w) / 2 + 4 && Math.abs(q.y - y) < q.h) y = q.y - q.h - 2;
      placed.push({ x, y, w: b.w, h: b.h2 });
      put(b.node, 'transform', `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`);
      put(b.node, 'opacity', out ? 0.45 : b.t < 0.4 ? (b.t / 0.4).toFixed(2) : 1);
    }
  }
}
