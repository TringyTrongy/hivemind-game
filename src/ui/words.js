// Short interface words. Story, speech and thoughts come from src/story/; these are only labels and hints.
import { labels } from '../story/story.js';

export const KINDS = Object.fromEntries(['hand', 'cook', 'tech', 'operator', 'officer', 'guard', 'burner', 'suit', 'captain'].map((k) => [k, (labels('kind.' + k) || k).toLowerCase()]));
export const THINGS = { crate: 'crate', barrel: 'barrel', fuel: 'fuel drum', chair: 'chair', pot: 'pot', tray: 'tray', toolbox: 'toolbox', extinguisher: 'extinguisher', gascan: 'gas can', bucket: 'bucket', anchor: 'anchor', fish: 'fish', bag: 'bag', bottle: 'bottle', monitor: 'monitor', gun: 'gun', lever: 'lever', valve: 'valve', breaker: 'breaker', panel: 'panel', radio: 'radio', alarm: 'alarm' };
export const DOORS = { grate: 'grating', heavy: 'heavy hatch', plank: 'planks', glass: 'glass', clear: 'card door', slide: 'door', bulk: 'bulkhead' };
export const CARDS = { white: '#e6e2d2', orange: '#f08a3c', navy: '#5b7fc4', red: '#d8483a' };

// One lesson per verb: the button, what to do with it and what for, and other words for other hands.
export const LESSONS = {
  move: ['move', 'move', { touch: 'left thumb: move' }],
  reach: ['reach', 'point at them and hold', { touch: 'touch them and hold', pad: 'hold, to take them' }],
  eat: ['reach', 'keep holding. bring them in to you', { touch: 'keep still, and they are drawn in', pad: 'keep holding, let the stick rest' }],
  throw: ['reach', 'swing it, then let go', { touch: 'flick, to throw it' }],
  lamp: ['reach', 'point at the lamp and hold', { touch: 'touch the lamp and hold', pad: 'hold, to put the lamp out' }],
  device: ['reach', 'point at the {thing} and hold', { touch: 'touch the {thing} and hold', pad: 'hold, to pull the {thing}' }],
  thread: ['thread', 'point at them and hold, to become them', { touch: 'hold, to become them', pad: 'hold, to become them' }],
  walk: ['walk', 'walk, and climb'],
  use: ['use', 'use the {thing}'],
  call: ['use', 'call someone over'],
  fire: ['fire', 'fire'],
  release: ['release', 'let them go'],
  cycle: ['cycle', 'the next mind, or the body'],
  all: ['all', 'move together'],
  surge: ['surge', 'break through'],
  dim: ['dim', 'hold to go dark. move slowly', { touch: 'go dark, and move slowly' }],
  hum: ['hum', 'hum, and see the way'],
  shed: ['shed', 'too big for the pipe: leave a light behind', { pad: 'hold: too big for the pipe, leave a light behind' }],
  knock: ['reach', 'tap at a wall, and somebody comes to look', { touch: 'tap a wall, and somebody comes to look', pad: 'tap: knock on the wall, and somebody comes' }],
  feast: [null, 'full of them. faster, stronger, while it lasts'],
  live: [null, 'the water is alive. do not touch it. they might'],
  greet: [null, 'they know this face. walk on before they look closer'],
  letone: ['shed', 'let one of them go'],
  map: ['map', 'see the whole ship'],
};
// What a new power says about its button, on the card that announces it.
export const GIFTS = { thread: 'thread', surge: 'surge', dim: 'dim', chorus: 'all', allhands: null };
export const SOUNDS = { lamp_break: 'glass breaks', knock: 'a knock on steel', feast: 'all of them, at once', shock: 'water crackles', door_break: 'metal tears', explode: 'explosion', scream: 'a scream', shot: 'gunfire', alarm: 'alarm bell', steam: 'steam hisses', thunder: 'thunder', hum: 'a low hum', nest_wake: 'many small voices', splash: 'a splash', fall_body: 'a body falls', spotted: 'someone shouts', host_die: 'a voice stops', engine: 'the engine changes', door: 'a door slides' };
