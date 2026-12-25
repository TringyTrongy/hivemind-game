# Integration list (second round)

## SIM
1. reach.js stepEating: unnamed people have last thoughts: `sim.emit('say', cr.x, cr.y, { key: !wasAlive && !h.voice ? 'taken.cold' : h.voice || 'taken.' + h.kind })`.
2. A cracked suit (`h.open`) can be grabbed; eating a suit gives 2 lights.
3. things.js: explosions and shots hurt ROVs (`hurtRov` in foes.js); remove unused `melee()`.
4. slowCrew assist read by the crew: 0.7x walk/run, 1.5x gun interval, longer startle and aim settle. extraLights vs moreLights: one name only (UI uses moreLights in main.js/flow.js).
5. nav.js startCell: someone standing on props falls through to the first cell that carries them.
6. Mass between decks: start at clamp(previous mass, startMass, startMass + 2) (flow.js / profile). The other lights are not lost to the story: names stay in stats.
7. Wisps: lost lights fly further and cannot be picked up until about 1.5 s after the last hit, so standing in fire costs something.
8. A swung body hurts the same bystander at most every 0.5 s.
9. `release` while controlling the body with minds held: lets the last mind go (outside the finale, where it already works one by one).
10. Fleeing people avoid drops over 3 tiles.
11. Arc lamps 1.5 lights a second.
12. driveHost: snap feet to the floor line within 0.15 when leaving a ladder.
13. `calm` people never emit `spotted`.
14. A released host gives back the very light it was lent (seed, hue, who), so its voice returns.
15. creature.ax, ay = the player's aim each step (renderer reads them).
16. validate.mjs: `['spawn','name']` false error (String.prototype.at), accept flags set by finale.js, actions drop/shock/host/free/wash, conditions broken/nest/has. bot.mjs creaturePath: moverAt is solid. levels/test.js: flo needs a floor, ladder top `h`.
17. Difficulty. Bots never die on decks 1 to 3, even clumsy ones, and eating heals everything. We want tension: guards who punish standing in their light (a mass-4 body should fear two carbines), more careful play rewarded, but a careless player still gets through with a few deaths. Tune damage, aim settle, burst, search persistence, how fast people react to a grabbed friend, struggle strength of armed people. Measure with a "careless human" bot (reaction 250 ms, aim noise, walks into rooms without looking) and report deaths per deck: target about 0-1 on deck 1, 1-3 on decks 2 to 4, 2-4 on 5 and 6.
18. Host death or leash snap never leaves the player confused: event `thread_snap` with why.
19. hold: ROV console (`rov.console` panel near Ottilie, `console:` on the ROV, patrol marks).
20. Levels: fire `tank.grab`, `tank.eat`, `quarters.letter`. `['engine', false]` in `start` of decks 4 to 7.

## INTERFACE
1. captions.js words(): pass `held: names of hosts`, `alive: number of living people` and, for the ending card, sim.stats.freed / held.
2. The self.* lines, each at most once a minute or so: light_lose self.wisp, hurt self.hurt, nest_wake self.nest, shed self.shed, egg pickup self.egg, spotted self.seen, host_die self.host_die, smash strain self.strain, thread_out self.spared, 25 quiet seconds self.murmur or self.alone.
3. Tell the audio when each line appears (all four together): stepChoir after the shift: `this.game.audio.line?.({ kind: n.voice === 'intercom' ? 'intercom' : 'say', text: n.line, mood: n.mood })`; stepPa after its shift: kind 'intercom'; bark after the `!line` check: `{ kind: 'bark', id: e.id, text: line, mood: e.mood }`; showPaper: `{ kind: 'memory', text: t.lines.join(' ') }`.
4. resetStory() on a new game; use labels() from the story for ability names, death lines and door colours where words.js duplicates them.
5. crew.chat: line and answer from the two people (crew.chat.a then crew.chat.b), friend names in crew.friend_taken / crew.missing.
6. The Dive: prompts say the device's label or "reach out", never "use their hands"; no "flow".
7. Captions far off screen are clamped to the left edge and overlap the objective (seen on quarters and hold): show a bark only when its speaker is on or near the screen, otherwise drop it or put it at the edge without overlap.
8. The first hint "WASD flow" keeps showing in recordings because hints are counted by real input. Make sure that it goes away as soon as the body has moved a few tiles, whatever the source, and never appears after deck 1.
9. Portrait: camera MIN_WIDE about 13.
10. A brightness slider in Options > Picture (settings.brightness 0.7..1.6 -> renderer.opts.brightness), with a small test picture.
11. Two hints ask for the mouse's right button; show "drag" on trackpads? At least say both (R).

## PICTURE
1. Too dark on ordinary screens. Lift exposure and the ambient of rooms (about +35% mid tones) without losing the mood; walls near the creature and people must read; the cut solid steel may be a little lighter with more structure, because it fills half of many pictures. Honour renderer.opts.brightness.
2. On `moonpool` during the swim down (deck recording around 75 to 100 s) the creature itself is not visible, only violet motes. It must be glorious there.
3. post.js: the hurt vignette is a solid magenta border: about a third of its strength; halve the colour split.
4. Several glowing things close together burn out to white (nest, body, station screens): limit the sum, keep hue.
5. Marine snow for theme `trench` (Emrys says "It's snowing" at dive.4).
6. Big jellies show polygon outlines (dive, moonpool): more segments or a shader edge.
7. people.js: lamp cone follows h.aim always (the AI sees along it).
8. Guards on the dark weather deck are hard to see apart from their lamp.
9. Diver's arms rest forward.
