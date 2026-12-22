// The three great lanterns of quest 8: each one lit lifts the sagging sky over its region and warms it for good.
// The save's `beacon_*` flags say which are lit; a lantern lit while the game runs takes some seconds to do it, with
// a swell past the mark as the sea settles on its new height.
import * as THREE from 'three';
import { CEIL } from '../../world/layout';
import { U } from '../toon';
import { lightShaft } from './light';
import { LANTERNS } from './throneState';

/** where each stands (sites Deep `beacons`), by the name in its flag */
export const LANTERN_AT: Readonly<Record<(typeof LANTERNS)[number], readonly [number, number]>> = { falls: [-140, -10], kelp: [-150, -150], dunes: [-15, 170] };
const RISE = 5.5;

/** the lift, 0 at the start and 1 at rest: slow to begin, over the mark by a tenth, and back */
export const liftAt = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k >= 1 ? 1 : 1 - Math.pow(1 - k, 3) * Math.cos(k * Math.PI * 1.5);
};

export class LanternSky {
  /** set by the game: is this lantern lit */
  lit: (id: string) => boolean = () => false;
  private readonly t = [0, 0, 0];
  private readonly shafts = LANTERNS.map(() => lightShaft(0xffb648, 0xffe2a8));
  private started = false;

  constructor(scene: THREE.Scene, floor: (x: number, z: number) => number) {
    LANTERNS.forEach((id, i) => {
      const [x, z] = LANTERN_AT[id], m = this.shafts[i], y = floor(x, z) + 9.5;
      m.position.set(x, y, z); m.scale.set(3.4, CEIL + 1 - y, 3.4); m.renderOrder = 11; m.visible = false;
      scene.add(m);
      U.uLanterns.value[i].set(x, z, 0);
    });
  }

  update(dt: number, cam: THREE.Vector3): void {
    LANTERNS.forEach((id, i) => {
      const on = this.lit('beacon_' + id);
      this.t[i] = !on ? 0 : this.started ? Math.min(1, this.t[i] + dt / RISE) : 1;
      const k = liftAt(this.t[i]);
      U.uLanterns.value[i].z = k;
      this.shafts[i].visible = k > 0.01 && cam.y < CEIL;
      this.shafts[i].material.uniforms.uK.value = 0.8 * Math.min(1, this.t[i] * 3);
    });
    this.started = true;
  }
}
