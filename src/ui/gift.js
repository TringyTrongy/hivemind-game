import { el, put } from './dom.js';
import { stencil } from './stencil.js';
import { glyph } from './glyphs.js';
import { GIFTS } from './words.js';
import { labels } from '../story/story.js';

const STAY = 6;
const USED = { thread: 'thread_in', surge: 'surge', dim: 'dim_on' }; // somebody who has found it needs no card

// A new power: its name, what it does and its button, over the picture while the game goes on.
export class Gift {
  constructor(layer, game) { this.game = game; this.node = el('div.gift', { role: 'status' }); layer.append(this.node); this.reset(); }
  reset() { this.t = 0; this.next = null; put(this.node, 'show', false); }
  get on() { return this.t > 0 || !!this.next; }

  events(events) {
    for (const e of events) {
      if (e.type === 'give' && labels(`ability.${e.what}.name`)) this.next = this.what = e.what;
      else if (e.type === USED[this.what] && this.t > 0) this.t = Math.min(this.t, 0.6);
    }
  }

  // It waits until nobody is talking over it.
  frame(dt, playing, busy) {
    if (playing && this.next && !busy) { this.fill(this.next); this.next = null; this.t = STAY; }
    if (playing) this.t = Math.max(0, this.t - dt);
    put(this.node, 'show', playing && this.t > 0);
  }
  fill(what) {
    const act = GIFTS[what];
    this.node.replaceChildren(el('p.how', labels('ability.learned') || ''), el('h3', { html: stencil(labels(`ability.${what}.name`)) }), el('p.what', labels(`ability.${what}.desc`) || ''), act ? el('i', { html: glyph(this.game.input, act) }) : '');
  }
}
