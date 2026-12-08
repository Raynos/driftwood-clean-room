// Who is on the hero, readable through grass and behind trees (playtest p1: "lost 48 health to a crab I
// could barely see"). Every foe in the fight stands on a thin ground ring in its con colour, and the ones
// holding an attack slot wear a small marker above the head. Red is kept for one thing: both turn hot red
// and pulse through a wind-up, so a heavy blow's tell shows even where the body cannot be seen.
// Bible §9.3 (effects never bury a tell): the ring is a hairline, dim at rest, and drawn twice: full where
// nothing stands in front of it, and a faint ghost through grass and bodies (so it never paints over the
// hero or the foe it belongs to). Instanced, additive.
// Playtest p2 (a pack emptied the hero while the player watched one bar): every blow that lands within
// FEET_LEAD s also lays a red wedge at the hero's own feet, pointing at whoever throws it; and every wind-up's
// ground shape gets a bright rim, drawn again faintly through leaves and other shapes, so a crab's orange
// circle under a fern still reads.

import * as THREE from 'three';
import { conColor, type ConColor } from '../../data/balance';
import type { TelegraphShape } from '../../sim/api';

export interface MarkFoe {
  readonly alive: boolean;
  readonly aggro: boolean;
  readonly boss: boolean;
  readonly radius: number;
  readonly height: number;
  readonly pos: { x: number; y: number; z: number };
  readonly vars: Record<string, number>;
  readonly level: number;
}

const MAX = 24;
/** metres from the hero a foe keeps its marks */
export const MARK_RANGE = 32;

/** Rest hues by con. The deadly con is rose, not red: red means "a blow is coming" and nothing else. */
export const CON_RING: Record<ConColor, number> = { grey: 0x9a9a9a, green: 0x62d65a, yellow: 0xffd94a, orange: 0xff9b3d, red: 0xff5c9a };
const CON = Object.fromEntries(Object.entries(CON_RING).map(([k, v]) => [k, new THREE.Color(v)])) as Record<ConColor, THREE.Color>;
const HOT = new THREE.Color(0xff2a1a);
/** the ghost drawn through whatever stands in front of a ring, as a share of its brightness */
export const GHOST = 0.35;

/** Mark brightness (0..1) and heat (0 calm .. 1 about to land) for one foe. Pure, for tests. */
export function markLook(slot: boolean, wind: number, t: number): { k: number; heat: number } {
  const heat = Math.max(0, Math.min(1, wind));
  const pulse = heat > 0 ? 0.75 + 0.25 * Math.sin(t * (10 + heat * 14)) : 1;
  return { k: (slot ? 0.45 : 0.25) * (1 - heat) + heat * pulse, heat };
}

/** seconds before it lands that a blow lays its wedge at the hero's feet */
export const FEET_LEAD = 0.6;
const FEET_MAX = 4;
/** A blow on its way (Combat.threats) */
export interface FeetThreat { readonly x: number; readonly z: number; readonly lands: number; readonly big: boolean }

/** Wedge look for a blow `lands` s off: 0 before FEET_LEAD, rising to 1 as it lands. Pure, for tests. */
export function feetLook(lands: number): number {
  return lands > FEET_LEAD || lands < 0 ? 0 : 0.45 + 0.55 * (1 - lands / FEET_LEAD);
}

/** The outline of a wind-up's ground shape in its own frame (x right, z forward), as one closed loop. Pure. */
export function rimLoop(shape: TelegraphShape, k = 1): [number, number][] {
  const out: [number, number][] = [];
  if (shape.kind === 'circle' || shape.kind === 'ring') {
    const r = shape.kind === 'ring' ? Math.max(shape.r0, shape.r1 * k) : shape.r;
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; out.push([Math.sin(a) * r, Math.cos(a) * r]); }
  } else if (shape.kind === 'cone') {
    const half = shape.angle / 2, n = Math.max(6, Math.round(shape.angle * 6));
    out.push([0, 0]);
    for (let i = 0; i <= n; i++) { const a = -half + (i / n) * half * 2; out.push([-Math.sin(a) * shape.r, Math.cos(a) * shape.r]); }
  } else {
    const w = shape.width / 2;
    out.push([-w, 0], [-w, shape.len], [w, shape.len], [w, 0]);
  }
  return out;
}

const RIM_MAX = 12;
/** points along a rim (a loop is resampled to this many) */
const RIM_PTS = 48;
const RIM_W = 0.09;

interface Rim { shape: TelegraphShape; x: number; y: number; z: number; yaw: number; t: number; dur: number; follow: { x: number; z: number } | null; aim: (() => number) | null; color: THREE.Color }

export class CombatMarks {
  private rings: THREE.InstancedMesh;
  private ghosts: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();
  private t = 0;

  constructor(scene: THREE.Scene) {
    const ring = new THREE.RingGeometry(0.93, 1, 48);
    ring.rotateX(-Math.PI / 2);
    const mat = (depthTest: boolean, opacity = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthTest, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.rings = new THREE.InstancedMesh(ring, mat(true), MAX);
    this.ghosts = new THREE.InstancedMesh(ring, mat(false, GHOST), MAX);
    // a downward chevron: a flattened octahedron, point down
    const head = new THREE.OctahedronGeometry(0.22, 0);
    head.scale(1, 1.5, 0.35);
    this.heads = new THREE.InstancedMesh(head, mat(false), MAX);
    for (const im of [this.rings, this.ghosts, this.heads]) {
      im.frustumCulled = false;
      im.renderOrder = 14;
      im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0, HOT);
      scene.add(im);
    }
    // the wedge at the hero's feet: a quarter of a ring, its middle along +z (turned to the blow)
    const wedge = new THREE.RingGeometry(0.7, 1.2, 12, 1, Math.PI / 2 - 0.6, 1.2);
    wedge.rotateX(-Math.PI / 2);
    wedge.rotateY(Math.PI);
    this.feet = new THREE.InstancedMesh(wedge, mat(true), FEET_MAX);
    this.feetGhost = new THREE.InstancedMesh(wedge, mat(false, 0.7), FEET_MAX);
    for (const im of [this.feet, this.feetGhost]) {
      im.frustumCulled = false; im.renderOrder = 15; im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, HOT);
      scene.add(im);
    }
    // the rims: one strip per wind-up, rebuilt on the ground each frame
    const n = RIM_MAX * RIM_PTS * 2;
    this.rimPos = new Float32Array(n * 3);
    this.rimCol = new Float32Array(n * 3);
    const idx: number[] = [];
    for (let r = 0; r < RIM_MAX; r++) for (let i = 0; i < RIM_PTS; i++) {
      const a = (r * RIM_PTS + i) * 2, b = (r * RIM_PTS + ((i + 1) % RIM_PTS)) * 2;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    this.rimGeo = new THREE.BufferGeometry();
    this.rimGeo.setAttribute('position', new THREE.BufferAttribute(this.rimPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.rimGeo.setAttribute('color', new THREE.BufferAttribute(this.rimCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.rimGeo.setIndex(idx);
    this.rimGeo.setDrawRange(0, 0);
    const rimMat = (depthTest: boolean, opacity: number) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthTest, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    this.rims = new THREE.Mesh(this.rimGeo, rimMat(true, 1));
    this.rimGhost = new THREE.Mesh(this.rimGeo, rimMat(false, 0.4));
    for (const m of [this.rims, this.rimGhost]) { m.frustumCulled = false; m.renderOrder = 15; scene.add(m); }
  }

  private feet: THREE.InstancedMesh;
  private feetGhost: THREE.InstancedMesh;
  private rimGeo: THREE.BufferGeometry;
  private rimPos: Float32Array;
  private rimCol: Float32Array;
  private rims: THREE.Mesh;
  private rimGhost: THREE.Mesh;
  private live: Rim[] = [];

  /** A wind-up began (enemy:telegraph): rim its ground shape until it lands. `follow`: the shape moves with
   *  this point; `aim`: its facing, read each frame (a swing that tracks the hero). */
  tell(shape: TelegraphShape, pos: { x: number; y: number; z: number }, yaw: number, duration: number, follow: { x: number; z: number } | null, color: number, aim: (() => number) | null): void {
    if (this.live.length >= RIM_MAX) this.live.shift();
    // brighter than the fill: the hue pushed toward white-hot
    const c = new THREE.Color(color).lerp(new THREE.Color(0xffc060), 0.25).multiplyScalar(1.3);
    this.live.push({ shape, x: pos.x, y: pos.y, z: pos.z, yaw, t: 0, dur: Math.max(0.05, duration), follow, aim: shape.kind === 'circle' || shape.kind === 'ring' ? null : aim, color: c });
  }

  /** Each frame: the wedges at the hero's feet for blows landing within FEET_LEAD s, and the rims.
   *  dt: sim seconds (a wind-up's clock: it stands still in hit-stop and slows with the world). */
  updateTells(dt: number, threats: readonly FeetThreat[], hero: { x: number; y: number; z: number }, groundAt: (x: number, z: number, y: number) => number): void {
    let nf = 0;
    for (const t of threats) {
      const k = feetLook(t.lands);
      if (k <= 0 || nf >= FEET_MAX) continue;
      const yaw = Math.atan2(t.x - hero.x, t.z - hero.z);
      const s = (t.big ? 1.25 : 1) * (1 + 0.15 * (1 - t.lands / FEET_LEAD));
      this.p.set(hero.x, hero.y + 0.08, hero.z); this.s.set(s, 1, s);
      this.q.setFromAxisAngle(UP, yaw);
      this.m.compose(this.p, this.q, this.s);
      this.c.copy(HOT).multiplyScalar(1.6 * k);
      this.feet.setMatrixAt(nf, this.m); this.feet.setColorAt(nf, this.c);
      this.feetGhost.setMatrixAt(nf, this.m); this.feetGhost.setColorAt(nf, this.c);
      nf++;
    }
    for (const im of [this.feet, this.feetGhost]) {
      im.count = nf; im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    // rims
    let nr = 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const r = this.live[i];
      r.t += dt;
      if (r.t > r.dur + 0.12) { this.live.splice(i, 1); continue; }
    }
    for (const r of this.live) {
      if (r.t <= r.dur) {
        if (r.follow) { r.x = r.follow.x; r.z = r.follow.z; }
        if (r.aim) r.yaw = r.aim();
      }
      const k = Math.min(1, r.t / r.dur);
      const fade = r.t > r.dur ? 1 - (r.t - r.dur) / 0.12 : 0.6 + 0.4 * k;
      const loop = rimLoop(r.shape, k);
      const pts = resample(loop, RIM_PTS);
      const sy = Math.sin(r.yaw), cy = Math.cos(r.yaw);
      const base = nr * RIM_PTS * 2;
      for (let i = 0; i < RIM_PTS; i++) {
        const [lx, lz] = pts[i], [nx, nz] = pts[(i + 1) % RIM_PTS], [px, pz] = pts[(i + RIM_PTS - 1) % RIM_PTS];
        // the strip's half-width, across the loop's direction here
        let tx = nx - px, tz = nz - pz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        for (let side = 0; side < 2; side++) {
          const o = side ? -RIM_W : RIM_W;
          const ax = lx + tz * o, az = lz - tx * o;
          const wx = r.x + sy * az + cy * ax, wz = r.z + cy * az - sy * ax;
          let gy = groundAt(wx, wz, r.y + 1.5);
          if (!Number.isFinite(gy) || Math.abs(gy - r.y) > 2.5) gy = r.y;
          const v = (base + i * 2 + side) * 3;
          this.rimPos[v] = wx; this.rimPos[v + 1] = gy + 0.11; this.rimPos[v + 2] = wz;
          this.rimCol[v] = r.color.r * fade; this.rimCol[v + 1] = r.color.g * fade; this.rimCol[v + 2] = r.color.b * fade;
        }
      }
      nr++;
    }
    this.rimGeo.setDrawRange(0, nr * RIM_PTS * 6);
    (this.rimGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.rimGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  /** groundAt: walkable height under a point (flyers' rings lie on the ground beneath them). */
  update(raw: number, foes: readonly MarkFoe[], hero: { x: number; y: number; z: number }, heroLevel: number, slotOf: (f: MarkFoe) => boolean, groundAt: (x: number, z: number, y: number) => number): void {
    this.t += raw;
    let nr = 0, nh = 0;
    for (const f of foes) {
      if (!f.alive || !f.aggro || nr >= MAX || f.vars.hidden || f.vars.intro) continue;
      const dx = f.pos.x - hero.x, dz = f.pos.z - hero.z;
      if (dx * dx + dz * dz > MARK_RANGE * MARK_RANGE) continue;
      const slot = f.boss || slotOf(f);
      const { k, heat } = markLook(slot, f.vars.wind ?? 0, this.t);
      this.c.copy(CON[conColor(f.level, heroLevel)]).lerp(HOT, heat).multiplyScalar(k);
      let gy = groundAt(f.pos.x, f.pos.z, f.pos.y + 0.5);
      if (!Number.isFinite(gy) || gy > f.pos.y + 0.6) gy = f.pos.y;
      const r = Math.max(0.6, f.radius * 1.3) * (1 + heat * 0.15);
      this.p.set(f.pos.x, gy + 0.07, f.pos.z); this.s.set(r, 1, r);
      this.rings.setMatrixAt(nr, this.m.compose(this.p, this.q.identity(), this.s));
      this.rings.setColorAt(nr, this.c);
      this.ghosts.setMatrixAt(nr, this.m);
      this.ghosts.setColorAt(nr, this.c);
      nr++;
      if (slot && !f.boss && nh < MAX) {
        const bob = Math.sin(this.t * 4 + f.pos.x) * 0.08;
        const top = f.pos.y + (gy < f.pos.y - 0.6 ? f.radius : f.height) + 0.55 + bob;
        const hs = 0.8 + heat * 0.35;
        this.p.set(f.pos.x, top, f.pos.z); this.s.set(hs, hs, hs);
        this.q.setFromAxisAngle(UP, this.t * 2);
        this.heads.setMatrixAt(nh, this.m.compose(this.p, this.q, this.s));
        this.heads.setColorAt(nh, this.c);
        nh++;
      }
    }
    for (const [im, n] of [[this.rings, nr], [this.ghosts, nr], [this.heads, nh]] as const) {
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  set visible(v: boolean) { this.rings.visible = this.ghosts.visible = this.heads.visible = this.feet.visible = this.feetGhost.visible = this.rims.visible = this.rimGhost.visible = v; }
}

/** A closed loop resampled to `n` points evenly along its length. Pure. */
export function resample(loop: readonly [number, number][], n: number): [number, number][] {
  const m = loop.length, cum = [0];
  for (let i = 0; i < m; i++) { const a = loop[i], b = loop[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const total = cum[m] || 1, out: [number, number][] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total;
    while (j < m - 1 && cum[j + 1] < d) j++;
    const a = loop[j], b = loop[(j + 1) % m], seg = cum[j + 1] - cum[j] || 1, u = (d - cum[j]) / seg;
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return out;
}

const UP = new THREE.Vector3(0, 1, 0);
