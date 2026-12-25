# WITH ALL HANDS: design

*A reverse-horror game for the browser. You are the thing they pulled up.*

## The idea in one breath

A salvage ship hauled a piece of something vast out of an ocean trench. The piece is you. You are a colony that has been cut off from itself, and you want to go home. To get there you have to take the ship. To take the ship you have to take the crew.

"Lost with all hands" is what sailors say when a ship goes down with everyone aboard. You have a lot of hands.

## Pillars (settle every argument with these)

1. **Moving is the first pleasure.** If the player only flowed around an empty room it should still be fun.
2. **One currency: mass.** Your lights are your health, your strength, your size and the number of minds you can hold. Every light in your body is a person.
3. **People are the puzzle.** Every obstacle can be solved by being the monster *or* by being someone they trust.
4. **Warm becomes cold.** The ship starts lit by human lamps: sodium orange, tungsten, red alarm. Whatever you take turns cold: cyan, violet, ghost white. The player can see how much of the ship is theirs at a glance.
5. **It begins with no words.** The creature only thinks in words it has taken from people. At first its thoughts are broken. The more it takes, the better it speaks. Early hints are a few nouns. By the end it is eloquent, and that is the horror of it.
6. **Never lost, never stuck.** Map, hum, checkpoints, no unwinnable states.

## Not Carrion

Ours: a deep-sea colony of cold translucent light, not red meat. A ship, not a lab complex. Voices, not gore: people you take dissolve into a light inside you. Mass is spent on minds. A map. Its own name, story, art and sound. Do not use Carrion's names, characters, terms, art or music anywhere in the game, the code or the store text (docs/RESEARCH.md and one line of credit in the README are the only places it is mentioned).

## The creature

A siphonophore-like colony. A dark, translucent mantle of 6 to 30 soft lobes, held together by strands. Inside float the **lights**: one per point of mass. Long tendrils whip out to grip walls and drag it along.

- **Mass** 1 to 12. Starts at 3. Each person eaten: +1 (armed +1, the big ones +2).
- Damage removes lights. A lost light drifts out as a **wisp** that can be picked up again for 6 seconds, so a hit is a scramble and not just a loss. At 0 you die and go back to the last nest.
- **Mass spent on minds.** Threading a person puts one light inside them. You are smaller while you hold them. Let them go, or eat them, and the light comes back.
- **Narrow pipes** pass a body of mass 4 or less. **Heavy hatches** need mass 6 or more to rip out. **Planked doors** need Surge.
- **Shed**: leave a lobe behind as a glowing egg, anywhere, and pick it up again later. It never expires. This is how you can always get small.
- **Nests**: checkpoint. Heals you to the deck's floor mass. The nest itself spreads cold light over that room.

### Verbs

| Verb | Unlocked | What it does |
|---|---|---|
| **Move** | start | Flow toward the stick or cursor. Needs a surface within reach (walls, floor, ceiling, background gratings). In open air you fall. In water you swim, faster. |
| **Reach** | start | A thick tendril grabs whatever is under the aim: person, crate, lamp, lever, hatch. Pull it, shake it, throw it. Bring a person to your body to eat them. |
| **Hum** | start | Sonar pulse. Shows prey, nests and the way home through walls for a few seconds. Also makes nearby crew uneasy. |
| **Thread** | Deck 2 | A thin strand into someone's skull. Hold for a moment and you are them: walk, talk, use panels, open their doors, fire their gun. Costs 1 mass while held. Breaks if the host dies or is grabbed by you. |
| **Surge** | Deck 3 | Burst forward. Smashes planks, knocks people flat, shatters lamps. |
| **Dim** | Deck 4 | Put your lights out. While dim and still or slow you are nearly invisible, and sensor lamps do not see you. Drains over a few seconds, refills quickly. |
| **Chorus** | Deck 5 | Hold several minds at once (up to 3, later all of them). Switch between them or move them all together with one input. |

### Being someone

- Other crew treat your host as normal until they see it do something violent, or see the thread going in. Then they shout, and they shoot it.
- Hosts have **clearance**: doors marked with a colour open for the right uniform. Hosts have **hands**: panels, valves, winches, guns, radios.
- A host can **call** (use key near a crewmate, no panel): "Over here." The crewmate walks to them. That is how you lure people under vents.
- Your body stays where it was, dim, breathing. If crew find it they attack it. You feel it: the edge of the screen pulses.
- When you leave a host alive they drop to their knees, dazed, and remember nothing. Living people can be re-threaded quicker.

## The crew (enemies and prey)

| Type | Look | Behaviour |
|---|---|---|
| **Hand** (deckhand, cook, tech) | orange oilskins or whites, no weapon | Works, wanders, screams, runs, pulls the alarm, hides. |
| **Officer** | navy coat, keys | As a Hand, with higher clearance. Pistol, bad aim. |
| **Guard** | dark vest, helmet lamp, carbine | Patrols with a light cone. Investigates noise. Shoots. Calls others. |
| **Burner** | heavy apron, mask, cutting torch | Short cone of flame. Fire hurts a lot and blocks corridors. Tank on the back explodes if hit hard. |
| **The Suit** | armoured one-atmosphere diving suit | Cannot be bitten or threaded from the front. Slow, lamp and claw. Weak points: the air hose, deep water, heavy things dropped on it, or the operator's friends. |
| **ROV** | small yellow underwater robot | Hunts in flooded decks with a lamp and cutter. Not a mind, but its operator is. |
| **Arc lamp** | floodlight on a gimbal | The deep has no sun. An arc lamp's beam burns you while you are in it. Break it, unplug it, dim, or send someone to switch it off. |

Ordinary lamps do not hurt, but in lamplight you are seen from far off. In the dark you are seen only up close. Smash a lamp and the dark is yours.

Fear: calm, uneasy, alarmed, panicked. Darkness, dead friends, the hum and thrown bodies raise it. Panicked guards shoot badly, sometimes at each other. Barks and postures show it.

## The ship: M.V. *Perpetua*

Seen in cutaway from the side. The decks are levels. Order of play:

| # | Deck | New idea | Look and mood |
|---|---|---|---|
| 1 | **The Tank** (specimen lab) | Moving, reaching, eating, breaking lamps | Sterile green-white tubes, wet tile, glass |
| 2 | **Crew Quarters** (galley, bunks) | Thread: be someone. Clearance doors. Luring | Warm tungsten, laundry, radio, a birthday cake |
| 3 | **Engine Room** | Surge, fire, steam, heavy hatches. You kill the engine | Red heat, pistons, pounding rhythm that is also the music, and stops |
| 4 | **The Flooded Hold** | Swimming, Dim, arc lamps, the ROV and its operator | Black water, sodium shafts, cargo stacks |
| 5 | **Weather Deck** (storm, night) | Chorus. Open sky, few surfaces, lightning shows you | Rain, blue-black, swinging deck lights, cranes |
| 6 | **The Bridge** | Everything, up a tower. The Suit. Take the helm and turn the ship | Instrument glow, brass, glass, the captain |
| 7 | **All Hands** (moon pool) | You hold everyone. Open the ship, go home. A choice | Trench light from below. The choir |

Flashback between 4 and 5: **The Dive**. A few minutes as the diver who found you, in the suit, going down. No weapon. The player already knows what is down there. They do not.

### Ending

At the moon pool every living crew member you did not eat stands ready in your threads. The doors need all of them. Then you choose, by *doing*: go down holding on, and take them with you; or let go of the threads first, one by one, and go home smaller. The last card counts the voices. Both are endings, neither is graded, and each has its own last line.

## Pacing

Each deck, 6 to 10 minutes: a quiet arrival, one safe place to learn the new idea, two rooms that use it, one that combines it with an old idea, one set piece, one breath. Alternate stalking, slaughter, puzzle. Never two of the same in a row. A first-time player should be moving within 5 seconds of pressing play and should have eaten someone within 90.

## Feel targets

- Input to motion: under 100 ms to 70% of top speed. Top speed about 11 tiles a second near surfaces. Stopping is as fast.
- Slams, bites and shots: 40 to 90 ms of hit-stop, small screen shake (can be turned off), a sound with weight.
- Eating: about 0.7 s. Pulled in, struggle, gulp, the light goes on inside you, one note is added to the choir.
- Going into a mind: the world's sound drops under water, the frame narrows, colour shifts to how *they* see (warm), and you hear their last thought.

## Accessibility

Remappable keys, hold or toggle for grab and thread, screen shake slider, flashes off, high-contrast outline for people and interactables, text size, assist options (extra lights, slower crew, no damage), pause anywhere. Captions for every voice and important sound.

## Tone

Dread and tenderness. The crew are people, tired and funny and a long way from home, and nobody is a cartoon villain. The creature is not cruel. It is lonely and it does not understand what it is doing until it does. No gore: bodies fall, lights leave them. No jokes at the player. Dry humour in crew chatter is welcome.
