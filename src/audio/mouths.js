import { hash, clamp } from './dsp/core.js';
import { VOICE_LOUD } from './dsp/catalog.js';
import { throat } from './people.js';
import { crewNamed } from '../story/crew.js';

const RATE = 22050, CRIES = ['run', 'held', 'gasp', 'smothered', 'grunt', 'groan', 'short'], KEEP = 9;
// The radio officer reads everything the speakers say. Later the colony does it with the same mouth.
const INTERCOM = { ...throat({ id: 'win', name: 'Winifred Tan' }), breath: 0.2 }, MEMORY = { f0: 150, size: 1.02, breath: 0.6, edge: 0.15 };

// Everything said, muttered, whispered or screamed.
export class Mouths {
  constructor(player, bank, mixer) { this.player = player; this.bank = bank; this.mixer = mixer; this.known = new Map(); this.scan = 0; this.whispers = []; this.text = null; this.token = 0; }
  // The writer's module is optional: without it, speech is just shorter.
  useStory(text) { this.text = text; }
  line(e, sim) {
    if (e.text) return Array.isArray(e.text) ? e.text.join(' ') : String(e.text);
    const h = sim.byId?.(e.id);
    try { const t = this.text?.(e.key, { eaten: sim.stats?.eaten || 0, names: sim.stats?.names || [], mass: sim.creature?.mass || 0, id: e.id, kind: h?.kind, name: h?.name, deck: sim.level?.deck, seed: e.key }); if (t) return { words: (t.lines || []).join(' '), voice: t.voice, mood: t.mood }; } catch { /* no words */ }
    return '';
  }

  forgetAll() { this.bank.forgetGroup('people'); this.known.clear(); }
  // Prepares the voices of whoever is near, long before they need them. The nearest first.
  prepare(sim, dt) {
    if ((this.scan -= dt) > 0) return; this.scan = 1;
    const c = sim.creature, near = (sim.humans || []).filter((h) => h.alive && !h.gone).map((h) => [Math.hypot(h.x - c.x, h.y - c.y), h]).sort((a, b) => a[0] - b[0]).slice(0, KEEP), ids = new Set(near.map(([, h]) => h.id));
    for (const [id, who] of this.known) if (!ids.has(id) && this.known.size > KEEP) { for (const k of CRIES) this.bank.forget(this.cryKey(who, k)); this.known.delete(id); }
    near.forEach(([d, h], i) => { if (this.known.has(h.id)) return; this.known.set(h.id, throat(h)); CRIES.forEach((k, j) => this.askCry(h, k, (d < 14 ? 80 : 45) - i - j * 2)); });
  }
  cryKey(who, kind) { return `cry-${kind}-${who.id}`; }
  askCry(h, kind, rush) { const who = this.known.get(h.id) || throat(h); return this.bank.ask({ key: this.cryKey(who, kind), type: 'cry', kind, who, rate: RATE, group: 'people' }, rush); }

  cry(h, kind, o = {}) {
    if (!h) return null;
    const sound = this.askCry(h, kind, 99); if (!sound) return null;
    const inside = h.kind === 'suit' || h.kind === 'burner';
    return this.player.play('cry', { sound, key: `cry-${h.id}`, loud: VOICE_LOUD[kind], x: h.x, y: h.y - 1.5, strip: 'voices', wet: 0.32, wall: 1100, cut: inside ? 1300 : 0, rate: 0.94 + Math.random() * 0.12, prio: 4, gap: 0.12, reach: kind === 'run' ? 1.4 : 1, ...o });
  }
  // Renders a line on demand and plays it as soon as it exists.
  utter(text, who, style, play, extra = {}) {
    const words = text.replace(/\s+/g, ' ').trim().slice(0, 170), key = `speech-${style}-${who.id ?? who.f0}-${hash(words)}`, token = this.token;
    const go = (sound) => { if (sound && token === this.token) play(sound); };
    const ready = this.bank.sounds.get(key); if (ready) return go(ready);
    this.bank.ask({ key, type: 'speech', text: words, who, style, rate: RATE, group: 'speech', then: go, ...extra }, 100);
  }

  bark(sim, e) {
    const h = sim.byId?.(e.id); if (!h) return; const l = this.line(e, sim), words = l.words ?? l, mood = String(e.mood || l.mood || '');
    const loud = /panic|alarm|shout|scared|angry|afraid|fear/.test(mood) || h.state === 'attack' || h.state === 'flee', style = loud ? 'shout' : 'mutter';
    this.utter(words || 'mm hm', throat(h), style, (sound) => this.player.play('bark', { sound, key: 'bark' + h.id, loud: VOICE_LOUD[style], x: h.x, y: h.y - 1.5, strip: 'voices', wet: 0.22, wall: 1000, prio: 2, gap: 0.3, cut: loud ? 0 : 3400 }));
    // What answers out of a borrowed mouth: the right voice, and just behind it something lower that is also saying it.
    if (h.host) this.utter(words || 'mm hm', { id: 'w0', f0: 100, size: 1, breath: 0.5, edge: 0.4 }, 'whisper', (sound) => this.player.play('bark-under', { sound, key: 'under' + h.id, loud: VOICE_LOUD.whisper + 2, x: h.x, y: h.y - 1.5, strip: 'voices', wet: 0.6, prio: 2, gap: 0.3, delay: 0.09, rate: 0.9 }));
  }
  // The last three people it took, all at once, each with their own last thought.
  murmur(sim, most = 3) {
    const names = [...new Set(sim.stats?.names || [])].slice(-most);
    names.forEach((name, i) => { const p = crewNamed(name), line = this.line({ key: p ? `taken.${p.id}` : '', id: p?.id }, sim), words = String(line.words ?? line ?? '') || 'more. more. there is room'; this.utter(words, throat(p || { name }), 'mutter', (sound) => this.player.play('murmur' + i, { sound, loud: VOICE_LOUD.mutter + 3, strip: 'voices', wet: 0.55, prio: 4, pan: most > 1 ? (i - 1) * 0.65 : 0.4, delay: i * 0.23, rate: 0.96 })); });
  }
  call(h) { const say = ['over here', 'hey. come here', 'come and look at this', 'here. quick'][Math.floor(Math.random() * 4)]; this.utter(say, throat(h), 'plain', (sound) => this.player.play('call', { sound, loud: -21, x: h.x, y: h.y - 1.5, strip: 'voices', wet: 0.35, prio: 4, gap: 0.3 })); }
  intercom(sim, e) { const l = this.line(e, sim); this.utter((l.words ?? l) || 'attention all hands', INTERCOM, 'intercom', (sound) => { this.mixer.duck(0.6, sound.buffer.duration * 0.8, 1); const stolen = (e.mood || l.mood) === 'stolen';
    this.player.play('intercom', { sound, loud: VOICE_LOUD.plain, strip: 'voices', wet: 0.45, prio: 4, pan: -0.15 }); if (stolen) this.player.play('intercom2', { sound, loud: VOICE_LOUD.plain - 5, strip: 'voices', wet: 0.7, prio: 3, pan: 0.3, rate: 0.944, delay: 0.03 }); }); }

  // One known person, close to the ear: a thought, a talk across a desk, or (radio) somebody at the other end of a wire.
  voice(sim, e) {
    const who = throat(crewNamed(e.who) || { name: e.who }), style = e.radio ? 'intercom' : 'plain';
    this.utter(String(e.text), who, style, (sound) => { this.mixer.duck(0.65, sound.buffer.duration * 0.8, 1); this.player.play('voice', { sound, loud: VOICE_LOUD.plain, strip: 'voices', wet: e.radio ? 0.12 : 0.5, prio: 4, pan: e.radio ? 0.12 : 0, cut: e.radio ? 0 : 5200 }); });
  }

  // The colony speaks with every mouth it has, almost together.
  say(sim, e) {
    const l = this.line(e, sim), words = (l.words ?? l) || '...'; if (!words.replace(/[^a-z]/gi, '')) return;
    if (e.memory || l.voice === 'memory') return this.utter(words, MEMORY, 'memory', (sound) => { this.mixer.duck(0.55, sound.buffer.duration * 0.8, 1.2); this.player.play('memory-voice', { sound, loud: -26, strip: 'voices', wet: 0.6, prio: 4 }); });
    if (l.voice === 'crew' || l.voice === 'intercom') return this.intercom(sim, e);
    for (const v of this.whispers) v?.stop(0.25); this.whispers = [];
    const eaten = sim.stats?.eaten || 0, n = clamp(2 + Math.floor(eaten / 2), 2, 6), ready = []; let first = 0;
    for (let i = 0; i < n; i++) {
      const who = { id: 'w' + i, f0: 100, size: [1, 0.86, 1.14, 0.93, 1.2, 0.8][i], breath: 0.5, edge: 0.4 };
      this.utter(words, who, 'whisper', (sound) => {
        ready.push([sound, i]); if (ready.length < n) return;
        this.mixer.duck(0.6, sound.buffer.duration * 0.8, 1.2);
        for (const [s, k] of ready) this.whispers.push(this.player.play('whisper', { sound: s, loud: VOICE_LOUD.whisper - (k ? 3 : 0) - n * 0.7, strip: 'voices', wet: 0.4, prio: 5, pan: k ? (k % 2 ? -1 : 1) * (0.25 + k * 0.12) : 0, delay: first + k * 0.017 + Math.random() * 0.02, rate: 0.985 + 0.012 * k }));
      });
    }
  }
  stop() { this.token++; for (const v of this.whispers) v?.stop(0.2); this.whispers = []; }
}
