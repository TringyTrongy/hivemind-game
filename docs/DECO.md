# Dressing a level (for level designers)

Everything here is only for the eye: no collision, no rules. The renderer already dresses rooms by itself from `theme` (wall panels, ribs, pipes, lockers, tanks, pistons, cargo ...), so an empty room never looks empty. Use `deco` for things that tell a story or that make a room this room.

## How to place

```js
legend: {
  T: { type: 'deco', kind: 'table' },
  W: { type: 'deco', kind: 'sign', text: 'GALLEY' },
},
entities: [{ type: 'deco', kind: 'bunk', x: 12.5, y: 9, w: 2, h: 2 }],   // y = the floor line (bottom of the box)
```

- The box is the bounding box of the touching legend cells. **Standing** kinds rest on its bottom, **hanging** kinds hang from its top, **wall** kinds are centred in it.
- One cell gives the natural size. A wider or taller box stretches the kinds marked with `*` (more shelves, a longer pipe, a bigger window) and repeats none of the others.
- Optional on every kind: `color: [r,g,b]` (0..1 paint), `z` (depth: -2.5 at the back wall, -1.2 middle, +1 in front of the actors as a black silhouette; the default is right for almost everything), `flip: true`, `text` (signs, posters, crates, containers; A-Z 0-9 and simple signs, drawn as a stencil).
- Unknown kinds are ignored. Put decos on the same cells as actors by using `entities`.
- Deco never emits real light except the kinds marked (light), which add a small one. For playable light use `lamp`.

## Kinds

**Standing**
table*, desk*, bench*, counter* (galley), chair, stool, bunk* (a stack when 2 or more high), cot, locker* (one per tile), cabinet*, fridge, stove, sink*, shelf* (jars and boxes), bookshelf*, crates*, barrels*, sacks*, cylinders* (gas bottles), tank* (tall glass specimen tank, light), aquarium* (low glass tank, light), autopsy (steel table with a drain), blanket (thrown on the floor), ladder* (leaning), frame* (rusty lifting frame), trolley, microscope, centrifuge, pump, boiler*, generator*, engine* (moving pistons, follows `sim.engine`), flywheel* (turns with the engine), shaft* (propeller shaft, turns), console* (light), chart (chart table), wheel (the helm), binnacle, telegraph, radio (set on a table, light), rack* (electronics, light), washer*, toilet, shower, trashcan, mop, boots, buckets, winch, capstan, bollard, container* (shipping container, `color`, `text`), cargo* (stack under a tarpaulin), lifeboat*, davit, cowl (ventilator), rail* (guard rail), mast*, funnel*, crane*, bell (diving bell), suitrack, buoy, anchor, plant, cake (light: candles), bottles, candles (light), crib (a small shrine of photos), rocks*, vents* (hydrothermal chimney), bones* (whale fall), kelp*, wreck*

**On the wall**
poster, photo, photos*, calendar, clock (runs), map* (chart on the wall), mirror, whiteboard*, corkboard*, sign* (`text`), number (`text`, big stencil), arrow (`flip`), stripes* (hazard stripes), window* (sea or sky outside), porthole, gauge, gauges*, fusebox, pipes* (horizontal), vpipes* (vertical), cables*, valves*, hose (fire hose reel), lifering, axe, towel*, louver* (vent slats), fan* (turns), stain*, scratches*, tally*, growth* (cold living growth, light), flag, screen* (light), cross (first aid), dartboard

**Hanging**
chain*, hook, net*, laundry*, wires*, bunting* (birthday flags), banner* (`text`), duct*, tarp*, meat (galley hooks with covered sides), hammock*, shipbell, periscope*, colony* (the vast body, far away, light; for the trench and the moon pool)

## Movers

`mover` entities are drawn by `kind`: `lift` (default, a tread-plate platform), `load` or `hook` (a boxed load in slings on a crane cable), `piston` (crown, rings and rod), `stage` (an open dive cage). They hang from the first roof above their highest point.

## Themes

`lab, quarters, engine, hold, weather, bridge, moonpool, trench`. Any other word falls back to `hold`.

Optional level fields the renderer reads:

```js
look: {
  dress: 1,          // 0..1 how much automatic furniture (0 = only walls and your decos)
  haze: 1,           // 0..3 thickness of the air (light shafts)
  rain: 0..1,        // only in open sky; default 1 for weather
  sway: 0..1,        // ship roll; default by theme
  horizon: 40,       // y of the sea horizon seen through open sky; default a bit above the bottom of the map
  wet: 0..1,         // how much floors mirror
}
```

`ambient: [r,g,b]` is the light that is there with every lamp out. Keep it tiny (0.01 to 0.04) and blue.

## Tips for good pictures

- Fewer lamps, further apart. One pool of light, one dark gap, one pool. Three overlapping tubes make a flat room.
- Put the interesting thing between the lamp and the floor. `flood` lamps aimed across a room (`aim` 0.4 or 2.7) draw shafts and long shadows of the walls.
- A wall of rooms two tiles thick shows the ship's structure and looks better than one tile.
- Put `mark`s for `['camera', ...]` where a lamp, a silhouette and a dark edge meet.
