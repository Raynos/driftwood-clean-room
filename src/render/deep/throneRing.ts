// The standing ring of water round the Throne of Tides, and who is inside it (STORY.md quests 7, 8 and 13).
//
// It is there from the first time anyone looks down into the Dry Deep: a column of sea from the ceiling to the floor.
// What it shows is one of six plain states (throneState.ts). The save picks the state; a cutscene may hold another:
//
//   game.throne.set('open', 2.5)   hold this state, reached over 2.5 s (0 cuts to it)
//   game.throne.release()          hand it back to the save, over 1.5 s
//   game.throne.state              the state now
//   game.throne.marin              her figure (marin.ts Sitter); .marinAt its seat in the world
//
// The finale's own hole in the sea (Sea.throneMode, 46 m) is another thing and is left alone.
import * as THREE from 'three';
import { CEIL } from '../../world/layout';
import { G_WATER, type ColliderHandle, type Physics } from '../../game/physics';
import { Builder, T } from '../geo';
import { glowc } from '../models/flora';
import { toonMaterial, U } from '../toon';
import { SEA_U } from '../water';
import { PT, type Vfx } from '../vfx';
import { makeMarin, type Sitter } from './marin';
import { makeCrown } from './tideCrown';
import { RING_FLOOR as Y0, RING_R as R, THRONE_LOOK, type SitterPose, type ThroneState } from './throneState';

export type { ThroneState } from './throneState';

/** the seat's stone in the world: its middle, its top and its front edge */
const SEAT = { y: Y0 + 1.8, z: -2.72 };
/** where she stands to hold the crown: the top step, before the seat */
const STAND = { y: Y0 + 0.92, z: -1.15 };
/** soup: seven bowls in a row at the ring's foot, on the side Lanternroot's folk come from */
const BOWLS = 7, BOWL_R = 12.1, BOWL_A = 0.42;
export const bowlAt = (i: number): [number, number] => { const a = BOWL_A + i * 0.115; return [Math.sin(a) * BOWL_R, Math.cos(a) * BOWL_R]; };

const VERT = /* glsl */ `
  uniform float uLift, uRing, uTime;
  varying vec3 vWPos, vN;
  varying vec2 vUv;
  varying float vH;
  void main() {
    float top = ${CEIL.toFixed(1)} + 1.0, h = position.y; // 0 at the foot, 1 at the ceiling
    float foot = mix(top, ${Y0.toFixed(1)} - 0.2 + uLift, smoothstep(0.0, 1.0, uRing));
    float a = atan(position.z, position.x), y = mix(foot, top, h);
    float m = y - (${Y0.toFixed(1)});                     // metres over the floor
    // it breathes; it opens into the sky like a trumpet, and stands on a little skirt of its own water
    float r = ${R.toFixed(2)} * (1.0 + 0.012 * sin(a * 6.0 + uTime * 0.9 + m * 0.16) + 0.9 * pow(clamp((m - 92.0) / 40.0, 0.0, 1.0), 2.4));
    r += (0.55 + 0.12 * sin(a * 17.0 + uTime * 1.7)) * pow(1.0 - clamp((y - foot) / 1.6, 0.0, 1.0), 2.0);
    vec4 wp = vec4(modelMatrix[3].x + cos(a) * r, y, modelMatrix[3].z + sin(a) * r, 1.0);
    vWPos = wp.xyz; vN = vec3(cos(a), 0.0, sin(a)); vUv = vec2(uv.x, m); vH = y - foot;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const FRAG = /* glsl */ `
  uniform sampler2D uNoiseTex;
  uniform float uTime, uMurk, uGlow, uRing, uFogDensity;
  uniform vec3 uFogColor;
  varying vec3 vWPos, vN;
  varying vec2 vUv;
  varying float vH;
  float band(float v, float w) { float e = max(fwidth(v), 1e-4); return 1.0 - smoothstep(w - e, w + e, abs(v)); }
  void main() {
    vec3 toP = vWPos - cameraPosition; float d = length(toP); vec3 V = toP / d;
    float back = step(0.0, dot(vec3(vN.x, 0.0, vN.z), V));              // the far wall, seen across the inside
    float edge = 1.0 - abs(dot(normalize(vec3(V.x, 0.0, V.z)), vN));    // 1 where the wall turns away
    float m = vUv.y;
    // sheets of water falling very slowly: long soft shapes, cut to flat values
    float n = texture2D(uNoiseTex, vec2(vUv.x * 4.0, m * 0.011 + uTime * 0.012)).r;
    float n2 = texture2D(uNoiseTex, vec2(vUv.x * 9.0 + 0.37, m * 0.02 + uTime * 0.03)).g;
    float e1 = max(fwidth(n) * 1.2, 0.01), e2 = max(fwidth(n2) * 1.2, 0.012);
    float sheet = smoothstep(0.5 - e1, 0.5 + e1, n), bright = smoothstep(0.62 - e2, 0.62 + e2, n2);
    float line = band(n - 0.5, 0.012) * 0.8 + band(n2 - 0.62, 0.012) * 0.6;
    float up = clamp(m / 132.0, 0.0, 1.0);
    // lit: sea glass with a lamp in it. gold at the foot, turquoise above, the sky's own cyan at the top
    vec3 lit = mix(vec3(0.05, 0.42, 0.62), vec3(0.18, 0.86, 0.92), up);
    // (a sunrise stood on end: gold, rose, violet, then the sea)
    float mw = m + (n - 0.5) * 5.0;
    vec3 dawn = mix(vec3(1.0, 0.66, 0.2), vec3(1.0, 0.42, 0.46), smoothstep(1.0, 7.0, mw));
    dawn = mix(dawn, vec3(0.5, 0.3, 0.86), smoothstep(6.0, 17.0, mw));
    lit = mix(lit, dawn, (1.0 - smoothstep(12.0, 34.0, mw)) * uGlow * mix(0.6, 1.0, back));
    lit *= 0.84 + 0.12 * sheet + 0.18 * bright;
    // dark: ink and violet, one value apart, thinning only near the sky
    vec3 dark = mix(vec3(0.028, 0.025, 0.13), vec3(0.055, 0.05, 0.225), sheet);
    dark = mix(dark, vec3(0.05, 0.36, 0.56), smoothstep(0.35, 1.0, up)) + vec3(0.05, 0.05, 0.12) * bright;
    dark += vec3(0.32, 0.2, 0.08) * uGlow * exp(-pow((m - 3.2) / 2.2, 2.0)) * (1.0 - edge); // a warmth nobody can place
    vec3 col = mix(lit, dark, uMurk);
    vec3 white = mix(vec3(0.86, 1.0, 1.0), vec3(0.24, 0.3, 0.68), uMurk);
    col = mix(col, white, clamp(line, 0.0, 1.0) * mix(0.45, 0.4, uMurk));
    // the near wall is a pane: clear where it faces the lens, water toward its edges; the far wall is the lamp's screen
    float clear = 0.1 + 0.2 * sheet * smoothstep(9.0, 26.0, m) + 0.75 * smoothstep(0.55, 0.96, edge) + line * 0.35 + 0.5 * smoothstep(20.0, 70.0, m);
    float a = mix(mix(min(clear, 0.92), mix(0.94, 0.66, smoothstep(14.0, 50.0, m)), back), 0.975, uMurk);
    // foam where it stands on the floor, or where its lifted hem drips
    float hem = 0.12 + 0.16 * sin(vUv.x * 230.0 + uTime * 1.3) * n2 + 0.36 * n;
    float foam = 1.0 - smoothstep(hem - 0.05, hem + 0.05, vH);
    col = mix(col, mix(vec3(0.94, 1.0, 1.0), vec3(0.5, 0.56, 0.9), uMurk), foam); a = max(a, foam * 0.95);
    float hf = 1.0 - exp(-d * uFogDensity * 0.7);
    col = mix(col, uFogColor, hf * 0.6);
    gl_FragColor = vec4(col, a * smoothstep(0.02, 0.2, uRing));
  }`;

function ringGeometry(): THREE.BufferGeometry {
  const seg = 64, ys = [0, 0.004, 0.009, 0.016, 0.04, 0.1, 0.2, 0.35, 0.5, 0.62, 0.7, 0.76, 0.82, 0.87, 0.92, 0.96, 1];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const y of ys) for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; pos.push(Math.cos(a), y, Math.sin(a)); uv.push(i / seg, y); }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

/** light laid over the picture: added, and the scene's own alpha (which says what a pixel is) left alone */
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

/** a soft disc of light: a halo behind her, a pool on the dais */
function glowDisc(color: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 1 } }, transparent: true, depthWrite: false, ...ADD,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying vec2 vP; void main() { float r = length(vP); float k = 0.55 * pow(max(0.0, 1.0 - r), 1.6) + 0.28 * (1.0 - smoothstep(0.5, 0.53, r)); gl_FragColor = vec4(uC * k * uK, 0.0); }',
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
}

/** a shaft of light from the crown to the ceiling: brightest along its middle */
function beam(): THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial> {
  const g = new THREE.CylinderGeometry(1, 0.5, 1, 20, 1, true); g.translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 1 }, uTime: U.uTime }, transparent: true, depthWrite: false, ...ADD,
    vertexShader: 'varying vec3 vN, vV; varying float vH; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vV = cameraPosition - w.xyz; vN = vec3(normal.x, 0.0, normal.z); vH = position.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float uK, uTime; varying vec3 vN, vV; varying float vH; void main() { float f = abs(dot(normalize(vN), normalize(vec3(vV.x, 0.0, vV.z)))); float k = 0.22 * smoothstep(0.2, 0.26, f) + 0.4 * smoothstep(0.8, 0.86, f); k *= (0.92 + 0.08 * sin(vH * 40.0 - uTime * 3.0)) * smoothstep(0.0, 0.03, vH); gl_FragColor = vec4(mix(vec3(1.0, 0.76, 0.36), vec3(0.5, 0.95, 1.0), smoothstep(0.1, 0.8, vH)) * k * uK, 0.0); }',
  });
  return new THREE.Mesh(g, mat);
}

function bowls(floor: (x: number, z: number) => number): THREE.BufferGeometry {
  const b = new Builder(808), clay = [0xc8704a, 0xe0a060, 0x5a8a9a, 0xd8c8a8, 0xb85a5a, 0x6a7ab0, 0xe0b878];
  for (let i = 0; i < BOWLS; i++) {
    const [x, z] = bowlAt(i), y = floor(x, z), s = 0.92 + 0.12 * Math.sin(i * 2.4), m = T(x, y, z, 0, i * 1.3, 0, s);
    b.lathe([[0.17, 0], [0.19, 0.03], [0.32, 0.17], [0.36, 0.3], [0.33, 0.31], [0.29, 0.22]], 14, clay[i % clay.length], m, { jitter: 0.02 });
    b.cyl(0.31, 0.29, 0.02, 14, glowc(i % 3 === 1 ? 0xffa820 : 0xff7a1c, 0.95), m.clone().multiply(T(0, 0.23, 0)), { jitter: 0 });
    b.box(0.05, 0.035, 0.5, 0xd8a868, m.clone().multiply(T(0.2, 0.33, 0.12, 0.5, 0.6, 0)), { jitter: 0.02 }); // its spoon, not used
  }
  return b.build();
}

/** flowers left on the seat, its arms and the top step */
function flowers(): THREE.BufferGeometry {
  const b = new Builder(414), cols = [0xff6f9c, 0xffc23a, 0xff8a5a, 0xf0567a, 0xfff0d8];
  const one = (x: number, y: number, z: number, s: number, k: number): void => {
    const c = cols[k % cols.length], tilt = Math.sin(k * 3.1) * 0.35, m = T(x, y, z, tilt, k * 1.7, Math.cos(k * 2.3) * 0.35, s);
    b.cyl(0.018, 0.022, 0.2, 5, 0x3f9a5a, m, { jitter: 0 });
    for (let i = 0; i < 5; i++) b.ico(0.075, 1, c, m.clone().multiply(T(0, 0.22, 0, 0, (i / 5) * 6.283, 0)).multiply(T(0, 0.015, 0.085, 0.35, 0, 0, 0.8, 0.3, 1.15)), { jitter: 0.01 });
    b.ico(0.05, 1, 0xffb02a, m.clone().multiply(T(0, 0.235, 0, 0, 0, 0, 1, 0.7, 1)), { jitter: 0 });
    for (const sx of [1, -1]) b.ico(0.08, 0, 0x46a860, m.clone().multiply(T(sx * 0.07, 0.07, 0, 0, 0, sx * 0.6, 1.2, 0.25, 0.6)), { jitter: 0.02 });
  };
  let k = 0;
  for (let i = 0; i < 26; i++) { const u = (i / 25) * 2 - 1, d = Math.sin(i * 12.9) * 0.5; if (Math.abs(u) < 0.2 && d > -0.2) continue; one(u * 1.15, SEAT.y - 0.02, -3.45 + d * 0.8, 1 + 0.4 * Math.abs(Math.sin(i * 5.3)), k++); }
  for (const sx of [1, -1]) for (let i = 0; i < 6; i++) one(sx * (1.6 + 0.12 * Math.sin(i * 3)), SEAT.y + 0.92, -4.4 + i * 0.34, 0.95 + 0.3 * Math.sin(i * 2.2), k++);
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 2.6 - 1.3, r = 2.4 + 0.55 * Math.sin(i * 7.7); one(Math.sin(a) * r * 1.1, Y0 + 0.92, -3.2 + Math.cos(a) * r, 1 + 0.45 * Math.abs(Math.sin(i * 3.3)), k++); }
  return b.build();
}

const smooth = (k: number): number => k * k * (3 - 2 * k);

export class ThroneRing {
  readonly group = new THREE.Group();
  readonly marin: Sitter = makeMarin();
  /** the crown in sight: the old ring on her head, or the mended one */
  readonly crowns = { old: makeCrown('old'), mended: makeCrown('mended') };
  /** what the save asks for (game.ts sets it) */
  wanted: () => ThroneState = () => 'dark';
  private held: ThroneState | null = null;
  private now: ThroneState = 'dark';
  private n = { ring: 1, lift: 0, murk: 1, glow: 0.12, plain: 0 };
  private rate = 0; private started = false; private t = 0; private asked = 0;
  private pose: SitterPose = 'none';
  private walls: ColliderHandle[] = [];
  private readonly wall: THREE.Mesh; private readonly u: Record<string, THREE.IUniform>;
  private readonly halo = glowDisc(0xffd9a0); private readonly pool = glowDisc(0xffc880); private readonly bowlGlow = glowDisc(0xff9a3c);
  private readonly beam = beam(); private beamK = 0;
  private readonly flowerMesh: THREE.Mesh;
  private readonly q = new THREE.Quaternion(); private readonly at = new THREE.Vector3();

  constructor(scene: THREE.Scene, private physics: Physics, private vfx: Vfx, private feet: () => THREE.Vector3) {
    this.group.name = 'throne-ring';
    this.u = { uLift: { value: 0 }, uRing: { value: 1 }, uMurk: { value: 1 }, uGlow: { value: 0 }, uTime: U.uTime, uNoiseTex: SEA_U.uNoiseTex, uFogColor: U.uFogColor, uFogDensity: U.uFogDensity };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.wall = new THREE.Mesh(ringGeometry(), mat); this.wall.renderOrder = 12;
    this.wall.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (Y0 + CEIL) / 2, 0), 72);
    const solid = toonMaterial({ rim: 0.5, side: THREE.DoubleSide });
    const bowl = new THREE.Mesh(bowls((x, z) => physics.groundAt(x, z, Y0 + 2) ?? Y0), solid);
    this.flowerMesh = new THREE.Mesh(flowers(), solid);
    for (const m of [bowl, this.flowerMesh]) { m.receiveShadow = true; m.matrixAutoUpdate = false; }
    this.halo.position.set(0, SEAT.y + 0.95, SEAT.z - 0.75); this.halo.scale.setScalar(5.2);
    this.pool.position.set(0, Y0 + 0.98, 0); this.pool.rotation.x = -Math.PI / 2; this.pool.scale.setScalar(19);
    const mid = bowlAt((BOWLS - 1) / 2); this.bowlGlow.position.set(mid[0], Y0 + 0.07, mid[1]); this.bowlGlow.rotation.x = -Math.PI / 2; this.bowlGlow.scale.setScalar(12);
    for (const m of [this.halo, this.pool, this.bowlGlow, this.beam]) m.renderOrder = 10;
    this.group.add(this.wall, this.beam, this.halo, this.pool, this.bowlGlow, bowl, this.flowerMesh, this.marin.root, this.crowns.old, this.crowns.mended);
    scene.add(this.group);
    this.cut('dark');
  }

  get state(): ThroneState { return this.now; }
  /** true while a cutscene holds the state */
  get isHeld(): boolean { return this.held !== null; }
  /** the seat, where she sits (feet of the view: look about 0.6 m over it) */
  get marinAt(): THREE.Vector3 { return this.at.copy(this.marin.root.position); }

  /** Hold a state over whatever the save says, until release(). `secs` to reach it; 0 is a cut. */
  set(state: ThroneState, secs = 1.5): void { this.held = state; this.go(state, secs); }
  /** Give the state back to the save. */
  release(secs = 1.5): void { this.held = null; this.go(this.wanted(), secs); }

  private go(s: ThroneState, secs: number): void {
    if (secs <= 0) { this.cut(s); return; }
    this.rate = 1 / secs;
    if (s === this.now) return;
    if (THRONE_LOOK[s].ring < 0.5 && THRONE_LOOK[this.now].ring > 0.5) this.fall();
    this.now = s; this.dress(Math.min(1, secs));
  }
  private cut(s: ThroneState): void { this.now = s; const L = THRONE_LOOK[s]; this.n = { ring: L.ring, lift: L.lift, murk: L.murk, glow: L.glow, plain: L.plain }; this.dress(0); }

  /** what changes at once: her pose, which crown, the flowers */
  private dress(secs: number): void {
    const L = THRONE_LOOK[this.now];
    if (L.sitter !== this.pose) { this.marin.setPose(L.sitter, secs); this.pose = L.sitter; }
    const seat = L.sitter !== 'hold';
    this.marin.root.position.set(0, seat ? SEAT.y - this.marin.seatY : STAND.y, seat ? SEAT.z : STAND.z);
    this.crowns.old.visible = L.crown === 'old'; this.crowns.mended.visible = L.crown === 'mended';
    this.flowerMesh.visible = L.flowers;
  }

  /** the ring comes down: a wreath of white water runs out from its foot */
  private fall(): void {
    for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.283; this.vfx.splash(Math.sin(a) * R, Y0 + 0.3, Math.cos(a) * R, 1.6); }
    this.vfx.p(PT.ring, 0, Y0 + 0.4, 0, 0, 0, 0, 1.6, 0xcffcff, R, 40);
  }

  /** The ring stops a body exactly while it stands on the floor. It never closes on somebody inside it. */
  private solidify(): void {
    const want = THRONE_LOOK[this.now].solid && this.n.ring > 0.9 && this.n.lift < 0.4;
    if (want === this.walls.length > 0) return;
    if (!want) { for (const h of this.walls) this.physics.remove(h); this.walls = []; return; }
    const p = this.feet();
    if (Math.hypot(p.x, p.z) < R + 1 && p.y < CEIL && p.y > Y0 - 3) return;
    const N = 24, hw = Math.tan(Math.PI / N) * (R + 0.3) + 0.05, h = (CEIL - Y0) / 2;
    for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * Math.PI * 2; this.walls.push(this.physics.addBox(Math.sin(a) * R, Y0 + h, Math.cos(a) * R, hw, h + 1, 0.3, a, G_WATER)); }
  }

  update(dt: number, cam: THREE.Vector3): void {
    this.t += dt;
    if (!this.held && (this.asked -= dt) <= 0) {
      this.asked = 0.25;
      const w = this.wanted();
      if (!this.started) { this.started = true; this.cut(w); } else if (w !== this.now) this.go(w, 2.5);
    }
    const L = THRONE_LOOK[this.now], n = this.n, k = this.rate * dt;
    const step = (key: keyof typeof n, span: number): void => { const d = L[key] - n[key]; n[key] = Math.abs(d) <= k * span ? L[key] : n[key] + Math.sign(d) * k * span; };
    step('ring', 1); step('lift', 12); step('murk', 1); step('glow', 1); step('plain', 1);
    this.solidify();
    const near = cam.y < CEIL + 6 && cam.y > -260;
    this.group.visible = near;
    if (!near) return;
    this.wall.visible = n.ring > 0.02;
    this.u.uLift.value = 12 * smooth(n.lift / 12); this.u.uRing.value = n.ring; this.u.uMurk.value = n.murk; this.u.uGlow.value = n.glow * (1 + 0.06 * Math.sin(this.t * 1.3));
    // behind the murk nothing is drawn: there is only murk
    const seen = n.murk < 0.97 || n.ring < 0.5;
    this.marin.root.visible = seen && this.pose !== 'none';
    this.marin.setPlain(n.plain);
    if (this.marin.root.visible) this.marin.update(dt);
    const c = this.now === 'quiet' ? this.crowns.mended : L.crown === 'old' ? this.crowns.old : this.crowns.mended;
    c.visible = seen && L.crown !== 'none';
    if (this.now === 'quiet') { c.position.set(0, SEAT.y + 0.62 + Math.sin(this.t * 0.9) * 0.05, SEAT.z - 0.75); c.rotation.set(0.12, this.t * 0.25, 0); c.scale.setScalar(1.25); }
    else if (c.visible) { this.marin.root.updateMatrixWorld(true); this.marin.crownAt(this.at, this.q); c.position.copy(this.at); c.quaternion.copy(this.q); c.scale.setScalar(1.12); }
    this.halo.visible = this.pool.visible = seen;
    this.halo.material.uniforms.uK.value = n.glow * (1 - 0.65 * n.plain); this.pool.material.uniforms.uK.value = n.glow * 0.16;
    // the mended crown throws its light to the ceiling: all of it while she holds it, a thread of it ever after
    const bk = L.crown !== 'mended' ? 0 : this.now === 'held' ? 1 : 0.45;
    this.beamK += (bk - this.beamK) * Math.min(1, dt * 2);
    this.beam.visible = this.beamK > 0.01 && L.crown === 'mended';
    if (this.beam.visible) { this.beam.position.copy(c.position).y += 0.25; this.beam.scale.set(this.now === 'held' ? 1.3 : 0.6, CEIL - c.position.y, this.now === 'held' ? 1.3 : 0.6); this.beam.material.uniforms.uK.value = this.beamK; }
    const by = Math.abs(cam.x) + Math.abs(cam.z) < 190;
    this.bowlGlow.visible = by; this.bowlGlow.material.uniforms.uK.value = 0.6 + 0.05 * Math.sin(this.t * 2.1);
  }
}
