import { controlsFor } from '../input.js';
import { escapeHtml } from './dom.js';

// Small line drawings for the thumb buttons and prompts, all on a 24 grid.
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  thread: svg('<circle cx="16.5" cy="7" r="3.2"/><path d="M14 9.5C10 12 13 15 9 17s-5 1-6 3"/><circle cx="16.5" cy="7" r=".6" fill="currentColor"/>'),
  surge: svg('<path d="M3 7h7M2 12h9M3 17h7M13 5l7 7-7 7"/>'),
  dim: svg('<path d="M4 9c3 5 13 5 16 0M7 12.6 5.6 15M12 13.6v2.8M17 12.6l1.4 2.4"/>'),
  hum: svg('<circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M8.2 15.8a5.4 5.4 0 0 1 0-7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5 19a9.9 9.9 0 0 1 0-14M19 5a9.9 9.9 0 0 1 0 14"/>'),
  shed: svg('<path d="M8.5 5C5 5 3 8 3 11s2 5 5 5 4-2 4.5-4.5S12 5 8.5 5Z"/><circle cx="18" cy="17" r="2.6"/><path d="M12.5 13.5l2.5 2"/>'),
  minds: svg('<circle cx="7" cy="8" r="2.6"/><circle cx="17" cy="8" r="2.6"/><path d="M12 20c0-4-5-3-5-7M12 20c0-4 5-3 5-7M12 20v-3"/>'),
  use: svg('<path d="M8 12V6.2a1.6 1.6 0 0 1 3.2 0V11m0-1.5a1.6 1.6 0 0 1 3.2 0V11m0-.5a1.6 1.6 0 0 1 3.2 0V15c0 3.5-2 5.5-5 5.5-2.7 0-4-1.2-5.2-3.3L5 13.7c-.7-1.5 1-2.7 2.2-1.5L8 13"/>'),
  fire: svg('<circle cx="12" cy="12" r="6"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>'),
  release: svg('<circle cx="16.5" cy="7" r="3.2"/><path d="M13 11l-1.5 1.2M4 20c1-2 3-1.5 4.5-3"/><path d="M8 11l5 6"/>'),
  cycle: svg('<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18.5 3v4h-4M5.5 21v-4h4"/>'),
  all: svg('<circle cx="5.5" cy="8" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18.5" cy="8" r="2"/><path d="M3 18c0-6 5-6 5 0M9.5 17c0-7 5-7 5 0M16 18c0-6 5-6 5 0"/>'),
  map: svg('<path d="M2 14h20l-3 6H5zM9 14V8h5v6M11.5 8V4"/>'),
  pause: svg('<path d="M9 5v14M15 5v14"/>'),
  finger: svg('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/>'),
  thumb: svg('<circle cx="12" cy="12" r="9" stroke-dasharray="2 3"/><circle cx="14.5" cy="10" r="4"/>'),
};

const mouse = (part) => `<span class="glyph mouse">${svg(`<rect x="6" y="2.5" width="12" height="19" rx="6"/><path d="M6 10h12M12 2.5V10"/>${{ left: '<path class="on" d="M6 10V8.5a6 6 0 0 1 6-6V10z"/>', right: '<path class="on" d="M18 10V8.5a6 6 0 0 0-6-6V10z"/>', middle: '<rect class="on" x="10.8" y="4.5" width="2.4" height="4.5" rx="1.2"/>' }[part]}`)}</span>`;
const NAMES = { Space: 'Space', Tab: 'Tab', Escape: 'Esc', Enter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', Backspace: 'Back', CapsLock: 'Caps', Mouse0: 'Left button', Mouse1: 'Wheel', Mouse2: 'Right button' };
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '\u2191', '\u2193', '\u2190', '\u2192'], SONY = ['\u2715', '\u25cb', '\u25a1', '\u25b3', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options'];

// On a French keyboard the key at KeyW says Z. Ask the browser when it knows.
let layout = null;
navigator.keyboard?.getLayoutMap?.().then((m) => { layout = m; }, () => {});
export const keyName = (code) => NAMES[code] || layout?.get(code)?.toUpperCase() || code.replace(/^(Key|Digit|Numpad)/, '');
const cap = (label, cls = '') => `<kbd class="glyph ${cls}">${escapeHtml(label)}</kbd>`;
const TOUCH = { flow: 'thumb', move: 'thumb', walk: 'thumb', reach: 'finger', eat: 'finger' }, STICKS = { move: 'L', flow: 'L', walk: 'L', aim: 'R' };

// The button for an action, drawn for whatever the player is holding.
export function glyph(input, action) {
  if (input.device === 'touch') return `<span class="glyph icon">${ICONS[TOUCH[action] || action] || ''}</span>`;
  if (input.device === 'pad') {
    if (STICKS[action]) return `<span class="glyph round stick-${STICKS[action]}">${STICKS[action]}</span>`;
    const n = +(controlsFor(action, input.settings).find((c) => c.startsWith('Pad')) || (action === 'shed' ? 'Pad1' : 'Pad0')).slice(3);
    const sony = /054c|dualsense|dualshock|playstation/i.test(input.pad.raw?.id || ''), name = (sony && SONY[n]) || XBOX[n];
    return `<span class="glyph ${n < 4 ? 'round' : 'cap'}">${name}</span>`;
  }
  if (action === 'flow') return mouse('left');
  if (action === 'reach') return mouse('right');
  if (action === 'reachkey') return cap(keyName(controlsFor('reach', input.settings)[0]));
  if (action === 'fire') return mouse('left');
  if (action === 'move' || action === 'walk') return ['up', 'left', 'down', 'right'].map((a) => cap(keyName(controlsFor(a, input.settings)[0]), 'tight')).join('');
  return cap(keyName(controlsFor(action, input.settings)[0]));
}
