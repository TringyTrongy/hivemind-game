import { hash } from './dsp/core.js';

// Voices for the named crew. Anyone not listed gets one from a hash of who they are.
const HIGH = new Set('jiayi oddny pilar marisol farida ruta zainab ottilie imke brid lindiwe win winifred hanneke carys captain judit ann'.split(' '));
const LOW = new Set('bastien yaw nilo dragan ewan hollis arul desta abel goran rui sione haru emrys joaquim halvard pavlo ibrahim cosmin nazim anselm bo gus eli'.split(' '));
const YOUNG = new Set(['nilo', 'zainab']), GRAVEL = new Set(['dragan', 'ruta', 'brid', 'arul', 'captain', 'anselm']);
// These three carry the colony's tune about with them.
export const HUMMERS = new Set(['emrys', 'carys', 'hanneke']);

export const nameOf = (h) => String(h?.name || h?.id || h?.kind || 'someone');

// A stable throat for each person: pitch, size of the head, breath and grit.
export function throat(h) {
  const n = hash(nameOf(h)), u = (s) => ((n >>> s) & 255) / 255, words = [String(h?.id || ''), ...nameOf(h).toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').split(' ')], first = words.find((w) => HIGH.has(w) || LOW.has(w));
  const high = first ? HIGH.has(first) : ['guard', 'burner', 'suit', 'captain'].includes(h?.kind) ? u(0) < 0.25 : u(0) < 0.42;
  const f0 = (high ? 176 + u(8) * 52 : 92 + u(8) * 44) * (YOUNG.has(first) ? 1.18 : GRAVEL.has(first) ? 0.9 : 1);
  return { id: n, high, f0: Math.round(f0), size: +(high ? 1.1 + u(16) * 0.1 : 0.9 + u(16) * 0.12).toFixed(3), breath: +(0.2 + u(4) * 0.5).toFixed(2), edge: +(0.1 + u(12) * 0.5 + (GRAVEL.has(first) ? 0.4 : 0)).toFixed(2) };
}

// The note a person becomes. The same person is always the same note.
export const pitchClass = (who) => hash(String(who || 'nobody')) % 12;
