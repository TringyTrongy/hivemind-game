import tank from './01-tank.js';
import quarters from './02-quarters.js';
import engine from './03-engine.js';
import hold from './04-hold.js';
import dive from './05-dive.js';
import weather from './06-weather.js';
import bridge from './07-bridge.js';
import moonpool from './08-moonpool.js';
import test from './test.js';

// The decks in the order they are played. The test room comes last and is only opened with ?level=test.
export const LEVELS = [tank, quarters, engine, hold, dive, weather, bridge, moonpool, test];
