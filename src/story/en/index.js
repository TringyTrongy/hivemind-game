// The English bundle. A translation is a folder like this one with the same exports.
import { SAY } from './say.js';
import { PEOPLE, KINDS } from './people.js';
import { BARKS, DECK_IDLE, CHAT } from './barks.js';
import { INTERCOM, SPEAKER } from './intercom.js';
import { OBJECTIVES } from './objectives.js';
import { MEMORIES } from './memories.js';
import { DIVE, SCENES } from './scenes.js';
import { LABELS } from './labels.js';

const ONES = ['No one', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
// Counts are spoken, so they are written out.
const number = (n) => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10].toLowerCase() : '') : String(n));

export default { SAY, PEOPLE, KINDS, BARKS, DECK_IDLE, CHAT, INTERCOM, SPEAKER, OBJECTIVES, MEMORIES, DIVE, SCENES, LABELS, number };
