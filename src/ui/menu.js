import { el } from './dom.js';

// The parts every screen is made of. Each is a real button, so mouse, touch, keys and screen readers work alike;
// `adjust` is what left and right do on it.
export const item = (label, onclick, note, attrs = {}) => el('button.item', { onclick, type: 'button', ...attrs }, el('span', label), note ? el('em', note) : null);

const row = (cls, label, value, adjust, note) => {
  const b = el('button.row.' + cls, { type: 'button' }, el('span.label', label, note ? el('small', note) : null), el('i.dots'), value);
  b.adjust = adjust;
  return b;
};

export function choice(label, options, get, set, note) {
  const value = el('span.value'), at = () => Math.max(0, options.findIndex(([v]) => v === get())), show = () => { value.textContent = options[at()][1]; b.setAttribute('aria-label', `${label}: ${options[at()][1]}`); };
  const move = (d, wrap) => { const n = at() + d; set(options[wrap ? (n + options.length) % options.length : Math.max(0, Math.min(options.length - 1, n))][0]); show(); };
  const b = row('choice', label, value, (d) => move(d), note);
  b.addEventListener('click', () => move(1, true)); show();
  return b;
}
export const toggle = (label, get, set, note) => choice(label, [[false, 'off'], [true, 'on']], get, set, note);

// A level is shown the way the creature counts: a row of ten lights.
export function level(label, get, set, max = 1, note, min = 0) {
  const lights = Array.from({ length: 10 }, () => el('i')), value = el('span.lights', lights), at = () => Math.round(((get() - min) / (max - min)) * 10), show = () => { const n = at(); lights.forEach((l, i) => l.classList.toggle('on', i < n)); b.setAttribute('aria-valuenow', n); };
  const to = (n) => { set(min + (Math.max(0, Math.min(10, n)) / 10) * (max - min)); show(); };
  const b = row('level', label, value, (d) => to(at() + d), note);
  b.setAttribute('role', 'slider'); b.setAttribute('aria-valuemin', 0); b.setAttribute('aria-valuemax', 10); b.setAttribute('aria-label', label);
  const pick = (e) => { const r = value.getBoundingClientRect(); to(Math.round(((e.clientX - r.left) / r.width) * 10)); };
  value.addEventListener('pointerdown', (e) => { pick(e); value.setPointerCapture(e.pointerId); });
  value.addEventListener('pointermove', (e) => { if (e.buttons) pick(e); });
  b.addEventListener('click', (e) => { if (!e.detail) to((at() + 1) % 11); }); // Enter steps it on
  show();
  return b;
}

const usable = (screen) => [...screen.querySelectorAll('button:not([disabled])')].filter((b) => b.offsetParent && !b.classList.contains('quiet'));

// One step with the arrows, the stick or the cross.
export function moveFocus(screen, dir) {
  const list = usable(screen), at = document.activeElement, i = list.indexOf(at);
  if (i < 0) { list[0]?.focus(); return; }
  if ((dir === 'left' || dir === 'right') && at.adjust) { at.adjust(dir === 'left' ? -1 : 1); return; }
  const from = at.getBoundingClientRect(), cx = from.left + from.width / 2, cy = from.top + from.height / 2;
  const vertical = dir === 'up' || dir === 'down', sign = dir === 'up' || dir === 'left' ? -1 : 1;
  let best = null, bd = Infinity; // the nearest one that way
  for (const b of list) {
    if (b === at) continue;
    const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, along = (vertical ? dy : dx) * sign, across = Math.abs(vertical ? dx : dy);
    if (along < 4 || (!vertical && across > 60)) continue;
    const d = along + across * (vertical ? 0.35 : 3);
    if (d < bd) { bd = d; best = b; }
  }
  if (!best && vertical) best = sign > 0 ? list[0] : list[list.length - 1];
  best?.focus(); best?.scrollIntoView({ block: 'nearest' });
}
export const firstFocus = (screen) => (screen.querySelector('[data-first]') || usable(screen)[0])?.focus({ preventScroll: true });
