// What it says to itself when something happens to it: the `self.*` lines. Each one is rare, gets rarer, and never
// talks over anybody. `wait` is how long the moment stays worth a remark.
const LINES = {
  'self.wisp': { wait: 2, prio: 5 }, 'self.small': { wait: 3, prio: 6 }, 'self.hurt': { wait: 1.5, prio: 2 }, 'self.seen': { wait: 2, prio: 3 },
  'self.host_seen': { wait: 3, prio: 4 }, 'self.host_die': { wait: 4, prio: 6 }, 'self.lost': { wait: 4, prio: 6 }, 'self.strain': { wait: 2, prio: 5 },
  'self.nest': { wait: 8, prio: 1 }, 'self.shed': { wait: 4, prio: 3 }, 'self.egg': { wait: 4, prio: 3 }, 'self.spared': { wait: 5, prio: 2 }, 'self.full': { wait: 6, prio: 2 },
  'self.murmur': { wait: 1, prio: 0 }, 'self.alone': { wait: 1, prio: 0 },
};
const APART = 9, AGAIN = 60, MOST = 3, QUIET = 25; // seconds between any two, before the same one, times a deck, seconds of nothing

export class Inner {
  constructor(captions) { this.captions = captions; this.reset(); }
  reset() { this.t = 0; this.last = -APART; this.said = {}; this.next = null; this.calm = 0; }

  want(key) {
    const l = LINES[key], s = this.said[key];
    if (s && (s.n >= MOST || this.t < s.t + AGAIN * 2 ** (s.n - 1))) return; // 60 s, then 120
    if (!this.next || l.prio >= this.next.prio) this.next = { key, prio: l.prio, until: this.t + l.wait };
  }

  events(sim, events) {
    if (sim.playAs || sim.crowd) return; // the diver is not alone in there, and the last deck has its own words
    const has = (type) => events.some((e) => e.type === type), cr = sim.creature;
    for (const e of events) {
      if (e.type === 'light_lose' && cr.alive) this.want(cr.mass === 1 ? 'self.small' : 'self.wisp');
      else if (e.type === 'hurt' && e.amount > 0.2) this.want('self.hurt');
      else if (e.type === 'nest_wake') this.want('self.nest');
      else if (e.type === 'shed') this.want('self.shed');
      else if (e.type === 'pickup' && e.kind === 'egg') this.want('self.egg');
      else if (e.type === 'spotted' && !e.target) this.want('self.seen');
      else if (e.type === 'host_known') this.want('self.host_seen');
      else if (e.type === 'smash' && e.kind === 'strain' && cr.mass < 6) this.want('self.strain');
      else if (e.type === 'thread_snap') this.want(e.why === 'leash' ? 'self.lost' : 'self.host_die');
      else if (e.type === 'thread_out' && !has('thread_snap') && !has('host_die')) this.want('self.spared');
      else if (e.type === 'light_gain' && cr.mass >= 12) this.want('self.full');
      if (LOUD.has(e.type)) this.calm = 0;
    }
  }

  frame(sim, dt, playing) {
    if (!playing || sim.playAs || sim.crowd) return;
    const c = this.captions, busy = c.now || c.queue.length || c.paNow || c.paQueue.length;
    this.t += dt; this.calm = busy || sim.creature.seen > 0.2 || !sim.creature.alive ? 0 : this.calm + dt;
    if (this.calm > QUIET) { this.calm = 0; this.want(sim.stats.names.length ? 'self.murmur' : 'self.alone'); }
    const n = this.next;
    if (!n) return;
    if (this.t > n.until) { this.next = null; return; }
    if (busy || this.t < this.last + APART) return;
    this.next = null; this.last = this.t;
    this.said[n.key] = { t: this.t, n: (this.said[n.key]?.n || 0) + 1 };
    c.say(n.key, sim, {});
  }
}
const LOUD = new Set(['say', 'intercom', 'bark', 'spotted', 'hurt', 'eat', 'shot', 'thread_in']);
