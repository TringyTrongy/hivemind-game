// The crew list of M.V. Perpetua. Names and facts only; what they say lives in en/.
// Level designers: copy `id`, `name`, `kind` into the legend, add `named: true` and `voice: 'taken.<id>'`.
// `clear` and `weapon` are given only where they differ from the kind's usual ones in humans.js.
// `want`, `fear` and `ties` are for us, so that everyone who places or animates a person knows them.
const p = (deck, id, name, kind, role, want, fear, ties = {}, more = {}) => ({ id, name, kind, deck, role, want, fear, ties, ...more });

export const CREW = [
  // 1. The Tank
  p(1, 'jiayi', 'Jiayi Wen', 'tech', 'lab technician, nights', 'to be told what is in the tank', 'that it knows her knock', { oddny: 'shares the night shift and one good chair' }, { job: 'work' }),
  p(1, 'bastien', 'Bastien Caron', 'hand', 'tank cleaner', 'somebody to read his report about the glass', 'water over his head; he cannot swim', { rui: 'the bet: Bastien says it is one animal' }, { job: 'work' }),
  p(1, 'oddny', 'Oddny Moe', 'tech', 'sound recordist', 'one clean minute of the hum', 'the part of the tape where it answers her', { hanneke: 'sends her every tape', jiayi: 'night shift' }, { job: 'work' }),
  p(1, 'pilar', 'Pilar Etxeberria', 'hand', 'lab hand', 'ten minutes with her eyes shut', 'being woken with bad news again', { ewan: 'taught him to knit' }, { job: 'sleep' }),
  p(1, 'yaw', 'Yaw Boateng', 'guard', 'guard on the tank door', 'to be home for his sister\'s wedding on the ninth', 'that the door is locked from the wrong side', { halvard: 'cabin mates; chess by note' }, { job: 'guard' }),

  // 2. Crew Quarters
  p(2, 'nilo', 'Nilo Dacanay', 'hand', 'mess boy, nineteen at midnight', 'to be taken seriously', 'the noise in the vents that nobody else hears', { dragan: 'the cake is his', sione: 'got him the job' }),
  p(2, 'dragan', 'Dragan Ilić', 'cook', 'cook', 'nineteen candles; he has eleven', 'an empty chair at breakfast', { nilo: 'fusses over him', marisol: 'does not know she is leaving' }, { job: 'work' }),
  p(2, 'marisol', 'Marisol Quispe', 'cook', 'second cook', 'to give Dragan her letter of notice', 'his face when he reads it', { dragan: 'the letter not sent' }, { job: 'work' }),
  p(2, 'ewan', 'Ewan Baird', 'hand', 'deckhand, off watch', 'to finish one sock', 'sleeping through something important', { pilar: 'she taught him to knit' }, { job: 'sleep' }),
  p(2, 'farida', 'Farida Karimova', 'tech', 'medic', 'thirty-one hours, so Emrys sees a surgeon', 'that he is not ill', { emrys: 'her patient', captain: 'gave her the number thirty-one' }),
  p(2, 'hollis', 'Hollis Grant', 'guard', 'guard, crew corridor', 'solid ground and a dog', 'boats', { pavlo: 'came aboard with him' }, { job: 'patrol' }),

  // 3. Engine Room
  p(3, 'arul', 'Arul Selvam', 'tech', 'second engineer', 'the engine to run until his pension', 'silence', { ruta: 'sixteen years on the same watch' }, { job: 'work' }),
  p(3, 'ruta', 'Ruta Kalniņa', 'officer', 'chief engineer', 'four months of wages for her people', 'having to tell them', { arul: 'sixteen years', captain: 'the only one who shouts at her' }),
  p(3, 'desta', 'Desta Haile', 'burner', 'welder', 'a clean seam', 'what the plates look like when the light catches them', { ibrahim: 'brothers-in-law; not speaking since Lagos' }, { job: 'patrol' }),
  p(3, 'zainab', 'Zainab Lawal', 'hand', 'wiper, first voyage', 'to stop being sick', 'telling her father he was right about the sea', { arul: 'he is teaching her the valves' }, { job: 'work' }),
  p(3, 'abel', 'Abel Nunes', 'hand', 'oiler', 'to win back his radio at cards', 'the bilge at night', { hollis: 'who has his radio' }, { job: 'work' }),
  p(3, 'goran', 'Goran Petkov', 'guard', 'guard, lower platforms', 'to be posted anywhere cool', 'fire', { desta: 'keeps well away from the torch' }, { job: 'patrol' }),

  // 4. The Flooded Hold
  p(4, 'rui', 'Rui Tavares', 'hand', 'cargo hand', 'twenty from Bastien', 'being right', { bastien: 'the bet: Rui says it is many' }),
  p(4, 'sione', 'Sione Latu', 'hand', 'cargo hand', 'Nilo to have a better job than this', 'the stacks shifting', { nilo: 'his cousin\'s boy; owes him a present' }, { job: 'work' }),
  p(4, 'haru', 'Haru Nishida', 'tech', 'pump technician', 'the water level to agree with his sums', 'that the hold is filling from the inside', { arul: 'swaps parts and insults by phone' }, { job: 'work' }),
  p(4, 'ottilie', 'Ottilie Krantz', 'operator', 'pilot of the ROV, which she calls Biscuit', 'to bring Biscuit home', 'the dive tape, which she has watched forty times', { emrys: 'was his eyes on the dive' }, { job: 'sit' }),
  p(4, 'imke', 'Imke Visser', 'officer', 'second mate', 'to be the calm one', 'that she is only the quiet one', { cosmin: 'engaged; nobody is supposed to know' }),
  p(4, 'emrys', 'Emrys Pryce', 'hand', 'diver; he found you', 'to go back down', 'that they will make him well', { carys: 'his sister', farida: 'his medic' }, { job: 'sleep', weapon: null }),

  // 5. Weather Deck
  p(5, 'brid', 'Bríd Tierney', 'officer', 'bosun', 'everyone clipped on, everyone counted', 'a count that comes up short', { joaquim: 'gave him the order to lift' }),
  p(5, 'joaquim', 'Joaquim Sá', 'hand', 'crane driver', 'to forget how the line felt', 'that something pulled back', { brid: 'gave him the order to lift' }, { job: 'sit' }),
  p(5, 'halvard', 'Halvard Eide', 'guard', 'guard who will not shoot', 'nobody else hurt', 'his own rifle', { yaw: 'cabin mates; chess by note' }, { weapon: null }),
  p(5, 'pavlo', 'Pavlo Hrytsenko', 'guard', 'guard, fore deck', 'an enemy he can understand', 'the faces of the ones who come back', { hollis: 'came aboard with him' }, { job: 'patrol' }),
  p(5, 'lindiwe', 'Lindiwe Dube', 'hand', 'lookout', 'one person to believe her', 'the lights under the ship, which keep up', { win: 'reported it to her three times' }),
  p(5, 'ibrahim', 'Ibrahim Sesay', 'burner', 'welder, deck gang', 'to say sorry first', 'saying sorry first', { desta: 'brothers-in-law; not speaking since Lagos' }, { job: 'patrol' }),

  // 6. The Bridge
  p(6, 'win', 'Winifred Tan', 'operator', 'radio officer; the voice on every deck', 'one deck to answer', 'dead air', { lindiwe: 'logged her three reports' }, { job: 'sit' }),
  p(6, 'cosmin', 'Cosmin Radu', 'officer', 'chief mate', 'Imke to pick up the phone', 'that he will be asked to choose', { imke: 'engaged; nobody is supposed to know', captain: 'would follow her anywhere, and has' }),
  p(6, 'nazim', 'Nazim Demir', 'hand', 'helmsman', 'to hold zero-eight-five', 'letting go of the wheel', { captain: 'she told him to hold it' }, { job: 'work' }),
  p(6, 'hanneke', 'Hanneke Rooij', 'tech', 'marine biologist; she has understood', 'to put you back', 'that she is too late to say sorry', { oddny: 'heard it in her tapes', captain: 'has asked her twice to turn round' }),
  p(6, 'carys', 'Carys Pryce', 'suit', 'standby diver, in the second suit', 'her brother in a hospital', 'the sound he makes, because she knows the tune', { emrys: 'her brother' }),
  p(6, 'captain', 'Judit Baros', 'captain', 'captain', 'every one of them home', 'that she already chose, on the day of the dive', { emrys: 'hauled you up because it was the only way to haul him up' }),

  // 7. All Hands
  p(7, 'anselm', 'Anselm Weir', 'hand', 'moon pool winchman', 'to be told to open it', 'to be told to open it', { joaquim: 'worked the doors while he worked the crane' }, { job: 'sit' }),
];

export const firstName = (c) => (c.id === 'captain' ? 'Captain Baros' : c.name.split(' ')[0]);
const byId = new Map(CREW.map((c) => [c.id, c]));
const byName = new Map(CREW.flatMap((c) => [[c.id, c], [c.name, c], [c.name.split(' ')[0], c], [firstName(c), c]]));

export const crew = (id) => byId.get(id) || null;
// Accepts an id, a full name or a first name, as the sim's lists may hold any of them.
export const crewNamed = (name) => byName.get(name) || null;
export const crewOn = (deck) => CREW.filter((c) => c.deck === deck);
