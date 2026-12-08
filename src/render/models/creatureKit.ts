// What every sculpted creature shares: its three bodies (near, far, the ink line's hull), the bake, a
// material of its own with a rim glow, and a few frames for laying parts on a surface.

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import { pageTier } from '../tier';
import { charMaterial, faceUniforms, outlineMaterial } from './charMaterial';
import { BakeJob, bakeLater } from './bake';
import { creatureAtlas } from './creaturePaint';

export type Lod = 'near' | 'far' | 'hull';

export interface KitOpts {
  /** a sphere round every pose, in model space */
  bounds: THREE.Sphere;
  /** how far the bake's rays look for a neighbour (m) */
  reach?: number;
  /** the far body takes over here (m) */
  farAt?: number;
  /** the ink line is drawn out to here (m) */
  outlineTo?: number;
  /** detail of the phone's near body and of the far body (defaults 0.6 and 0.4) */
  phoneQ?: number; farQ?: number;
}

/** detail by body: near 1 (phone 0.6), far 0.4, hull 0.6 (phone 0.4) */
export function sculptRig(rb: RigBuilder, make: (q: number, lod: Lod) => THREE.BufferGeometry, o: KitOpts): Rig {
  const phone = pageTier().name === 'phone';
  const near = make(phone ? o.phoneQ ?? 0.6 : 1, 'near'), far = make(o.farQ ?? 0.4, 'far'), hull = make(phone ? Math.min(0.4, o.phoneQ ?? 0.4) : 0.6, 'hull');
  const reach = o.reach ?? 0.25;
  if (typeof document === 'undefined') { new BakeJob(near); new BakeJob(far); }
  else { bakeLater(near, { rays: phone ? 10 : 16, reach }); bakeLater(far, { rays: 8, reach }); }
  return rb.skinned(near, {
    material: () => {
      const f = faceUniforms(null);
      f.uGlow = { value: new THREE.Vector4(0, 0, 0, 0) };
      f.uCostMap.value = creatureAtlas(phone ? 256 : 512);
      const m = charMaterial(f);
      m.userData.glow = f.uGlow.value;
      return m;
    },
    far, farAt: o.farAt ?? 18, outline: outlineMaterial(), outlineTo: o.outlineTo ?? 16, hull, bounds: o.bounds,
  });
}

/** the rim glow of a body made by sculptRig: rgb and strength (a ward, a frenzy) */
export function glowOf(rig: Rig): THREE.Vector4 { return rig.material.userData.glow as THREE.Vector4; }

const _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0), _s = new THREE.Vector3(1, 1, 1), _n = new THREE.Vector3();
/** a frame at `pos` whose y axis lies along `n` (a part standing on a surface), turned by `spin` about it */
export function frame(pos: THREE.Vector3, n: THREE.Vector3, spin = 0, scale = 1): THREE.Matrix4 {
  _q.setFromUnitVectors(_y, _n.copy(n).normalize());
  if (spin) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_y, spin));
  return new THREE.Matrix4().compose(pos, _q, _s.set(scale, scale, scale));
}

export const sat = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
export const ease = (t: number): number => t * t * (3 - 2 * t);
export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
/** x moves toward `to` at `rate` a second */
export const toward = (x: number, to: number, rate: number, dt: number): number => (x < to ? Math.min(to, x + rate * dt) : Math.max(to, x - rate * dt));

/**
 * A colour that gives off its own light and keeps its hue: the toon shader takes what is above 1 as glow,
 * so the colour is scaled up whole (its strong channels glow, its weak ones stay paint).
 */
export function hot(hex: number | THREE.Color, k = 1): THREE.Color {
  const c = new THREE.Color(hex);
  return c.multiplyScalar(1 + k);
}
