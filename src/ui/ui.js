import { el, put } from './dom.js';
import { stencil } from './stencil.js';
import { SCREENS } from './screens.js';
import { Hud } from './hud.js';
import { Captions } from './captions.js';
import { Teach } from './teach.js';
import { Gift } from './gift.js';
import { Touch } from './touch.js';
import { Scene } from './scene.js';
import { ICONS } from './glyphs.js';
import { moveFocus, firstFocus } from './menu.js';
import { labels } from '../story/story.js';
import { makeView } from '../camera.js';

const THUMPS = { slam: [0.6, 50], eat: [0.7, 90], hurt: [0.8, 60], light_lose: [1, 120], door_break: [0.8, 80], explode: [1, 160], thread_in: [0.5, 70], feast: [1, 220], knock: [0.35, 25], surge: [0.4, 40], death: [1, 260] };
const BLOCKS_MAP = new Set(['title', 'complete', 'ending', 'sure']);

// Everything drawn over the picture. Screens stack: Options over Pause over the game.
export class UI {
  constructor(root, game) {
    this.root = root; this.game = game; this.stack = []; this.screen = null; this.capture = null; this.t = 0; this.em = 16; this.safe = { top: 0, left: 0, right: 0, bottom: 0 };
    game.ui = this;
    this.play = el('div.play'); this.screens = el('div.screens'); this.black = el('div.veil', el('p')); this.card = el('div.deckcard'); this.probe = el('div.probe');
    root.replaceChildren(this.probe, this.play, this.card, this.screens, this.black);
    this.hud = new Hud(this.play, game); this.captions = new Captions(this.play, game); this.teach = new Teach(this.play, game); this.gift = new Gift(this.play, game);
    this.thumbs = el('div.thumbs'); this.play.append(this.thumbs); this.touch = new Touch(game.canvas, this.thumbs, game.input);
    this.top = el('div.topkeys', el('button', { type: 'button', tabindex: '-1', 'aria-label': 'Map', html: ICONS.map, onclick: () => this.act('map') }), el('button', { type: 'button', tabindex: '-1', 'aria-label': 'Pause', html: ICONS.pause, onclick: () => this.act('pause') }));
    this.play.append(this.top);
    this.scene = new Scene(this.root, this);
    this.listen(); this.measure(); addEventListener('resize', () => this.measure());
  }

  listen() {
    const { input } = this.game;
    input.onAction = (a) => this.act(a); input.onNav = (n) => this.nav(n); input.onAny = () => this.game.wake();
    addEventListener('keydown', (e) => this.key(e));
    // Looking away stops the ship. A window can lose the focus for a blink (full screen does that), so that case waits a moment.
    const away = () => { if (!this.game.manual && !this.screen && this.game.mode === 'play' && !this.blocking()) this.open('pause'); };
    addEventListener('visibilitychange', () => { if (document.hidden) { this.game.audio.suspend?.(); away(); } else this.game.audio.resume?.(); });
    addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus()) away(); }, 300));
    this.screens.addEventListener('pointerdown', (e) => { input.setDevice(e.pointerType === 'touch' ? 'touch' : 'mouse'); input.onAny(); });
    // The pointer moves the focus, so that there is only ever one lit line.
    this.screens.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('button'); if (b && b !== document.activeElement && !this.capture) b.focus({ preventScroll: true }); });
    this.screens.addEventListener('focusin', () => this.tide());
    this.screens.addEventListener('scroll', () => this.tide(), true);
  }

  // Safe areas and the size of text follow the window and the text setting.
  measure() {
    const s = getComputedStyle(this.probe), px = (v) => parseFloat(v) || 0, w = innerWidth, h = innerHeight;
    this.safe = { top: px(s.paddingTop), right: px(s.paddingRight), bottom: px(s.paddingBottom), left: px(s.paddingLeft) };
    this.em = Math.max(15, Math.min(24, Math.min(w * 0.6, h) * 0.0225)) * this.game.settings.text;
    this.root.style.fontSize = this.em + 'px';
    this.root.style.setProperty('--thumb', Math.max(0.86, Math.min(1.25, Math.min(w, h) / 420)).toFixed(3));
    this.root.classList.toggle('tall', h > w); this.root.classList.toggle('low', h < 480);
    this.tide();
  }

  // ---- screens ----
  open(name, data) {
    const node = SCREENS[name](this, data);
    if (this.screen) this.stack.push(this.screen);
    this.show(node, name);
  }
  openOnly(name, data) { this.stack.length = 0; this.screen = null; this.show(SCREENS[name](this, data), name); }
  show(node, name = node.dataset.name) {
    node.dataset.name = name; node.at = null; this.screen = node; this.capture = null;
    this.screens.replaceChildren(node); this.sync(); firstFocus(node); this.tide();
  }
  back() {
    const prev = this.stack.pop();
    if (prev) { const name = prev.dataset.name; if (name === 'title' || name === 'pause') { this.screen = null; this.show(SCREENS[name](this), name); } else this.show(prev); } else if (this.screen?.dataset.name !== 'title') this.closeAll();
  }
  closeAll() { this.stack.length = 0; this.screen = null; this.capture = null; this.screens.replaceChildren(); document.activeElement?.blur?.(); this.sync(); }
  blocking() { return !!this.screen || this.scene.on || this.game.flow?.busy; }
  sync() {
    const busy = this.blocking(), title = this.game.mode === 'title';
    this.game.input.setEnabled(!busy && !title); this.game.paused = !title && (!!this.screen || this.scene.on);
    this.root.classList.toggle('menu', !!this.screen);
    this.game.audio.setVolume('sfx', this.game.settings.volume.sfx * (this.game.paused ? 0.3 : 1)); // the ship is further away while you read
  }
  // The water line sits under the chosen words, and everything below it is ours.
  tide() {
    const s = this.screen, b = document.activeElement;
    if (!s || !s.contains(b) || b === s) return;
    const r = b.getBoundingClientRect(); s.style.setProperty('--tide', Math.round(r.bottom - s.getBoundingClientRect().top + 2) + 'px');
  }

  act(a) {
    if (this.scene.on || this.game.mode !== 'play' || this.game.flow?.busy) return;
    const at = this.screen?.dataset.name;
    if (a === 'pause') { if (this.screen) this.closeAll(); else this.open('pause'); }
    if (a === 'map') { if (at === 'map') this.back(); else if (!at) { this.teach.done('map'); this.open('map'); } }
  }

  key(e) {
    if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code === 'Escape' ? null : e.code); return; }
    if (e.defaultPrevented) return;
    if (this.scene.on) { if (!e.repeat) this.scene.press(e.code === 'Escape'); e.preventDefault(); return; }
    if (!this.screen) return;
    const dir = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }[e.code];
    if (dir) { e.preventDefault(); this.nav(dir); }
    else if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); if (!e.repeat) this.nav('back'); }
    else if ((e.code === 'KeyM' || e.code === 'Tab') && this.screen.dataset.name === 'map') { e.preventDefault(); this.back(); }
  }

  nav(n) {
    if (this.scene.on) { if (n === 'ok') this.scene.press(false); if (n === 'back' || n === 'start') this.scene.press(true); return; }
    const s = this.screen, name = s?.dataset.name;
    if (!s) return;
    if (this.capture && n === 'back') { const f = this.capture; this.capture = null; f(null); return; }
    if (n === 'ok') { if (s.contains(document.activeElement)) document.activeElement.click(); else firstFocus(s); }
    else if (n === 'back') { if (!['title', 'complete', 'ending'].includes(name)) this.back(); }
    else if (n === 'start') { if (this.game.mode === 'play' && !BLOCKS_MAP.has(name)) this.closeAll(); }
    else if (n === 'prev' || n === 'next') s.turn?.(n === 'next' ? 1 : -1);
    else moveFocus(s, n);
  }

  fullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }

  // ---- cards ----
  veil(on, words = '') { put(this.black.firstChild, 'text', words); put(this.black, 'show', on); }
  deckCard(def, t = {}) {
    const deck = def.id === 'dive' ? 'Two days ago' : def.deck > 0 ? `Deck ${def.deck}` : '';
    this.card.replaceChildren(el('p.no', [deck, t.time].filter(Boolean).join(', ')), el('h2', { html: stencil(def.name) }), t.epigraph ? el('p.line', t.epigraph) : '', t.source ? el('p.line.source', t.source) : '');
    this.card.classList.remove('show'); void this.card.offsetWidth; this.card.classList.add('show'); this.cardT = 4.6;
  }
  scenes(sim, e) {
    if (e.key === 'credits') { this.credits = true; return; }
    const t = this.captions.words(e.key, sim);
    if (/^title/.test(e.key)) { this.deckCard(sim.level, t || {}); return; }
    if (t && !this.game.manual) this.scene.play(e.key, t); // tools that step the time cannot press a key
  }

  reset() { this.hud.reset(); this.captions.reset(); this.teach.reset(); this.gift.reset(); this.scene.stop(); this.touch.reset(); this.card.classList.remove('show'); this.veil(false); }

  frame(sim, events, dt) {
    const { game } = this, view = makeView(sim, game.canvas.clientWidth, game.canvas.clientHeight), live = game.mode === 'play', playing = live && !this.screen && !this.scene.on;
    this.t += dt; if (!this.game.paused) this.cardT = Math.max(0, (this.cardT || 0) - dt);
    put(this.play, '.on', live && !this.scene.on); put(this.top, 'show', playing && game.input.device === 'touch');
    if (live && events.length) {
      this.captions.events(sim, events); this.hud.events(sim, events); this.gift.events(events);
      for (const e of events) {
        if (THUMPS[e.type]) game.input.buzz(...THUMPS[e.type]);
        if (e.type === 'death') this.veil(true, labels('death') || '');
        else if (e.type === 'respawn') { this.veil(false); this.captions.reset(); this.hud.reset(); }
        else if (e.type === 'scene') this.scenes(sim, e);
        else if (e.type === 'objective') put(this.hud.objective, 'text', this.captions.words(e.key, sim)?.lines[0] || '');
      }
    }
    if (live && !this.hud.objective.textContent && sim.objective) put(this.hud.objective, 'text', this.captions.words(sim.objective, sim)?.lines[0] || ' ');
    this.play.classList.toggle('diver', !!sim.playAs);
    this.hud.frame(sim, view, dt, playing); this.gift.frame(dt, playing, !!this.captions.paNow || this.cardT > 0); this.captions.frame(sim, view, dt, playing); this.teach.frame(sim, events, dt, playing && !this.gift.on);
    this.touch.frame(sim, playing); this.scene.frame(dt);
    this.screen?.tick?.(this.t);
  }
}
