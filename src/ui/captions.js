import { el, put } from './dom.js';
import { text } from '../story/story.js';
import { crewNamed } from '../story/crew.js';
import { SOUNDS } from './words.js';
import { Inner } from './inner.js';

const HUES = { hand: '#ffb46b', cook: '#ffe2b0', tech: '#d6f0dc', operator: '#cfe3a8', officer: '#a9c1f2', guard: '#e8b0a0', burner: '#ff9a66', suit: '#ffd76a', captain: '#ff8f84' };
const readTime = (s) => 1.4 + s.length * 0.056;
const NEAR = 4; // tiles past the edge of the picture from where talk still reaches it
const STALE = 14; // seconds a thought may wait behind others
const CHAT = 6; // seconds in which the second of two people may answer

// Lines that go on in small letters belong to the sentence before them.
export const sentences = (lines) => lines.reduce((out, l) => { if (out.length && /^\p{Ll}/u.test(l)) out.push(out.pop() + ' ' + l); else out.push(l); return out; }, []);
export const paper = (t) => [t.title ? el('h3', t.title) : null, ...sentences(t.lines).map((l) => el('p', l)), t.speaker ? el('p.owner', t.speaker) : null].filter(Boolean);

// Our words in a borrowed mouth: they come a little late, one by one, and a letter here and there does not sit right.
const askew = (line) => {
  let seed = line.length * 7; const roll = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647; let at = 0.15;
  return line.split(/(\s+)/).map((w) => {
    if (!w.trim()) return w; at += 0.09 + 0.13 * roll(); const wrong = w.length > 2 && roll() < 0.55 ? 1 + Math.floor(roll() * (w.length - 1)) : -1, node = el('span', { 'aria-hidden': 'true', style: { animationDelay: Math.min(1.8, at).toFixed(2) + 's' } });
    if (wrong < 0) node.append(w); else node.append(w.slice(0, wrong), el('i', { style: { transform: `translateY(${(roll() * 0.3 - 0.12).toFixed(2)}em) rotate(${Math.round(roll() * 26 - 13)}deg)`, margin: `0 ${(roll() * 0.16).toFixed(2)}em` } }, w[wrong]), w.slice(wrong + 1));
    return node;
  });
};

// Everything that is said: thoughts in the middle, speech over heads, the ship's loudspeakers on top, papers at the side.
export class Captions {
  constructor(layer, game) {
    this.game = game; this.inner = new Inner(this);
    this.choir = el('div.choir', { 'aria-live': 'polite' }); this.pa = el('div.pa', { 'aria-live': 'polite' }); this.paper = el('div.paper'); this.talk = el('div.talk'); this.noises = el('div.noises');
    layer.append(this.talk, this.pa, this.choir, this.paper, this.noises);
    this.reset();
  }

  reset() {
    this.queue = []; this.now = null; this.paQueue = []; this.paNow = null; this.paperT = 0; this.heard = new Map(); this.bubbles = new Map(); this.chat = null; this.taken = []; this.t = 0; this.look = 0; this.inner.reset();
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
    this.inner.events(sim, events);
  }

  // The sound of a line starts when the line appears. Kinds: `say` the colony, `intercom` the loudspeakers, `bark` somebody
  // in the room, `memory` a paper, `voice` a person heard close by (a thought, a talk) or, with `radio`, down a wire.
  voice(kind, line, mood, more) { this.game.audio.line?.({ kind, text: line, mood, ...more }); }
  spoken(voice, line, who, mood) {
    const diver = this.game.sim.playAs;
    if (voice === 'choir') this.voice('say', line, mood);
    else if (voice === 'intercom' || !who) this.voice(voice === 'memory' ? 'memory' : 'intercom', line, mood);
    else this.voice('voice', line, mood, { who, radio: !!diver && crewNamed(who)?.id !== diver });
  }

  say(key, sim, e) {
    const t = this.words(key, sim, e);
    if (!t) return;
    if (t.voice === 'memory' || e.memory) { this.showPaper(key, t); return; }
    if (t.voice === 'intercom') { this.paQueue.push(...t.lines.map((line) => ({ who: t.speaker || 'Intercom', line }))); return; }
    // A long backlog of thoughts is worse than a missed one.
    if (this.queue.length > 5) this.queue.splice(0, this.queue.length - 5);
    t.raw.forEach((l) => { const o = typeof l === 'string' ? { text: l } : l; if (o?.text) this.queue.push({ line: o.text, who: o.speaker ?? t.speaker, voice: o.voice || t.voice || 'choir', mood: t.mood, key, at: this.t }); });
  }

  bark(sim, e) {
    const h = sim.byId(e.id);
    if (!h) return;
    // Two people talking: the first line, then the other one's answer to it.
    let key = e.key;
    if (key === 'crew.chat') { const c = this.chat, answer = c && c.id !== e.id && sim.t - c.t < CHAT; this.chat = answer ? null : { id: e.id, t: sim.t }; key += answer ? '.b' : '.a'; }
    const line = e.text || this.words(key, sim, { id: e.id, name: h.name, kind: h.kind, friend: e.friend, seed: e.seed })?.lines.join(' ');
    if (!line || !this.near(h, NEAR)) return; // too far away to be heard
    this.bubbles.get(e.id)?.node.remove();
    const loud = (h.fear || 0) > 0.8 || /!/.test(line), node = el('p.bubble' + (loud && !h.host ? '.loud' : ''), { style: { color: HUES[h.kind] || HUES.hand } }, h.host ? askew(line) : line);
    if (h.host) { node.classList.add('ours'); node.setAttribute('aria-label', line); }
    this.voice('bark', line, e.mood, { id: e.id });
    this.talk.append(node); this.bubbles.set(e.id, { node, t: readTime(line) + (h.host ? 0.8 : 0), h, w: 0, x: null, y: null }); this.look = 0;
    if (this.bubbles.size > 3) { const [id, b] = this.bubbles.entries().next().value; b.node.remove(); this.bubbles.delete(id); }
  }
  near(h, tiles) {
    const v = this.view;
    return !v || (Math.abs(h.x - v.x) < v.w / v.scale / 2 + tiles && Math.abs(h.y - 1 - v.y) < v.h / v.scale / 2 + tiles);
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
    this.voice('memory', t.lines.join(' '), t.mood); this.paperT = 3 + readTime(t.lines.join(' ')); this.paper.scrollTop = 0;
    if (!this.game.progress.keepsakes.includes(key)) this.game.progress.keepsakes.push(key);
  }

  frame(sim, view, dt, playing) {
    this.view = view; if (playing) this.t += dt; this.inner.frame(sim, dt, playing);
    for (const [k, v] of this.heard) this.heard.set(k, v - dt);
    this.stepChoir(dt, playing); this.stepPa(dt, playing);
    put(this.paper, 'show', playing && (this.paperT -= playing ? dt : 0) > 0);
    if (this.paperT > 0 && playing) this.stepAside(sim, view);
    this.stepBubbles(sim, view, dt, playing);
  }

  stepChoir(dt, playing) {
    if (!playing) { put(this.choir, 'show', false); return; }
    if (this.now) put(this.choir, 'show', true);
    if (this.now && (this.now.t -= dt) <= 0) { this.now = null; put(this.choir, 'show', false); this.gap = 0.35; }
    if (this.now || (this.gap = (this.gap || 0) - dt) > 0 || !this.queue.length) return;
    // What was thought long ago about another place is not worth saying any more.
    while (this.t - this.queue[0].at > STALE && this.queue.some((q) => q.key !== this.queue[0].key)) { const old = this.queue[0].key; this.queue = this.queue.filter((q) => q.key !== old); }
    const n = this.now = this.queue.shift(); n.t = readTime(n.line) + 0.5; this.spoken(n.voice, n.line, n.who, n.mood);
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
    if (this.paNow || (this.paGap = (this.paGap || 0) - dt) > 0 || !this.paQueue.length || this.game.ui.gift.on) return;
    const n = this.paNow = this.paQueue.shift(); n.t = readTime(n.line) + 1; n.shown = 0; this.voice('intercom', n.line);
    this.pa.replaceChildren(el('b', n.who), el('span'));
    put(this.pa, 'show', true);
  }

  // A paper must not hide the body, or whoever it is wearing.
  stepAside(sim, view) {
    const o = sim.control.mode === 'body' ? sim.creature : sim.byId(sim.control.id) || sim.creature, p = view.toScreen(o.x, o.y), r = this.paperAt = this.look <= 0 || !this.paperAt ? this.paper.getBoundingClientRect() : this.paperAt, m = view.scale;
    put(this.paper, '.aside', p.x > r.left - m && p.x < r.right + m && p.y > r.top - m && p.y < r.bottom + 2 * m);
  }

  // Everything else on the screen that speech has to keep clear of.
  obstacles() {
    const box = (n) => { const r = n.getBoundingClientRect(); return { x0: r.left - 6, y0: r.top - 4, x1: r.right + 6, y1: r.bottom + 4 }; };
    return [...this.game.ui.play.querySelectorAll('.pa.show, .choir.show p, .lesson.show, .host.show, .paper.show:not(.aside), .minds.show, .objective.show, .topkeys.show, .arc.show .tb.show, .gift.show')].map(box).filter((r) => r.x1 - r.x0 > 14);
  }

  // Speech follows the speaker, stays on screen, and moves out of the way of other words.
  stepBubbles(sim, view, dt, playing) {
    put(this.talk, 'display', playing ? 'block' : 'none');
    this.look -= dt;
    if (!this.bubbles.size) return;
    if (this.look <= 0) { this.look = 0.12; this.taken = this.obstacles(); }
    const placed = [...this.taken], { safe } = this.game.ui, pad = 8;
    if (sim.control.mode === 'body') { const p = view.toScreen(sim.creature.x, sim.creature.y), r = view.scale * 0.7; placed.push({ x0: p.x - r, y0: p.y - r, x1: p.x + r, y1: p.y + r }); }
    for (const [id, b] of this.bubbles) {
      const h = b.h, gone = h.gone || !h.alive || !this.near(h, NEAR + 1);
      if (gone && b.t > 0.4) b.t = 0.4;
      if ((b.t -= dt) <= 0) { b.node.remove(); this.bubbles.delete(id); continue; }
      if (!b.w) { b.w = b.node.offsetWidth; b.h2 = b.node.offsetHeight; }
      const p = view.toScreen(h.x, h.y - h.h - 0.25), out = p.x < 0 || p.x > view.w || p.y < 0 || p.y > view.h + h.h * view.scale;
      const keep = () => { x = Math.min(view.w - b.w / 2 - pad - safe.right, Math.max(b.w / 2 + pad + safe.left, x)); y = Math.min(view.h - pad - safe.bottom, Math.max(b.h2 + pad + safe.top, y)); };
      let x = p.x, y = p.y; keep();
      for (let turn = 0; turn < 4; turn++) {
        const q = placed.find((r) => x + b.w / 2 > r.x0 && x - b.w / 2 < r.x1 && y > r.y0 && y - b.h2 < r.y1);
        if (!q) break;
        // The shortest way out that stays on the screen; up is best, because that is where speech goes.
        const ways = [[0, q.y0 - y - 1, 1], [0, q.y1 - (y - b.h2) + 1, 1.3], [q.x0 - (x + b.w / 2) - 1, 0, 1.2], [q.x1 - (x - b.w / 2) + 1, 0, 1.2]].filter(([dx, dy]) => x + dx - b.w / 2 >= pad && x + dx + b.w / 2 <= view.w - pad && y + dy - b.h2 >= pad && y + dy <= view.h - pad);
        if (!ways.length) break;
        const [dx, dy] = ways.reduce((a, c) => (Math.hypot(c[0], c[1]) * c[2] < Math.hypot(a[0], a[1]) * a[2] ? c : a));
        x += dx; y += dy;
      }
      placed.push({ x0: x - b.w / 2 - 3, y0: y - b.h2 - 2, x1: x + b.w / 2 + 3, y1: y + 2 });
      const k = b.x === null ? 1 : 1 - Math.exp(-14 * dt); // glide, so that stepping aside does not flicker
      b.x = b.x === null ? x : b.x + (x - b.x) * k; b.y = b.y === null ? y : b.y + (y - b.y) * k;
      put(b.node, 'transform', `translate(${Math.round(b.x)}px,${Math.round(b.y)}px) translate(-50%,-100%)`);
      put(b.node, 'opacity', (Math.min(1, b.t / 0.4) * (out ? 0.7 : 1)).toFixed(2));
    }
  }
}
