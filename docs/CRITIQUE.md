# Critique: is it fun?

**Verdict.** It is good and beautiful, but for ten minutes it is a handsome vent-stalker: its one unique thing (wearing people among their friends) arrives late and is met with silence. Make the crew *talk to* what you wear, give the birthday party its scene, make each kill a decision, and people will tell friends about it.

Basis: bot films and test runs, not a human playtest. I could not hear it, and the films omit hit-stop.

## What works
- Tendril arcs, trailing bodies, cold nests eating warm rooms.
- The writing. "Five more minutes." "Don't shoot! ...Shoot!"
- Best moments: becoming a guard and shooting his friends (end of deck 2), the engine stopping (deck 3), twenty people on threads (deck 7). A ten-minute player may see one.

## Where I would quit
- Hanging in the vent about 27 s waiting for Farida's patrol.
- The sample hall: mass is 12 of 12 before Yaw, so eating pays nothing; deck 2 then resets you to 6.
- Deck 7: 16 s watching the chains.

## Changes, best first

**1. Somebody talks to it.** I stood Farida in the party for 30 s: nobody addressed her. In `mind.js` `sense()`, add `greet(sim, h)`: calm `h` (fear < 0.3), unknown host within 3 tiles, same floor, clear line. `h` faces them, pose `talk`, says `crew.greet`; 2.2 s later the host answers `host.reply` (`say(..., urgent)`, because hosts never count down `hush`); 6 s until the next. Each exchange: `suspect += 0.2`, and no decay in `watchHost` for 6 s. From 0.45 use the existing `crew.host_suspect` lines; at 1, `blowCover(..., 'talk')`. Write 12 greetings and 12 almost-right replies ("Did you sleep?" "All of me did.").
*Test:* host idle by Nilo 30 s: at least 3 exchanges, then cover blown; walking off after one keeps it.

**2. Blow out the candles** (`02-quarters.js`). Once, on `zone:zRafters` or `zonehost:zMess`, Nilo alive: Dragan calls, `['off','mess']`, guests `goto` the cake, two lines of song, Nilo wishes, `['off','cakeLight']`, **5 s of dark**, lights on. If anyone is missing: `crew.missing`, then panic. Stop scripted darkness making a "scar" in `stepCrew`, or they discuss bulbs.
*Test:* bot eats one guest in the dark unseen; the rest flee within 3 s of light.

**3. First thread on deck 1** (`01-tank.js`). New zone over `riserTop`: give `thread`. Yaw is in range from there. `held:yaw`: goal is the lever. The door opens on a new deckhand on the landing, who walks up and greets him (change 1). The body can still pull the lever. Deck 2: put `thread` in `unlock`, drop its `give`.
*Test:* `validate.mjs`, the existing walkthrough, and a new one threading Yaw.

**4. Snatch or scream** (`reach.js`). `seize()` screams at once, but the scream makes no `noise`: a deckhand next door said "Lovely. More rust." during a massacre. Instead gasp on the grab; if they are not being eaten after 0.6 s, `scream` plus `sim.noise(x, y, 1.3)`. Quick kills become silent; playing with food brings guards.
*Test:* a grab from 2 tiles alerts nobody out of sight; a 1.5 s swing brings a guard 10 tiles off.

**5. Feast: the rampage payoff.** In `swallow()`: a third meal within 14 s sets `cr.feast = 8`; every meal at mass 12 adds 4 s. While it lasts: speed x1.25, `eatTime` x0.5, reach +2, `shoulderThrough` at any mass, lamps within 7 tiles turn cold (`taken`). Emit `feast`: big ripple, choir swell, three eaten people murmuring over each other.
*Test:* sim test for start, extension, expiry, save/load.

**6. Frame the prey, show the meal.** Hanging from a ceiling, victims sit on the bottom edge behind the hints and the top third is black. In `cameraWish()` add 0.35 x (mean of visible people within 10 tiles, minus body), clamped to 3 across, 2.5 down. While eating, zoom x1.22 at rate 8, held 0.4 s. In `stepEating` the victim vanishes in 0.1-0.2 s of 0.7: pull 0.2 -> 0.06, legs kicking until k = 0.7.
*Test:* recording in the mess; every face above the hint line.

**7. Knock.** A wall grab released within 0.18 s is a knock (`letGo`): sound, dust, `noise` 0.7 flagged curious, so calm unarmed people `look` instead of `stare`; cooldown 0.8 s. It ends the Farida wait.
*Test:* knock above her patrol; she stands under the vent within 6 s.

**8. Live water.** `shock` exists and no level uses it. In `breakLamp`: water under the lamp within 8 tiles, clear line -> `w.shock = 2.5`. Add a puddle in the cold store (x 89-94, level 36.5) and hang `coldB` over it, on the guard's patrol.
*Test:* the lamp kills the guard; touching the water costs you lights.

## Small juice
1. `SHAKES.eat` 0.2 -> 0.5 (squared: now under 1 px at 540p).
2. `hurt` 0.25 -> 0.45.
3. `surge` 0.15 -> 0.4.
4. `throw` 0.06 -> 0.25.
5. Add `shot`: 0.2.
6. Hit-stop 0.04 on grabbing a person.
7. Five of ten full-speed throws left them alive: stun those 2.5 s.
8. No idle chatter for 12 s after a nearby scream.
9. Engine stop: camera to the hall, zoom 0.55, 6 s; the cabin hides it.
10. Its lamps die one by one, 0.35 s apart, each with a clunk.
11. Chains: each new pair of hands moves the door visibly.
12. Final swim: the body must outshine the jellies.
13. At mass 12, flash the full row on a meal.
