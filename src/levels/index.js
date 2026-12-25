import test from './test.js';

// The decks in the order they are played. While they are being built a missing or broken file is skipped.
const FILES = ['01-tank', '02-quarters', '03-engine', '04-hold', '05-dive', '06-weather', '07-bridge', '08-moonpool'];
const found = await Promise.allSettled(FILES.map((f) => import(`./${f}.js`)));
found.forEach((f, i) => { if (f.reason && !/not found|Cannot find|fetch/i.test(f.reason.message)) console.warn(`level ${FILES[i]}: ${f.reason.message}`); });

// The test room comes last and is only opened with ?level=test.
export const LEVELS = [...found.filter((f) => f.value?.default).map((f) => f.value.default), test];
