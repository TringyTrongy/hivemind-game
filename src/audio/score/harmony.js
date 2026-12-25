// What the ship sounds like as a chord. All pitches are midi numbers, everything sits around D.
// Each theme has a calm road and a tense one. A chord is [root, ...other tones] as pitch classes, 0 = C.
const D = 2, Eb = 3, E = 4, F = 5, Gb = 6, G = 7, Ab = 8, A = 9, Bb = 10, B = 11, C = 0, Db = 1;

export const COLOURS = {
  // Bare fifths and seconds: clean, bright, nobody home.
  lab: { calm: [[D, A, E], [G, D, A], [Bb, F, C], [D, A, F]], tense: [[D, A, Eb], [D, Ab, E]], pace: 15 },
  // The only warm place. Major sevenths, like a song you half remember.
  quarters: { calm: [[F, A, C, E], [D, F, A, C], [Bb, D, F, A], [C, E, G, D]], tense: [[D, F, Ab], [E, Bb, D, F]], pace: 13 },
  // A pedal D with a half step grinding over it.
  engine: { calm: [[D, A, F], [Eb, Bb, G], [D, A, C], [C, G, Eb]], tense: [[D, Eb, A], [D, Ab, C, Eb]], pace: 11 },
  // Minor with a major seventh: black water, nothing underneath.
  hold: { calm: [[D, F, A, Db], [Bb, D, Gb, A], [G, Bb, D, Gb], [D, A, E]], tense: [[D, Db, Ab], [Bb, B, F]], pace: 18 },
  weather: { calm: [[D, A, C, E], [Bb, F, A, C], [G, D, F, A], [A, E, G, D]], tense: [[D, Eb, A, C], [Bb, E, A]], pace: 12 },
  // A hymn for a captain: the one place with a real dominant.
  bridge: { calm: [[D, F, A], [Bb, D, F], [G, Bb, D], [A, D, E], [A, Db, E]], tense: [[A, Bb, E, G], [D, F, Ab, B]], pace: 12 },
  moonpool: { calm: [[D, F, A, C, E], [Bb, D, F, A, C], [F, A, C, E, G], [G, Bb, D, F, A], [A, D, E, G]], tense: [[D, Eb, A, C], [Bb, E, Gb, C]], pace: 14 },
  // Not our tuning at all: the overtones of one very low note.
  trench: { calm: [[D, A, Gb, C], [D, A, E], [D, C, E, Ab]], tense: [[D, C, Ab, E]], pace: 24, natural: true },
};
export const SPECIAL = {
  home: { calm: [[D, A, F], [Bb, F, D], [F, C, A], [D, A, F, E]], tense: [[D, A, F]], pace: 9 },
  dread: { calm: [[D, Eb, Ab], [Db, D, G]], tense: [[D, Eb, Ab, A]], pace: 16 },
  choice: { calm: [[D, A, E, G]], tense: [[D, A, E, G]], pace: 60 },
  take: { calm: [[D, F, A], [Bb, D, F], [G, Bb, D], [Eb, G, Bb], [D, F, A]], tense: [[D, F, A]], pace: 8 },
  release: { calm: [[Bb, D, F, A], [G, Bb, D], [F, A, C], [D, A]], tense: [[D, A]], pace: 13 },
  pool: { calm: [[D, F, A, C, E], [Bb, D, F, A, C], [G, Bb, D, F, A], [A, D, E, G]], tense: [[D, F, A, C]], pace: 9 },
  title: { calm: [[D, A, E], [Bb, F, A], [G, D, A], [D, A, F]], tense: [[D, A, E]], pace: 14 },
};

// The colony's call: four notes that say "here", then nine seconds of listening. The last two notes are the answer,
// and nobody sings those until the end. [midi, seconds]
export const HOME = [[57, 1.3], [62, 1.7], [65, 2.1], [64, 2.6], [60, 2.0], [62, 4.5]];
export const ANSWER = [[48, 2.4], [50, 5]];
export const LISTEN = 9;

// Pure intervals above the root, in cents away from the piano. A choir without a piano drifts to these, and it aches more.
const PURE = [0, 12, 4, 16, -14, -2, -10, 2, 14, -16, -4, -12];
const NATURAL = [0, 5, 4, -2, -14, -29, -49, 2, 41, 6, -31, -12];

export const cents = (colour, root, pc) => (colour.natural ? NATURAL : PURE)[(pc - root + 12) % 12];
export const SCALE = [0, 2, 4, 5, 7, 9, 10]; // D minor, the plain old one
export const pcOf = (m) => ((Math.round(m) % 12) + 12) % 12;

// Where each successive singer stands: [lowest, highest]. The first is a lone alto, then the choir grows down and up.
export const SEATS = [[60, 70], [50, 60], [64, 74], [43, 53], [55, 65], [67, 77], [48, 58], [38, 48], [59, 69], [70, 79], [52, 62], [36, 45]];

// Picks a pitch for every singer. Small steps, no crowding, everyone near the note that is theirs if the chord allows it.
export function voiceLead(singers, chord) {
  const taken = [], missing = new Set(chord), wild = singers.length < 3 ? 3 : 1; // one voice alone has to wander, or it is only a tone
  for (const s of singers) {
    let best = s.note, cost = Infinity;
    for (let m = s.lo; m <= s.hi; m++) {
      const pc = pcOf(m); if (!chord.includes(pc)) continue;
      let c = Math.random() * wild + (m === s.note ? 0.8 + wild * 0.5 : 0) + (s.note ? Math.abs(m - s.note) * 0.9 : Math.abs(m - (s.lo + s.hi) / 2) * 0.25);
      if (s.note && Math.abs(m - s.note) > 5) c += 4;
      const away = Math.min((pc - s.home + 12) % 12, (s.home - pc + 12) % 12); c += away * 0.35;
      if (missing.has(pc)) c -= 1.6;
      for (const t of taken) { const d = Math.abs(t - m); if (d === 0) c += 2.6; else if (d === 1) c += 5; else if (d === 2) c += m < 55 ? 4 : 1; else if (d < 5 && Math.min(m, t) < 48) c += 3; }
      if (c < cost) { cost = c; best = m; }
    }
    s.next = best; taken.push(best); missing.delete(pcOf(best));
  }
  return singers;
}
