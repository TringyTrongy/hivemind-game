import { el, put } from './dom.js';

const SPEED = 34; // letters a second

// A few lines on black, typed slowly. Any key finishes the line, then goes on; Escape skips the lot.
export class Scene {
  constructor(root, ui) {
    this.ui = ui; this.on = false; this.lines = []; this.body = el('div.lines'); this.hint = el('p.more', 'go on');
    this.node = el('div.scene', { role: 'dialog', 'aria-live': 'polite' }, this.body, this.hint, el('button.skip', { type: 'button', tabindex: '-1', onclick: (e) => { e.stopPropagation(); this.press(true); } }, 'skip'));
    this.node.addEventListener('pointerdown', (e) => { if (!e.target.closest('.skip')) this.press(false); });
    root.append(this.node);
  }

  play(key, t) {
    this.lines = this.lines.concat(t.raw.map((l) => (typeof l === 'string' ? { text: l } : l)).filter((l) => l?.text).map((l) => ({ text: l.text, who: l.speaker ?? t.speaker, voice: l.voice || t.voice, ours: (l.voice || t.voice) === 'choir' })));
    if (this.on) return;
    this.on = true; this.node.classList.toggle('end', key.startsWith('end')); this.body.replaceChildren(); put(this.node, 'show', true);
    this.ui.sync(); this.next();
  }
  stop() { this.on = false; this.lines = []; this.now = null; put(this.node, 'show', false); }
  finish() { this.stop(); this.ui.sync(); }

  next() {
    if (this.now) put(this.now.p, 'text', this.now.text); // pressed twice in one frame
    const l = this.lines.shift();
    if (!l) { this.finish(); return; }
    const p = el('span'), row = el('div.' + (l.ours ? 'ours' : 'theirs'), ...(l.who ? [el('b', l.who)] : []), p);
    this.body.append(row); while (this.body.children.length > 4) this.body.firstChild.remove();
    this.ui.captions.spoken(l.voice, l.text, l.who);
    this.now = { text: l.text, p, n: 0, rest: 2.2 + l.text.length * 0.075 };
  }

  press(skip) {
    if (!this.on) return;
    if (skip) { this.finish(); return; }
    if (this.now && this.now.n < this.now.text.length) this.now.n = this.now.text.length; else this.next();
  }

  frame(dt) {
    const n = this.now;
    if (!this.on || !n) return;
    n.n = Math.min(n.text.length, n.n + dt * SPEED); put(n.p, 'text', n.text.slice(0, Math.ceil(n.n)));
    const full = n.n >= n.text.length; put(this.hint, 'show', full);
    if (full && (n.rest -= dt) <= 0) this.next();
  }
}
