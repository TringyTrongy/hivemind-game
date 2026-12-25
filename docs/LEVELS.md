# Building a deck

For everyone who makes levels. The format itself is in CONTRACT.md, looks in DECO.md, words in STORY.md.

## Numbers to build with

| Thing | Size |
|---|---|
| Person | 1.75 high, 0.6 wide. Needs 2 free tiles, 3 looks right. Steps up 1 tile, walks off drops up to 4 |
| Falls | More than about 3 tiles hurts a person; 5 kills a hand. Give people ladders, not drops |
| Corridor | 3 to 4 high |
| Room | 5 to 9 high, set pieces up to 14 |
| Duct | 1 high, or 2 where the body should stretch out. The body has a radius of 0.42 |
| Hold | The body grips anything solid within 4 tiles. Rooms over 8 high need catwalks, gratings (`%`) or pillars in the middle, or it falls |
| Reach | 7.2 tiles at mass 3, 8 at mass 6, in a straight line that no wall or closed door crosses |
| Thread | 9 tiles to start, the host may go 26 away from the body |
| Speed | body 11 tiles a second, walk 1.9, run 5 |
| Sight | 15 tiles in lamplight, 2.6 in the dark. A guard's helmet lamp sees well ahead of them and not above |
| Mass | pipe `n` needs 4 or less, `heavy` door 6 or more. One mind in use costs 1 |
| Doors | People open `slide` and (with the colour) `clear`. The body cannot, ever: give it a duct, a lever, or a person |

`src/levels/draw.js` has helpers that draw the map from boxes and make `entities`. In `entities`, `y` is the **floor line** for people, props and deco, and the centre for everything else.

## Teaching an idea

1. A place where nothing can go wrong and the idea is the only thing that works.
2. The same thing with one complication: a lamp, a second person, a clock.
3. Two rooms that use it, different in shape. Then one that mixes it with an older idea.
4. A set piece, then a breath with nobody in it.

Rules of thumb
- Two ways through every obstacle: one as the monster, one as somebody.
- Suppose the player has eaten everybody, or has mass 1, or has thrown the only crate in the sea. Is there still a way? `validate.mjs` tells you what happens "with everybody dead".
- A person in a lit room, a duct opening above and behind them: that is a sentence the player can read. Show the prey before the opening.
- A nest before every fight and after every set piece, never more than about 45 tiles apart.
- Never two rooms with the same outline. Change the ceiling, sink the floor, put a catwalk through it.
- People do something, face somewhere, know somebody. A guard's patrol should pass the good ambush spot every 8 to 12 seconds.
- `['goal', 'markId']` tells the hum where to point. Change it whenever the objective changes.

## The tools

### `node tools/validate.mjs [id ...] [--light]`

Errors are things that break the level: holes in the hull, ids that do not exist, people in walls, doors that do not fill their opening, an exit, nest or keepsake that cannot be reached. Warnings are things to look at: lamps hanging in the air, long ways without a nest, too much or too little light, story keys without text, places the body never gets to.

It plays a *generous* game of "what could be opened by now": it floods the space the body can reach, opens every door that somebody or something in that space could open, and repeats. `order of opening` is the result, and shows your intended sequence and any short cut you did not mean. The same is done with nobody alive: if the exit is then out of reach, a player who eats everyone is stuck. `--light` prints the map with the dark places blank.

### `node tools/play.mjs <id> [-v] [--sloppy] [--seeds n]`, `--all`

A bot plays the deck through `sim.step()` with the inputs a player has. It says how long it took, what hurt it, where it died, and draws the surroundings when it is stuck. `-v` prints every intent and the important events. `--sloppy` plays five times with a hand that shakes, late buttons, pauses and lapses (`--hand 2` for twice as clumsy); a deck should pass all five with few deaths. A first-time player takes about three times as long as the bot.

The plan is `src/levels/walk/<id>.js`, which exports `walkthrough`, a list of intents. Export more lists under other names (`claws`, `disguise`, `lonely`) to prove that the other ways through work too; `--way claws` plays just that one, `--mass 12` starts as big as a player who ate the deck before. After a death the bot goes on from the intent that was running at the last checkpoint.

| Intent | |
|---|---|
| `['goto', x, y]` `['goto', id, {near, dim}]` | travel there. Whole numbers are map cells. Finds its own way, waits for steam, avoids arc lamps |
| `['eat', id]` `['grab', id]` `['drop']` | goes where it can reach them first. `grab` keeps holding through the next intents, also for a lamp, a grate or a heavy door (until it breaks) |
| `['ambush', id, cue, sec]` | waits for a cue such as `turned('gus', -1)` from `walk/cues.js`, then eats them |
| `['throwAt', propId, targetId]` or `..., x, y` | picks it up and throws. `'any'` takes whatever is nearest, and another one if that breaks |
| `['thread', id]` `['release']` `['cycle']` `['all']` | minds |
| `['hostGoto', id]` or `x, y`, `['call']`, `['fire', id, sec]` | as the person under control |
| `['use', id]` | as the body: pull a lever, valve or breaker. As a host: walk there and use it |
| `['surge', 'left']` or `['surge', id]` | a direction, or through a door or person |
| `['dim', sec]` `['hum']` `['shed']` or `['shed', 4]` (until that small) `['pick', id]` | |
| `['wait', sec]` `['wait', cond, limit]` `['expect', cond]` | `cond` is a rule condition, or a function `(sim) => bool` |
| `['when', cond, ...intents]` `['maybe', ...intents]` | for people who wander: only if, and carry on if it fails |

### Pictures

- `node tools/overview.mjs <id> out.png --names [--area x0,y0,x1,y1] [--scale 12]`: the whole deck, flat, with names.
- `node tools/play.mjs <id> --record run.json`, then `flock /tmp/gpu.lock node tools/replay.mjs run.json out --at 5,20` for real pictures of that moment, or `--every 0.0333 --from 10 --to 20` for the frames of a video.
