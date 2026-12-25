# Who owns what

| Role | Owns |
|---|---|
| Lead | docs/, src/config.js, src/main.js, src/camera.js, README |
| Creature and physics | src/sim/creature.js, reach.js, things.js, grid.js, rules.js, sim.js, rng.js |
| Crew AI | src/sim/humans.js, nav.js, foes.js (new: suit, ROV) |
| World and light | src/render/renderer.js, light.js, world.js, post.js, glsl.js, water.js, sky.js |
| Actors and effects | src/render/actors.js, creature.js, people.js, props.js, fx.js |
| Sound | src/audio/ |
| Story | src/story/ |
| Interface | src/ui/, src/input.js, style.css, index.html, src/save.js |
| Levels A | src/levels/ 1 to 3, index.js, tools/play.mjs, tools/validate.mjs |
| Levels B | src/levels/ 4, dive, 5 |
| Levels C | src/levels/ 6, 7 |

Shared rules for everyone working here
- Work in /home/claude/hivemind-game. Read docs/DESIGN.md, docs/RESEARCH.md and docs/CONTRACT.md first, then the code you touch.
- Edit only files you own. Other people are editing theirs at the same moment in the same folder, so re-read a file before relying on it and never run `git checkout`, `git stash`, `git reset`, `git clean` or a formatter over the repo.
- Commit your own files often: `flock /tmp/git.lock git commit -qm "message" -- your/paths` (after `git add` of new files, inside the same lock). Never push.
- The machine has 4 cores shared by about ten people. Wrap browser runs: `flock /tmp/gpu.lock node tools/shot.mjs ...`, prefer 960x540, and keep scripts under a minute. Put pictures and scratch in shots/ (ignored by git), in a subfolder with your role's name.
- Look at your own pictures (Read the png) and be a harsh judge. Not done until it looks, sounds or plays right, and there are no page errors.
- Do not install packages, do not use the network, and do not use any mcp__hearthbot__ tool. Do not start further agents.
- Never use Carrion's names, art, characters or lines. Original work only.
- If you need a change in someone else's file, list it at the end of your report as "Requests", with the exact change.
