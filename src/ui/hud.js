import { CREATURE as C } from '../config.js';
import { pickTarget } from '../sim/reach.js';
import { useTarget } from '../sim/threads.js';
import { labels } from '../story/story.js';
import { el, put } from './dom.js';
import { glyph } from './glyphs.js';
import { KINDS, THINGS, DOORS, CARDS } from './words.js';
import { drivenHost, reachOf } from './aim.js';
import { crewNamed } from '../story/crew.js';

const TAU = Math.PI * 2, COLD = '143,233,255', WARM = '240,160,75', IVORY = '222,212,182';

// Marks drawn over the picture: the lights you have, what your reach would take, where the hum leads.
export class Hud {
  constructor(layer, game) {
    this.game = game; this.canvas = el('canvas.marks'); this.g = this.canvas.getContext('2d');
    this.tag = el('div.tag'); this.objective = el('p.objective'); this.saved = el('p.saved', (labels('toast.saved') || 'remembered').toLowerCase()); this.nope = el('p.nope'); this.no = null;
    this.host = el('div.host'); this.minds = el('ol.minds'); this.edge = el('div.edge'); this.tick = 0;
    layer.append(this.canvas, this.edge, this.tag, this.nope, el('div.corner', this.objective), this.saved, this.host, this.minds);
    this.reset();
  }

  reset() { this.pop = 0; this.full = 0; this.trail = null; this.hurt = 0; this.savedT = 0; this.objT = 0; this.want = null; this.lights = 0; this.energyT = 0; this.warm = 0; put(this.tag, 'show', false); put(this.objective, 'text', ''); }

  resize(w, h) { this.dpr = Math.min(2, devicePixelRatio || 1); this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr); this.w = w; this.h = h; }

  events(sim, events) {
    for (const e of events) {
      if (e.type === 'light_gain' || e.type === 'light_lose') this.pop = e.type === 'light_gain' ? 1 : -1;
      else if (e.type === 'eat' && sim.creature.mass >= C.maxMass) this.full = 1; // no room for one more, but it was felt
      else if (e.type === 'hum') this.hum(sim);
      else if (e.type === 'hurt') this.hurt = Math.min(1, this.hurt + 0.35 + e.amount * 0.4);
      else if (e.type === 'checkpoint') this.savedT = 2.6;
      else if (e.type === 'objective') this.objT = 9;
      else if (e.type === 'thread_fail' || (e.type === 'use' && !e.ok) || (e.type === 'smash' && e.kind === 'strain')) this.refuse(e);
      else if (e.type === 'body_attacked') this.hurt = 1;
    }
  }

  frame(sim, view, dt, playing) {
    const g = this.g;
    if (view.w !== this.w || view.h !== this.h) this.resize(view.w, view.h);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h);
    this.tick++; const quiet = !this.game.ui.captions.paNow; if (quiet) this.savedT -= dt; this.objT -= dt; this.pop *= Math.exp(-3 * dt); this.full *= Math.exp(-2.5 * dt); if (sim.creature.feast > 0) this.full = Math.max(this.full, Math.min(1, sim.creature.feast) * (0.6 + 0.4 * Math.sin(sim.t * 11))); this.hurt = Math.max(0, this.hurt - dt * 1.6);
    this.warm += ((sim.creature.seen > 0.3 ? 1 : 0) - this.warm) * Math.min(1, dt * 6);
    put(this.saved, 'show', playing && quiet && this.savedT > 0 && !sim.playAs);
    this.edges(sim, view, playing);
    if (sim.playAs || !playing) { put(this.tag, 'show', false); put(this.host, 'show', false); put(this.minds, 'show', false); put(this.objective, 'show', playing && this.objT > 0); put(this.nope, 'show', false); return; } // the diver has a job and no lights
    put(this.objective, 'show', this.game.input.device !== 'touch' || sim.control.mode === 'body'); put(this.objective, '.faint', this.objT < 0);
    const body = sim.control.mode === 'body';
    if (this.game.settings.contrast) this.outlines(sim, view);
    this.wayHome(sim, view, dt); this.showNo(view, dt);
    this.drawLights(sim, dt);
    if (sim.creature.alive) { this.energy(sim, view, dt); this.threadArc(sim, view); if (body) this.reticle(sim, view); else { put(this.tag, 'show', false); if (this.game.input.device !== 'mouse') this.cross(view.toScreen(...this.aimPoint(view)), 0.7); } }
    if (!body) this.bodyPointer(sim, view);
    if (this.tick % 6 === 0) { this.hostCard(sim); this.mindStrip(sim); }
  }

  aimPoint(view) { const i = this.game.lastInput; return i ? [i.ax, i.ay] : [view.x, view.y]; }

  // Why something did not work, for a moment, where it did not work.
  refuse(e) {
    const why = { none: 'nobody', full: 'full', small: 'tooSmall', far: 'tooFar', blocked: 'tooFar', clearance: 'noCard', dead: 'locked', hands: 'body' }[e.why], words = e.why === 'dead' ? 'no power' : e.why === 'hands' ? 'needs a person' : labels('hud.' + (e.type === 'smash' ? 'tooHeavy' : why || 'locked'));
    if (words) { this.no = { t: 1.3, x: e.x, y: e.y }; put(this.nope, 'text', words.toLowerCase()); }
  }
  showNo(view, dt) {
    const n = this.no;
    if (n && (n.t -= dt) > 0) { const p = view.toScreen(n.x, n.y); put(this.nope, 'transform', `translate(${Math.round(p.x)}px,${Math.round(p.y - 26 - (1.3 - n.t) * 14)}px) translate(-50%,-100%)`); }
    put(this.nope, 'show', !!n && n.t > 0.25);
  }

  // One dot per light. Hollow ones are inside other people. The gaps are the sizes that matter: 4 for pipes, 6 for hatches.
  drawLights(sim, dt) {
    const g = this.g, cr = sim.creature, n = cr.mass, all = n + cr.spent, em = this.game.ui.em, step = em * 0.95, y = this.game.ui.safe.top + em * 1.6;
    let x = this.game.ui.safe.left + em * 1.7;
    const tint = this.warm > 0.5 ? WARM : COLD;
    for (let i = 0; i < all; i++) {
      if (i === C.narrowMass || i === C.heavyMass - 1) { g.fillStyle = `rgba(${COLD},.3)`; g.fillRect(x - step * 0.5 + 0.1 * em, y - em * 0.32, 1, em * 0.64); x += step * 0.3; }
      const full = i < n, last = i === n - 1, beat = 0.86 + 0.14 * Math.sin(sim.t * 2.1 + i * 1.3), r = em * (0.25 + (last ? Math.max(0, this.pop) * 0.22 : 0) + this.full * 0.16);
      if (full) {
        const glow = g.createRadialGradient(x, y, 0, x, y, r * 3.4);
        glow.addColorStop(0, `rgba(${tint},${0.5 * beat})`); glow.addColorStop(1, `rgba(${tint},0)`);
        g.fillStyle = glow; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
        g.fillStyle = `rgba(232,250,255,${beat})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      } else { g.strokeStyle = `rgba(${COLD},.65)`; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, em * 0.24, 0, TAU); g.stroke(); }
      x += step;
    }
    put(this.saved, 'left', Math.round(x + em * 0.3) + 'px');
    if (this.pop < -0.05) { g.strokeStyle = `rgba(${WARM},${-this.pop})`; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, em * (0.3 + (1 + this.pop) * 1.2), 0, TAU); g.stroke(); }
  }

  // A thin arc around the body, only while breath for Surge and Dim is not full.
  energy(sim, view, dt) {
    const cr = sim.creature;
    if (!sim.has('surge') && !sim.has('dim')) return;
    this.energyT = cr.energy < 0.99 ? 1 : Math.max(0, this.energyT - dt * 2);
    if (this.energyT <= 0) return;
    const p = view.toScreen(cr.x, cr.y), r = view.scale * (1.25 + cr.mass * 0.07), g = this.g, low = cr.energy < C.surgeCost, a0 = Math.PI * 0.75, span = Math.PI * 0.5;
    g.lineCap = 'round'; g.lineWidth = 2;
    g.strokeStyle = `rgba(${COLD},${0.16 * this.energyT})`; g.beginPath(); g.arc(p.x, p.y, r, a0 - span, a0, false); g.stroke();
    g.strokeStyle = `rgba(${low ? WARM : COLD},${0.85 * this.energyT})`; g.beginPath(); g.arc(p.x, p.y, r, a0 - span * cr.energy, a0, false); g.stroke();
  }

  threadArc(sim, view) {
    const th = sim.creature.thread, h = th && sim.byId(th.id);
    if (!h) return;
    const p = view.toScreen(h.x, h.y - h.h * 0.86), g = this.g, r = Math.max(13, view.scale * 0.5);
    g.lineWidth = 2; g.strokeStyle = `rgba(${COLD},.2)`; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(190,175,255,.95)'; g.beginPath(); g.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * th.k); g.stroke();
  }

  // What the reach would take from here, and the words for it.
  reticle(sim, view) {
    const g = this.g, input = this.game.input, cr = sim.creature, [ax, ay] = this.aimPoint(view), grab = cr.grab;
    if (input.device === 'pad' && !grab) this.cross(view.toScreen(ax, ay), 0.55);
    if (grab?.kind === 'human' && !cr.eating) { // holding someone: show where to bring them
      const p = view.toScreen(cr.x, cr.y), k = 0.5 + 0.5 * Math.sin(sim.t * 6);
      g.setLineDash([3, 6]); g.lineDashOffset = -sim.t * 14; g.lineWidth = 1.4; g.strokeStyle = `rgba(${COLD},${0.35 + 0.3 * k})`;
      g.beginPath(); g.arc(p.x, p.y, view.scale * (1.05 + 0.08 * k), 0, TAU); g.stroke(); g.setLineDash([]);
    }
    if (grab || cr.eating || cr.thread || (input.device === 'touch' && !input.touch.drag.thread)) { this.want = null; put(this.tag, 'show', false); return; }
    if (this.tick % 3 === 0 || !this.want) this.want = describe(sim, ax, ay) || {};
    const t = this.want;
    if (!t.name) { put(this.tag, 'show', false); return; }
    const p = view.toScreen(t.o.x, t.kind === 'human' ? t.o.y - t.o.h / 2 : t.o.y), hw = Math.max(9, (t.o.w || 0.5) * view.scale / 2 + 5), hh = Math.max(9, (t.o.h || 0.5) * view.scale / 2 + 5), c = Math.min(7, hw * 0.6);
    g.strokeStyle = `rgba(${t.ok ? COLD : WARM},.8)`; g.lineWidth = 1.4; g.beginPath(); // four soft corners
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(p.x + sx * (hw - c), p.y + sy * hh); g.quadraticCurveTo(p.x + sx * hw, p.y + sy * hh, p.x + sx * hw, p.y + sy * (hh - c)); }
    g.stroke();
    const line = (act, verb) => `<span class="does">${act ? glyph(input, act) : ''}${verb}</span>`;
    put(this.tag, 'html', `<b>${t.color ? `<i class="card" style="background:${CARDS[t.color]}"></i>` : ''}${t.name}</b>` + t.does.map(([act, verb]) => line(act, verb)).join(''));
    const c0 = view.toScreen(cr.x, cr.y), m = view.scale * 0.8, below = p.y + hh + 8, flip = below > view.h - 90 || (Math.abs(c0.x - p.x) < 80 + m && c0.y + m > below && c0.y - m < below + 60 && c0.y > p.y); // not over the body either
    put(this.tag, 'transform', `translate(${Math.round(Math.min(view.w - 90, Math.max(90, p.x)))}px,${Math.round(flip ? p.y - hh - 8 : below)}px) translate(-50%,${flip ? '-100%' : '0'})`);
    put(this.tag, 'show', true);
  }

  cross(p, a) {
    const g = this.g; g.strokeStyle = `rgba(${COLD},${a})`; g.lineWidth = 1.4; g.beginPath(); g.arc(p.x, p.y, 7, 0, TAU); g.stroke();
    g.fillStyle = `rgba(232,250,255,${a})`; g.beginPath(); g.arc(p.x, p.y, 1.6, 0, TAU); g.fill();
  }

  // ---- the hum ----
  hum(sim) {
    this.trail = { t: 0, to: goalOf(sim) }; this.objT = Math.max(this.objT, 5);
  }
  wayHome(sim, view, dt) {
    const tr = this.trail, g = this.g, cr = sim.creature;
    if (!tr) return;
    if ((tr.t += dt) > 6) { this.trail = null; return; }
    const path = sim.trail || [], out = Math.min(1, (6 - tr.t) / 1.5), front = tr.t * 20;
    let last = null;
    for (let i = 2; i < path.length && i < front; i++) { // small lights running along the way
      const c = path[i], p = view.toScreen(c.x, c.y); last = c;
      if (i % 2 || p.x < -9 || p.y < -9 || p.x > view.w + 9 || p.y > view.h + 9) continue;
      const wave = 0.35 + 0.65 * Math.max(0, Math.sin(i * 0.5 - tr.t * 9)), a = out * wave * Math.max(0.25, 1 - i / 60);
      g.fillStyle = `rgba(${COLD},${a})`; g.beginPath(); g.arc(p.x + Math.sin(i * 2.4 + tr.t * 2) * 3, p.y + Math.cos(i * 1.7 + tr.t * 2) * 3, 1.4 + wave * 1.3, 0, TAU); g.fill();
    }
    const at = path.length ? path.find((c) => { const p = view.toScreen(c.x, c.y); return p.x < 30 || p.y < 30 || p.x > view.w - 30 || p.y > view.h - 30; }) || (last && path[path.length - 1]) : tr.to;
    if (at) this.pointer(view, at.x, at.y, COLD, out);
    for (const n of sim.nests) if (Math.hypot(n.x - cr.x, n.y - cr.y) < 30) this.pointer(view, n.x, n.y, '170,155,255', out * 0.8, true);
  }
  // An arrowhead on the edge of the screen for something outside it.
  pointer(view, x, y, color, a, round) {
    const p = view.toScreen(x, y), m = 26, g = this.g;
    if (p.x > m && p.x < view.w - m && p.y > m && p.y < view.h - m) return;
    const cx = view.w / 2, cy = view.h / 2, dx = p.x - cx, dy = p.y - cy, k = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
    g.save(); g.translate(cx + dx * k, cy + dy * k); g.fillStyle = `rgba(${color},${a})`; g.beginPath();
    if (round) g.arc(0, 0, 4, 0, TAU); else { g.rotate(Math.atan2(dy, dx)); g.moveTo(11, 0); g.quadraticCurveTo(0, 3, -5, 8); g.quadraticCurveTo(-1, 0, -5, -8); g.quadraticCurveTo(0, -3, 11, 0); }
    g.fill(); g.restore();
  }
  bodyPointer(sim, view) { const cr = sim.creature; this.pointer(view, cr.x, cr.y, this.hurt > 0.05 ? WARM : COLD, this.hurt > 0.05 ? 1 : 0.5); }

  // The picture itself reddens when the body is hurt; this adds to it while you are looking through someone else.
  edges(sim, view, playing) {
    const away = sim.control.mode !== 'body', a = playing && away ? this.hurt * 0.7 * (this.game.settings.flashes ? 1 : 0.35) : 0;
    put(this.edge, 'opacity', a.toFixed(2));
  }

  // High contrast: a plain outline around everyone and everything that can be used.
  outlines(sim, view) {
    const g = this.g, box = (x, y, w, h, color) => { const p = view.toScreen(x - w / 2, y - h / 2); g.strokeStyle = '#000'; g.lineWidth = 4; g.strokeRect(p.x, p.y, w * view.scale, h * view.scale); g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(p.x, p.y, w * view.scale, h * view.scale); };
    for (const h of sim.humans) if (!h.gone) box(h.x, h.y - h.h / 2, h.w + 0.2, h.h + 0.1, !h.alive ? '#8a8a8a' : h.host ? '#8fe9ff' : h.weapon ? '#ff5a3c' : '#ffd23c');
    for (const d of sim.devices) box(d.x, d.y, 0.7, 0.7, '#ffffff');
    for (const d of sim.doors) if (!d.broken && d.open < 0.6) box(d.x, d.y, d.w, d.h, d.kind === 'clear' ? CARDS[d.color] : '#b9c4c8');
    for (const l of sim.lamps) if (l.kind === 'arc' && !l.broken && l.on) box(l.x, l.y, 0.8, 0.8, '#ff5a3c');
    const p = view.toScreen(sim.creature.x, sim.creature.y); g.strokeStyle = '#8fe9ff'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, view.scale * 0.9, 0, TAU); g.stroke();
  }

  // ---- people you are ----
  hostCard(sim) {
    const h = sim.control.mode === 'host' ? drivenHost(sim) : null, touch = this.game.input.device === 'touch';
    put(this.host, 'show', !!h || sim.control.mode === 'all');
    if (sim.control.mode === 'all') { put(this.host, 'html', `<b>${sim.hosts().length} pairs of hands</b><em>moving together</em>`); return; }
    if (!h) return;
    const c = crewNamed(h.id) || crewNamed(h.name), near = useTarget(sim, h)?.o, rov = sim.control.rov, doubt = sim.control.strain > 0.55 ? 'too far from the body' : h.known ? 'they know' : h.suspect > 0.35 ? 'someone is looking at you' : '', key = (a) => (touch ? '' : glyph(this.game.input, a));
    const does = near ? `${key('use')}<span>${near.label ? near.label.toLowerCase() : THINGS[near.type || near.kind] || 'this'}${near.enabled === false ? ' (dead)' : near.clear && !h.clear.includes(near.clear) ? ` (needs ${near.clear})` : ''}</span>` : `${key('use')}<span>call over</span>`;
    put(this.host, 'html', `<b>${h.name || KINDS[h.kind] || h.kind}</b>${c || h.name ? `<em>${c?.role || KINDS[h.kind] || ''}</em>` : ''}<span class="cards">${h.clear.map((k) => `<i class="card" style="background:${CARDS[k] || '#888'}"></i>`).join('')}<small>opens ${h.clear.join(', ')}</small></span><span class="can">${does}${h.weapon || rov ? key('fire') + `<span>${{ torch: 'burn', claw: 'claw' }[h.weapon] || (rov ? 'cut' : 'fire')}</span>` : ''}${key('release')}<span>let go</span></span>${doubt ? `<strong>${doubt}</strong>` : ''}`); put(this.host, '.doubt', !!doubt);
  }
  mindStrip(sim) {
    const hs = sim.hosts(), ctl = sim.control;
    put(this.minds, 'show', hs.length > 1 || (hs.length === 1 && ctl.mode === 'body'));
    if (!hs.length) return;
    const row = (on, name) => `<li class="${on ? 'on' : ''}">${name}</li>`, first = (h) => (h.name || KINDS[h.kind] || h.kind).split(' ')[0], most = this.game.input.device === 'touch' ? 2 : 6, rest = hs.length - most, shown = hs.slice(0, most), current = hs.find((h) => h.id === ctl.id);
    if (current && !shown.includes(current)) shown[most - 1] = current;
    if (sim.crowd) { put(this.minds, 'html', row(true, `${hs.length} ${hs.length === 1 ? 'mind' : 'minds'} held`)); return; } // a crowd is a number
    put(this.minds, 'html', row(ctl.mode === 'body', 'the body') + shown.map((h) => row(ctl.mode === 'all' || ctl.id === h.id, first(h))).join('') + (rest > 0 ? `<li class="rest">and ${rest} more</li>` : ''));
  }
}

// Words for the thing under the aim: { o, kind, name, does: [[action, verb]], ok, color }.
export function describe(sim, ax, ay) {
  const cr = sim.creature, t = pickTarget(sim, ax, ay), who = sim.has('thread') ? pickTarget(sim, ax, ay, true) : null, room = cr.mass > 1 && sim.hosts().length < sim.maxThreads();
  if (t?.kind === 'human' || who) {
    const h = t?.kind === 'human' ? t.o : who.o, does = [];
    if (h.kind === 'suit' && !h.open) return { o: h, kind: 'human', name: h.name || KINDS.suit, does: [[null, 'too hard to hold']], ok: false };
    if (t?.kind === 'human') does.push(['reach', h.alive ? 'take' : 'take what is left']);
    if (who?.o === h && (h.host || room)) does.push(['thread', h.host ? 'go into' : 'become']);
    if (!does.length) return null;
    return { o: h, kind: 'human', name: h.name || KINDS[h.kind] || h.kind, does, ok: true };
  }
  if (t) {
    const o = t.o;
    if (t.kind === 'device') return { o, kind: 'device', name: o.label ? o.label.toLowerCase() : THINGS[o.type], does: [['reach', o.type === 'valve' ? 'turn' : 'pull']], ok: o.enabled !== false };
    if (t.kind === 'lamp') return { o: { ...o, w: 0.7, h: 0.5 }, kind: 'lamp', name: 'lamp', does: [['reach', 'put out']], ok: true };
    if (t.kind === 'door') { const weak = o.kind === 'heavy' && cr.mass < C.heavyMass; return { o, kind: 'door', name: DOORS[o.kind], does: weak ? [[null, `needs ${C.heavyMass} lights`]] : [['reach', o.kind === 'heavy' ? 'tear out' : 'tear off']], ok: !weak }; }
    return { o, kind: 'prop', name: THINGS[o.kind] || 'thing', does: [['reach', o.kind === 'fuel' || o.kind === 'gascan' ? 'throw. it burns' : 'hold']], ok: true };
  }
  // Things a tendril cannot take still say what they want.
  if (Math.hypot(ax - cr.x, ay - cr.y) > reachOf(sim) + 1) return null;
  for (const d of sim.doors) {
    if (d.broken || d.open > 0.5 || Math.abs(ax - d.x) > d.w / 2 + 0.4 || Math.abs(ay - d.y) > d.h / 2 + 0.4) continue;
    if (d.kind === 'plank' || d.kind === 'glass') return { o: d, kind: 'door', name: DOORS[d.kind], does: sim.has('surge') ? [['surge', 'break through']] : [[null, d.kind === 'plank' ? 'not strong enough yet' : 'throw something']], ok: sim.has('surge') };
    if (d.kind === 'clear') return { o: d, kind: 'door', name: `${d.color} door`, color: d.color, does: [[null, d.locked ? 'locked' : `opens for ${d.color} cards`]], ok: false };
    if (d.kind === 'slide') return { o: d, kind: 'door', name: 'door', does: [[null, d.locked ? 'locked' : 'opens for people']], ok: false };
    return { o: d, kind: 'door', name: DOORS[d.kind] || 'door', does: [[null, 'shut from elsewhere']], ok: false };
  }
  const p = sim.props.find((o) => !o.broken && Math.abs(ax - o.x) < o.w / 2 + 0.2 && Math.abs(ay - o.y) < o.h / 2 + 0.2 && !sim.blocked(cr.x, cr.y, o.x, o.y));
  return p ? { o: p, kind: 'prop', name: THINGS[p.kind] || 'thing', does: [[null, 'too heavy']], ok: false } : null;
}

// Where the hum leads: the level's current goal, or the way out.
export function goalOf(sim) {
  const o = sim.goal && (typeof sim.goal === 'object' ? sim.goal : sim.byId(sim.goal));
  return o || sim.zones.find((z) => z.type === 'exit') || null;
}
