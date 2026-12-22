// The look of a sea current (src/game/currents.ts): streaks and bubbles that run along it, near the lens only.
// They share the particle system's two draw calls, so a current costs no draw of its own. Seen from the
// surface they show as a pale run under the water; the stronger the flow, the longer the streak.

import * as THREE from 'three';
import type { Currents } from '../game/currents';
import type { World } from '../sim/api';
import { PT, type Vfx } from './vfx';

/** a current is drawn within this of the lens (m); particles a second for each metre of it in range */
const NEAR = 42, RATE = 0.9;

export class CurrentFx {
  private owed = 0;
  private readonly d = new THREE.Vector3(); private readonly r = new THREE.Vector3(); private readonly u = new THREE.Vector3();
  constructor(private currents: Currents, private vfx: Vfx, private world: World) {}

  update(dt: number, lens: THREE.Vector3): void {
    for (const c of this.currents.list) {
      if (!c.active || lens.x < c.min.x - NEAR || lens.x > c.max.x + NEAR || lens.z < c.min.z - NEAR || lens.z > c.max.z + NEAR || lens.y < c.min.y - NEAR || lens.y > c.max.y + NEAR) continue;
      const n = c.pts.length - 1, seg = c.length / n, near: number[] = [];
      for (let i = 0; i < n; i++) if (c.pts[i].distanceToSquared(lens) < NEAR * NEAR) near.push(i);
      if (!near.length) continue;
      this.owed = Math.min(12, this.owed + dt * near.length * seg * RATE);
      while (this.owed >= 1) {
        this.owed--;
        const i = near[Math.floor(Math.random() * near.length)], a = c.pts[i], b = c.pts[i + 1];
        const d = this.d.copy(b).sub(a).normalize();
        this.r.set(-d.z, 0, d.x); if (this.r.lengthSq() < 0.01) this.r.set(1, 0, 0); this.r.normalize(); this.u.crossVectors(this.r, d);
        const t = Math.random(), k = Math.sqrt(Math.random()), q = k * c.radius * 0.9, th = Math.random() * 6.283, sp = c.speed * (1 - k * k * 0.6);
        const x = a.x + (b.x - a.x) * t + (this.r.x * Math.cos(th) + this.u.x * Math.sin(th)) * q;
        const y = a.y + (b.y - a.y) * t + (this.r.y * Math.cos(th) + this.u.y * Math.sin(th)) * q;
        const z = a.z + (b.z - a.z) * t + (this.r.z * Math.cos(th) + this.u.z * Math.sin(th)) * q;
        if (!this.world.inWater(x, y + 0.3, z)) continue;
        if (Math.random() < 0.7) this.vfx.p(PT.streak, x, y, z, d.x * sp, d.y * sp, d.z * sp, 1.1 + Math.random() * 0.5, 0x8fe6f0, 0.05, 0.16);
        else this.vfx.p(PT.bubble, x, y, z, d.x * sp * 0.8, d.y * sp * 0.8 + 0.3, d.z * sp * 0.8, 1.6, 0xd8fbff, 0.07, 0.12);
      }
    }
  }
}
