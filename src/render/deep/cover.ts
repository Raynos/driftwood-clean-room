// The Deep's ground cover: sea grass, pebbles and shells, and small lit sprouts, laid round the lens as it goes. What
// grows, how thick and in what colour is the place's own. Three draws, about 15k triangles, nothing solid.
import * as THREE from 'three';
import { CEIL, HALF, PLACES, THRONE, type PlaceId } from '../../world/layout';
import { hash2, vnoise } from '../../world/noise';
import { inTrenchMassif, type Terrain } from '../../world/terrain';
import { Builder, T } from '../geo';
import { glowc } from '../models/flora';
import { toonMaterial } from '../toon';

const CELL = 1.55, N = 36, REACH = (N / 2 - 1.5) * CELL;
type Kind = 0 | 1 | 2; // grass, stones, sprouts
interface Turf { mix: [number, number, number]; thick: number; grass: number[]; stone: number[]; sprout: number[] }
const OPEN: Turf = { mix: [0.5, 0.34, 0.16], thick: 0.5, grass: [0x7a5ab0, 0x4a8a9a, 0xb06a9a], stone: [0xc49ab0, 0x9a88c8, 0xe0c0b0], sprout: [0x6ff0e0, 0xff9ad8] };
const TURF: Partial<Record<PlaceId, Turf>> = {
  lanternroot: { mix: [0.6, 0.2, 0.2], thick: 0.62, grass: [0x6a52b0, 0x8a62c0, 0x4a5ab0], stone: [0x8a78c0, 0xb09ad8], sprout: [0xffc860, 0xffa050] },
  falls: { mix: [0.62, 0.16, 0.22], thick: 0.72, grass: [0x3aa0a0, 0x5ac0a8, 0x3a80b8], stone: [0xa8d0e0, 0xd8f0f4], sprout: [0x8af4ff, 0xc8fff4] },
  kelpwood: { mix: [0.82, 0.08, 0.1], thick: 0.92, grass: [0x2f8a50, 0x5aa848, 0x9ab840, 0x1f7058], stone: [0x4a7a68, 0x7a9a70], sprout: [0xf0e060, 0xa0f070] },
  dunes: { mix: [0.18, 0.72, 0.1], thick: 0.46, grass: [0xe0a0a0, 0xf0c0a0], stone: [0xffe8dc, 0xffb8b0, 0xf0c8e0, 0xffd090], sprout: [0xffb0c8, 0xffe0b0] },
  fleet: { mix: [0.6, 0.32, 0.08], thick: 0.62, grass: [0x3a8a78, 0x5a9a68, 0x2f6a78], stone: [0xc89a68, 0x8a6a5a, 0xe0b880], sprout: [0xffc060, 0x7af0d0] },
  bonefields: { mix: [0.4, 0.56, 0.04], thick: 0.5, grass: [0xd8a860, 0xb88a70, 0xe8c888], stone: [0xfff0d8, 0xe8d4b8, 0xd8c0c0], sprout: [0xffe0a0, 0xffc890] },
  forge: { mix: [0.14, 0.62, 0.24], thick: 0.5, grass: [0x8a3a3a, 0xb0503a], stone: [0x6a3a4a, 0x8a4a4a, 0x54303e], sprout: [0xff8a30, 0xffb040] },
  hollow: { mix: [0.42, 0.16, 0.42], thick: 0.7, grass: [0x7a3ab8, 0xa040b0, 0x4a3a9a], stone: [0x7a5ab8, 0x9a6ac8], sprout: [0xff6ad8, 0xc07aff, 0x7a9aff] },
  quarry: { mix: [0.16, 0.6, 0.24], thick: 0.5, grass: [0x6a8ad8, 0x8ab0e8], stone: [0xd8ecff, 0xa8c8f4, 0xb8b0f0], sprout: [0x9af0ff, 0xe0f8ff] },
  keep: { mix: [0.5, 0.5, 0], thick: 0.3, grass: [0x3a8a80, 0x4a7a90], stone: [0x6a7a98, 0x8a9ab0], sprout: [0x8affd0] },
};
const ROWS = PLACES.filter((p) => TURF[p.id as PlaceId]).map((p) => ({ x: p.x, z: p.z, r: p.r, t: TURF[p.id as PlaceId]! }));
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** leaf-shaped blades, bent over: bold enough to read at 15 m */
function grassGeo(): THREE.BufferGeometry {
  const b = new Builder(61);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + (i % 2) * 0.3, h = 0.46 + (i % 3) * 0.17, o = 0.1 + (i % 2) * 0.08, lean = 0.2 + (i % 3) * 0.07, w = 0.055, d = V(Math.sin(a), 0, Math.cos(a)), s = V(d.z, 0, -d.x);
    const p = (t: number, k: number): THREE.Vector3 => d.clone().multiplyScalar(o + lean * t * t).addScaledVector(s, k * w * (t < 0.1 ? 0.6 : 1 - t * 0.35)).setY(h * t);
    const tip = d.clone().multiplyScalar(o + lean * 1.3).setY(h * 1.04);
    b.quad(p(0, -1), p(0, 1), p(0.55, 1), p(0.55, -1), 0xc4c4c4);
    b.quad(p(0.55, -1), p(0.55, 1), tip, tip, 0xffffff);
  }
  return b.build();
}

function stoneGeo(): THREE.BufferGeometry {
  const b = new Builder(62);
  b.octa(0.2, 0xffffff, T(0, 0.05, 0, 0.2, 0.5, 0, 1.2, 0.6, 0.9)).octa(0.13, 0xdcdcdc, T(0.32, 0.04, 0.14, 0, 1.2, 0.3, 1.1, 0.6, 1)).octa(0.1, 0xf4f4f4, T(-0.2, 0.03, 0.28, 0.3, 0.2, 0, 1, 0.7, 1.2));
  // a small fan of a shell
  for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.46; b.octa(0.13, i % 2 ? 0xffffff : 0xd8d0d8, T(-0.3 + Math.sin(a) * 0.1, 0.05, -0.2 + Math.cos(a) * 0.1, -0.25, a, 0, 0.36, 0.2, 1)); }
  return b.build();
}

function sproutGeo(): THREE.BufferGeometry {
  const b = new Builder(63);
  for (const [a, h, r] of [[0.4, 0.62, 0.085], [2.6, 0.42, 0.065], [4.5, 0.3, 0.05]]) {
    const x = Math.sin(a) * 0.12, z = Math.cos(a) * 0.12;
    b.cone(0.028, h, 3, 0x6a7a9a, T(x, 0, z, Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3));
    b.octa(r, glowc(0xffffff, 0.62), T(x + Math.sin(a) * h * 0.3, h + r * 0.4, z + Math.cos(a) * h * 0.3, 0, a, 0, 1, 1.35, 1), { jitter: 0 });
  }
  return b.build();
}

export class DeepCover {
  readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh[];
  /** what stands in each cell of the wrapped grid */
  private readonly key = new Int32Array(N * N).fill(0x7fffffff);
  private readonly kind = new Int8Array(N * N).fill(-1);
  private readonly mat = new Float32Array(N * N * 16);
  private readonly col = new Float32Array(N * N * 3);
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3(); private readonly c = new THREE.Color();

  /** `free`: nothing built stands over the land at x, z (its height given) */
  constructor(scene: THREE.Scene, private T: Terrain, private free: (x: number, y: number, z: number) => boolean) {
    const edge = `{ vec3 ci = instanceMatrix[3].xyz - cameraPosition; transformed *= (1.0 - smoothstep(${(REACH - 6).toFixed(1)}, ${REACH.toFixed(1)}, length(ci.xz))) * smoothstep(0.5, 2.0, length(ci)); }`;
    this.mesh = [grassGeo(), stoneGeo(), sproutGeo()].map((g, i) => {
      const me = new THREE.InstancedMesh(g, toonMaterial({ rim: 0.25, side: i ? THREE.FrontSide : THREE.DoubleSide, sway: i === 0 ? 0.1 : i === 2 ? 0.06 : 0, vertexExtra: edge }), N * N);
      me.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * N * 3), 3);
      me.count = 0; me.frustumCulled = false; me.receiveShadow = true;
      this.group.add(me);
      return me;
    });
    this.group.name = 'deep-cover';
    scene.add(this.group);
  }

  private turf(x: number, z: number): Turf {
    let best = OPEN, bd = 1;
    for (const r of ROWS) { const d = Math.hypot(x - r.x, z - r.z) / (r.r * 1.15); if (d < bd) { bd = d; best = r.t; } }
    // (one place's growth thins into the next's: no line on the ground)
    return bd > 0.72 && hash2(Math.floor(x * 3), Math.floor(z * 3), 88) < (bd - 0.72) / 0.28 ? OPEN : best;
  }

  /** (nothing grows on the Throne's paving, in Maw's yard, or under the Trench's sea) */
  private plant(k: number, i: number, j: number): void {
    this.kind[k] = -1;
    const h = (s: number): number => hash2(i, j, s), x = (i + 0.15 + 0.7 * h(1)) * CELL, z = (j + 0.15 + 0.7 * h(2)) * CELL, L = this.T;
    if (Math.abs(x) > HALF || Math.abs(z) > HALF || Math.hypot(x - THRONE.x, z - THRONE.z) < 46 || Math.hypot(x - 140, z + 145) < 21 || inTrenchMassif(x, z)) return;
    const y = L.lowerAt(x, z), t = this.turf(x, z);
    if (y > CEIL - 4 || h(3) > t.thick * (0.55 + 1.5 * Math.max(0, vnoise(x / 9, z / 9, 91) + 0.35))) return;
    const gx = (L.lowerAt(x + 0.7, z) - L.lowerAt(x - 0.7, z)) / 1.4, gz = (L.lowerAt(x, z + 0.7) - L.lowerAt(x, z - 0.7)) / 1.4;
    const slope = Math.hypot(gx, gz);
    if (slope > 1.3 || !this.free(x, y, z)) return;
    const r = h(4), kind: Kind = slope > 0.75 || r < t.mix[0] ? 0 : r < t.mix[0] + t.mix[1] ? 1 : 2, set = kind === 0 ? t.grass : kind === 1 ? t.stone : t.sprout, sc = (kind === 0 ? 0.95 : 0.8) + h(5) * 0.75;
    this.e.set(kind === 0 ? 0 : Math.atan(gz) * 0.7, h(6) * 6.283, kind === 0 ? 0 : -Math.atan(gx) * 0.7, 'YXZ');
    this.m.compose(this.p.set(x, y - 0.03, z), this.q.setFromEuler(this.e), this.s.set(sc, sc * (0.85 + h(7) * 0.5), sc)).toArray(this.mat, k * 16);
    this.c.set(set[Math.floor(h(8) * set.length) % set.length]).multiplyScalar(0.88 + h(9) * 0.24).toArray(this.col, k * 3);
    this.kind[k] = kind;
  }

  update(lens: THREE.Vector3): void {
    const on = lens.y < CEIL - 2 && lens.y < this.T.lowerAt(lens.x, lens.z) + 34;
    this.group.visible = on;
    if (!on) return;
    const ci = Math.floor(lens.x / CELL), cj = Math.floor(lens.z / CELL), half = N >> 1;
    // a step brings one row in; a landing fills the ground over some frames, near first
    let left = 160, dirty = false;
    for (let ring = 0; ring <= half && left > 0; ring++) for (let i = ci - ring; i <= ci + ring && left > 0; i++) {
      const step = ring && Math.abs(i - ci) !== ring ? ring * 2 : 1;
      for (let j = cj - ring; j <= cj + ring && left > 0; j += step) {
        if (i < ci - half || i >= ci + half || j < cj - half || j >= cj + half) continue;
        const k = (((j % N) + N) % N) * N + (((i % N) + N) % N), id = (i + 512) * 1024 + j + 512;
        if (this.key[k] === id) continue;
        this.key[k] = id; this.plant(k, i, j); left--; dirty = true;
      }
    }
    if (!dirty) return;
    const n = [0, 0, 0];
    for (let k = 0; k < N * N; k++) {
      const w = this.kind[k];
      if (w < 0) continue;
      const me = this.mesh[w], o = n[w]++;
      (me.instanceMatrix.array as Float32Array).set(this.mat.subarray(k * 16, k * 16 + 16), o * 16);
      (me.instanceColor!.array as Float32Array).set(this.col.subarray(k * 3, k * 3 + 3), o * 3);
    }
    this.mesh.forEach((me, w) => { me.count = n[w]; me.instanceMatrix.needsUpdate = true; me.instanceColor!.needsUpdate = true; });
  }
}
