// The Sandpiper's fittings, seen on the boat: rope on the tiller, a pennant at the bow, a band of
// sail-tier ribbons on the mast, the keel's iron shoe at the waterline, the hull's tempers as a
// band along her sides, and a brass bell on the stern. Each is one small mesh under the boat
// view's root (the bow lantern and the broad sail are drawn by src/render/boatView.ts already).

import * as THREE from 'three';
import { Builder, T } from '../../render/geo';
import { toonMaterial } from '../../render/toon';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// hull stations [z, half-beam, keel, gunwale] as in src/render/boatView.ts
const ST: [number, number, number, number][] = [[-2.45, 0.7, -0.22, 0.62], [-1.5, 0.98, -0.46, 0.56], [-0.3, 1.06, -0.55, 0.52], [0.9, 0.94, -0.5, 0.54], [1.8, 0.58, -0.36, 0.64], [2.4, 0.2, -0.12, 0.8]];

/** a band along both sides of the hull at height y (a fraction of the way from waterline to gunwale) */
function band(b: Builder, color: number, y0: number, y1: number, out = 0.02): void {
  for (let i = 0; i < ST.length - 1; i++) {
    const a = ST[i], c = ST[i + 1];
    for (const s of [1, -1]) {
      const p = (st: typeof a, y: number) => V(s * (st[1] * (0.98 + (st[3] - y) * 0.02) + out), y, st[0]);
      b.quad(p(a, y0), p(c, y0), p(c, y1), p(a, y1), color, true);
    }
  }
}

function geos(): Record<string, THREE.BufferGeometry> {
  const g: Record<string, THREE.BufferGeometry> = {};
  // rope wrapped round the tiller, astern
  { const b = new Builder(701); b.cyl(0.05, 0.05, 1.1, 5, 0x8a5c3c, T(0, 0.75, -2.7, Math.PI / 2 - 0.25, 0, 0)); for (let i = 0; i < 6; i++) b.cyl(0.075, 0.075, 0.07, 6, 0xd8c08a, T(0, 0.75 + Math.sin(0.25) * (-0.1 - i * 0.09), -2.5 - i * 0.09, Math.PI / 2 - 0.25, 0, 0)); g.tillerWrap = b.build(); }
  // a red streamer with a white feather at the bow
  { const b = new Builder(702); b.cyl(0.025, 0.025, 1.4, 4, 0x6a4a34, T(0, 0.8, 2.6)); b.quad(V(0, 2.15, 2.6), V(0, 1.95, 2.6), V(0, 2.0, 1.85), V(0, 2.08, 1.85), 0xe8483a, true); b.ico(0.09, 0, 0xffffff, T(0, 2.2, 2.6, 0, 0, 0, 0.6, 1.6, 0.6)); g.gullPennant = b.build(); }
  // ribbons on the mast, one per sail tier (gold, teal, crimson)
  const ribbon = (seed: number, y: number, col: number) => { const b = new Builder(seed); b.cyl(0.075, 0.075, 0.12, 6, col, T(0, y, 0.55)); b.quad(V(0, y + 0.05, 0.55), V(0, y - 0.05, 0.55), V(-0.05, y - 0.15, 0.05), V(-0.05, y - 0.05, 0.05), col, true); return b.build(); };
  g.sailTrim = ribbon(703, 4.9, 0xffc84a); g.sailReef = ribbon(704, 4.65, 0x3fc8b8); g.bigSail = ribbon(705, 4.4, 0xd83a5a);
  // keels: an iron shoe showing at the waterline fore and aft, then a lead stripe
  { const b = new Builder(706); band(b, 0x3a3a48, 0.02, 0.1, 0.025); b.box(0.12, 0.5, 0.5, 0x3a3a48, T(0, -0.35, 2.3)); g.keelIron = b.build(); }
  { const b = new Builder(707); band(b, 0x7a8494, 0.1, 0.15, 0.03); g.keelLead = b.build(); }
  // hull tempers: black tar, copper, glowing stormglass, each a band a little higher
  { const b = new Builder(708); band(b, 0x2a2228, 0.18, 0.27, 0.035); g.hullTar = b.build(); }
  { const b = new Builder(709); band(b, 0xd8803a, 0.27, 0.35, 0.04); g.hullCopper = b.build(); }
  { const b = new Builder(710); band(b, 0x7ae8ff, 0.35, 0.4, 0.045); g.hullStorm = b.build(); }
  // a brass bell on a little frame at the stern
  { const b = new Builder(711); b.box(0.06, 0.7, 0.06, 0x6a4a34, T(0.55, 0.95, -2.2)).box(0.06, 0.7, 0.06, 0x6a4a34, T(-0.55, 0.95, -2.2)).box(1.16, 0.06, 0.06, 0x6a4a34, T(0, 1.3, -2.2)); b.cone(0.2, 0.32, 8, 0xd8a84a, T(0, 1.08, -2.2)); g.divingBell = b.build(); }
  return g;
}

export class FittingsView {
  private meshes = new Map<string, THREE.Mesh>();
  constructor(root: THREE.Object3D) {
    const mat = toonMaterial({ rim: 0.5, side: THREE.DoubleSide });
    for (const [id, geo] of Object.entries(geos())) {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      root.add(m);
      this.meshes.set(id, m);
    }
  }
  /** show what is fitted */
  update(has: (id: string) => boolean): void {
    for (const [id, m] of this.meshes) m.visible = has(id);
  }
}
