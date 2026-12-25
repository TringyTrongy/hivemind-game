// Small seeded generator (mulberry32) so a run can be replayed exactly.
export function makeRng(seed = 1) {
  let a = seed >>> 0;
  const rng = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (lo, hi) => lo + (hi - lo) * rng();
  rng.pick = (list) => list[Math.floor(rng() * list.length)];
  rng.state = () => a;
  rng.restore = (s) => { a = s >>> 0; };
  return rng;
}
