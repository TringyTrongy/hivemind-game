// Short interface words. Story, speech and thoughts come from src/story/; these are only labels and hints.
export const KINDS = { hand: 'deckhand', cook: 'cook', tech: 'technician', operator: 'operator', officer: 'officer', guard: 'guard', burner: 'welder', suit: 'diving suit', captain: 'captain' };
export const THINGS = { crate: 'crate', barrel: 'barrel', fuel: 'fuel drum', chair: 'chair', pot: 'pot', tray: 'tray', toolbox: 'toolbox', extinguisher: 'extinguisher', gascan: 'gas can', bucket: 'bucket', anchor: 'anchor', fish: 'fish', bag: 'bag', bottle: 'bottle', monitor: 'monitor', gun: 'gun', lever: 'lever', valve: 'valve', breaker: 'breaker', panel: 'panel', radio: 'radio', alarm: 'alarm' };
export const DOORS = { grate: 'grating', heavy: 'heavy hatch', plank: 'planks', glass: 'glass', clear: 'card door', slide: 'door', bulk: 'bulkhead' };
export const CARDS = { white: '#e6e2d2', orange: '#f08a3c', navy: '#5b7fc4', red: '#d8483a' };

// One lesson per verb: the button, what it does, and what happens if you do it.
export const LESSONS = {
  flow: ['flow', 'hold, and flow toward the light', { touch: 'push, and flow', pad: 'flow' }],
  move: ['move', 'flow'],
  reach: ['reach', 'hold to reach', { touch: 'touch and hold to reach' }],
  eat: ['reach', 'keep hold, bring them to the heart', { touch: 'keep still, and draw them in', pad: 'keep hold, let the stick rest' }],
  throw: ['reach', 'swing it, then let go'],
  lamp: ['reach', 'put the light out'],
  device: ['reach', 'pull it'],
  thread: ['thread', 'hold, and become them'],
  walk: ['walk', 'walk in them'],
  use: ['use', 'use their hands'],
  call: ['use', 'call someone over'],
  fire: ['fire', 'fire'],
  release: ['release', 'let them go'],
  cycle: ['cycle', 'the next mind, or the body'],
  all: ['all', 'move together'],
  surge: ['surge', 'surge, and break through'],
  dim: ['dim', 'hold, and go dark', { touch: 'go dark' }],
  hum: ['hum', 'hum, and hear the way'],
  shed: ['shed', 'too big for the pipe. leave a light behind', { pad: 'hold: too big for the pipe. leave a light behind' }],
  letone: ['shed', 'let one of them go'],
  map: ['map', 'see the whole ship'],
};
export const SOUNDS = { lamp_break: 'glass breaks', door_break: 'metal tears', explode: 'explosion', scream: 'a scream', shot: 'gunfire', alarm: 'alarm bell', steam: 'steam hisses', thunder: 'thunder', hum: 'a low hum', nest_wake: 'many small voices', splash: 'a splash', fall_body: 'a body falls', spotted: 'someone shouts', host_die: 'a voice stops', engine: 'the engine changes', door: 'a door slides' };
