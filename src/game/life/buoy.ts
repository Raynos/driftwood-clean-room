// The buoy over a dive: when the tracked quest lies on the sea bed, a tall red spar with a flag and a lamp
// rides the swell right above it, so "sail out and dive" is a thing you can see from the next island.

import * as THREE from 'three';
import { Builder, T } from '../../render/geo';
import { glowc } from '../../render/models/flora';
import { toonMaterial } from '../../render/toon';
import type { GameWorld } from '../../world/world';

export class DiveBuoy {
  readonly root = new THREE.Group();
  private t = 0; private k = 0;
  constructor(private world: GameWorld) {
    const b = new Builder(11);
    b.cyl(0.95, 0.7, 0.7, 10, 0xd9483a, T(0, 0.1, 0), { jitter: 0.04 }).cyl(0.98, 0.98, 0.16, 10, 0xfff4e4, T(0, 0.42, 0), { jitter: 0.02 });
    b.cyl(0.07, 0.12, 4.4, 6, 0xfff4e4, T(0, 0.8, 0), { jitter: 0.03 });
    b.cyl(0.3, 0.3, 0.42, 6, 0x3a3a48, T(0, 5.0, 0)).octa(0.3, glowc(0xffe07a, 1.5), T(0, 5.65, 0));
    // the flag: two stripes, the diver's red and white
    b.box(0.05, 0.5, 1.35, 0xd9483a, T(0, 4.5, 0.75), { jitter: 0.03 }).box(0.05, 0.42, 1.35, 0xfff4e4, T(0, 4.04, 0.75), { jitter: 0.03 });
    const m = new THREE.Mesh(b.build(), toonMaterial({ rim: 0.4 }));
    m.castShadow = true;
    this.root.add(m); this.root.name = 'dive-buoy'; this.root.visible = false;
  }
  /** `at`: the point on the sea above the marker, or null when the tracked quest is not under water. */
  update(dt: number, at: { x: number; z: number } | null): void {
    // it rises out of the sea and sinks back, never pops
    this.k = Math.max(0, Math.min(1, this.k + (at ? dt : -dt) / 0.8));
    if (at && this.k < 0.1) { this.root.position.x = at.x; this.root.position.z = at.z; }
    // another spot: down here first, then up there
    else if (at && Math.hypot(at.x - this.root.position.x, at.z - this.root.position.z) > 1) this.k = Math.max(0, this.k - (2 * dt) / 0.8);
    this.root.visible = this.k > 0;
    if (!this.root.visible) return;
    this.t += dt;
    const p = this.root.position, e = 1.6, w = this.world.sea;
    const y = w.surfaceAt(p.x, p.z), sx = w.surfaceAt(p.x + e, p.z) - y, sz = w.surfaceAt(p.x, p.z + e) - y;
    p.y = y - (1 - this.k) * 7;
    this.root.rotation.set(sz * 0.35 + Math.sin(this.t * 1.1) * 0.05, 0.6, -sx * 0.35 + Math.cos(this.t * 0.9) * 0.05);
  }
}
