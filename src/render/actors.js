// Everything that moves. `opaque` is drawn with the world, `over` after it, blended, with the picture so far to look through.
import * as THREE from '../../vendor/three.module.min.js';
import { CreatureView } from './creature.js';
import { People } from './people.js';
import { Props } from './props.js';
import { Effects } from './fx.js';

export class Actors {
  constructor(shared) {
    this.shared = shared; this.opaque = new THREE.Group(); this.over = new THREE.Group();
    this.people = new People(shared); this.props = new Props(shared); this.creature = new CreatureView(shared); this.fx = new Effects(shared);
    this.opaque.add(this.people.group, this.props.group, this.fx.s.solid); this.over.add(this.fx.s.waves, this.creature.group, this.fx.s.sprites);
    this.parts = [this.people, this.props, this.creature, this.fx];
  }
  setLevel(sim) { for (const p of this.parts) p.setLevel(sim); }
  frame(sim, events, dt, view) { this.creature.group.visible = !sim.creature.hidden; for (const p of this.parts) p.frame(sim, events, dt, view); }
  dispose() { for (const p of this.parts) p.dispose(); }
}
