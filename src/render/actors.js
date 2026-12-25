// Everything that moves. `opaque` is drawn with the world, `over` after it, blended, with the picture so far to look through.
import * as THREE from '../../vendor/three.module.min.js';
import { CreatureView } from './creature.js';
import { People } from './people.js';

export class Actors {
  constructor(shared) {
    this.shared = shared; this.opaque = new THREE.Group(); this.over = new THREE.Group();
    this.creature = new CreatureView(shared);
    this.people = new People(shared);
    this.opaque.add(this.people.group); this.over.add(this.creature.group);
    this.parts = [this.people, this.creature];
  }
  setLevel(sim) { for (const p of this.parts) p.setLevel(sim); }
  frame(sim, events, dt, view) { for (const p of this.parts) p.frame(sim, events, dt, view); }
  dispose() { for (const p of this.parts) p.dispose(); }
}
