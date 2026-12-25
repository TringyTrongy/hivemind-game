# Sound

Everything is synthesised in code. `audio.js` is the only file the game imports.

- `audio.js` lifecycle, level changes, the one call per frame
- `mixer.js` buses, echo, the "under water" filter, ducking, limiter
- `bank.js`, `worker.js` render sounds in a worker (or on the page when workers cannot load modules) and keep them
- `player.js` distance, side, walls, rate limits, voice limit, loops that live only while they are wished for
- `events.js` one line or so per sim event
- `body.js` sounds that last: dragging, burning, breath, hearts, alarms, machines, people humming
- `mouths.js`, `people.js` who sounds like what; cries, barks, whispers, loudspeakers
- `ambience.js` room tone and rare noises per theme
- `mood.js` fight, stalk, release from the sim's state
- `score/` harmony and voice-leading (`harmony.js`), singers (`choir.js`), beat (`pulse.js`), form and cues (`score.js`)
- `dsp/` the synthesis itself, no WebAudio: `core.js` kit, `tract.js` a mouth, `voices.js`, `speech.js`, `creature.js`, `ship.js`, `loops.js`, `measure.js`; **`catalog.js` sets how loud each effect is and how many takes it has**

The tune: the colony calls with four notes (A D F E) and then listens for nine seconds. C D is the answer; only endings and a few story moments sing it.

Music cues (`['music', cue]`): `stop dread home choice ending_take ending_release title fight boss flood breath quiet choir pool dive.wreck dive.lights dive.dark dive.wall`. A theme name changes the harmony. Any other name returns to normal.

Check: `node tools/audio.mjs effects`, `node tools/audio.mjs one fight engine music:six bot_tank live`. Results and pictures go to `shots/audio/`.
