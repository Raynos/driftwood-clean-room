// What the water hides: from under the sea, land and sites behind more water than anybody can see through are not
// drawn, and from down in the Trench's slot neither is anything outside its walls (they are in the way).
// The lip of the Trench drew the whole floor of the Deep behind 200 m of blue: this is what brings it under the cap.
import * as THREE from 'three';
import { CEIL, MAELSTROM, TRENCH } from '../world/layout';
import { inTrenchMassif } from '../world/terrain';

/** water thickness (as an exponent) past which a plain surface is the water's own colour: e^-3.9 is 2% */
const GONE = 3.9;
/** how thick the water is per metre at height `y` (toon.ts applyAtmosphereGlow: clearer in the abyss) */
const thick = (dens: number, sea: number, y: number): number => dens * (1 - 0.5 * Math.min(1, Math.max(0, (sea - y - 95) / 90)));

/** True when a ball at (x, y, z) of radius r cannot be seen from the lens `c`, which is in the sea. */
export function drowned(c: THREE.Vector3, x: number, y: number, z: number, r: number, sea: number, dens: number): boolean {
  const d = Math.hypot(x - c.x, y - c.y, z - c.z);
  if (d <= r) return false;
  const near = d - r, deep = c.y < CEIL, massif = Math.hypot((x - TRENCH.x) / (TRENCH.rx + r), (z - TRENCH.z) / (TRENCH.rz + r)) < 1;
  // down in the slot, between its walls
  if (c.y < TRENCH.topY - 14 && inTrenchMassif(c.x, c.z) && !massif && y - r < TRENCH.topY - 20 && y + r < CEIL + 40) return true;
  // over the lip: the Deep is seen only down the slot, whose walls close it off from the rest of its floor
  if (!deep && !massif && inTrenchMassif(c.x, c.z) && y + r < CEIL + 8) return true;
  // the top of the sea is a mirror from below (seaSurface.ts paints it solid): nothing that stands clear of the water is
  // seen through it, and of what stands in it only the wet part, behind water all the way. (Not by the Maelstrom, whose
  // throat is a hole in it; 3 m for the swell.)
  if (!deep && y - r > sea + 3 && Math.hypot(c.x - MAELSTROM.x, c.z - MAELSTROM.z) > 160) return true;
  // how much of the line to it runs in the sea: down through the ceiling of the Deep it is less than all
  let k = 1;
  if (!deep && !massif && y - r < CEIL) k = Math.min(1, (c.y - CEIL) / (c.y - (y - r)));
  return near * k * thick(dens, sea, (c.y + y) / 2) > GONE;
}

const P = new THREE.Vector3();
/** Hide or show each of a group's own children by what the water lets the lens see. `on`: the lens is in the sea. */
export function hideDrowned(g: THREE.Group, cam: THREE.Vector3, on: boolean, sea: number, dens: number, skip?: THREE.Object3D): void {
  for (const m of g.children) {
    if (m === skip) continue;
    if (!on) { if (m.userData.drowned) { m.userData.drowned = false; m.visible = true; } continue; }
    if (!m.visible && !m.userData.drowned) continue; // (somebody else hid it)
    const geo = (m as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!geo) continue;
    const s = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).boundingSphere : geo.boundingSphere;
    if (!s) continue;
    P.copy(s.center).applyMatrix4(m.matrixWorld);
    const gone = drowned(cam, P.x, P.y, P.z, s.radius * m.matrixWorld.getMaxScaleOnAxis(), sea, dens);
    m.visible = !gone; m.userData.drowned = gone;
  }
}
