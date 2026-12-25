# Story bible

One sentence: **it was torn because it would not let go.** So were they. The last scene asks the player to do it or not do it.

## The ship

M.V. *Perpetua*, 94 metres. Built in Gdańsk in 1983 to lay telephone cable, sold four times, now does salvage and recovery for whoever pays. The crew call her Pet. 98 aboard: ship's crew, a small science party, and a hired security team who joined after the haul and do not like boats. Nobody has been paid for four months.

## The job, and what was there

**The Sill** is a ledge 640 metres down. Past its edge the bottom falls to 7,000. A research institute had a listening station there: a steel frame with eight hydrophones that sent one ping an hour to say it was working. In March it went quiet. *Perpetua* was hired to fetch it.

The diver, **Emrys Pryce**, found the frame wrapped in lights. The ping was the first voice the colony had ever heard that was not its own. It had come up out of the trench, over the edge, to hold it.

The line went on the frame. Emrys's umbilical was caught in the same knot. He said *stop, it's holding on*. If the captain stopped the winch she lost him. She did not stop it. The colony did not let go. Three tonnes of it came up. The rest, nine kilometres by the sonar, stayed below.

The piece is you.

## Why they do not turn round

Emrys has a bleed behind his eyes. The nearest surgeon is **thirty-one hours** east, course zero-eight-five. The trench is west. **Captain Judit Baros** (from Szeged, a city with no sea) will not trade him for a specimen, or for a theory, or later for a ship. It is the same choice she made at the winch, for the same man. She is right about everything she knows. Nobody has told her that Emrys wants to go back too.

**Hanneke Rooij** has understood: the hum is a roll call. It says *here*, and waits for the rest to say *here*. She has asked the captain twice to turn round.

When the engine is stopped the captain goes to the small motor: four knots, still east. The storm has held them almost in place for two days (it has been "thirty-one hours" the whole time), so the Sill is only some twenty miles back. Once the wheel is put over, the rest of the colony takes the hull and carries it: seventeen knots, no engine.

## The night

| Time | |
|---|---|
| Two days ago, 05:10 | Emrys goes down. 06:48 the haul. |
| Tonight, 23:00 | Watch change. Storm from the west, long swell. |
| 00:00 | Nilo Dacanay turns nineteen. There is a cake. |
| 00:10 | A crack in the tank that Bastien has reported twice. **Deck 1** |
| 00:30 | **Deck 2.** Party in the mess, sleepers next door. |
| 01:10 | **Deck 3.** The engine stops for the first time in sixteen years. |
| 02:00 | **Deck 4.** Hold flooding, chamber at the far end. Then **The Dive**, two days ago. |
| 03:00 | **Deck 5.** Storm. Lights in the water, keeping up with the ship. |
| 04:00 | **Deck 6.** The bridge. Course two-six-five. |
| 05:10 | **Deck 7.** Over the Sill, the same minute Emrys went down. |

## Threads the player can notice across decks

- **The bet.** Bastien (1) says it is one animal. Rui (4) says it is many. Twenty on it. Bastien pays, inside you.
- **The birthday.** Nilo (2), Dragan's cake, eleven candles for nineteen. Sione (4) has his present in his pocket.
- **The letter.** Marisol (2) is leaving and has not told Dragan, who has already guessed.
- **The chess game.** Yaw (1) and Halvard (5) play by notes. Halvard is waiting for a move.
- **The brothers-in-law.** Desta (3) and Ibrahim (5) have not spoken since Lagos. Both are about to.
- **The engagement.** Imke (4) and Cosmin (6). Nobody is supposed to know. Everybody knows.
- **The siblings.** Emrys (4) and Carys (6), who is inside the Suit. Their grandmother's tune is the one he hums, and it is yours now too.
- **The voice.** Winifred Tan (6) reads every announcement in the game. You hear her for five decks before you see her. Then you can use her mouth.
- **The lookout.** Lindiwe (5) has reported lights under the ship three times. The rest of you is following.
- **The guard.** Halvard (5) will not shoot. He is right and it does not save anybody.

## The voice

The creature thinks only in words it has taken. Stage goes by people eaten, plus one for every two minds worn.

| Stage | Taken | How it speaks |
|---|---|---|
| 0 | 0 | Bare nouns and verbs. No I. "cold. bright. out." |
| 1 | 1 to 3 | Small letters, two or three words together, one borrowed thing used wrongly. |
| 2 | 4 to 8 | Short sentences, says *I*. Mixes up whose memory is whose. |
| 3 | 9 to 15 | Fluent. *I* and *we* change places. Ship's talk. |
| 4 | 16+ | *We*. Calm, kind, exact. It means every word, which is the trouble. |

Hints are always clear enough to act on. No em dashes, no gore, no winking at the player. Two rows of 42 characters at most.

Everything lives in `src/story/en/`, one folder per language: `say.js` (the creature), `people.js` (last thoughts, minds, murmurs, idle lines by person), `barks.js`, `intercom.js`, `objectives.js`, `memories.js`, `scenes.js`, `labels.js`. `node tools/story.test.mjs` checks lengths, stages, repeats and every key used by the levels, the sim and the interface.

## Crew

`src/story/crew.js` is the full list with wants, fears and ties. In a level: `{ type: 'human', kind, id, name, named: true, voice: 'taken.<id>', job }`. The `voice` key is said when they are eaten. The UI plays `mind.<id>` when they are threaded. Named people have their own idle lines (`crew.idle` with their id, or `['bark','halvard','idle.halvard']` in a script). The captain has `captain.order` and `captain.plead` for scripts. Unnamed extras are welcome: leave out `name` and `voice`.

---

# For the level designers

Level ids: `tank quarters engine hold dive weather bridge hands`. `say` keys are the creature thinking; every key below exists and is safe to fire in any order. Objectives are fired as `['objective','obj.tank.out']`. Announcements are `['intercom','pa.tank.1']` and go up in tension from 1. Title cards are `['scene','title.tank']` as the first start action. Keepsakes are `{ type: 'memory', key: 'mem.kettle' }`.

General lines the UI or sim may fire anywhere: `self.wisp self.small self.full self.strain self.hurt self.nest self.seen self.host_seen self.host_die self.shed self.egg self.spared self.lost self.alone self.murmur`. `self.murmur` is somebody already inside saying something: good for a quiet moment.

## 1. The Tank (`tank`)

Just past midnight, sterile light, one roll of the ship too many. You are in the big tank; the crack Bastien reported is low on the side. The lab is on night shift: **Jiayi** taps the glass good night and is the first person you take, alone, with a kettle on. **Oddny** has headphones on with her back to the room, listening to you (face her away; she will not turn round). **Pilar** is asleep in the one good chair. **Bastien** is mopping up water he has been told is condensation. **Yaw** holds the door out, last and armed: teach the ambush from the duct with him. Beats: wake, find the crack, out; first lamp; first person and with her the first word; the duct; hearing your own voice played back in Oddny's booth; the guard; up.
- say: `tank.wake tank.move tank.glass tank.free tank.lamp tank.grab tank.prey tank.eat tank.word` (straight after the first person) `tank.hum tank.grate tank.duct tank.dark tank.listen` (Oddny's booth) `tank.sleeper tank.guard tank.leave`
- objectives: `obj.tank.out obj.tank.eat obj.tank.duct obj.tank.door`
- intercom: `pa.tank.1` to `.5`. memories: `mem.kettle mem.report mem.tape`

## 2. Crew Quarters (`quarters`)

Tungsten, laundry, a radio, people being kind to each other. In the mess **Dragan** and **Marisol** are lighting eleven candles for **Nilo**. **Ewan** is asleep in the bunks with half a sock on the needles. **Farida** walks between her cabin and the ladder down to her patient; her orange card opens what the others' cannot. **Hollis** patrols the corridor. Thread comes here: give it in a safe spot above one quiet person and a white door. Then the orange door (be Farida), then luring (call someone under a vent), then the party, which can be passed through as a guest without hurting anyone. Let the player stand in the mess wearing Marisol while they sing.
- say: `quarters.arrive quarters.warm quarters.thread` (on give) `quarters.wear` (first time inside) `quarters.door quarters.card quarters.call quarters.letgo quarters.body quarters.cake quarters.sleepers quarters.medic quarters.letter quarters.leave`
- objectives: `obj.quarters.in obj.quarters.thread obj.quarters.card obj.quarters.down`
- intercom: `pa.quarters.1` to `.5`. memories: `mem.candles mem.sock mem.letter`

## 3. Engine Room (`engine`)

Red heat. The engine is the only other big body you have met here, and you like it. **Arul** and **Ruta** have kept it going for sixteen years. **Zainab** is learning the valves. **Abel** oils the lower walks. **Desta** is welding (torch, tank on the back). **Goran** patrols as far from the torch as he can. Surge on arrival, planks to prove it, then fire, steam and valves, a heavy hatch that wants mass 6, a pipe that wants 4. Set piece: shut the two fuel valves, pull the stop lever, and let the silence sit for three full seconds (`['engine',false]`, wait, then `engine.stop`). Everything after is dark and people call each other's names.
- say: `engine.arrive engine.heat engine.surge` (on give) `engine.planks engine.burner engine.fuel engine.steam engine.heavy engine.small engine.chief engine.valves engine.heart engine.stop engine.dark engine.leave`
- objectives: `obj.engine.surge obj.engine.valves obj.engine.stop obj.engine.out`
- intercom: `pa.engine.1` to `.5` (4 and 5 are after the engine stops). memories: `mem.chalk mem.radio mem.photo`

## 4. The Flooded Hold (`hold`)

Water at last. Joy first, then the lamps. The bow plates have opened; **Haru** is losing to the water, **Rui** and **Sione** are marooned on container stacks with arc lamps they have rigged to keep something off, **Imke** has the navy key and the breaker room, **Ottilie** flies Biscuit the ROV from a dry booth above. Kill the robot or, better, find her. Dim is given before the first arc lamp. At the far end is the old recompression chamber, where Farida has put **Emrys** because it is the only quiet room on the ship. He is humming your hum. Threading him (or eating him) ends the deck and starts the Dive: `[{ when: 'held:emrys', do: [['say','hold.emrys'], ['wait',4], ['exit','dive']] }, { when: 'eaten:emrys', do: [['wait',4], ['exit','dive']] }]`.
- say: `hold.arrive hold.swim hold.dim` (on give) `hold.arc hold.breaker hold.robot hold.operator hold.bet` (near Rui) `hold.hull` (against the hull, you hear the rest of you) `hold.flood hold.officer hold.hum` (near the chamber) `hold.emrys hold.leave`
- objectives: `obj.hold.dim obj.hold.breaker obj.hold.water obj.hold.hum`
- intercom: `pa.hold.1` to `.5`. memories: `mem.present mem.biscuit mem.bet`

## Flashback: The Dive (`dive`)

Two days ago. You are Emrys in the suit, going down the wire. Speakers: Emrys, Ottilie (his eyes, on the camera), Baros (captain), Bríd (winch), Carys (standby). No weapon, no danger, no hint text. Radio in beats by depth: fire each once as `['say','dive.N']`. Put about 12 to 20 seconds between them, and leave the last hundred metres nearly silent.
- `dive.1` leaving the surface, `dive.2` 100 m, `dive.3` 250 m last blue, `dive.4` 400 m, `dive.5` 550 m first light, `dive.6` the ledge, `dive.7` the frame, `dive.8` it moves, `dive.9` he hums, `dive.10` hooked on, `dive.11` stop, `dive.12` the tear. Then `dive.after` (creature, over black), `['exit','weather']`.
- Conversations (`dive.*`, `captain`, `end.*`) come back from `text()` with lines of the form `{ speaker, text, voice }`; everything else has plain strings.
- `['scene','dive']` returns the whole script in one piece if you would rather play it as a scene.
- objectives: `obj.dive.down obj.dive.frame obj.dive.hook`

## 5. Weather Deck (`weather`)

Out, under nothing. Rain, rigging, few surfaces, lightning that shows you to everyone. **Bríd** counts heads and the count is wrong. **Joaquim** sits in the crane cab. **Lindiwe** at the rail watches the lights in the water. **Halvard** has put his rifle down (no weapon; he will talk, not run). **Pavlo** will shoot anything that walks strangely. **Ibrahim** is burning a hatch shut. Chorus: a double hatch whose two levers are too far apart for one person, then a walk of three across the open deck between lightning flashes, then the crane. End by going up the outside of the tower.
- say: `weather.arrive weather.wind weather.lightning weather.chorus` (on give) `weather.all weather.levers weather.crane weather.halvard weather.count` (after Bríd) `weather.lights` (at the rail) `weather.burner weather.climb weather.leave`
- objectives: `obj.weather.chorus obj.weather.levers obj.weather.crane obj.weather.up`
- intercom: `pa.weather.1` to `.5`. memories: `mem.chess mem.logbook mem.glove`

## 6. The Bridge (`bridge`)

A tower, up through brass and instrument glow. First the radio room and **Winifred**, whose voice you know: wear her and use the microphone, and from then on the intercom is yours (`pa.bridge.3` onward are you, in her voice). **Hanneke** is outside the bridge door; she does not run. **Cosmin** guards the stair. **Carys** in the Suit is the fight: hose, heavy things from above, water, or a friend's face. **Nazim** holds the wheel. The red door is the captain's. Confrontation is `['scene','captain']`: the captain and, answering her, every mouth you hold. Then the wheel: port, two-six-five. Everything rolls. A breath, looking at the sea light up.
- say: `bridge.arrive bridge.voice` (outside the radio room) `bridge.mouth` (using the mic) `bridge.suit bridge.hose bridge.carys bridge.hanneke bridge.door bridge.captain bridge.helm bridge.turned bridge.leave`
- objectives: `obj.bridge.radio obj.bridge.suit obj.bridge.door obj.bridge.helm obj.bridge.down`
- intercom: `pa.bridge.1` to `.5`. memories: `mem.ring mem.apology mem.coat`

## 7. All Hands (`hands`)

No enemies. The moon pool, trench light from below, **Anselm** on his stool by the winch waiting to be told. Everyone still alive stands ready. The doors need every pair of hands on the chains. Then the water is open and the player chooses by doing: go down with the threads held, or release them one by one. Fire `hands.let` at the first release, `hands.let2`, `hands.let3` for the next, then `hands.letlast`. Ending scenes: `['scene','end.hold']`, `['scene','end.letgo']`, then `['scene','credits']`. Each ending finishes with its own count and names. If nobody is left alive to hold, use `hands.nobody` and `end.alone`.
- say: `hands.arrive hands.gather hands.anselm hands.chains hands.open hands.choice hands.hold hands.let hands.let2 hands.let3 hands.letlast hands.nobody hands.home`
- objectives: `obj.hands.gather obj.hands.doors obj.hands.choose`
- intercom: `pa.hands.1` to `.3`. memories: `mem.stool mem.crewlist mem.ping`
