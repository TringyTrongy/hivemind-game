import * as THREE from '../../vendor/three.module.min.js';
import { makeRng } from '../sim/rng.js';
import { Baker } from './bake.js';
import { buildInfo } from './info.js';
import { buildHull } from './hull.js';
import { Dresser } from './dress.js';
import { Kit } from './kit.js';
import { makeMaterials } from './materials.js';
import { PrintSheet, picture } from './print.js';
import { themeOf } from './themes.js';
import { Devices, Doors, Exits, Hazards, Lamps, Movers, Nests } from './fittings.js';
import { Sky } from './sky.js';
import { Water } from './water.js';
import { WetFloor, Dust } from './air.js';

// Everything that stays put: the ship, its fittings, the sea and the sky. Rebuilt for every level.
export class World {
  constructor(shared, gl) {
    this.shared = shared; this.opaque = new THREE.Group(); this.over = new THREE.Group(); this.sway = [0, 0];
    this.baker = new Baker(gl); this.mats = makeMaterials(shared, this.baker);
  }

  setLevel(sim) {
    this.clear(); this.sim = sim;
    const { mats, shared } = this, look = sim.level.look || {}, theme = (this.theme = themeOf(sim.level)), rng = makeRng(hash(sim.level.id)), wet = look.wet ?? theme.wet;
    mats.setTheme(theme, wet); mats.own.uRockFrom.value = look.rockFrom ?? (theme.seabed || 1e4); mats.own.uInfo.value?.dispose(); mats.own.uInfo.value = buildInfo(sim); mats.own.uLevelSize.value.set(sim.grid.w, sim.grid.h);
    const sheet = new PrintSheet(), kit = new Kit(true), prints = { stripes: picture(sheet, 'stripes') };
    const hull = buildHull(sim, theme, kit, rng);
    this.lamps = new Lamps(sim, mats, kit); this.doors = new Doors(sim, mats, kit, prints, theme); this.devices = new Devices(sim, mats, kit, sheet); this.hazards = new Hazards(sim, mats, kit);
    this.movers = new Movers(sim, mats, prints, theme); this.nests = new Nests(sim, mats, rng); this.exits = new Exits(sim, mats);
    this.dress = new Dresser(sim, theme, kit, sheet, mats, rng, hull.girders);
    mats.own.uPrint.value?.dispose(); mats.own.uPrint.value = sheet.texture();
    this.sky = new Sky(sim, theme, mats, look); this.water = new Water(sim, mats, shared); this.floor = new WetFloor(hull.wetFloors, mats); this.dust = new Dust(sim, mats);
    // Near things first, so that what they hide costs nothing.
    const add = (list, order) => { for (const m of list) { m.renderOrder = order; m.matrixAutoUpdate = false; this.opaque.add(m); } };
    add(hull.cuts.meshes(mats.cut), -3); add(kit.meshes(mats.uber), -1); add(hull.walls.meshes(mats.wall), 1);
    this.opaque.add(this.lamps.mesh, this.doors.group, this.devices.group, this.movers.group, this.nests.group, this.dress.group, this.sky.back);
    this.over.add(this.floor.mesh, this.doors.glass, this.water.group, this.sky.front, this.lamps.halo, this.hazards.group, this.exits.group, this.dust.mesh);
    this.calm = look.sway ?? theme.sway;
  }

  clear() {
    for (const root of [this.opaque, this.over]) { root.traverse((o) => { o.geometry?.dispose(); }); root.clear(); }
    this.water?.dispose(); this.lamps?.tex.dispose();
  }

  // After a respawn the sim's lists are new objects; the views read them through sim, so only lamps need the new list.
  frame(sim, events, dt, view) {
    const { shared } = this, add = shared.addLight, t = sim.t;
    const cr = sim.creature; this.mats.own.uBody.value.set(cr.x, cr.y, cr.hidden || !cr.alive ? 0 : 1 - (cr.dim || 0), 0);
    this.floor.mesh.visible = this.floor.any && shared.quality > 0; // puddles mirror the copy of the picture, which quality 0 does without
    this.lamps.list = sim.lamps;
    this.sway[0] = this.calm * (Math.sin(t * 0.43) * 0.55 + Math.sin(t * 0.27 + 1) * 0.3); this.sway[1] = this.calm * Math.sin(t * 0.61) * 0.16;
    this.doors.frame(events, dt); this.devices.frame(shared, dt); this.hazards.frame(shared, dt); this.movers.frame(); this.nests.frame(); this.exits.frame(shared);
    this.dress.frame(sim, dt, view, add); this.sky.frame(sim, events, dt, view, shared); this.water.fx = this.fx; this.water.frame(sim, events, dt, view);
  }
  lampGlow(glow) { this.lamps.frame(glow); }
}
const hash = (s) => { let h = 5381; for (const c of String(s)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; };
