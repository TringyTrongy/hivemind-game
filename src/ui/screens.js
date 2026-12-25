import { el, clock } from './dom.js';
import { stencil } from './stencil.js';
import { shipPlan } from './ship.js';
import { drawPlan, mapLegend } from './map.js';
import { item, choice, toggle, level } from './menu.js';
import { glyph, keyName } from './glyphs.js';
import { controlsFor, rebind } from '../input.js';
import { paper, sentences } from './captions.js';
import { text, labels } from '../story/story.js';

const head = (title, sub) => el('header', { html: stencil(title) }, sub ? el('p.sub', sub) : null);
const back = (ui, label = 'Back') => item(label, () => ui.back(), null, { class: 'item back' });
const sheet = (name, ...kids) => el('section.screen.' + name, { role: 'dialog', 'aria-label': name }, el('div.draft', { 'aria-hidden': 'true', html: [9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => stencil(n)).join('') }), el('div.tide', { 'aria-hidden': 'true' }), ...kids);
const deckName = (l) => (l.deck > 0 && Number.isInteger(l.deck) ? `Deck ${l.deck}` : 'Two days ago');

// What we want now: in our words, and plainly underneath.
function want(ui) {
  const { sim } = ui.game, t = ui.captions.words(sim.objective, sim);
  return t ? el('div.wanted', el('p.want', t.lines[0]), t.plain ? el('p.note', t.plain) : null) : null;
}

// Every function here builds one screen: (ui, data) => node.
export const SCREENS = {
  title(ui) {
    const { flow } = ui.game, run = flow.savedRun(), started = run || flow.decks().some((l) => flow.isOpen(l));
    return sheet('title',
      el('div', el('h1', { 'aria-label': 'With All Hands' }, ...['With', 'All', 'Hands'].map((w) => el('span', { html: stencil(w) }))), el('p.tagline', labels('title.tagline') || '')),
      el('nav',
        run ? item('Continue', () => flow.resume(), `${deckName(run.def)}, ${run.def.name}`) : null,
        item('New game', () => (run ? ui.open('sure', { ask: 'Start again from the tank?', note: `Your place on ${run.def.name} will be lost. Decks you have reached stay open.`, yes: () => flow.newGame() }) : flow.newGame())),
        started ? item('Decks', () => ui.open('decks')) : null,
        item('Options', () => ui.open('options')), item('Credits', () => ui.open('credits'))),
      el(started ? 'p.foot' : 'p.foot.first', el('span.turn', 'Turn the screen on its side for a wider view. '), labels('menu.headphones') || ''));
  },

  sure(ui, { ask, note, yes }) {
    return sheet('sure', head(ask.replace('?', '')), el('p.note', note), el('nav', item('No, go back', () => ui.back()), item('Yes', yes)));
  },

  decks(ui) {
    const { flow, progress } = ui.game, decks = flow.decks(), open = decks.filter((l) => flow.isOpen(l)), plan = el('div.plan');
    const look = (l) => { plan.innerHTML = shipPlan({ at: placeOf(l), known: open.map(placeOf), ours: decks.filter((d) => progress.records[d.id]).map(placeOf) }); };
    look(open[open.length - 1] || decks[0]);
    const list = decks.map((l) => {
      const r = progress.records[l.id], ready = flow.isOpen(l), b = item(ready ? l.name : 'not reached', () => flow.startDeck(l), r ? `${clock(r.t)}, ${r.eaten} taken` : ready ? 'not finished' : '', { disabled: !ready });
      b.prepend(el('b', l.deck > 0 && Number.isInteger(l.deck) ? String(l.deck) : '\u2193'));
      b.addEventListener('focus', () => look(l));
      return b;
    });
    return sheet('decks', head('Decks', 'A deck starts from its beginning, as you first arrived there.'), plan, el('nav.list', ...list), back(ui));
  },

  pause(ui) {
    const { flow, sim, progress } = ui.game;
    return sheet('pause',
      head(sim.level.name), want(ui),
      el('nav',
        item('Go on', () => ui.closeAll(), null, { 'data-first': true }), item('The ship', () => ui.open('map')),
        progress.keepsakes.length ? item('Keepsakes', () => ui.open('keepsakes'), String(progress.keepsakes.length)) : null,
        item('Options', () => ui.open('options')),
        item('Back to the last nest', () => flow.lastNest()), item('Start this deck again', () => ui.open('sure', { ask: 'Start the deck again?', note: 'Everything done on this deck will be undone.', yes: () => flow.startDeck(sim.level) })),
        item('Leave', () => flow.leave(), 'keeps your place')));
  },

  map(ui) {
    const { flow, sim, progress } = ui.game, canvas = el('canvas.deckplan', { role: 'img', 'aria-label': 'Plan of the explored part of this deck' });
    const s = sheet('map', el('div.top', el('div.plan', { html: shipPlan({ at: placeOf(sim.level), known: flow.decks().filter((l) => flow.isOpen(l)).map(placeOf), ours: Object.keys(progress.records).map((id) => placeOf({ id })) }) }), el('div', head(sim.level.name, deckName(sim.level)), want(ui))), canvas, el('footer', mapLegend(sim), back(ui, 'Close')));
    s.tick = (t) => drawPlan(canvas, sim, t);
    return s;
  },

  keepsakes(ui) {
    const { progress, sim } = ui.game, page = el('article.sheet'), notes = progress.keepsakes.map((k) => [k, ui.captions.words(k, sim)]).filter(([, t]) => t);
    const show = (t) => page.replaceChildren(...paper(t));
    const list = notes.map(([, t]) => { const b = item(t.title || t.speaker || t.lines[0].slice(0, 28), () => show(t)); b.addEventListener('focus', () => show(t)); return b; });
    if (notes[0]) show(notes[0][1]); else page.append(el('p', 'Nothing kept yet.'));
    return sheet('keepsakes', head('Keepsakes', 'Things people had with them.'), el('div.split', el('nav.list', ...list), page), back(ui));
  },

  options(ui, { tab = 'Sound' } = {}) {
    const g = ui.game, s = g.settings, set = (o, k) => (v) => { o[k] = v; g.applySettings(); }, get = (o, k) => () => o[k];
    const lv = (label, o, k, max, note) => level(label, get(o, k), set(o, k), max, note), on = (label, o, k, note) => toggle(label, get(o, k), set(o, k), note), pick = (label, list, o, k, note) => choice(label, list, get(o, k), set(o, k), note);
    const holds = [['hold', 'hold'], ['toggle', 'press']];
    const light = brightness(s, g);
    const tabs = {
      Sound: () => [lv('Everything', s.volume, 'master'), lv('Music', s.volume, 'music'), lv('Ship and people', s.volume, 'sfx'), lv('Voices', s.volume, 'voice'), on('Write out sounds', s, 'soundCaptions', 'Speech is always written.')],
      Picture: () => [light, pick('Text size', [[0.85, 'small'], [1, 'normal'], [1.25, 'large'], [1.5, 'largest']], s, 'text'), pick('Detail', [['auto', 'automatic'], [0, 'lowest'], [1, 'low'], [2, 'high'], [3, 'highest']], s, 'quality'), lv('Screen shake', s, 'shake'), on('Flashes', s, 'flashes', 'Lightning, gunfire, the red edge.'), on('High contrast', s, 'contrast', 'Outlines on people and things you can use.'), document.fullscreenEnabled ? toggle('Full screen', () => !!document.fullscreenElement, () => ui.fullscreen()) : null],
      Controls: () => [pick('Reach', holds, s, 'reach'), pick('Thread', holds, s, 'thread'), pick('Dim', holds, s, 'dim'), pick('Sensitivity', [[0.6, 'low'], [0.8, 'lower'], [1, 'normal'], [1.3, 'higher'], [1.7, 'high']], s, 'sensitivity'), on('Vibration', s, 'vibrate'), ...keyRows(ui)],
      Assist: () => [on('Nothing hurts', s.assist, 'noDamage'), on('Half the harm', s.assist, 'soft'), on('Slower crew', s.assist, 'slowCrew'), on('Extra lights', s.assist, 'extraLights', 'Two more, from the next nest or deck.'), el('p.note', labels('settings.assistNote') || '')],
    };
    let screen = null;
    const body = el('div.rows'), names = Object.keys(tabs), bar = el('div.tabs', names.map((n) => el('button.tab', { type: 'button', onclick: () => show(n, true) }, n)));
    const show = (n, keep) => { tab = n; screen?.classList.toggle('see', n === 'Picture'); body.replaceChildren(...tabs[n]().filter(Boolean)); [...bar.children].forEach((b, i) => { b.classList.toggle('on', names[i] === n); b.setAttribute('aria-pressed', names[i] === n); }); body.scrollTop = 0; if (keep) bar.children[names.indexOf(n)].focus(); };
    screen = sheet('options', head('Options'), bar, body, back(ui));
    screen.turn = (d) => show(names[(names.indexOf(tab) + d + names.length) % names.length], true); // shoulder buttons
    screen.redo = () => show(tab);
    show(tab);
    return screen;
  },

  credits(ui, { ending } = {}) {
    let lines = [];
    try { lines = text('credits', {}).lines.map((l) => (typeof l === 'string' ? l : l.text)).filter((l) => l && !/^(credits|with all hands)$/i.test(l)); } catch { /* the fallback below */ }
    if (!lines.length) lines = ['Everything you saw and heard was made by code, in your browser.', 'Light, water and the body are drawn with three.js.', 'No crew were kept.'];
    return sheet('credits', head('With all hands'), el('div.roll', sentences(lines).map((l, i) => el('p', { style: { animationDelay: `${0.25 + i * (ending ? 0.9 : 0.12)}s` } }, l))), ending ? item('To the surface', () => ui.game.flow.title()) : back(ui));
  },

  // The crew list of the deck, and what became of it.
  complete(ui, { sim, taken, spared, time, kept, keepTotal, next }) {
    const people = sim.humans.filter((h) => h.name), others = sim.humans.length - people.length, state = (h) => (h.gone ? 'taken' : !h.alive ? 'lost' : h.threaded ? 'worn' : '');
    const figure = (n, label) => el('div', el('dt', label), el('dd', String(n)));
    return sheet('complete', head(sim.level.name, 'M.V. Perpetua, crew list'),
      el('ul.manifest', people.map((h) => el('li', { class: state(h) }, el('span', h.name), el('em', state(h) || 'aboard'))), others > 0 ? el('li', el('span', `and ${others} more`), el('em', '')) : null),
      el('dl', figure(taken, 'taken'), figure(spared, 'let go'), figure(clock(time), 'time'), keepTotal ? figure(`${kept} of ${keepTotal}`, 'keepsakes') : null),
      item(next ? 'Go on' : 'Go home', () => ui.game.flow.next(), next ? next.name : null));
  },

  // `eaten` and `spared` count the whole night. Whoever was still held at the end came along; whoever was let go there went up.
  ending(ui, { eaten, spared, held = 0, t }) {
    const { sim } = ui.game, { flags } = sim, how = flags['ending.take'] ? 'hold' : flags['ending.release'] ? 'letgo' : 'alone', came = eaten + (how === 'hold' ? held : 0), up = sim.humans.filter((h) => h.alive && !h.gone && !h.host).length;
    const line = (n, one, many) => el('div.count', el('strong', String(n)), el('p', n === 1 ? one : many));
    return sheet('ending', el('header', { html: stencil((labels('end.' + how) || '').replace('.', '')) }), line(came, 'voice went down with you', 'voices went down with you'), how === 'letgo' ? line(up || spared, 'went back up', 'went back up') : null,
      el('p.note', `${Math.max(1, Math.round(t / 60))} minutes aboard. ${spared} let go along the way.`), item('Go on', () => ui.open('credits', { ending: true })));
  },
};

// Brightness, with three shapes to set it by. On a wide screen the real picture shows beside it as well.
function brightness(s, g) {
  const shapes = [0.001, 0.007, 0.05].map((v) => [v, el('i')]), paint = () => shapes.forEach(([v, n]) => { const c = Math.round(255 * Math.pow(v * s.brightness, 1 / 2.2)); n.style.background = `rgb(${c * 0.8},${c},${c * 1.05})`; });
  paint();
  return el('div', level('Brightness', () => s.brightness, (v) => { s.brightness = v; g.applySettings(); paint(); }, 1.6, 'The first shape should be barely there.', 0.7), el('div.shapes', { 'aria-hidden': 'true' }, shapes.map(([, n]) => n)));
}

// Level files and the ship plan do not always use the same name for a deck.
const BY_DECK = { 1: 'tank', 2: 'quarters', 3: 'engine', 4: 'hold', 5: 'weather', 6: 'bridge', 7: 'hands' };
export const placeOf = (l) => (l.id === 'dive' || (l.deck && !Number.isInteger(l.deck)) ? 'dive' : BY_DECK[l.deck] || ({ moonpool: 'hands' }[l.id] ?? l.id));

const KEY_LABELS = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', reach: 'Reach', eat: 'Eat, or pull what is near', thread: 'Thread', surge: 'Surge', dim: 'Dim', hum: 'Hum', shed: 'Leave a light', use: 'Use, or call over', all: 'All together', release: 'Let go', cycle: 'Next mind', map: 'Map' };

function keyRows(ui) {
  const { settings: s, input } = ui.game, rows = [], groups = { up: 'Always', reach: 'As the body', use: 'As someone' };
  const pads = (a) => (input.pad.raw || input.device === 'pad' ? glyph({ ...input, device: 'pad', settings: s, pad: input.pad }, a) : '');
  for (const [a, label] of Object.entries(KEY_LABELS)) {
    if (groups[a]) rows.push(el('h3', groups[a]));
    const value = el('span.value'), show = () => { value.innerHTML = (['up', 'down', 'left', 'right'].includes(a) ? '' : pads(a)) + `<kbd class="glyph">${keyName(controlsFor(a, s)[0])}</kbd>`; };
    const b = el('button.row.key', { type: 'button', 'aria-label': `${label}, change key`, onclick: () => { value.textContent = 'press a key'; b.classList.add('waiting'); ui.capture = (code) => { b.classList.remove('waiting'); if (code) { rebind(s, a, code); ui.game.applySettings(); } ui.screen.redo?.(); [...ui.screen.querySelectorAll('.key .label')].find((l) => l.textContent === label)?.parentNode.focus(); }; } }, el('span.label', label), el('i.dots'), value);
    show(); rows.push(b);
  }
  rows.push(item('Keys as they were', () => { s.keys = {}; ui.game.applySettings(); ui.screen.redo?.(); }));
  rows.push(el('p.note', 'Mouse: hold left to flow toward the cursor, hold right to reach, wheel to thread. On a trackpad, reach with the key or with Ctrl and click.'));
  rows[ui.game.input.device === 'touch' ? 'unshift' : 'push'](el('p.note', 'Touch: the left thumb moves. Touch and hold something to take it, drag to swing, flick to throw, keep still to draw a person in.'));
  return rows;
}
