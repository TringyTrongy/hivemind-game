import { DT, clamp } from '../config.js';
import { follow } from './humans.js';
import { findPath } from './nav.js';

// The last deck. Threads cost nothing and there is no limit, so what the player leads is a crowd:
// - body in control: everybody walks to where the body is, in a loose row, and swims after it in deep water
// - `all`: one person leads and the rest walk with them; one person alone: the rest wait
// - zones marked `station: 'group'` want somebody on them. When the crowd comes near, the nearest people go there by
//   themselves. The body counts for the one it hangs over. With all of a group taken, the flag of that name is set.
// - calm people (`calm: true` in the level) never run or shoot. Guards who see their friends coming put the gun away.
const GAP = 0.85;       // between two people in the row
const CALL = 13;        // from how far a group of stations pulls people in
const JUMP = 3.6;       // a new mind lights up the ones this near to it
const FRIENDS = 9;      // nobody shoots while a friend is in sight; with two this near
const DOUBT = 1.3;      // for this many seconds, the gun goes down
const SINK = 2.1;       // how fast the body goes down in the open sea; people manage 2

export class Crowd {
  constructor(sim) {
    this.sim = sim; this.next = []; this.count = 0;
    this.stations = sim.zones.filter((z) => z.station).map((z) => ({ ...z, on: false }));
    this.groups = [...new Set(this.stations.map((s) => s.station))];
    this.pool = sim.zones.find((z) => z.pool) || null;
    // Whoever was eaten or lost on the way here is not on this deck.
    const lost = (h) => h.named && (sim.stats.names.includes(h.name) || sim.flags['eaten:' + h.id] || sim.flags['dead:' + h.id]);
    for (const h of sim.humans) if (lost(h)) sim.index.delete(h.id);
    sim.humans = sim.humans.filter((h) => !lost(h));
  }

  // Called first in every step. Returns the input the rest of the sim should see.
  step(input, pressed) {
    const { sim } = this, cr = sim.creature;
    if (pressed.release && sim.control.mode !== 'host') { this.letGo(input); pressed.release = false; }
    if (pressed.all) { this.lead(input, 'all'); pressed.all = false; }
    if (pressed.cycle) { this.lead(input, 'host'); pressed.cycle = false; }
    this.spread();
    this.persuade();
    for (const g of this.groups) if (!sim.flags[g]) this.staff(g);
    this.watchPool();
    const deep = sim.flags.under && cr.inWater;
    return deep ? { ...input, mx: input.mx * (SINK / 13), my: input.my * (SINK / 13), surge: false } : input;
  }

  // A crowd needs more room in the picture, and the sea more still.
  zoom(mode) { return this.sim.flags.under ? 0.68 : mode === 'body' && this.sim.stats.held > 4 ? 0.86 : 1; }
  followers() { return this.sim.humans.filter((h) => h.host && !h.station && h.id !== this.leader()).sort((a, b) => a.joined - b.joined); }
  leader() { const c = this.sim.control; return c.mode === 'body' ? null : c.id; }

  // ---- joining and leaving ----

  took(h) {
    const { sim } = this;
    h.joined = ++this.count; h.freed = false; h.calm = true; h.station = null; h.path = null; h.replan = 0;
    // One card opens the door for all of them.
    const cards = [...new Set(sim.hosts().flatMap((o) => o.clear))];
    for (const o of sim.hosts()) o.clear = cards;
    let wait = 0.22;
    for (const o of sim.humans) {
      if (!this.willing(o) || Math.hypot(o.x - h.x, o.y - h.y) > JUMP || sim.blocked(h.x, h.y - 1.4, o.x, o.y - 1.4) || this.next.some((n) => n.id === o.id)) continue;
      this.next.push({ id: o.id, t: wait }); wait += 0.18;
      sim.emit('thread_start', o.x, o.y - 1.4, { id: o.id, from: h.id });
    }
  }
  willing(o) { return o.alive && !o.gone && !o.host && !o.held && !o.freed && o.kind !== 'suit' && !(o.weapon && !o.calm); }
  spread() {
    if (!this.next.length) return;
    for (const n of this.next) if ((n.t -= DT) <= 0) { const o = this.sim.byId(n.id); if (o && this.willing(o)) this.sim.takeHost(o); }
    this.next = this.next.filter((n) => n.t > 0);
  }
  // The one under the aim, or the nearest to the body.
  pick(input) {
    const { sim } = this, cr = sim.creature, near = (h, x, y) => Math.hypot(h.x - x, h.y - 1 - y), hosts = sim.hosts();
    const first = (x, y, max) => hosts.filter((h) => near(h, x, y) < max).sort((a, b) => near(a, x, y) - near(b, x, y))[0];
    return first(input.ax, input.ay, 2) || first(cr.x, cr.y, Infinity);
  }
  letGo(input) { const h = this.pick(input); if (h) this.sim.releaseHost(h); }
  // With twenty minds nobody wants to go round them all: these keys go into one person, or put one in front, and back.
  lead(input, mode) {
    const { sim } = this, was = sim.control, h = was.mode === 'body' ? this.pick(input) : sim.byId(was.id), ids = sim.hosts().map((o) => o.id);
    sim.control = h && was.mode !== mode ? { mode, id: h.id, ids } : { mode: 'body', id: null, ids };
  }
  gave(h, died) {
    const { sim } = this;
    h.station = null; h.path = null;
    if (died) return;
    h.freed = true; h.calm = true;
    if (!sim.flags.open) return;
    const n = this.freed().length;
    sim.run(Array.from({ length: n }, (_, i) => ['flag', 'let' + (i + 1)]));
    if (!sim.hosts().length) sim.run([['flag', 'letall']]);
  }
  freed() { return this.sim.humans.filter((h) => h.freed && h.alive && !h.gone); }

  // Guards who see friends walk calmly toward them do not fire, and then do not want to.
  persuade() {
    const { sim } = this, hosts = sim.hosts();
    if (!hosts.length) return;
    for (const h of sim.humans) {
      if (!h.weapon || h.host || h.calm || !h.alive || h.held) continue;
      const seen = hosts.filter((o) => Math.hypot(o.x - h.x, o.y - h.y) < 15 && !sim.blocked(h.x, h.y - 1.4, o.x, o.y - 1.4)), friends = seen.filter((o) => Math.abs(o.x - h.x) < FRIENDS).length;
      h.doubt = clamp((h.doubt || 0) + (friends >= 2 ? DT : -DT), 0, DOUBT);
      if (seen.length) h.cool = Math.max(h.cool, 0.4);
      if (h.doubt < DOUBT) continue;
      h.calm = true; h.weapon = null; h.path = null; h.alert = 0; h.job = 'idle'; h.state = 'idle';
      sim.emit('disarm', h.x, h.y - 1, { id: h.id });
      sim.run([['flag', 'yield:' + h.id]]);
    }
  }

  // ---- stations ----

  staff(group) {
    const { sim } = this, cr = sim.creature, list = this.stations.filter((s) => s.station === group);
    const lead = this.leader() ? sim.byId(this.leader()) : cr, near = list.some((s) => Math.abs(lead.x - s.x) < CALL && Math.abs(lead.y - s.y) < CALL);
    let all = true;
    for (const s of list) {
      const who = sim.humans.find((h) => h.host && h.station === s.id);
      if (who && !near) { who.station = null; who.path = null; }
      if (!who && near) this.assign(s);
      const on = this.manned(s);
      if (on !== s.on) { s.on = on; sim.emit('station', s.x, s.y, { id: s.id, on, group }); sim.run([[on ? 'on' : 'off', s.id + '.lamp']]); this.haul(group, list); }
      if (!on) all = false;
    }
    if (!all) return;
    for (const h of sim.humans) if (list.some((s) => s.id === h.station)) { h.station = null; h.path = null; h.replan = 0.8; }
    sim.run([['flag', group]]);
  }
  // Every pair of hands moves the door a little (`pulls` in the level: group -> door). It gives way when all of them pull.
  haul(group, list) {
    const { sim } = this, d = sim.byId(sim.level.pulls?.[group]), n = list.filter((s) => s.on).length;
    if (!d || d.target === 1) return;
    d.target = (0.5 * n) / list.length;
    sim.emit('haul', d.x, d.y, { id: d.id, n, of: list.length });
  }
  assign(s) {
    let best = null, bd = 80;
    for (const h of this.followers()) { const d = Math.abs(h.x - s.x) + Math.abs(h.y - 1 - s.y) * 2; if (d < bd) { bd = d; best = h; } }
    if (best) { best.station = s.id; best.path = null; best.replan = 0; }
  }
  // Pulling a chain by hand (`used`) is as good as standing there.
  manned(s) {
    const { sim } = this, cr = sim.creature, dev = sim.byId(s.id + '.chain'), inside = (x, y, pad) => Math.abs(x - s.x) < s.w / 2 + pad && Math.abs(y - s.y) < s.h / 2 + pad;
    return (dev && dev.used > 0) || (cr.alive && inside(cr.x, cr.y, 0.5)) || sim.humans.some((h) => h.host && inside(h.x, h.y - 0.9, 0) && (h.onGround || h.swim));
  }

  // ---- moving ----

  // One tick of somebody's feet. False: this person is not the crowd's business, or the player has the stick.
  drive(h) {
    const { sim } = this;
    if (sim.creature.thread?.id === h.id) return false;
    if (!h.host) { // the late ones walk to their mark and are calm again
      if (!h.calm || h.state !== 'scripted' || !h.goal) return false;
      if (Math.abs(h.x - h.goal.x) < 0.8) h.state = 'idle';
      return this.walkTo(h, h.goal);
    }
    h.air = 1; h.aim = h.face > 0 ? 0 : Math.PI;
    if (sim.control.id === h.id && sim.control.mode !== 'body') return false;
    if (sim.control.mode === 'host' && !h.station) { h.pose = 'stand'; return true; }
    if (sim.flags.under && !h.station) return this.descend(h);
    if (h.swim) return this.climbOut(h);
    const s = h.station && this.stations.find((q) => q.id === h.station), to = s ? { x: s.x, y: s.y + s.h / 2 - 0.1 } : this.slot(h);
    return this.walkTo(h, to);
  }
  walkTo(h, to) {
    const { sim } = this;
    h.replan = (h.replan || 0) - DT;
    const moved = !h.aimAt || Math.hypot(h.aimAt.x - to.x, h.aimAt.y - to.y) > 0.9;
    if (h.replan <= 0 && h.onGround !== false && (moved || (!h.path && Math.abs(h.x - to.x) > 0.6))) {
      h.path = findPath(sim, h, to.x, to.y, 6000); h.aimAt = to; h.replan = 0.35 + sim.rng() * 0.3;
    }
    h.run = !!h.path && h.path.length > 3;
    if (!follow(sim, h)) { if (h.pose !== 'work') h.pose = 'stand'; if (h.station && this.at(h)) h.pose = 'work'; else h.face = Math.sign(sim.creature.x - h.x) || h.face; }
    return true;
  }
  at(h) { const s = this.stations.find((q) => q.id === h.station); return Math.abs(h.x - s.x) < s.w / 2; }

  // A place in the row under the body, or behind the one who leads.
  slot(h) {
    const { sim } = this, lead = this.leader() && sim.byId(this.leader()), cr = sim.creature, i = this.followers().indexOf(h) + 1;
    const off = Math.ceil(i / 2) * GAP * (i % 2 ? 1 : -1);
    let x = lead ? lead.x + off : cr.x + off; const y = lead ? lead.y - 0.1 : cr.y;
    if (this.pool) x = this.rim(h, x);
    return { x: clamp(x, 1.5, sim.grid.w - 1.5), y };
  }
  // Nobody stands on the pool's doors: they wait on the side they are on.
  rim(h, x) {
    const p = this.pool, x0 = p.x - p.w / 2 - 0.7, x1 = p.x + p.w / 2 + 0.7;
    if (x < x0 || x > x1 || Math.abs(this.sim.creature.y - p.y) > 26) return x;
    const back = ((h.joined * 7) % 9) * 0.55;
    return h.x < p.x ? x0 - back : x1 + back;
  }

  // ---- the water ----

  watchPool() {
    const { sim } = this, p = this.pool;
    sim.stats.held = sim.hosts().length; sim.stats.freed = this.freed().length;
    if (!p) return;
    if (sim.flags.open && !sim.flags.under && sim.creature.inWater && sim.creature.y > p.y + p.under) sim.run([['flag', 'under']]);
  }
  // Walk to the edge, step off, and go down after the light.
  descend(h) {
    const { sim } = this, cr = sim.creature, p = this.pool, i = this.followers().indexOf(h), side = h.x < p.x ? -1 : 1, edge = p.x + side * (p.w / 2 + 0.4);
    if (h.swim || h.y > p.y + 1.2) {
      const up = cr.y < p.y + p.under + 4, cx = up ? p.x : cr.x, tx = cx + Math.sin(i * 2.4) * (1.6 + i * 0.12), ty = up ? p.y + p.under + 4 + i * 0.5 : Math.max(cr.y - 1.8 - i * 0.7, p.y + p.under + 2), inWell = h.y < p.y + p.under + 1;
      const x = inWell ? clamp(tx, p.x - p.w / 2 + 1, p.x + p.w / 2 - 1) : tx;
      h.want = clamp((x - h.x) * 0.8, -1, 1); h.lift = clamp((ty - h.y) * 0.6, inWell ? 0.6 : -0.4, 1); h.run = true;
      return true;
    }
    if (Math.abs(h.y - (p.y - p.h / 2)) > 1.5) return this.walkTo(h, { x: edge, y: p.y - p.h / 2 - 0.1 }); // still up on a catwalk
    h.wade = (h.wade ?? 0.4 + i * 0.45) - DT;
    if (Math.abs(h.x - edge) < 0.6 || (h.x - edge) * side < 0) { if (h.wade <= 0) h.want = -side; else h.pose = 'stand'; h.path = null; return true; }
    return this.walkTo(h, { x: edge, y: p.y - p.h / 2 - 0.1 });
  }
  // Someone slipped in too early: back to the side.
  climbOut(h) {
    const p = this.pool;
    if (!p) { h.lift = -1; return true; }
    const side = h.x < p.x ? -1 : 1, edge = p.x + side * (p.w / 2 + 0.5), top = p.y - p.h / 2;
    h.lift = -1; h.want = side;
    if (Math.abs(h.x - edge) < 1.2) { h.x = edge + side * 0.3; h.y = top; h.vy = 0; h.swim = false; }
    return true;
  }
}

// People marked `calm` in a level neither run nor shoot: they sit, stand and look at the light. Also used on the bridge.
export function beCalm(sim, h) {
  const cr = sim.creature;
  h.alert = 0; h.weapon = null; h.lampOn = false;
  if (h.stun > 0) return;
  h.state = h.was = 'idle'; h.path = null;
  if (h.swim) { h.lift = -1; h.air = 1; return; }
  h.pose = h.freed ? 'stand' : { sit: 'sit', sleep: 'sleep', work: 'work' }[h.job] || 'stand';
  if (h.job !== 'work' && Math.hypot(cr.x - h.x, cr.y - h.y) < 9) h.face = Math.sign(cr.x - h.x) || h.face;
}
