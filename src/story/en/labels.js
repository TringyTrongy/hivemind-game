// Everything the interface says in its own voice. Nested here, asked for as `labels('menu.play')`.
// {key} is replaced by the control the player really has. An array is a set of versions.
const deck = (number, name, epigraph, source, time) => ({ number, name, epigraph, source, time });

export const LABELS = {
  title: { name: 'With All Hands', tagline: 'You are the thing they pulled up.' },
  menu: {
    play: 'Begin', continue: 'Continue', newGame: 'Start again', chapters: 'Decks', settings: 'Settings', keepsakes: 'Keepsakes', crew: 'Crew list', credits: 'Credits', resume: 'Resume', restart: 'Back to the last nest', quit: 'Leave to title', back: 'Back', yes: 'Yes', no: 'No',
    sure: 'Start again? The night so far will be forgotten.', paused: 'Paused', skip: 'Hold {key} to skip', anyKey: 'Press any key', click: 'Click to begin', headphones: 'Best with headphones, in the dark.', loading: 'Hauling up',
  },
  settings: {
    sound: 'Sound', master: 'Volume', music: 'Choir and music', effects: 'Effects', voices: 'Voices', picture: 'Picture', quality: 'Quality', low: 'Low', medium: 'Medium', high: 'High', auto: 'Auto', brightness: 'Brightness',
    controls: 'Controls', remap: 'Change keys', pressKey: 'Press the new key', reset: 'Reset to default', sensitivity: 'Aim sensitivity',
    access: 'Accessibility', shake: 'Screen shake', flashes: 'Bright flashes', outline: 'Outline people and objects', textSize: 'Text size', captions: 'Captions', holdGrab: 'Hold to grab', holdThread: 'Hold to thread', hold: 'Hold', toggle: 'Toggle', on: 'On', off: 'Off',
    assist: 'Assist', assistNote: 'Use any of these whenever you like. Nothing is locked or marked.', extraLights: 'Extra lights', slowCrew: 'Slower crew', noDamage: 'No damage',
  },
  ability: {
    move: { name: 'Move', desc: 'Flow along anything you can touch.' },
    reach: { name: 'Reach', desc: 'Take hold of people, lamps, levers and hatches.' },
    hum: { name: 'Hum', desc: 'Call out. See who is near, and the way on.' },
    thread: { name: 'Thread', desc: 'Get inside a mind and use its hands. Costs one light until you leave.' },
    surge: { name: 'Surge', desc: 'Burst forward. Breaks planks, lamps and nerve.' },
    dim: { name: 'Dim', desc: 'Put your lights out. Move slowly and nobody sees you.' },
    chorus: { name: 'Chorus', desc: 'Hold up to three minds, and move them as one.' },
    allhands: { name: 'All Hands', desc: 'Hold everyone.' },
    shed: { name: 'Shed', desc: 'Leave a light behind and come back for it.' },
    learned: 'You remember how to',
  },
  // Exact, plain instructions shown beside the creature's own words.
  hint: {
    move: '{key} to move. Stay near walls, floors and ceilings.', push: 'Move into the cracked glass.', grab: 'Aim and hold {key} to grab. Release to throw.', eat: 'Pull them in to your body to eat.', lamp: 'Grab a lamp to break it.', grate: 'Grab the grating and hold to pull it off.',
    hum: '{key} to hum: see people and the way on through walls.', thread: 'Aim at a person and hold {key} to thread them.', host: 'Move to walk and climb. {key} to use things.', call: '{key} with nothing near: call someone over.', release: '{key} to let go of them.', fire: '{key} to shoot or strike.',
    surge: '{key} to surge.', dim: 'Hold {key} to dim. Move slowly.', shed: '{key} to leave a light behind.', cycle: '{key} to switch between minds and your body.', all: '{key} to move everyone together.', map: '{key} for the map.', wisp: 'Touch a lost light to take it back.', nest: 'Rest in a nest to heal and save.', heavy: 'Needs six lights.', narrow: 'Four lights or fewer.', helm: 'Hold {key} at the wheel to turn the ship.', chains: 'Move everyone to the chains, then {key}.', dive: 'Swim down to go home.',
  },
  deck: {
    tank: deck('1', 'The Tank', 'Please do not tap the glass.', 'Notice, wet lab', '00:10'),
    quarters: deck('2', 'Crew Quarters', 'The dryer is not a cupboard.', 'Notice, crew laundry', '00:30'),
    engine: deck('3', 'Engine Room', 'If she knocks, wake me. If she stops, don\'t bother.', 'R. Kalniņa, on the control room door', '01:10'),
    hold: deck('4', 'The Flooded Hold', 'In minus out should equal dry.', 'H. Nishida, pump log, inside cover', '02:00'),
    dive: deck('', 'The Dive', '640 metres. Weather fair. Diver in good spirits.', 'Dive log, first line', 'Two days ago, 05:10'),
    weather: deck('5', 'Weather Deck', 'One hand for yourself and one for the ship.', 'Said to every new hand', '03:00'),
    bridge: deck('6', 'The Bridge', 'Course 085. Do not alter without waking me.', 'J. Baros, standing orders', '04:00'),
    hands: deck('7', 'All Hands', 'All hands: every soul aboard, no exceptions.', 'Seaman\'s pocket glossary', '05:10'),
  },
  // Shown while the last nest gathers you up again.
  death: [
    'The lights go out one at a time.', 'Something small is left in the nest. It begins again.', 'They swept the floor. They missed a piece.', 'Dark, and then the nest, and then the hum.',
    'For a moment nobody was humming.', 'It is hard to finish off something that is many.', 'The nest kept your place.', 'You come back with the same names.', 'Still here. Say it. Here.', 'Somewhere in the ship a wet thing wakes.',
  ],
  map: {
    title: 'M.V. Perpetua', you: 'You', host: 'Someone you hold', nest: 'Nest', sleepingNest: 'Nest, not yet woken', egg: 'Light left behind', exit: 'Way on', objective: 'Go here', keepsake: 'Keepsake', unexplored: 'Not yet seen', taken: 'Yours', lit: 'Theirs', done: 'Passed', here: 'You are on this deck',
    door: { white: 'White door: anyone aboard', orange: 'Orange door: technicians, guards, officers', navy: 'Navy door: officers', red: 'Red door: the captain', heavy: 'Heavy hatch: six lights', plank: 'Planks: Surge', grate: 'Grating: pull it', narrow: 'Pipe: four lights or fewer', glass: 'Glass' },
  },
  hud: { lights: 'Lights', lent: 'Lent out', energy: 'Breath', holding: 'Holding', body: 'Your body', all: 'Everyone', seen: 'Seen', bodyFound: 'They have found your body', use: 'Use', call: 'Call', letGo: 'Let go', tooHeavy: 'Too heavy', noCard: 'Wrong card', locked: 'Locked', tooFar: 'Too far', full: 'Hands full', tooSmall: 'Not enough light to share', nobody: 'Nobody there' },
  toast: { nest: 'Nest woken', saved: 'Remembered', keepsake: 'Keepsake found', keepsakes: '{a} of {b} keepsakes', fullLights: 'You cannot hold any more' },
  kind: { hand: 'Deckhand', cook: 'Cook', tech: 'Technician', officer: 'Officer', guard: 'Guard', burner: 'Welder', suit: 'The Suit', operator: 'Operator', captain: 'Captain' },
  crew: { title: 'Crew list', aboard: 'Aboard', taken: 'With you', dead: 'Dead', spared: 'Worn, and let go', unmet: 'Not met yet' },
  stats: { title: 'The night so far', time: 'Time', eaten: 'Taken in', worn: 'Worn', spared: 'Let go', killed: 'Killed', deaths: 'Times gathered up again', keepsakes: 'Keepsakes' },
  caption: {
    scream: '[scream]', shot: '[gunshot]', alarm: '[alarm]', lamp: '[glass breaks]', door: '[door]', smash: '[something breaks]', explode: '[explosion]', thunder: '[thunder]', hum: '[hum: four notes]', answer: '[far off: four notes]', engine: '[engine beating]', engineStop: '[the engine stops]', splash: '[splash]', steam: '[steam]', flame: '[torch roars]', footsteps: '[footsteps]', choir: '[a new voice joins]', metal: '[metal groans]', radio: '[radio static]',
  },
  end: { hold: 'You held on.', letgo: 'You let go.', alone: 'There was no one left to choose for.', again: 'Another night' },
};
