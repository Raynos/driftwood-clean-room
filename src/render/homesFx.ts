/**
 * What moves on the land V3 added (lane homes): washing over Tarpot Lane, pennants, ribbons tied to the stone Hand's
 * thumb, vines, boats on their moorings that rise and fall with the tide, and smoke from the tar pot and the Keel's
 * stovepipe. One mesh a place, a few hundred triangles, no shadow, drawn only from near by: one draw each.
 *
 * The movement is in the vertex shader. aMove = (which way it swings x, z; how far, m; its phase): cloth hangs still at
 * its line and swings more the further it is from it. aRide = 1 for what floats: it stands on the sea and rolls.
 */
import * as THREE from 'three';
import { moveOf, type IsleId } from '../world/layout';
import { kitGeometry } from './kit/pieces';
import { U, toonMaterial } from './toon';
import { PT, type Vfx } from './vfx';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

class Soft {
  pos: number[] = []; col: number[] = []; move: number[] = []; ride: number[] = []; nor: number[] = [];
  private c = new THREE.Color();

  tri(p: readonly THREE.Vector3[], hex: number, mv: readonly (readonly [number, number, number, number])[], shade = 1): void {
    const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
    this.c.set(hex).multiplyScalar(shade);
    for (let i = 0; i < 3; i++) {
      this.pos.push(p[i].x, p[i].y, p[i].z); this.nor.push(n.x, n.y, n.z); this.col.push(this.c.r, this.c.g, this.c.b);
      this.move.push(...mv[i]); this.ride.push(0);
    }
  }

  /** a grid of cloth: at(u, v) with v 0 where it is held; `amp` how far its free edge swings, along (dx, dz) */
  cloth(nu: number, nv: number, at: (u: number, v: number) => THREE.Vector3, hex: number | ((i: number, j: number) => number), dx: number, dz: number, amp: number, phase: number, wave = 1.6): void {
    const mv = (u: number, v: number): [number, number, number, number] => [dx, dz, amp * v * (0.35 + 0.65 * v), phase - v * wave + u * 0.9];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv, h = typeof hex === 'number' ? hex : hex(i, j);
      const a = at(u0, v0), b = at(u1, v0), c = at(u1, v1), d = at(u0, v1);
      this.tri([a, d, c], h, [mv(u0, v0), mv(u0, v1), mv(u1, v1)], i % 2 ? 1 : 0.95);
      this.tri([a, c, b], h, [mv(u0, v0), mv(u1, v1), mv(u1, v0)], i % 2 ? 1 : 0.95);
    }
  }

  /** a flag flown from a pole at `p`, streaming along yaw: `h` deep at the hoist, narrowing to `tail` of that */
  pennant(p: THREE.Vector3, yaw: number, len: number, h: number, tail: number, hex: number | ((i: number, j: number) => number), phase = 0, droop = 0.18): void {
    const sx = Math.sin(yaw), sz = Math.cos(yaw);
    // (v runs out from the pole: held there, freest at the fly)
    this.cloth(2, 7, (u, v) => { const half = (h / 2) * (1 - (1 - tail) * v); return p.clone().add(V(sx * len * v, (0.5 - u) * 2 * half - droop * len * v * v, sz * len * v)); }, typeof hex === 'number' ? hex : (i, j) => hex(j, i), sz, -sx, 0.16 * Math.min(len, 3), phase, 5.5);
  }

  /** washing on a line from a to c (it sags by `sag`): each piece [where along 0..1, kind, colour] */
  washing(a: THREE.Vector3, c: THREE.Vector3, sag: number, wash: readonly (readonly [number, 'sheet' | 'shirt' | 'trousers' | 'sock' | 'towel', number])[], phase: number): void {
    const d = c.clone().sub(a); d.y = 0; const L = d.length(); d.normalize();
    const px = d.z, pz = -d.x; // it swings across the line
    const line = (t: number) => a.clone().lerp(c, t).add(V(0, -sag * 4 * t * (1 - t) * 0.94, 0));
    wash.forEach(([t, kind, hex], k) => {
      const ph = phase + k * 1.3;
      const part = (x0: number, x1: number, y0: number, y1: number, nu: number, nv: number, tint = hex, taper = 0) => {
        this.cloth(nu, nv, (u, v) => { const w = x0 + (x1 - x0) * u, mid = (x0 + x1) / 2; return line(t + (mid + (w - mid) * (1 - taper * v)) / L).add(V(0, -(y0 + (y1 - y0) * v), 0)); }, tint, px, pz, 0.22 * Math.max(0.35, y1), ph);
      };
      // (a sheet and a shirt were each one flat square from a stride away: woven bands near the hem)
      const band = [0x6fa3c8, 0xd98a72, 0x7fb59a][k % 3];
      const dark = new THREE.Color(hex).multiplyScalar(0.82).getHex();
      if (kind === 'sheet') { part(-0.75, 0.75, 0, 0.86, 5, 3); part(-0.75, 0.75, 0.86, 0.96, 5, 1, band); part(-0.75, 0.75, 0.96, 1.04, 5, 1); part(-0.75, 0.75, 1.04, 1.1, 5, 1, band); part(-0.75, 0.75, 1.1, 1.25, 5, 1); part(-0.75, 0.75, 1.25, 1.36, 5, 1, dark); }
      else if (kind === 'towel') { part(-0.3, 0.3, 0, 0.42, 2, 2); part(-0.3, 0.3, 0.42, 0.5, 2, 1, dark); part(-0.3, 0.3, 0.5, 0.8, 2, 1); }
      else if (kind === 'shirt') { part(-0.24, 0.24, 0, 0.62, 2, 3); part(-0.24, 0.24, 0.62, 0.72, 2, 1, dark); part(-0.56, -0.24, 0.02, 0.24, 2, 1); part(0.24, 0.56, 0.02, 0.24, 2, 1); part(-0.09, 0.09, -0.02, 0.07, 1, 1, dark); }
      else if (kind === 'trousers') { part(-0.21, 0.21, 0, 0.28, 2, 1); part(-0.21, -0.02, 0.28, 0.92, 1, 3, hex, 0.15); part(0.02, 0.21, 0.28, 0.92, 1, 3, dark, 0.15); }
      else { part(-0.06, 0.06, 0, 0.3, 1, 2); part(-0.06, 0.15, 0.3, 0.4, 1, 1); }
      // the pegs
      for (const e of kind === 'sock' ? [0] : kind === 'sheet' ? [-0.7, 0, 0.7] : [-0.2, 0.2]) { const p = line(t + e / L); this.tri([p.clone().add(V(-0.02, 0.06, 0)), p.clone().add(V(0.02, 0.06, 0)), p.clone().add(V(0, -0.07, 0))], 0xc9a06a, [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]); }
    });
  }

  /** a ribbon tied at `p`: it hangs `len` and lifts on the wind toward yaw */
  ribbon(p: THREE.Vector3, yaw: number, len: number, w: number, hex: number, phase: number): void {
    const sx = Math.sin(yaw), sz = Math.cos(yaw);
    this.cloth(1, 5, (u, v) => p.clone().add(V(sx * len * 0.55 * v * v + sz * w * (u - 0.5), -len * v * (1 - 0.25 * v), sz * len * 0.55 * v * v - sx * w * (u - 0.5))), hex, sz * 0.6 + sx * 0.6, sz * 0.6 - sx * 0.6, 0.24 * len, phase, 3.2);
  }

  /** a vine or a frayed rope hanging `len` from p, leaves in pairs down it */
  vine(p: THREE.Vector3, len: number, hex: number, leaf: number, phase: number, amp = 0.35): void {
    const n = Math.max(3, Math.round(len / 1.3));
    const at = (v: number) => p.clone().add(V(0.12 * Math.sin(v * 5 + phase), -len * v, 0.12 * Math.cos(v * 4 + phase)));
    const mv = (v: number): [number, number, number, number] => [0.8, 0.6, amp * v * v, phase + v * 1.2];
    for (let i = 0; i < n; i++) {
      const v0 = i / n, v1 = (i + 1) / n, a = at(v0), b = at(v1), r = 0.035;
      for (const [ex, ez] of [[r, 0], [0, r]] as const) { const e = V(ex, 0, ez); this.tri([a.clone().sub(e), b.clone().sub(e), b.clone().add(e)], hex, [mv(v0), mv(v1), mv(v1)]); this.tri([a.clone().sub(e), b.clone().add(e), a.clone().add(e)], hex, [mv(v0), mv(v1), mv(v0)]); }
      for (let k = 0; k < 3; k++) {
        const v = v0 + (v1 - v0) * (k / 3), q = at(v), an = phase + i * 2.4 + k * 2.1, s = 0.26 + 0.1 * Math.sin(i * 3 + k);
        const d = V(Math.sin(an), -0.5, Math.cos(an)).multiplyScalar(s), o = V(Math.cos(an), 0, -Math.sin(an)).multiplyScalar(s * 0.42);
        const m = q.clone().addScaledVector(d, 0.5), tip = q.clone().add(d);
        this.tri([q, m.clone().sub(o), tip], leaf, [mv(v), mv(v), mv(v)], 0.86); this.tri([q, tip, m.clone().add(o)], leaf, [mv(v), mv(v), mv(v)], 1.06);
      }
    }
  }

  /** a kit piece afloat at (x, z): its waterline `draft` over its own origin */
  afloat(name: string, x: number, z: number, yaw: number, draft: number, k = 1): void {
    const g = kitGeometry(name);
    if (!g) return;
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color');
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < P.count; i++) {
      const lx = P.getX(i) * k, ly = P.getY(i) * k, lz = P.getZ(i) * k;
      this.pos.push(x + lx * c + lz * s, ly - draft, z - lx * s + lz * c);
      this.nor.push(N.getX(i) * c + N.getZ(i) * s, N.getY(i), -N.getX(i) * s + N.getZ(i) * c);
      this.col.push(C.getX(i), C.getY(i), C.getZ(i));
      this.move.push(c, -s, lx, x * 1.7 + z); this.ride.push(1); // (lx: how far off her keel, for the roll)
    }
    g.dispose();
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aMove', new THREE.Float32BufferAttribute(this.move, 4));
    g.setAttribute('aRide', new THREE.Float32BufferAttribute(this.ride, 1));
    g.computeBoundingSphere();
    return g;
  }
}

interface Smoke { at: THREE.Vector3; /** puffs a second */ rate: number; color: number; size: number }
interface Place { mesh: THREE.Mesh | null; at: THREE.Vector3; far: number; smoke: Smoke[]; fires: { at: THREE.Vector3; k: number }[] }

export class HomesFx {
  private places: Place[] = [];
  private mat = toonMaterial({
    rim: 0.3, side: THREE.DoubleSide, uniforms: { uSeaLevel: U.uSeaLevel },
    vertexPars: 'attribute vec4 aMove; attribute float aRide; uniform float uSeaLevel;',
    vertexExtra: /* glsl */ `
      if (aRide > 0.5) {
        float roll = 0.045 * sin(uTime * 0.9 + aMove.w);
        transformed.y += uSeaLevel + 0.07 * sin(uTime * 1.15 + aMove.w * 1.3) + aMove.z * roll;
      } else {
        float g = 0.62 * sin(uTime * 1.9 + aMove.w) + 0.3 * sin(uTime * 3.1 + aMove.w * 1.7) + 0.35;
        transformed.xz += aMove.xy * aMove.z * g;
      }`,
  });
  private clock = 0;

  constructor(private scene: THREE.Scene, private ground: (x: number, z: number) => number, private vfx: Vfx) {
    this.port(); this.stiltwick(); this.shoals(); this.driftwood(); this.lighthouse();
  }

  private add(isle: IsleId, at: THREE.Vector3, far: number, s: Soft, smoke: Smoke[] = [], fires: { at: THREE.Vector3; k: number }[] = []): void {
    const [dx, dz] = moveOf(isle), off = V(dx, 0, dz);
    let mesh: THREE.Mesh | null = null;
    if (s.pos.length) {
      mesh = new THREE.Mesh(s.build(), this.mat);
      mesh.name = `homes:${isle}`; mesh.position.copy(off); mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
    this.places.push({ mesh, at: at.clone().add(off), far, smoke: smoke.map((k) => ({ ...k, at: k.at.clone().add(off) })), fires: fires.map((f) => ({ ...f, at: f.at.clone().add(off) })) });
  }
  /** the ground in chart coordinates */
  private g(isle: IsleId): (x: number, z: number) => number { const [dx, dz] = moveOf(isle); return (x, z) => this.ground(x + dx, z + dz); }

  private port(): void {
    const s = new Soft(), g = this.g('port');
    // (the lines themselves are in render/sitesGrown.ts laneMouth, laneEnd)
    const W = 0xf6efe0, B = 0x6fb8d0, R = 0xd9694f, Y = 0xf0c460, K = 0x4a5a78, N = 0xb9cfa0;
    s.washing(V(-23.0, 12.6, -224.0), V(-21.6, 12.4, -218.4), 0.4, [[0.2, 'shirt', W], [0.42, 'trousers', K], [0.62, 'sock', R], [0.7, 'sock', R], [0.86, 'towel', Y]], 0);
    s.washing(V(-31.8, 12.2, -218.6), V(-27.6, 12.0, -215.0), 0.4, [[0.26, 'sheet', W], [0.6, 'shirt', B], [0.83, 'shirt', R]], 2.1);
    s.washing(V(-32.9, 12.0, -213.0), V(-27.6, 12.2, -212.4), 0.4, [[0.18, 'towel', N], [0.36, 'shirt', Y], [0.55, 'trousers', K], [0.76, 'sheet', 0xf2d9c8]], 4);
    // boats on their moorings, and one just off the mole
    s.afloat('rowboat', -35.6, -187.4, 0.12, 0.2); s.afloat('rowboat', -25.7, -186.6, 3.3, 0.2); s.afloat('rowboat', -30.4, -178.6, 1.9, 0.2, 1.1);
    s.pennant(V(-30.4, 11.1, -171.8), 2.2, 1.5, 0.42, 0.25, 0xe8483a, 1.0);
    const pot = V(-31.9, g(-31.9, -216.2) + 1.1, -216.2), pipe = V(-39.2, 7.3, -198.6).add(V(-1.95, 0, -2.6).applyAxisAngle(V(0, 1, 0), 0.66));
    this.add('port', V(-30, 6, -202), 95, s, [{ at: pot, rate: 5, color: 0x5a5058, size: 0.34 }, { at: pipe, rate: 3.2, color: 0xb8b4c0, size: 0.26 }], []);
  }

  private stiltwick(): void {
    const s = new Soft(), mx = -218.6, mz = -29.5;
    s.pennant(V(mx, 20.0, mz), 1.75, 4.8, 1.25, 0.2, (_i, j) => (j % 3 === 1 ? 0xfff0d0 : 0xe8483a), 0);
    // bunting from the mast to the loft's roof and the landing
    const flags = [0xe8483a, 0xf0c460, 0x3f9a9a, 0xfff0d0, 0x7a8ad0];
    for (const [a, c, n] of [[V(mx, 12.4, mz), V(-226, 9.6, -29.4), 11], [V(mx, 12.4, mz), V(-209.6, 9.0, -28.6), 9], [V(-222.4, 8.0, 21.6), V(-227.4, 7.5, 20.4), 7]] as const) for (let i = 1; i < n; i++) {
      const t = i / n, p = a.clone().lerp(c, t).add(V(0, -2.2 * t * (1 - t), 0)), d = c.clone().sub(a).setY(0).normalize();
      s.cloth(1, 2, (u, v) => p.clone().addScaledVector(d, (u - 0.5) * 0.36 * (1 - v)).add(V(0, -0.42 * v, 0)), flags[i % 5], d.z, -d.x, 0.16, i * 0.8);
    }
    s.washing(V(-240.2, 8.0, -26.6), V(-236.6, 8.0, -26.4), 0.25, [[0.2, 'shirt', 0xf0c460], [0.48, 'trousers', 0x4a5a78], [0.74, 'towel', 0xf6efe0]], 1.4);
    s.afloat('rowboat', -225.6, -41.4, 0.3, 0.2); s.afloat('rowboat', -229.7, -39.0, 3.2, 0.2);
    this.add('stiltwick', V(-224, 8, -20), 105, s, [{ at: V(-226.6, 10.2, -30.2), rate: 2.4, color: 0xb8b4c0, size: 0.24 }]);
  }

  private shoals(): void {
    const s = new Soft(), H = V(-69, 7, -52), g = this.g('shoals');
    // the sailors' ribbons: one for every ship that came home
    const cols = [0xe8483a, 0xf0c460, 0xfff0d0, 0x3f9a9a, 0xd98ab0, 0x7a8ad0, 0xe8483a, 0xfff0d0, 0x3f9a9a, 0xf0c460, 0xf0f0ff];
    cols.forEach((c, i) => { const a = i * 0.62 - 1.2; s.ribbon(H.clone().add(V(5.45 + 0.98 * Math.sin(a), 2.0 + 0.1 * (i % 4), 0.0 + 0.98 * Math.cos(a))), 0.9 + 0.3 * Math.sin(i * 2), 0.9 + 0.55 * ((i * 5) % 4) / 3, 0.1, c, i * 1.1); });
    const top = g(-88, -38);
    s.pennant(V(-88.8, top + 2.2, -39), 1.8, 1.7, 0.62, 0.25, 0xe8483a, 0.4);
    this.add('shoals', V(-74, 7, -48), 110, s);
  }

  private driftwood(): void {
    const s = new Soft(), g = this.g('driftwood'), N = V(-62, 12.6, 21), y = g(-62.6, 19.4);
    // the rag of a topsail still bent to the dead mast's yard
    s.cloth(6, 5, (u, v) => V(N.x - 2.7 + 3.4 * u, N.y + 6.0 + 0.4 * u - (2.4 - 0.9 * Math.abs(Math.sin(u * 7))) * v, N.z - 1.42 + 0.2 * u), (i, j) => (i === 2 && j > 0 ? 0xc8584a : (i + j) % 4 ? 0xe9dcc0 : 0xdccbab), 0.35, 0.94, 0.75, 0.3, 1.8);
    s.pennant(V(N.x - 0.6, y + 8.4, N.z - 1.4), 2.0, 1.6, 0.4, 0.1, 0x3f9a9a, 2);
    this.add('driftwood', N, 100, s);
  }

  private lighthouse(): void {
    const s = new Soft();
    // weed and rope ends that hang from the lost ship's ribs
    for (let i = 0; i < 6; i++) for (const k of [1, -1]) {
      if (i === 5 && k === 1) continue;
      const x = -169 + i * 3.5, h = [3.6, 5.4, 6.4, 6.6, 5.6, 3.2][i], zc = -100.5 - i * 0.35, y0 = this.g('lighthouse')(x, zc + k * 3.4) - 0.8;
      s.vine(V(x + 0.3, y0 + h * 0.86 + 0.6, zc + k * 3.5), 1.1 + 0.5 * ((i * 3 + k + 1) % 3), 0x7a6a44, i % 2 ? 0x5d7a3a : 0x7a7a3c, i * 1.7 + k, 0.4);
    }
    this.add('lighthouse', V(-160, 4, -101), 90, s);
  }

  update(dt: number, eye: THREE.Vector3): void {
    this.clock += dt;
    for (const p of this.places) {
      const d = p.at.distanceTo(eye), near = d < p.far;
      if (p.mesh) p.mesh.visible = near;
      if (!near) continue;
      for (const k of p.smoke) if (Math.random() < dt * k.rate) {
        const a = Math.random() * 6.283;
        this.vfx.p(PT.puff, k.at.x + Math.cos(a) * 0.12, k.at.y, k.at.z + Math.sin(a) * 0.12, 0.35 + Math.random() * 0.25, 0.9 + Math.random() * 0.5, 0.15, 2.2 + Math.random(), k.color, k.size, k.size * 3.4, 0, 0.35, false);
      }
      for (const f of p.fires) if (Math.random() < dt * 14) this.vfx.fire(f.at.x, f.at.y, f.at.z, f.k);
    }
  }
}
