import { el } from './dom.js';
import { stencil } from './stencil.js';

// Shown when the game cannot start or keeps failing. It needs nothing but the page itself.
export function showError(err) {
  if (document.querySelector('.screen.error')) return;
  const gl = err?.code === 'no-webgl2', root = document.getElementById('ui');
  const words = gl ? ['This browser cannot draw the ship. The game needs WebGL 2.', 'Update the browser, or turn on hardware acceleration in its settings, then load the page again.'] : ['Something on board gave way. Your place at the last nest is kept.', 'Load the page again to go on from there.'];
  root.append(el('section.screen.error', { role: 'alert' }, el('header', { html: stencil(gl ? 'No light' : 'Man overboard') }), ...words.map((w) => el('p.note', w)), el('nav', el('button.item', { type: 'button', onclick: () => location.reload() }, el('span', 'Load again'))), gl ? null : el('pre', String(err?.stack || err).slice(0, 600))));
  root.querySelector('.screen.error button').focus();
}
