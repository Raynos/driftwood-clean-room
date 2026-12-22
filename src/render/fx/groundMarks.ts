// The warning shapes on the ground: where a blow will land and how soon. A shape lies on the floor the fighters
// stand on and nowhere else: the floor is walked outward from the shape's middle, so a rail, a rib of the wreck or
// a cliff does not lift it (it runs on underneath and the solid hides it) and the far side of a drop is left bare.
// On a sailing deck the shape is laid in the deck's own frame, and rolls and turns with her. Over water it lies on
// the swell. The outline is worked out per pixel from the shape itself, so it is as sharp on a hillside as on a floor.
//
// What a mark means is the simulation's (sim/combat/geom.ts shapeHits): this file only draws it.

import * as THREE from 'three';
import type { TelegraphShape } from '../../sim/api';

/** the world as a mark needs it */
export interface MarkWorld {
  /** highest solid at or below y + 1.5 */
  groundAt(x: number, z: number, y: number): number;
  /** the sea's surface, swell and all */
  seaAt(x: number, z: number): number;
  /** the moving deck this point stands on: its frame now, the same object every time; null for still ground */
  deckAt(p: { x: number; y: number; z: number }): THREE.Matrix4 | null;
}

/** a floor under the shape's middle further down than this is not what it lies on: it is over water or in the air */
const HANGS = 1.3;
/** how far over the floor it is drawn (m) */
const LIFT = 0.07;
const SEA_LIFT = 0.16;

/** the shape's reach from its middle, for any facing */
export const reachOf = (s: TelegraphShape): number => (s.kind === 'line' ? Math.hypot(s.len, s.width / 2) : s.kind === 'ring' ? s.r1 : s.r);
export const cellOf = (s: TelegraphShape): number => Math.max(0.5, (s.kind === 'line' ? s.len : reachOf(s)) / 20);
/** distance from a point in the shape's frame (x right, z forward) to its edge; under 0 is inside */
export function edgeOf(s: TelegraphShape, x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (s.kind === 'circle') return r - s.r;
  if (s.kind === 'ring') return r - s.r1;
  if (s.kind === 'line') return Math.max(Math.abs(x) - s.width / 2, Math.abs(z - s.len / 2) - s.len / 2);
  const a = Math.abs(Math.atan2(x, z)) - s.angle / 2;
  return Math.max(r - s.r, a > Math.PI / 2 ? r : r * Math.sin(Math.max(a, -Math.PI / 2)));
}

/**
 * The floor of a mark: nodes of a square net round (cx, cz), each reached from a neighbour nearer the middle by a
 * step a body could take. Heights are kept from call to call, so a shape that moves only asks for new ground.
 */
export class MarkFloor {
  private readonly known = new Map<number, number>();
  /** the last walk: node keys in the order they were reached, and each node's height */
  readonly at = new Map<number, number>();
  constructor(readonly cell: number, private readonly ground: (x: number, z: number, y: number) => number) {}
  static key(i: number, j: number): number { return (i + 4096) * 8192 + (j + 4096); }

  /** walk the floor out from (cx, cy, cz) over the nodes `inside` says are wanted */
  walk(cx: number, cy: number, cz: number, inside: (x: number, z: number) => boolean): Map<number, number> {
    const c = this.cell, at = this.at, climb = c * 0.9 + 0.12, drop = c * 1.2 + 0.7, K = MarkFloor.key;
    at.clear();
    const qi: number[] = [], qj: number[] = [], i0 = Math.round(cx / c), j0 = Math.round(cz / c);
    // the four nodes round the middle start at its own floor
    for (const [i, j] of [[Math.floor(cx / c), Math.floor(cz / c)], [Math.ceil(cx / c), Math.floor(cz / c)], [Math.floor(cx / c), Math.ceil(cz / c)], [Math.ceil(cx / c), Math.ceil(cz / c)], [i0, j0]] as const) {
      const k = K(i, j); if (at.has(k)) continue;
      at.set(k, this.step(k, i * c, j * c, cy, climb, drop)); qi.push(i); qj.push(j);
    }
    for (let n = 0; n < qi.length && n < 4000; n++) {
      const i = qi[n], j = qj[n], y = at.get(K(i, j))!;
      if (Number.isNaN(y)) continue; // past a drop: nothing is reached from here
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const a = i + di, b = j + dj, k = K(a, b);
        if (at.has(k) || !inside(a * c, b * c)) continue;
        at.set(k, this.step(k, a * c, b * c, y, climb, drop)); qi.push(a); qj.push(b);
      }
    }
    return at;
  }

  /** the floor at a node, come to from height y: its own if a step up or down gets there, y itself where something taller stands, NaN past an edge */
  private step(k: number, x: number, z: number, y: number, climb: number, drop: number): number {
    let g = this.known.get(k);
    // (asked again when it is come to from another level: a deck over a floor)
    if (g === undefined || Math.abs(g - y) > climb) { g = this.ground(x, z, y + climb - 1.5); this.known.set(k, g); }
    if (!(g > y - drop)) return NaN;
    return g > y + climb ? y : g;
  }
}

const VERT = /* glsl */ `
  uniform vec4 uAt; // the shape's middle in the net's frame (x, z), and the sine and cosine of its facing
  varying vec2 vL; varying vec3 vP;
  void main() {
    vec2 d = position.xz - uAt.xy;
    vL = vec2(uAt.w * d.x - uAt.z * d.y, uAt.z * d.x + uAt.w * d.y);
    vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAG = /* glsl */ `
  uniform vec4 uShape; // kind (0 circle, 1 cone, 2 line, 3 ring), radius or length, half angle or half width, how full 0..1
  uniform vec3 uColor; uniform float uOut; uniform float uGhost;
  varying vec2 vL; varying vec3 vP;
  void main() {
    // a face steeper than a body could stand on is not floor
    vec3 n = cross(dFdx(vP), dFdy(vP));
    if (abs(n.y) < 0.52 * length(n)) discard;
    float r = length(vL), d, along, R = uShape.y, k = uShape.w;
    if (uShape.x < 0.5) { d = r - R; along = r / R; }
    else if (uShape.x < 1.5) { float a = abs(atan(vL.x, vL.y)) - uShape.z; d = max(r - R, a > 1.5708 ? r : r * sin(max(a, -1.5708))); along = r / R; }
    else if (uShape.x < 2.5) { d = max(abs(vL.x) - uShape.z, abs(vL.y - R * 0.5) - R * 0.5); along = vL.y / R; }
    else { d = r - R * k; along = 0.0; }
    // the outline is 9 cm of ground and never under two and a half pixels
    float px = fwidth(r) + 1e-4, w = max(0.09, px * 2.5), aa = px * 0.8;
    if (d > w * 0.6 + aa) discard;
    float rim = smoothstep(-w - aa, -w + aa, d) * (1.0 - smoothstep(-aa, aa, d));
    float dark = 1.0 - smoothstep(w * 0.6 - aa, w * 0.6 + aa, d); // a hair of shade outside it: read on pale sand
    float a; vec3 c = uColor;
    if (uShape.x > 2.5) {
      float body = smoothstep(-R * 0.14 - aa, -R * 0.14 + aa, d) * (1.0 - smoothstep(-aa, aa, d));
      a = max(body * 0.62, rim * 0.95); c = mix(uColor, uColor * 1.35 + 0.12, rim);
    } else {
      float inside = 1.0 - smoothstep(-aa, aa, d), full = 1.0 - smoothstep(k - 0.012, k, along);
      float front = smoothstep(k - 0.05, k, along) * full * step(k, 0.995);
      a = inside * (0.14 + 0.2 * full + 0.4 * front);
      a = max(a, rim * 0.95); c = mix(uColor, uColor * 1.18 + 0.05, max(rim, front * 0.6));
    }
    float out0 = dark * (1.0 - step(d, 0.0));
    c = mix(c, vec3(0.16, 0.03, 0.10), out0); a = max(a, out0 * 0.6);
    c *= 1.0 + uOut;
    // what a solid hides of it is a broken line: it reads as behind, not as painted on the hull
    if (uGhost > 0.5) a = rim * 0.28 * step(0.45, fract((uShape.x > 1.5 && uShape.x < 2.5 ? vL.x + vL.y : atan(vL.x, vL.y) * R + step(0.5, uShape.x) * r) * 1.6));
    gl_FragColor = vec4(c, a * (1.0 - uOut));
    if (gl_FragColor.a < 0.01) discard;
  }`;

/** the net's material (one is kept for good by specimens.ts, so the shader is there for the first blow) */
export const markMaterial = (uniforms: Record<string, THREE.IUniform>, ghost = false): THREE.ShaderMaterial => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: !ghost, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

interface Mark {
  mesh: THREE.Mesh; ghost: THREE.Mesh; geo: THREE.BufferGeometry; u: { uAt: { value: THREE.Vector4 }; uShape: { value: THREE.Vector4 }; uColor: { value: THREE.Color }; uOut: { value: number } };
  shape: TelegraphShape; floor: MarkFloor | null; deck: THREE.Matrix4 | null; sea: boolean;
  follow: { x: number; y: number; z: number } | null; aim: (() => number) | null;
  x: number; y: number; z: number; yaw: number; t: number; dur: number;
  /** where the net was last laid (its own frame) */
  lx: number; lz: number; lyaw: number;
}
/** seconds a mark takes to go once the blow has landed */
const HOLD = 0.12;
const KIND = { circle: 0, cone: 1, line: 2, ring: 3 } as const;

export class GroundMarks {
  readonly group = new THREE.Group();
  private readonly live: Mark[] = [];
  private readonly inv = new THREE.Matrix4(); private readonly v = new THREE.Vector3(); private readonly w = new THREE.Vector3();
  constructor(private readonly world: MarkWorld) {}
  get count(): number { return this.live.length; }

  /**
   * `follow`: the shape moves with this point (a body stepping in). `aim`: its facing, read every frame while the attack
   * winds up, so a swing that tracks its target is drawn where it will land, not where it started.
   */
  add(shape: TelegraphShape, pos: { x: number; y: number; z: number }, yaw: number, dur: number, follow: { x: number; y: number; z: number } | null, color: number, aim: (() => number) | null): void {
    const W = this.world, deck = W.deckAt(pos), round = shape.kind === 'circle' || shape.kind === 'ring';
    const under = deck ? pos.y : W.groundAt(pos.x, pos.z, pos.y - 0.7), hangs = !(pos.y - under < HANGS), sea = hangs && Math.abs(W.seaAt(pos.x, pos.z) - pos.y) < 2.5;
    const half = shape.kind === 'cone' ? Math.min(Math.PI, shape.angle / 2) : shape.kind === 'line' ? shape.width / 2 : 0;
    const u = { uAt: { value: new THREE.Vector4() }, uShape: { value: new THREE.Vector4(KIND[shape.kind], shape.kind === 'line' ? shape.len : reachOf(shape), half, 0) }, uColor: { value: new THREE.Color(color) }, uOut: { value: 0 } };
    const geo = new THREE.BufferGeometry();
    const mat = (ghost: boolean) => markMaterial({ ...u, uGhost: { value: ghost ? 1 : 0 } }, ghost);
    const mesh = new THREE.Mesh(geo, mat(false)), ghost = new THREE.Mesh(geo, mat(true));
    mesh.renderOrder = 5; ghost.renderOrder = 15;
    for (const m of [mesh, ghost]) { m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); }
    // on a deck the net is laid in the deck's frame, by asking the world where the deck is now
    const ground = deck ? (x: number, z: number, y: number): number => {
      const p = this.v.set(x, y, z).applyMatrix4(deck), g = W.groundAt(p.x, p.z, p.y);
      return p.set(p.x, g, p.z).applyMatrix4(this.inv.copy(deck).invert()).y;
    } : (x: number, z: number, y: number): number => W.groundAt(x, z, y);
    const m: Mark = { mesh, ghost, geo, u, shape, floor: hangs ? null : new MarkFloor(cellOf(shape), ground), deck, sea, follow, aim: round ? null : aim, x: pos.x, y: hangs ? pos.y : under, z: pos.z, yaw, t: 0, dur: Math.max(dur, 0.05), lx: NaN, lz: NaN, lyaw: NaN };
    this.live.push(m);
    this.lay(m);
  }

  private lay(m: Mark): void {
    // the middle and the facing in the net's own frame
    const p = this.w.set(m.x, m.y, m.z); let yaw = m.yaw;
    if (m.deck) { this.inv.copy(m.deck).invert(); p.applyMatrix4(this.inv); const f = this.v.set(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(this.inv); yaw = Math.atan2(f.x, f.z); m.mesh.matrix.copy(m.deck); m.ghost.matrix.copy(m.deck); }
    const s = Math.sin(yaw), c = Math.cos(yaw);
    m.u.uAt.value.set(p.x, p.z, s, c);
    const still = Math.abs(p.x - m.lx) < 0.02 && Math.abs(p.z - m.lz) < 0.02 && Math.abs(yaw - m.lyaw) < 0.004;
    if (still && !m.sea) return;
    m.lx = p.x; m.lz = p.z; m.lyaw = yaw;
    const cell = cellOf(m.shape), pad = cell * 1.45, cx = p.x, cz = p.z;
    const inside = (x: number, z: number): boolean => { const dx = x - cx, dz = z - cz; return edgeOf(m.shape, c * dx - s * dz, s * dx + c * dz) < pad; };
    let at: Map<number, number>;
    if (m.floor) at = m.floor.walk(cx, p.y, cz, inside);
    else { // over water, or a volume in it: a sheet at its own height, riding the swell
      at = new Map(); const n = Math.ceil(reachOf(m.shape) / cell) + 2, i0 = Math.round(cx / cell), j0 = Math.round(cz / cell);
      for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) if (inside(i * cell, j * cell)) at.set(MarkFloor.key(i, j), m.sea ? this.world.seaAt(i * cell, j * cell) + SEA_LIFT : p.y);
    }
    const n = at.size, P = new Float32Array(n * 3), idx: number[] = [], ord = new Map<number, number>();
    let o = 0;
    for (const [k, y] of at) { ord.set(k, o); P[o * 3] = (Math.floor(k / 8192) - 4096) * cell; P[o * 3 + 1] = y + LIFT; P[o * 3 + 2] = ((k % 8192) - 4096) * cell; o++; }
    for (const [k, a] of ord) {
      const b = ord.get(k + 8192), d = ord.get(k + 1), e = ord.get(k + 8193);
      if (b === undefined || d === undefined || e === undefined || !Number.isFinite(P[a * 3 + 1] + P[b * 3 + 1] + P[d * 3 + 1] + P[e * 3 + 1])) continue;
      idx.push(a, d, b, b, d, e);
    }
    for (let i = 0; i < n; i++) if (!Number.isFinite(P[i * 3 + 1])) P[i * 3 + 1] = p.y; // (in no face)
    m.geo.dispose(); // (its size changes as it moves)
    m.geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.geo.setIndex(idx);
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const m = this.live[i];
      m.t += dt;
      m.u.uShape.value.w = Math.min(1, m.t / m.dur);
      m.u.uOut.value = m.t > m.dur ? Math.min(1, (m.t - m.dur) / HOLD) : 0;
      if (m.t > m.dur + HOLD) { this.group.remove(m.mesh, m.ghost); m.geo.dispose(); (m.mesh.material as THREE.Material).dispose(); (m.ghost.material as THREE.Material).dispose(); this.live.splice(i, 1); continue; }
      if (m.t <= m.dur) {
        if (m.follow) {
          m.x = m.follow.x; m.z = m.follow.z;
          if (m.deck || !m.floor) m.y = m.follow.y;
          else { const g = this.world.groundAt(m.x, m.z, m.follow.y - 0.3); if (m.follow.y - g < 30) m.y = g; }
        }
        if (m.aim) m.yaw = m.aim();
      }
      this.lay(m);
    }
  }
}
