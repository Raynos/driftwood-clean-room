// Views for everything the sim owns: enemies, projectiles, hazards, NPCs, interactables.
// Reconciles against the sim every frame; listens to the bus for one-shot effects.

import * as THREE from 'three';
import type { Bus, CombatApi, EnemyState, Interactable, NpcState, ProjectileState, QuestApi, World } from '../sim/api';
import { kitGeometry } from './kit/pieces';
import { Builder, T, mixc } from './geo';
import { makeCreature, type Creature, type CreatureInput } from './models/creatures';
import { glowc } from './models/flora';
import type { ExprName } from './chars/faceRig';
import { Beaten, type Deck } from './chars/beaten';
import { Foe } from './chars/foe';
import { Folk } from './chars/folk';
import { bodyOf, FOES, folkDue, folkKit, wantFolk } from './chars/load';
import { Humanoid, type AttackName } from './models/humanoid';
import { HUMAN_LOOKS } from './models/looks';
import { Site, WOOD } from './models/kit';
import { weaponModel } from './models/weapons';
import { glowMaterial, markFigure, toonMaterial, U } from './toon';
import { PT, type Vfx } from './vfx';
import { addScreenDoor, doorCutAt } from './screenDoor';
import { BodyMotion } from './motion';
import { ContactDiscs } from './contact';
import { LOOK_NEW } from './look';
import { foeV3, type FoeView } from './foes';
import { Recoil, Shudder, strengthOf, weightOf, type Room, type Struck } from './fx/recoil';
import { Death, Dropped, deathFor } from './fx/deaths';

/** a quest mark this near the lens (m) would fill it with yellow (measured from the mark, 2.2 m over the feet) */
const MARK_NEAR = 2.6;
const HUMAN_ATK: Record<string, AttackName> = { quick: 'slash1', heavy: 'slam', lunge: 'thrust', ranged: 'shoot', slam: 'slam', spin: 'spin', cast: 'cast', charge: 'thrust', burst: 'cast', special1: 'slash3', special2: 'cast', special3: 'cast' };
const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** a contact disc thins from 55 m and is gone by 90 m (d2: squared distance to the lens) */
const discFar = (d2: number) => sat((90 - Math.sqrt(d2)) / 35);

interface EnemyView {
  e: EnemyState;
  root: THREE.Object3D;
  creature: Creature | null;
  /** its V3 body (foes/), once its files are here */
  v3?: FoeView;
  human: Humanoid | null;
  /** a V3 body in place of `human`, once its files are in (chars/foe.ts) */ foe: Foe | null;
  /** his body has been taken over by a scene (Scuttle, beaten): draw nothing here */ away?: boolean;
  input: CreatureInput;
  yOff: number;
  spawnT: number;
  /** what blows do to the drawn body (fx/recoil.ts), a boss's struck part, and how it goes when it falls (fx/deaths.ts) */
  what: Struck; recoil: Recoil; shudder: Shudder | null; death: Death | null;
  barLag: number; /** seconds the finish mark has stood */ markT: number;
  prevYaw: number;
  poofed: boolean;
  slashAlt: boolean; lastAtk: unknown;
  height: number;
  water: boolean;
}
/** the face a V3 villager wears when nothing is happening */
const MOOD: Partial<Record<string, ExprName>> = { nana: 'smile', pip: 'grin', fitch: 'stern', lumen: 'smile', juno: 'smile', odessa: 'stern', tully: 'grin', marisol: 'smile', barnaby: 'smile', quill: 'stern', wren: 'smile', teo: 'grin', hollis: 'sad', gus: 'grin', rook: 'neutral', ines: 'smile', margo: 'smile', mote: 'smile', flicker: 'smile', wick: 'sad', dim: 'worry', brakka: 'stern', dorrit: 'smile', caskie: 'neutral', clover: 'neutral', hob: 'stern', sela: 'stern', minnow: 'neutral', osk: 'grin', tansy: 'grin', pell: 'sad' };
interface NpcView { n: NpcState; h: Humanoid; /** their V3 body, once its files are in (chars/folk.ts); `h` is then out of the scene */ f: Folk | null; marker: THREE.Mesh; yaw: number; baseScale: number; markerKind: string; motion: BodyMotion; turn: number }
interface ItemView { it: Interactable; obj: THREE.Object3D; t: number; spark: number; glint: boolean; fire: boolean; baseY: number; bob: boolean }
interface ProjView { p: ProjectileState; mesh: THREE.Mesh; t: number }

export interface HazardLike { id: number; pos: THREE.Vector3; r: number; kind: string; remaining: number }
export interface RingLike { id: number; pos: THREE.Vector3; r: number; r1: number; width: number }

// ---- health bars: one instanced draw call ------------------------------------------
class Bars {
  readonly mesh: THREE.InstancedMesh;
  private data: THREE.InstancedBufferAttribute; private brk: THREE.InstancedBufferAttribute;
  readonly u = { uT: { value: 0 } };
  private n = 0;
  constructor(cap = 48) {
    const g = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec4 iBar; // fill, width, kind, lagging fill; kind 3 is the mark over a broken foe: time left, size, 3, 0
        attribute vec2 iBrk; // the break meter 0..1, and the share of a break still to run
        varying vec2 vUv; varying vec4 vBar; varying vec2 vBrk; varying float vAsp;
        void main() {
          vUv = uv; vBar = iBar; vBrk = iBrk;
          vec4 vp = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          // a steady size on screen from point-blank out to mid range, then it shrinks with distance
          float s = clamp(-vp.z, 2.0, 13.0) / 9.0, h = 0.17 + 0.05 * step(1.5, iBar.z);
          vAsp = iBar.y / h;
          if (iBar.z > 2.5) { h = iBar.y; vAsp = 1.0; }
          // the break strip hangs under the bar, and only while there is something in it
          else { float strip = step(0.004, max(iBrk.x, iBrk.y)) * 0.72; vUv.y = uv.y * (1.0 + strip) - strip; vp.y -= strip * 0.5 * h * s; h *= 1.0 + strip; }
          vp.xy += position.xy * vec2(iBar.y, h) * s;
          gl_Position = projectionMatrix * vp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT;
        varying vec2 vUv; varying vec4 vBar; varying vec2 vBrk; varying float vAsp;
        // a ring that runs out round a blade pointing down at the foe: finish it, now
        vec4 mark() {
          vec2 p = (vUv - 0.5) * 2.0; float r = length(p), aa = fwidth(r) + 1e-4;
          float ring = smoothstep(0.98 + aa, 0.98, r) * smoothstep(0.76 - aa, 0.76, r), on = step(abs(atan(p.x, p.y)) / 3.14159, vBar.x);
          float blade = min(0.2, (p.y + 0.66) * 0.5) - abs(p.x), guard = min(0.4 - abs(p.x), 0.09 - abs(p.y - 0.24)), grip = min(0.09 - abs(p.x), 0.2 - abs(p.y - 0.42));
          float g = max(p.y < 0.24 ? blade : -1.0, max(guard, grip)), ink = smoothstep(-0.10 - aa, -0.10, g), lit = smoothstep(-aa, aa, g);
          float beat = 0.86 + 0.14 * sin(uT * 8.2); // (1.3 a second)
          vec3 c = mix(vec3(0.03, 0.02, 0.05), mix(vec3(1.0, 0.72, 0.12), vec3(1.0, 0.97, 0.8), lit) * beat * 1.15, max(ring * on, lit));
          return vec4(c, max(max(smoothstep(1.0 + aa, 1.0, r) * 0.5, ring * 0.9), ink));
        }
        void main() {
          if (vBar.z > 2.5) { gl_FragColor = mark(); return; }
          if (vUv.y < 0.0) {
            vec2 q = vec2((vUv.x - 0.5) * vAsp, vUv.y + 0.40), hq = vec2(vAsp * 0.5 - 0.12, 0.30);
            float e = length(max(abs(q) - hq + 0.3, 0.0)) - 0.3, ae = fwidth(e) + 1e-4, k = vBrk.y > 0.0 ? vBrk.y : vBrk.x;
            vec3 gold = vBrk.y > 0.0 ? vec3(1.0, 0.95, 0.72) * (0.85 + 0.15 * sin(uT * 8.2)) : mix(vec3(0.95, 0.55, 0.08), vec3(1.0, 0.82, 0.22), vBrk.x);
            vec3 b = mix(vec3(0.012, 0.008, 0.03), (q.x + hq.x - 0.12) / (hq.x * 2.0 - 0.24) < k ? gold : vec3(0.09, 0.07, 0.10), 1.0 - smoothstep(-ae, ae, e + 0.12));
            gl_FragColor = vec4(b, (1.0 - smoothstep(-ae, ae, e)) * 0.94); return;
          }
          vec2 p = (vUv - 0.5) * vec2(vAsp, 1.0), hf = vec2(vAsp * 0.5, 0.5);
          float d = length(max(abs(p) - hf + 0.5, 0.0)) - 0.5, aa = fwidth(d) + 1e-4;
          float outer = 1.0 - smoothstep(-aa, aa, d), inner = 1.0 - smoothstep(-aa, aa, d + 0.2);
          float fx = (p.x + hf.x - 0.2) / (vAsp - 0.4);
          vec3 full = vBar.z > 1.5 ? vec3(1.0, 0.3, 0.04) : vBar.z > 0.5 ? vec3(1.0, 0.58, 0.06) : vec3(0.82, 0.04, 0.05);
          vec3 fill = full * (0.62 + 0.75 * smoothstep(0.25, 0.8, vUv.y));
          vec3 c = fx < vBar.x ? fill : fx < vBar.w ? vec3(1.0, 0.9, 0.75) : vec3(0.05, 0.035, 0.07);
          c = mix(vec3(0.012, 0.008, 0.03), c, inner);
          gl_FragColor = vec4(c, outer * 0.94);
        }`,
      transparent: true, depthWrite: false, depthTest: true, uniforms: this.u,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, cap);
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    g.setAttribute('iBar', this.data);
    this.brk = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); g.setAttribute('iBrk', this.brk);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.count = 0;
  }
  begin(): void { this.n = 0; }
  add(x: number, y: number, z: number, fill: number, width: number, kind: number, lag: number, brk = 0, broken = 0): void {
    if (this.n >= this.data.count) return;
    M.makeTranslation(x, y, z); this.mesh.setMatrixAt(this.n, M);
    this.data.setXYZW(this.n, fill, width, kind, lag); this.brk.setXY(this.n, brk, broken); this.n++;
  }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.data.needsUpdate = this.brk.needsUpdate = true; }
}
const M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
/** a fallen person's sideways axis, and how far behind his feet his head comes down (m) */
const SIDE = new THREE.Vector3(1, 0, 0), LIES = 1.35;

// ---- small prop meshes -------------------------------------------------------------
const propCache = new Map<string, THREE.BufferGeometry>();
let propMat: THREE.Material | null = null;
function prop(key: string, f: () => THREE.BufferGeometry): THREE.Mesh {
  let g = propCache.get(key);
  if (!g) { g = f(); propCache.set(key, g); }
  propMat ??= toonMaterial({ rim: 0.6, side: THREE.DoubleSide, screenDoor: true });
  const m = new THREE.Mesh(g, propMat);
  m.castShadow = true;
  return m;
}
const sat01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
let flameG: THREE.BufferGeometry | null = null;
const flameGeo = () => (flameG ??= new Builder(31).octa(0.42, glowc(0xffd88a, 1.6), T(0, 0.75, 0, 0, 0, 0, 1, 1.9, 1)).octa(0.24, glowc(0xffffff, 1.8), T(0, 0.7, 0, 0, 0.8, 0, 1, 1.7, 1)).build());
const siteGeo = (f: (s: Site) => void) => () => { const s = new Site('p'); f(s); return s.b.build(); };

/** the homes kit's sea chest, or the plain one (a Site lays kit pieces apart from its own drawing: asked for one, siteGeo drew nothing) */
function seaChest(): THREE.BufferGeometry {
  const kit = kitGeometry('sea-chest');
  return kit?.getAttribute('position').count ? kit : siteGeo((s) => s.chest(T(), true))();
}

/** One of the Deep's three great lanterns, dark: a stepped foot with an inlaid ring, a fluted post in brass bands, a rune on
 *  each face, and a bowl whose six brass leaves stand round where the flame will be. */
function greatLantern(): THREE.BufferGeometry {
  const b = new Builder(33), S = 0x6462a6, S2 = 0x524f92, S3 = 0x7f7cc0, BRASS = 0xd8a24a, RUNE = 0x8fe0d8;
  b.cyl(1.3, 1.36, 0.24, 8, S2, T(), { jitter: 0.05 }).cyl(1.0, 1.08, 0.2, 8, S, T(0, 0.24, 0), { jitter: 0.05 }).cyl(0.72, 0.62, 0.16, 8, S2, T(0, 0.44, 0), { jitter: 0.04 });
  for (let i = 0; i < 8; i++) { // (the inlay lies in the lower step, a stone's breadth from its edge)
    const a = (k: number, r: number): THREE.Vector3 => new THREE.Vector3(Math.sin(((i + k) / 8) * 6.2832) * r, 0.258, Math.cos(((i + k) / 8) * 6.2832) * r);
    b.quad(a(0.08, 1.1), a(0.08, 1.2), a(0.92, 1.2), a(0.92, 1.1), i % 2 ? BRASS : RUNE, true);
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; b.box(0.17, 1.95, 0.12, i % 2 ? S : S3, T(Math.sin(a) * 0.3, 1.55, Math.cos(a) * 0.3, 0, a, 0), { jitter: 0.03 }); }
  b.cyl(0.29, 0.29, 1.95, 8, 0x3c3a72, T(0, 0.58, 0));
  for (const [y, r] of [[0.62, 0.45], [1.24, 0.41], [2.36, 0.43]]) b.cyl(r, r, 0.11, 8, BRASS, T(0, y, 0), { jitter: 0.03 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.2832; b.octa(0.13, RUNE, T(Math.sin(a) * 0.37, 1.8, Math.cos(a) * 0.37, 0, a, 0, 0.8, 1.7, 0.35)); }
  b.lathe([[0.3, 2.44], [0.62, 2.58], [0.86, 2.86], [0.9, 2.98], [0.74, 2.98], [0.5, 2.8], [0.001, 2.74]], 8, (p) => (p.y > 2.9 ? BRASS : p.y > 2.7 ? S3 : S2), T(), { jitter: 0.03 });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * 6.2832, at = (r: number, y: number, w: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a) * r + Math.cos(a) * w, y, Math.cos(a) * r - Math.sin(a) * w);
    const L: [number, number, number][] = [[0.82, 2.92, 0.1], [0.97, 3.25, 0.17], [0.9, 3.6, 0.13], [0.72, 3.92, 0.012]];
    for (let k = 0; k < 3; k++) { const [r0, y0, w0] = L[k], [r1, y1, w1] = L[k + 1]; b.quad(at(r0, y0, -w0), at(r0 + 0.04, y0, 0), at(r1 + 0.04, y1, 0), at(r1, y1, -w1), BRASS, true).quad(at(r0 + 0.04, y0, 0), at(r0, y0, w0), at(r1, y1, w1), at(r1 + 0.04, y1, 0), 0xb9822f, true); }
  }
  return b.build();
}
/** a barred door of five boards, two straps with their studs, a ring to pull */
function ironDoor(): THREE.BufferGeometry {
  const b = new Builder(4), IRON = 0x5a6478;
  for (let i = 0; i < 5; i++) b.box(0.425, 3.0, i % 2 ? 0.24 : 0.28, [0x6a4a34, 0x76543a, 0x614330][i % 3], T(-0.88 + i * 0.44, 1.5, 0), { jitter: 0.05 });
  for (const y of [0.6, 1.5, 2.4]) {
    b.box(2.3, 0.2, 0.36, IRON, T(0, y, 0), { jitter: 0.04 });
    for (let i = 0; i < 5; i++) for (const e of [1, -1]) b.octa(0.055, 0x8a94a8, T(-0.88 + i * 0.44, y, e * 0.19));
  }
  for (const e of [1, -1]) b.lathe([[0.13, -0.03], [0.17, 0], [0.13, 0.03]], 8, 0xffd24a, T(0.62, 1.2, e * 0.23, Math.PI / 2, 0, 0)).box(0.14, 0.14, 0.1, 0xd9a03a, T(0.62, 1.36, e * 0.19));
  return b.build();
}

export function interactProp(it: Pick<Interactable, 'id' | 'kind' | 'data'>): { obj: THREE.Object3D; glint: boolean; fire: boolean; bob: boolean } {
  const I = T();
  const model = (it.data?.model as string | undefined) ?? '';
  // (it is part of the place itself: only its glint is drawn)
  if (model === 'none') return { obj: new THREE.Group(), glint: true, fire: false, bob: false };
  switch (it.kind) {
    case 'chest':
      if (model === 'captainsChest') return { obj: prop('captainsChest', () => {
        // the Marigold's strongbox: teak, iron-bound and barnacled, a brass gull on the lid and gold showing at the seam
        const b = new Builder(57);
        const TEAK = 0x7a4e32, TEAK2 = 0x5e3a26, IRON = 0x4a5266, BRASS = 0xd9a03a;
        b.box(1.3, 0.6, 0.8, (p) => mixc(TEAK, TEAK2, (Math.floor(p.y / 0.2) % 2) * 0.5), T(0, 0.3, 0), { jitter: 0.04 });
        b.cyl(0.4, 0.4, 1.3, 6, TEAK2, T(-0.65, 0.6, 0, 0, 0, -Math.PI / 2, 1, 1, 1), { jitter: 0.04 });
        for (const x of [-0.5, 0, 0.5]) b.box(0.11, 0.64, 0.86, IRON, T(x, 0.32, 0), { jitter: 0.02 }).cyl(0.44, 0.44, 0.11, 6, IRON, T(x - 0.055, 0.6, 0, 0, 0, -Math.PI / 2, 1, 1, 1), { jitter: 0.02 });
        b.box(1.34, 0.045, 0.84, glowc(0xffd24a, 0.75), T(0, 0.605, 0));                                  // the seam: gold light leaking out
        b.box(0.24, 0.28, 0.07, BRASS, T(0, 0.52, 0.42)).ico(0.06, 0, glowc(0xffe07a, 0.9), T(0, 0.5, 0.47)); // lock plate
        for (const x of [-0.72, 0.72]) b.box(0.05, 0.05, 0.3, IRON, T(x, 0.42, 0)).box(0.05, 0.16, 0.05, IRON, T(x, 0.36, 0.14)).box(0.05, 0.16, 0.05, IRON, T(x, 0.36, -0.14)); // handles
        // the brass gull
        b.ico(0.11, 0, BRASS, T(0.2, 1.08, 0, 0, 0, 0, 1.5, 0.8, 0.8)).cone(0.04, 0.12, 4, BRASS, T(0.4, 1.09, 0, 0, 0, -Math.PI / 2)).box(0.16, 0.02, 0.5, BRASS, T(0.16, 1.14, 0, 0.25, 0, 0)).cyl(0.02, 0.02, 0.1, 4, BRASS, T(0.2, 1.0, 0));
        for (let i = 0; i < 11; i++) { const a = i * 2.4; b.cone(0.06, 0.09, 5, 0xc9c0d8, T(Math.cos(a) * 0.66, 0.08 + (i % 4) * 0.13, Math.sin(a) * 0.41, Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2), { jitter: 0.03 }); }
        // what fell out of her when she struck
        b.ico(0.42, 1, 0xd9b26a, T(0.98, 0.02, 0.36, 0, 0, 0, 1, 0.28, 0.8), { jitter: 0.08 });
        for (let i = 0; i < 5; i++) b.cyl(0.085, 0.085, 0.03, 7, glowc(0xffd24a, 0.6), T(0.86 + (i % 3) * 0.11, 0.13 + (i % 2) * 0.03, 0.22 + i * 0.07, 0.2 * i, 0, 0.1 * i));
        return b.build();
      }), glint: true, fire: false, bob: false };
      return { obj: prop('chest', seaChest), glint: true, fire: false, bob: false };
    case 'cache': return { obj: prop('cache', siteGeo((s) => s.chest(T(0, 0, 0, 0, 0, 0, 0.7), false))), glint: true, fire: false, bob: false };
    case 'bottle': return { obj: prop('bottle', () => new Builder(1).lathe([[0.001, 0], [0.1, 0.01], [0.11, 0.2], [0.04, 0.3], [0.04, 0.38], [0.001, 0.38]], 6, (p) => (p.y > 0.3 ? 0xc9a06a : glowc(0x7fffd8, 0.35)), T(0, 0.12, 0, 1.1, 0, 0.3), { jitter: 0.05 }).box(0.07, 0.12, 0.02, 0xfff4d8, T(0.02, 0.18, 0.06, 1.1, 0, 0.3)).build()), glint: true, fire: false, bob: true };
    case 'shell': return { obj: prop('shell', () => new Builder(2).cone(0.22, 0.42, 7, (p) => mixc(0xffe07a, 0xfff8d8, p.y * 2.4), T(0, 0.14, 0, 1.2, 0.4, 0), { jitter: 0.07 }).ico(0.09, 0, glowc(0xfff0a0, 0.6), T(0.0, 0.1, -0.05)).build()), glint: true, fire: false, bob: true };
    case 'vista': return { obj: prop('vista', () => { const s = new Site('v'); s.post(1.5, 0.04, T(-0.25, 0, 0.1, 0, 0, 0.18)).post(1.5, 0.04, T(0.25, 0, 0.1, 0, 0, -0.18)).post(1.5, 0.04, T(0, 0, -0.3, 0.2, 0, 0)); s.b.cyl(0.07, 0.1, 0.7, 6, 0xd9a03a, T(0, 1.45, -0.3, 1.35, 0, 0), { jitter: 0.05 }).cyl(0.11, 0.11, 0.06, 6, 0xffe07a, T(0, 1.6, 0.36, 1.35, 0, 0)); return s.b.build(); }), glint: true, fire: false, bob: false };
    case 'tideBell': return { obj: prop('bell', siteGeo((s) => s.bell(I))), glint: false, fire: false, bob: false };
    case 'sign': return { obj: prop('sign', siteGeo((s) => s.sign(I))), glint: false, fire: false, bob: false };
    case 'bountyBoard': return { obj: prop('board', siteGeo((s) => s.board(I))), glint: false, fire: false, bob: false };
    case 'campfire': return { obj: prop('campfire', siteGeo((s) => s.campfire(I))), glint: false, fire: true, bob: false };
    case 'lever': return { obj: prop('lever', () => new Builder(3).box(0.5, 0.3, 0.5, 0x6a6460, T(0, 0.15, 0), { jitter: 0.06 }).cyl(0.04, 0.04, 0.9, 5, 0x7a5a3c, T(0, 0.25, 0, 0.5, 0, 0)).ico(0.1, 0, 0xd9483a, T(0, 1.05, 0.43)).build()), glint: true, fire: false, bob: false };
    case 'door': return { obj: prop('door', ironDoor), glint: false, fire: false, bob: false };
    case 'lamp':
      return { obj: prop('lamp', greatLantern), glint: true, fire: false, bob: false };
    case 'net': return { obj: prop('net', () => { const b = new Builder(5); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.tube([new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(Math.cos(a) * 1.3, 1.5, Math.sin(a) * 1.3), new THREE.Vector3(Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9)], 0.035, 0.035, 3, 0xe8dcc0); } for (const y of [0.6, 1.4, 2.1]) b.lathe([[1.1 - Math.abs(y - 1.4) * 0.35, y], [1.14 - Math.abs(y - 1.4) * 0.35, y + 0.05]], 6, 0xd9c9a0); b.ico(0.16, 0, 0xd9483a, T(0, 2.7, 0)); return b.build(); }), glint: true, fire: false, bob: false };
    case 'rootLift': case 'zipline': return { obj: new THREE.Group(), glint: true, fire: false, bob: false }; // built by TraversalFx
    case 'throne': return { obj: new THREE.Group(), glint: true, fire: false, bob: false };
    case 'forge': return { obj: new THREE.Group(), glint: true, fire: false, bob: false };
    case 'pickup': case 'questItem': default: {
      if (model === 'buoy') return { obj: prop('buoy', () => new Builder(6).ico(0.45, 1, (p) => (p.y > 0 ? 0xd9483a : 0xffffff), T(0, 0, 0), { jitter: 0.05 }).cyl(0.03, 0.03, 0.9, 4, 0x3a3a48, T(0, 0.3, 0)).octa(0.1, glowc(0xffe07a, 1.2), T(0, 1.25, 0)).build()), glint: true, fire: false, bob: true };
      const id = it.id;
      if (model === 'gullNest') return { obj: prop('gullNest', () => { const b = new Builder(12); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + (i % 3) * 0.2, r = 0.5 + (i % 2) * 0.08; b.box(0.07, 0.07, 0.75, i % 3 ? WOOD.drift : WOOD.dark, T(Math.cos(a) * r, 0.1 + (i % 4) * 0.06, Math.sin(a) * r, 0.1 * ((i % 3) - 1), -a + 0.35, 0), { jitter: 0.03 }); } b.cyl(0.5, 0.36, 0.14, 8, 0xc8a878, T(0, 0.05, 0), { jitter: 0.04 }); b.box(0.5, 0.05, 0.62, 0xf4ead0, T(0.05, 0.3, 0, 0.15, 0.4, 0.1), { jitter: 0.05 }).box(0.34, 0.05, 0.44, 0xd9483a, T(-0.1, 0.34, 0.1, -0.1, 1.1, 0.12), { jitter: 0.04 }); b.ico(0.11, 1, 0xfff8ea, T(0.22, 0.28, -0.2, 0, 0, 0, 1, 1.25, 1)); b.ico(0.1, 1, 0xdff4f0, T(-0.2, 0.27, -0.18, 0, 0, 0, 1, 1.25, 1)); return b.build(); }), glint: true, fire: false, bob: false };
      if (model === 'giantClam') return { obj: prop('giantClam', () => {
        const b = new Builder(42), rim = (p: THREE.Vector3) => mixc(0x8a6ab8, 0xf0d8ff, sat01(Math.hypot(p.x, p.z) / 1.3));
        b.ico(1.25, 1, rim, T(0, 0.3, 0, 0, 0, 0, 1, 0.32, 0.9), { jitter: 0.07 });
        b.ico(1.25, 1, rim, T(0, 1.0, -0.62, -0.95, 0, 0, 1, 0.3, 0.9), { jitter: 0.07 });
        for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.33; b.cone(0.16, 0.34, 4, 0xfff0fa, T(x, 0.5, 0.78 - Math.abs(x) * 0.28, 0.5, 0, 0), { jitter: 0.03 }); }
        b.ico(0.6, 1, 0xff9ad8, T(0, 0.5, -0.05, 0, 0, 0, 1.3, 0.35, 1), { jitter: 0.06 }).ico(0.3, 1, glowc(0xffffff, 1.1), T(0, 0.82, 0.05), { jitter: 0.01 });
        return b.build();
      }), glint: true, fire: false, bob: false };
      if (model === 'emberHeart') return { obj: prop('emberHeart', () => new Builder(13).octa(0.34, glowc(0xff6a2a, 1.3), T(0, 0.9, 0, 0, 0, 0, 1, 1.35, 1)).octa(0.2, glowc(0xffe07a, 1.6), T(0, 0.9, 0, 0, 0.8, 0, 1, 1.5, 1)).cyl(0.5, 0.65, 0.3, 7, 0x2a2228, T(0, 0.15, 0), { jitter: 0.05 }).build()), glint: true, fire: false, bob: false };
      if (id.startsWith('plank')) return { obj: prop('plank', () => new Builder(7).box(0.34, 0.08, 1.7, WOOD.drift, T(0, 0.1, 0, 0, 0.3, 0.05), { jitter: 0.07 }).box(0.3, 0.08, 1.4, WOOD.pale, T(0.2, 0.18, 0.1, 0, -0.5, -0.04), { jitter: 0.07 }).build()), glint: true, fire: false, bob: false };
      if (id.startsWith('oyster') || id.startsWith('clam')) return { obj: prop('oyster', () => new Builder(8).ico(0.3, 1, 0xb9a7c9, T(0, 0.08, 0, 0, 0, 0, 1, 0.3, 0.85), { jitter: 0.07 }).ico(0.3, 1, 0xd8c8e8, T(0, 0.24, -0.14, -0.7, 0, 0, 1, 0.28, 0.85), { jitter: 0.07 }).ico(0.09, 1, glowc(0xffffff, 0.8), T(0, 0.17, 0.04)).build()), glint: true, fire: false, bob: false };
      if (id.startsWith('glowcap')) return { obj: prop('glowcap', () => new Builder(9).cyl(0.05, 0.07, 0.3, 5, 0xd8d8ff).cone(0.22, 0.2, 7, glowc(0x9aff6a, 1.1), T(0, 0.26, 0)).cyl(0.03, 0.04, 0.18, 4, 0xd8d8ff, T(0.2, 0, 0.1)).cone(0.12, 0.12, 6, glowc(0x9aff6a, 0.9), T(0.2, 0.15, 0.1)).build()), glint: true, fire: false, bob: false };
      if (id.startsWith('stormglass')) return { obj: prop('stormglass', () => new Builder(10).cone(0.14, 0.6, 5, glowc(0x9fe8ff, 0.9), T(0, 0, 0, 0.1, 0, 0.15)).cone(0.1, 0.4, 5, glowc(0xffffff, 0.7), T(0.16, 0, 0.05, -0.2, 0, -0.4)).cone(0.09, 0.32, 5, glowc(0xb0a0ff, 0.8), T(-0.12, 0, -0.1, 0.3, 0, 0.5)).build()), glint: true, fire: false, bob: false };
      return { obj: prop('item', () => new Builder(11).octa(0.2, glowc(0xffe07a, 0.9), T(0, 0.75, 0, 0, 0, 0, 1, 1.5, 1)).build()), glint: true, fire: false, bob: true };
    }
  }
}

/** The mark over a giver's head: a drawn sign with a bright face and a dark edge, turned to the lens (`faceMark`). */
function markerMesh(kind: string): THREE.Mesh {
  const g = propCache.get('mk:' + kind) ?? (() => {
    const b = new Builder(12), main = kind.startsWith('main');
    const [lit, edge] = main ? [0xffc23a, 0xb4591a] : kind === 'shop' ? [0xffe6b0, 0x9a5a34] : kind === 'talk' ? [0xfaf6ff, 0x7a6a9a] : [0xffe28a, 0xa8742c];
    const cut = (shape: THREE.Shape, deep = 0.07): void => { const e = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 5 }); e.translate(0, 0, -deep / 2); b.add(e, (_p, n) => (Math.abs(n.z) > 0.85 ? lit : edge) as number, undefined, { jitter: 0 }); };
    const dot = (x: number, y: number, r: number): void => cut(new THREE.Shape().absarc(x, y, r, 0, 6.283, false) as THREE.Shape);
    if (kind === 'quest' || kind === 'main') { cut(new THREE.Shape([[-0.055, 0.2], [0.055, 0.2], [0.125, 0.6], [0.08, 0.68], [-0.08, 0.68], [-0.125, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)))); dot(0, 0.05, 0.065); }
    else if (kind === 'turnin' || kind === 'main_turnin') {
      // the hook of the question is a band round a ring, let down to a stem
      const S = new THREE.Shape(), out: [number, number][] = [], inn: [number, number][] = [];
      for (let k = 0; k <= 9; k++) { const a = 2.9 - (k / 9) * 4.05; out.push([Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.19]); inn.push([Math.cos(a) * 0.085, 0.5 + Math.sin(a) * 0.08]); }
      const P = [...out, [0.055, 0.28], [0.055, 0.2], [-0.055, 0.2], [-0.055, 0.32], ...inn.reverse()] as [number, number][];
      P.forEach(([x, y], k) => (k ? S.lineTo(x, y) : S.moveTo(x, y))); S.closePath(); cut(S); dot(0, 0.05, 0.065);
    } else if (kind === 'shop') {
      // a purse, its neck tied, a coin on its side
      cut(new THREE.Shape([[-0.13, 0.02], [0.13, 0.02], [0.23, 0.14], [0.2, 0.3], [0.08, 0.42], [0.17, 0.54], [0.05, 0.5], [-0.05, 0.54], [-0.17, 0.54], [-0.08, 0.42], [-0.2, 0.3], [-0.23, 0.14]].map(([x, y]) => new THREE.Vector2(x, y))), 0.1);
      for (const q of [1, -1]) b.cyl(0.085, 0.085, 0.03, 10, 0xf6a82a, T(0, 0.2, q * 0.085, Math.PI / 2, 0, 0), { jitter: 0 });
      b.box(0.2, 0.045, 0.17, 0xd8483a, T(0, 0.42, 0), { jitter: 0 });
    } else for (const x of [-0.2, 0, 0.2]) dot(x, 0.3, x ? 0.055 : 0.07);
    const gg = b.build(); propCache.set('mk:' + kind, gg); return gg;
  })();
  markMat ??= toonMaterial({ rim: 0.5, noFog: true, emissive: 0x3a2a14 });
  return new THREE.Mesh(g, markMat);
}
/** Turned to the lens with a slow sway, never more of the frame than it is at five metres, and gone when the lens passes by it. */
function faceMark(m: THREE.Mesh, eye: THREE.Vector3, t: number, size: number): void {
  const dx = eye.x - m.position.x, dz = eye.z - m.position.z, d = Math.hypot(dx, dz, eye.y - m.position.y);
  m.rotation.y = Math.atan2(dx, dz) + Math.sin(t * 1.7) * 0.35;
  m.scale.setScalar(Math.max(0.001, size * Math.min(1, d / 5) * sat01((d - 1.5) / 0.8)));
}
let markMat: THREE.Material | null = null;

const PROJ_COLORS: Record<string, [number, number]> = {
  bolt: [0xffffff, 0xffe8a0], waterbolt: [0x7fe8ff, 0xffffff], shell: [0xffd8a8, 0xff9a5a], wave: [0x7ffff0, 0xffffff], spit: [0x9aff6a, 0x5fc84a], glob: [0xc070ff, 0x7a4ad8], spine: [0xfff0c0, 0xffb23a],
  bomb: [0x2a2a34, 0xff8a2a], bullet: [0xffe07a, 0xffffff], spear: [0xcfd8e8, 0xffffff], spark: [0xbfe8ff, 0xffffff], ember: [0xff8a2a, 0xffd24a], ink: [0x2a1a4a, 0x6a4a9a], cannonball: [0x2a2a34, 0xff8a2a], dust: [0xd9c9a0, 0xfff0d0],
};

export class Actors {
  /** a scene is on: no marks over anybody's head */
  quiet = false;
  /** a scene with no foes in it: they stand off, and are not drawn */
  foesOff = false;
  readonly group = new THREE.Group();
  private enemies = new Map<number, EnemyView>();
  /** lets a bespoke boss view move the rig away from where the sim keeps the body */
  place: ((e: EnemyState, root: THREE.Object3D) => void) | null = null;
  private npcs = new Map<string, NpcView>();
  /** who is speaking now and the shape of their mouth (chars/lips.ts); null when nobody is */
  private readonly look = new THREE.Vector3(); private readonly eye = new THREE.Vector3();
  /** the ground under a foot (game.ts gives it), for the V3 folk's planted feet */
  groundAt: import('./chars/feet').GroundAt | null = null;
  /** the V3 body of one of the folk, for a scene to pose; null when they have none yet */
  folk(id: string): Folk | null { return this.npcs.get(id)?.f ?? null; }
  /** one of the folk the lens is standing in the place of (shots/talk.ts) */
  unseen: string | null = null;
  /** who a scene has somebody look at (a place), or undefined for whoever is speaking; null when no scene minds */
  eyes: ((id: string) => THREE.Vector3 | undefined) | null = null;
  speaking: { id: string; shape: import('./chars/faceRig').Viseme | null; face?: import('./chars/faceRig').ExprName | null } | null = null;
  /** Scuttle's ship (game.ts), and Scuttle once he is beaten: he sits there until Kit has gone (chars/beaten.ts) */
  deck: Deck | null = null; private beaten: Beaten | null = null;
  private items = new Map<string, ItemView>();
  private projs = new Map<number, ProjView>();
  private bars = new Bars();
  private projGeo = new Map<string, THREE.BufferGeometry>();
  private projMat = glowMaterial({ vertexColors: true, intensity: 1.6 });
  private time = 0;
  private hazT = 0;
  private v = new THREE.Vector3();
  /** §2.4: a contact disc under every figure (one draw); none under `?look=old` */
  private discs: ContactDiscs | null = null;
  /** ids whose props are part of a static site already */
  readonly staticIds = new Set<string>(['board_camp', 'campfire_camp']);
  /** the enemy the hero last hit or is facing (HUD target frame) */
  focus: EnemyState | null = null; focusT = 0;

  constructor(private combat: CombatApi & { hazards: readonly HazardLike[]; shockwaves: readonly RingLike[] }, private quests: QuestApi, private world: World, private vfx: Vfx, private bus: Bus) {
    this.dropped = new Dropped(this.group, (x, z, y) => this.world.groundAt(x, z, y));
    this.group.add(this.bars.mesh);
    if (LOOK_NEW) { this.discs = new ContactDiscs((x, z, y) => this.world.groundAt(x, z, y)); this.group.add(this.discs.mesh); }
    bus.on('hit', (h) => {
      const v = this.enemies.get(h.targetId);
      if (!v) return;
      (v.creature?.rig ?? v.foe ?? v.human!.rig).flash(h.crit ? 1.3 : 1);
      this.struck(v, h);
      this.focus = v.e; this.focusT = 6;
    });
    bus.on('enemy:telegraph', (t) => {
      const v = this.enemies.get(t.id);
      // (':arc' links and scattered points are drawn where they were called; the owner's own swing turns with its aim)
      const own = v && !t.attackId.includes(':') ? v.e : null;
      this.vfx.telegraph(t.shape, t.pos as THREE.Vector3, t.yaw, t.duration, t.follow && v ? (v.e.pos as THREE.Vector3) : v?.e.tag?.startsWith('gull') ? (t.pos as THREE.Vector3) : null, // (a spot on a sailing deck moves with it)
        v?.e.boss ? 0xff7a2a : 0xff4a3a, own ? () => own.aimYaw : null);
    });
    bus.on('enemy:aggro', (a) => { const v = this.enemies.get(a.id); if (v) { const p = v.e.pos; this.vfx.p(PT.star, p.x, p.y + v.height + 0.5, p.z, 0, 1.2, 0, 0.5, 0xff5a4a, 0.5, 0.1); } });
    bus.on('projectile:hit', (h) => {
      const c = PROJ_COLORS[h.kind] ?? PROJ_COLORS.bolt;
      if (h.kind === 'bomb' || h.kind === 'cannonball' || h.kind === 'shell') this.vfx.explosion(h.pos as THREE.Vector3, h.kind === 'cannonball' ? 3 : 2);
      else { this.vfx.spark(h.pos, c[0], 7, 6); this.vfx.p(PT.ring, h.pos.x, h.pos.y, h.pos.z, 0, 0, 0, 0.25, c[1], 0.15, 0.9); }
    });
    bus.on('aoe', (a) => { if (a.source === 'enemy') { this.vfx.p(PT.ring, a.pos.x, a.pos.y + 0.15, a.pos.z, 0, 0, 0, 0.4, 0xffb27a, a.r * 0.3, a.r * 1.1); this.vfx.dust(a.pos.x, a.pos.y, a.pos.z, 8, 0.4); } });
  }

  /** how hard the blow being dealt knocks (actions.ts), how much room there is along it (recoil.ts; game.ts gives it), and the sounds of dying */
  knockOf: ((kind: string) => number) | null = null; room: Room | null = null; private dropped: Dropped;
  /** a blow landed: the body is shoved along it, a boss shudders where it was struck, and a dying foe goes that way */
  private struck(v: EnemyView, h: { amount: number; crit: boolean; killed: boolean; blocked: boolean; kind: string; pos: { x: number; y: number; z: number }; dir: { x: number; z: number } }): void {
    const e = v.e; if (h.kind === 'fire' || h.kind === 'poison') return; // (a burn ticks; it does not strike)
    const melee = h.kind === 'slash' || h.kind === 'blunt' || h.kind === 'pierce';
    const s = strengthOf({ knock: this.knockOf?.(h.kind) ?? 3, melee, crit: h.crit, blocked: h.blocked, share: h.amount / Math.max(1, e.maxHp) });
    const w = weightOf(v.what), floor = !v.water && !v.yOff, p = e.pos, l = Math.hypot(h.dir.x, h.dir.z) || 1, dx = h.dir.x / l, dz = h.dir.z / l;
    const room = (len: number) => (this.room ? this.room(p.x, p.y, p.z, dx, dz, len, e.radius * e.scale, floor) : len);
    v.recoil.hit(dx, dz, s, w, e.boss ? w.slide * s : room(w.slide * s));
    if (e.boss) (v.shudder ??= new Shudder()).hit(Object.values(v.creature?.rig.bones ?? v.foe?.char.bone ?? v.human!.rig.bones), h.pos, h.dir, s);
    if (!h.killed || e.boss) return;
    const L = deathFor(v.what.archetype, v.what.look), g = this.world.groundAt(p.x, p.z, p.y + 0.5);
    v.death = new Death(L, { ...v.what, pos: p.clone(), height: v.height }, v.recoil.dir, s, v.recoil.off, v.yOff && Number.isFinite(g) ? Math.min(14, p.y + v.yOff * e.scale - g - 0.1) : 0, e.yaw, room(L.far * 1.8), this.vfx);
    const at = p.clone(); v.death.sound = (name, pitch) => this.bus.emit('sfx', { name, pos: at, pitch });
    const hands = v.human ? [v.human.handR, v.human.handL] : v.foe ? [v.foe.char.sock.handR, v.foe.char.sock.handL] : [];
    for (const o of hands) if (o) this.dropped.take(o, v.recoil.dir, s);
  }

  private makeEnemy(e: EnemyState): EnemyView {
    const r = e.roster as { archetype: string; look: string; habitat?: string };
    let creature: Creature | null = null, human: Humanoid | null = null, root: THREE.Object3D, height = e.height;
    if (r.archetype === 'humanoid') {
      const d = HUMAN_LOOKS[r.look] ?? HUMAN_LOOKS.deckhand;
      human = new Humanoid(d.look);
      if (d.weapon) human.handR.add(weaponModel(d.weapon).mesh);
      if (d.offhand) { const w = weaponModel(d.offhand).mesh; human.handL.add(w); }
      if (d.tint) human.rig.setTint(d.tint[0], d.tint[1]);
      root = human.root; height = 1.75;
    } else {
      creature = makeCreature(r.archetype, r.look, e.rare) ?? makeCreature('blob', 'puddle', e.rare)!;
      root = creature.root; height = creature.height;
    }
    markFigure(root);
    const rig = creature?.rig ?? human!.rig;
    if (e.rare) rig.setTint(0xffc83a, 0.22);
    else if (e.elite && !e.boss) rig.setTint(0xff5a3a, 0.12);
    root.scale.setScalar(0.01);
    this.group.add(root);
    const hab = r.habitat ?? 'land';
    return {
      e, root, creature, human, foe: null, yOff: r.archetype === 'flyer' ? -0.3 : 0, spawnT: 0, what: { archetype: r.archetype, look: r.look, radius: e.radius, scale: e.scale, boss: e.boss, elite: e.elite }, recoil: new Recoil(), shudder: null, death: null, barLag: 1, markT: 0, prevYaw: e.yaw, poofed: false, slashAlt: false, lastAtk: null, height,
      water: hab === 'water',
      input: { speed: 0, atk: null, atkPhase: 0, atkU: 0, dead: -1, hurt: 0, aggro: false, pitch: 0, turn: 0, special: false, stagger: false, time: Math.random() * 10 },
    };
  }

  /** a human enemy with a V3 body gets it as soon as its files are here */
  private becomeFoe(v: EnemyView): void {
    const look = (v.e.roster as { look: string }).look; if (!FOES.has(look)) return;
    const kit = folkKit(look); if (!kit) { wantFolk(look); return; }
    const f = v.foe = new Foe(kit, look, 1 + v.e.id * 0.61), old = v.root; f.size = v.e.scale; f.groundAt = this.groundAt; addScreenDoor(f.char.material);
    if (v.e.rare) f.setTint(0xffc83a, 0.22); else if (v.e.elite && !v.e.boss) f.setTint(0xff5a3a, 0.12);
    f.root.position.copy(old.position); f.root.scale.copy(old.scale); old.removeFromParent(); v.human!.rig.dispose(); v.human = null; v.root = f.root; v.height = f.height; this.group.add(f.root);
  }

  /** The V3 body takes the V2 model's place. */
  private wear(v: EnemyView, c: FoeView | null): void {
    if (!c) return;
    this.group.remove(v.root); v.creature!.rig.dispose();
    v.creature = v.v3 = c; v.height = c.height; v.root = c.root; markFigure(c.root); this.group.add(c.root);
    if (v.e.rare) c.rig.setTint(0xffc83a, 0.22); else if (v.e.elite && !v.e.boss) c.rig.setTint(0xff5a3a, 0.12);
  }

  private syncEnemies(dt: number, cam: THREE.Vector3, hero: THREE.Vector3): void {
    const seen = new Set<number>();
    this.bars.begin(); this.bars.u.uT.value = this.time;
    for (const e of this.combat.enemies) {
      seen.add(e.id);
      let v = this.enemies.get(e.id);
      if (!v) { v = this.makeEnemy(e); this.enemies.set(e.id, v); }
      if (v.away) continue;
      if (!e.alive && v.foe && this.deck && e.tag === 'gull:captain') { this.beaten?.dispose(); this.beaten = new Beaten(v.foe, this.deck, v.root.position, e.yaw); v.away = true; continue; }
      const dx = e.pos.x - cam.x, dy = e.pos.y - cam.y, dz = e.pos.z - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      const hidden = e.ai === 'hidden' && !(v.v3 && e.vars.shell); // (Rustjaw waits out the tide in his own bell)
      if (v.creature && !v.v3) this.wear(v, foeV3(e, d2));
      v.root.visible = d2 < 150 * 150 && !hidden && !this.foesOff;
      if (!v.root.visible) { v.spawnT = hidden ? 0 : v.spawnT; continue; }
      // pop in
      if (v.spawnT < 1) { if (v.spawnT === 0 && d2 < 60 * 60) this.vfx.poof(this.v.set(e.pos.x, e.pos.y + v.height * 0.5, e.pos.z), 0.7 * e.scale, 0xffffff); v.spawnT = Math.min(1, v.spawnT + dt * 4); }
      if (v.human) {
        this.becomeFoe(v);
        // (not drawn in the old body while the files come, unless Kit is so near that an unseen foe would be unfair)
        if (v.human && folkDue((e.roster as { look: string }).look) && (e.pos.x - hero.x) ** 2 + (e.pos.z - hero.z) ** 2 > 20 * 20) { v.root.visible = false; continue; }
      }
      const pop = v.spawnT < 1 ? 1 + Math.sin(v.spawnT * Math.PI) * 0.25 - (1 - v.spawnT) : 1;
      const s = v.input;
      s.e = e; s.time += dt;
      s.speed = v.water || v.yOff ? Math.hypot(e.vel.x, e.vel.y, e.vel.z) : Math.hypot(e.vel.x, e.vel.z);
      const atkOn = e.atk && (e.ai === 'windup' || e.ai === 'attack' || e.ai === 'recover');
      if (atkOn) {
        const a = e.atk!;
        s.atk = a.anim;
        if (e.atkT < a.windup) { s.atkPhase = 0; s.atkU = e.atkT / Math.max(a.windup, 0.01); }
        else if (e.atkT < a.windup + a.active) { s.atkPhase = 1; s.atkU = (e.atkT - a.windup) / Math.max(a.active, 0.01); }
        else { s.atkPhase = 2; s.atkU = sat((e.atkT - a.windup - a.active) / Math.max(a.recover, 0.01)); }
        if (v.lastAtk !== a || (e.atkT < 0.05 && s.atkPhase === 0)) { if (v.lastAtk !== a || e.atkT < dt * 1.5) v.slashAlt = !v.slashAlt; v.lastAtk = a; }
      } else { s.atk = null; }
      s.dead = e.alive ? -1 : e.deadT;
      s.hurt = sat(1 - e.hitT / 0.25);
      s.aggro = e.aggro; s.pitch = e.pitch; s.stagger = e.ai === 'stagger'; s.special = e.ai === 'special';
      s.sp = e.sp; s.spT = e.spT; s.flip = !!e.vars.flip; s.ward = !!e.vars.ward; s.frenzy = !!e.vars.frenzy;
      s.small = !!e.vars.small; s.merged = !!e.vars.merged;
      const dyaw = Math.atan2(Math.sin(e.yaw - v.prevYaw), Math.cos(e.yaw - v.prevYaw)); v.prevYaw = e.yaw;
      s.turn += ((dt > 0 ? dyaw / dt : 0) - s.turn) * Math.min(1, dt * 6);
      // struck: it is snapped back while the blow's freeze holds, slides on along it, and comes home (fx/recoil.ts)
      const gone = v.v3?.deathT ?? 0.75;
      const R = v.recoil, dying = v.death; R.update(dt, this.raw);
      let ox = R.off.x, oy = R.off.y, oz = R.off.z, wide = R.wide, tall = R.tall, yaw = e.yaw, sc = e.scale * pop;
      v.root.quaternion.copy(R.turn);
      if (!e.alive && dying && e.deadT > 0) {
        dying.at(e.deadT, dt); v.root.quaternion.copy(dying.turn);
        ox = dying.off.x; oy = dying.off.y - (v.human ? 0.13 * e.scale * sat((e.deadT - 0.2) / 0.3) : 0); oz = dying.off.z; // (the V2 body lies a hand above its root)
        wide = dying.wide; tall = dying.tall; yaw += dying.yaw; sc *= dying.size;
      } else if (!e.alive && !dying && e.deadT > gone) {
        if (!v.poofed) { v.poofed = true; this.vfx.poof(this.v.set(e.pos.x, e.pos.y + v.height * 0.4 * e.scale, e.pos.z), Math.min(3, e.scale * (e.boss ? 2 : 1))); }
        sc *= Math.max(0.001, 1 - (e.deadT - gone) * 5);
      }
      // (moved over a slope, it stands on the slope)
      if (!v.water && !v.yOff && ox * ox + oz * oz > 0.0025) { const g0 = this.world.groundAt(e.pos.x, e.pos.z, e.pos.y + 0.5), g1 = this.world.groundAt(e.pos.x + ox, e.pos.z + oz, e.pos.y + 0.9); if (g1 - g0 < 1.2 && g1 - g0 > -6) { oy += g1 - g0; if (dying) dying.floor = g1 - g0; } } // (roomIn has walked the way: however far down it leads, there is no edge in it)
      v.root.position.set(e.pos.x + ox, e.pos.y + v.yOff * e.scale + oy, e.pos.z + oz);
      if (this.discs && !v.water) this.discs.add(v, e.pos.x + ox, e.pos.y, e.pos.z + oz, e.radius, v.spawnT * (e.alive ? 1 : sat(1 - e.deadT * 1.5)) * discFar(d2));
      v.root.quaternion.multiply(this.qy.setFromAxisAngle(UP, yaw));
      // (a person falls on his back behind his own feet: he lies along the slope there, not level above it)
      if (!e.alive && dying?.look.way === 'man' && !v.water) {
        const d = LIES * e.scale, x = e.pos.x + ox, z = e.pos.z + oz, y = v.root.position.y + 0.9, a = this.world.groundAt(x, z, y), b = this.world.groundAt(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, y);
        v.root.quaternion.multiply(this.qy.setFromAxisAngle(SIDE, Math.max(-0.6, Math.min(0.6, Math.atan2(b - a, d))) * sat((e.deadT - 0.25) / 0.3)));
      }
      // broken: out on its feet, it folds over and reels round until it is finished or finds itself (bosses have their own)
      if (v.markT > 0 && !e.boss) { const k = Math.min(1, v.markT * 5) * (v.foe || v.v3 ? 0.4 : 1), m = v.markT * 4.4; // (the V3 bodies stagger in themselves)
        v.root.quaternion.multiply(this.qy.setFromEuler(this.reel.set((0.36 + 0.09 * Math.sin(m * 2)) * k, 0, 0.24 * Math.cos(m) * k))); tall *= 1 - 0.06 * k; }
      v.root.scale.set(sc * wide, sc * tall, sc * wide);
      if (e.boss && this.place) this.place(e, v.root);
      v.shudder?.undo();
      if (v.human) {
        const h = v.human;
        if (s.atk) h.setAttack(s.atk === 'quick' && v.slashAlt ? 'slash2' : HUMAN_ATK[s.atk] ?? 'slash1', s.atkPhase, s.atkU); else h.clearAttack();
        h.params.speed = s.speed; h.params.armed = true; h.params.pitch = e.pitch;
        h.setMove(!e.alive ? 'dead' : s.stagger ? 'stagger' : v.water ? (s.speed > 0.5 ? 'dive' : 'diveIdle') : s.speed > 6.5 ? 'sprint' : s.speed > 0.4 ? 'run' : 'idle');
        h.update(dt);
      } else if (v.foe) {
        const p = v.root.position, a = atkOn ? e.atk! : null;
        v.foe.gone(e.vars.rout ? 0 : e.vars.fade ?? 0); v.foe.update(dt, { x: p.x, y: p.y, z: p.z, yaw, speed: s.speed, scale: sc, atk: a, atkT: e.atkT, hitT: e.hitT, deadT: e.alive ? -1 : e.deadT, stagger: s.stagger, aggro: e.aggro, gaze: hero, far: Math.sqrt(d2) });
      } else v.creature!.update(dt, s);
      v.shudder?.apply(this.raw);
      // health bar
      // an elite is named before the first blow: its bar over its head, its frame at the top
      const named = e.elite && e.ai !== 'hidden' && d2 < 20 * 20;
      if (named && e.alive && !e.boss && (!this.focus || this.focus === e)) { this.focus = e; this.focusT = Math.max(this.focusT, 0.5); }
      if (e.alive && !e.boss && (e.hp < e.maxHp || e.aggro || named) && d2 < 45 * 45) {
        const w = Math.min(2.2, 0.9 + e.radius * 0.6) * (e.elite ? 1.3 : 1);
        const f = e.hp / e.maxHp;
        v.barLag = f >= v.barLag ? f : Math.max(f, v.barLag - dt * (0.12 + (v.barLag - f) * 1.6)); // the lost chunk lingers pale, then drains
        this.bars.add(e.pos.x, e.pos.y + (v.height + 0.45) * e.scale + (v.yOff ? 0.2 : 0), e.pos.z, f, w, e.elite ? 2 : e.rare ? 1 : 0, v.barLag, e.vars.brk ?? 0, e.vars.finished ? 0 : e.vars.broken ?? 0);
      }
      // broken: the mark over it says finish it, and how long there is; on a boss it hangs before its chest, inside the frame
      const br = e.alive && !e.vars.finished ? e.vars.broken ?? 0 : 0;
      v.markT = br > 0 && d2 < 30 * 30 ? v.markT + dt : 0;
      if (v.markT > 0) {
        const pop = v.markT < 0.16 ? 1.7 - 4.4 * v.markT : 1, up = e.boss ? Math.min(v.height * e.scale * 0.7, 2.6) : (v.height + 0.45) * e.scale + (v.yOff ? 0.2 : 0) + 0.62;
        const tx = cam.x - e.pos.x, tz = cam.z - e.pos.z, tl = Math.hypot(tx, tz) || 1, out = e.boss ? e.radius * e.scale * 1.1 : 0;
        this.bars.add(e.pos.x + (tx / tl) * out, e.pos.y + up, e.pos.z + (tz / tl) * out, br, (e.boss ? 0.95 : 0.7) * pop, 3, 0);
      }
      // rare shimmer
      if (e.rare && e.alive && Math.random() < dt * 5) this.vfx.p(PT.star, e.pos.x + (Math.random() - 0.5) * e.radius * 2, e.pos.y + Math.random() * v.height, e.pos.z + (Math.random() - 0.5) * e.radius * 2, 0, 0.6, 0, 0.6, 0xffe07a, 0.16, 0);
    }
    this.bars.end();
    for (const [id, v] of this.enemies) if (!seen.has(id)) { if (!v.away) { this.group.remove(v.root); (v.creature?.rig ?? v.foe ?? v.human!.rig).dispose(); } this.enemies.delete(id); if (this.focus === v.e) this.focus = null; }
    if (this.focus && (!this.focus.alive || (this.focusT -= dt) < 0)) this.focus = null;
  }

  private syncProjectiles(dt: number): void {
    const seen = new Set<number>();
    for (const p of this.combat.projectiles) {
      seen.add(p.id);
      let v = this.projs.get(p.id);
      const c = PROJ_COLORS[p.kind] ?? PROJ_COLORS.bolt;
      if (!v) {
        let g = this.projGeo.get(p.kind);
        if (!g) {
          const b = new Builder(20);
          const k = p.kind;
          if (k === 'wave') { for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.5; b.cone(0.32, 1.2 - Math.abs(i - 3) * 0.22, 4, glowc(i % 2 ? 0x7ffff0 : 0xffffff, 0.8), T(x, -0.3, -Math.abs(i - 3) * 0.2, 0.5, 0, 0)); } }
          else if (k === 'spear' || k === 'spine' || k === 'bolt') b.cone(0.07, 0.9, 4, glowc(c[0], 0.6), T(0, 0, -0.4, Math.PI / 2, 0, 0));
          else if (k === 'bomb' || k === 'cannonball') b.ico(1, 1, 0x2a2a34).octa(0.3, glowc(0xff8a2a, 1.3), T(0, 1.05, 0));
          else b.ico(1, 0, glowc(c[0], 0.9)).octa(0.6, glowc(c[1], 1.2));
          g = b.build(); this.projGeo.set(k, g);
        }
        const mesh = new THREE.Mesh(g, p.kind === 'bomb' || p.kind === 'cannonball' ? (propMat ??= toonMaterial({ rim: 0.6, side: THREE.DoubleSide, screenDoor: true })) : this.projMat);
        this.group.add(mesh);
        v = { p, mesh, t: 0 }; this.projs.set(p.id, v);
      }
      v.t += dt;
      const m = v.mesh, k = p.kind;
      m.position.set(p.pos.x, p.pos.y, p.pos.z);
      const unit = k === 'wave' || k === 'spear' || k === 'spine' || k === 'bolt';
      m.scale.setScalar(unit ? (k === 'wave' ? Math.max(1, p.radius / 1.4) : 1) : Math.max(0.12, p.radius));
      if (unit) { this.v.set(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z); m.lookAt(this.v); } else { m.rotation.x += dt * 9; m.rotation.y += dt * 7; }
      // trail
      if (k === 'wave') { for (let i = 0; i < 2; i++) this.vfx.p(PT.drop, p.pos.x + (Math.random() - 0.5) * p.radius * 2, p.pos.y + Math.random() * 0.8, p.pos.z + (Math.random() - 0.5) * p.radius * 2, 0, 2 + Math.random() * 2, 0, 0.4, 0xffffff, 0.1, 0.02, 9, 0, false); }
      else if (Math.random() < dt * 40) this.vfx.p(k === 'bomb' || k === 'cannonball' || k === 'ink' || k === 'dust' ? PT.puff : PT.glow, p.pos.x, p.pos.y, p.pos.z, 0, 0.2, 0, 0.3, k === 'bomb' || k === 'cannonball' ? 0x8a8088 : c[0], Math.max(0.12, p.radius * 0.9), 0.02, 0, 0, !(k === 'bomb' || k === 'cannonball' || k === 'ink' || k === 'dust'));
    }
    for (const [id, v] of this.projs) if (!seen.has(id)) { this.group.remove(v.mesh); this.projs.delete(id); }
  }

  private syncHazards(dt: number): void {
    this.hazT += dt;
    if (this.hazT < 0.06) return;
    this.hazT = 0;
    for (const h of this.combat.hazards) {
      const n = Math.max(1, Math.round(h.r * 0.8));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * h.r, x = h.pos.x + Math.cos(a) * r, z = h.pos.z + Math.sin(a) * r;
        if (h.kind === 'burn') this.vfx.fire(x, h.pos.y + 0.1, z, 1.2);
        else if (h.kind === 'acid') this.vfx.p(PT.bubble, x, h.pos.y + 0.1, z, 0, 0.8, 0, 0.6, 0x9aff6a, 0.12, 0.02, 0, 0, false);
        else if (h.kind === 'ink') this.vfx.p(PT.puff, x, h.pos.y + (Math.random() - 0.5) * h.r, z, 0, 0.2, 0, 0.9, 0x2a1a4a, 0.6, 0.1, 0, 0, false);
        else this.vfx.p(PT.drop, x, h.pos.y + 0.1, z, (Math.random() - 0.5) * 2, 7 + Math.random() * 4, (Math.random() - 0.5) * 2, 0.7, 0xdffaff, 0.16, 0.03, 12, 0, false);
      }
      // rim so the edge reads
      for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283; this.vfx.p(PT.diamond, h.pos.x + Math.cos(a) * h.r, h.pos.y + 0.12, h.pos.z + Math.sin(a) * h.r, 0, 0.5, 0, 0.35, h.kind === 'burn' ? 0xff7a2a : h.kind === 'acid' ? 0x9aff6a : 0xbfe8ff, 0.1, 0); }
    }
    for (const r of this.combat.shockwaves) {
      const n = Math.min(40, Math.round(r.r * 2.2) + 8);
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; const x = r.pos.x + Math.cos(a) * r.r, z = r.pos.z + Math.sin(a) * r.r; this.vfx.p(PT.streak, x, r.pos.y + 0.15, z, Math.cos(a) * 3, 2.5 + Math.random() * 2, Math.sin(a) * 3, 0.22, i % 2 ? 0xffb27a : 0xffffff, 0.14, 0.03, 10); }
    }
  }

  /** how tall one of the folk stands, hat and all (m): the talk shot keeps it in the frame */
  headOf(id: string): number | null {
    const v = this.npcs.get(id);
    if (v?.f) return v.f.height;
    return v ? new THREE.Box3().setFromObject(v.h.root).max.y - v.h.root.position.y : null;
  }

  /** somebody with a V3 body gets it as soon as its files are here */
  private becomeFolk(v: NpcView): void {
    const who = bodyOf(v.n.look, v.n.id), kit = folkKit(who); if (!kit) { wantFolk(who); return; }
    const f = v.f = new Folk(kit, 1 + v.n.pos.x * 0.37 + v.n.pos.z * 0.11); f.groundAt = this.groundAt; f.floorAt = (x, z, y) => this.world.groundAt(x, z, y); f.mood = MOOD[who] ?? 'neutral';
    addScreenDoor(f.char.material); v.h.root.removeFromParent(); this.group.add(f.root);
  }
  /** the face of whoever is speaking within 8 m of somebody, when it is one of the folk and not they themselves */
  private speakerNear(n: NpcState, p: THREE.Vector3): THREE.Vector3 | null {
    const s = this.speaking; if (!s || !s.id || s.id === n.id) return null;
    const o = this.npcs.get(s.id); if (!o?.f || !o.n.visible || o.n.pos.distanceTo(p) > 8) return null;
    return this.v.copy(o.n.pos).setY(o.n.pos.y + o.f.height * 0.86);
  }
  private syncFolk(dt: number, v: NpcView, hero: THREE.Vector3, hd: number, far: number, life: { anim?: string; speed?: number }): void {
    const f = v.f!, n = v.n, p = n.pos, own = this.quests.dialog?.npcId === n.id, said = this.speaking?.id === n.id;
    const at = this.eyes?.(n.id) ?? this.speakerNear(n, p);
    if (at) this.look.copy(at); else { this.look.copy(hero); this.look.y += 1.5; }
    f.update(dt, { x: p.x, y: p.y, z: p.z, yaw: v.yaw, speed: life.speed ?? 0, move: own || said ? 'talk' : life.anim ?? 'idle', gaze: at || (hd < 7 && Math.abs(hero.y - p.y) < 3) ? this.look : null, mouth: said ? this.speaking!.shape ?? 'rest' : null, talking: own, face: said ? this.speaking!.face ?? null : null, far });
    const hull = f.char.hull?.parent; if (hull) hull.visible = !f.char.material.userData.screenDoor || doorCutAt(this.v.set(p.x, p.y + 1.1, p.z), this.eye) < 0.5;
  }

  private syncNpcs(dt: number, hero: THREE.Vector3, cam: THREE.Vector3): void {
    this.eye.copy(cam);
    for (const n of this.quests.npcs) {
      let v = this.npcs.get(n.id);
      if (!v) {
        // (made as they come in sight: all of them at once held the first frame for a second)
        if (!n.visible || (n.pos.x - cam.x) ** 2 + (n.pos.y - cam.y) ** 2 + (n.pos.z - cam.z) ** 2 > 150 * 150) continue;
        const d = HUMAN_LOOKS[n.look] ?? HUMAN_LOOKS.villager_a;
        const h = new Humanoid(d.look);
        markFigure(h.root);
        if (d.weapon) { const w = weaponModel(d.weapon).mesh; if (d.weapon === 'staff') h.handR.add(w); else { h.back.add(w); w.position.set(0.1, 0.4, -0.05); w.rotation.set(-Math.PI / 2 - 0.25, 0, 0.5); } }
        if (d.tint) h.rig.setTint(d.tint[0], d.tint[1]);
        // folk between the lens and the hero dissolve like props (screenDoor.ts); foes stay whole
        addScreenDoor(h.rig.material);
        h.root.scale.setScalar(d.scale ?? 1);
        h.params.time = Math.random() * 10;
        const marker = markerMesh('talk');
        this.group.add(h.root, marker);
        v = { n, h, f: null, marker, yaw: n.yaw, baseScale: d.scale ?? 1, markerKind: 'talk', motion: new BodyMotion(h), turn: 0 };
        this.npcs.set(n.id, v);
      }
      const p = n.pos, d2 = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      const vis = n.visible && d2 < 130 * 130;
      if (vis && !v.f) this.becomeFolk(v);
      const due = !v.f && folkDue(bodyOf(n.look, n.id)); v.h.root.visible = vis && !v.f && !due; if (v.f) v.f.root.visible = vis && this.unseen !== n.id; v.marker.visible = vis && !this.quiet && n.marker !== null && d2 < 70 * 70 && d2 + 4.8 - 4.4 * (cam.y - p.y) > MARK_NEAR * MARK_NEAR && !this.quests.dialog;
      if (!vis) continue;
      // turn to the hero when close
      // the folk's rounds (src/game/life/rounds.ts) may set a pose and a walking speed
      const life = n as NpcState & { anim?: Parameters<Humanoid['setMove']>[0]; speed?: number };
      const hd = Math.hypot(hero.x - p.x, hero.z - p.z);
      // (somebody sitting stays on their seat and turns only the head, until they are spoken to)
      const seated = life.anim === 'sit' && this.quests.dialog?.npcId !== n.id && this.speaking?.id !== n.id;
      const want = hd < 7 && Math.abs(hero.y - p.y) < 3 && !life.speed && !seated ? Math.atan2(hero.x - p.x, hero.z - p.z) : n.yaw;
      const dy = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw)) * Math.min(1, dt * 5);
      v.yaw += dy;
      v.turn += ((dt > 0 ? dy / dt : 0) * 0.12 - v.turn) * Math.min(1, dt * 8);
      if (v.f) this.syncFolk(dt, v, hero, hd, Math.sqrt(d2), life);
      else { v.h.root.position.set(p.x, p.y, p.z); v.h.root.rotation.y = v.yaw; }
      if (!due) this.discs?.add(v, p.x, p.y, p.z, 0.34 * v.baseScale, discFar(d2));
      if (!v.f) {
        v.h.params.speed = life.speed ?? 0;
        v.h.setMove(this.quests.dialog?.npcId === n.id ? 'talk' : life.anim ?? 'idle', 0.25);
        v.h.mouth = !this.speaking ? null : this.speaking.id === n.id ? this.speaking.shape ?? 'rest' : this.quests.dialog?.npcId === n.id ? 'rest' : null;
        v.h.update(dt);
        // weight over one leg and back, a lean into the turn (motion.ts)
        v.motion.apply(dt, { move: v.h.move, speed: life.speed ?? 0, vy: 0, turn: Math.max(-1, Math.min(1, v.turn)) });
        // the ink hull is not cut: it goes while most of the body is
        const hull = v.h.rig.hull?.parent;
        if (hull) hull.visible = !v.h.rig.material.userData.screenDoor || doorCutAt(this.v.set(p.x, p.y + 1.1 * v.baseScale, p.z), cam) < 0.5;
      }
      if (n.marker && n.marker !== v.markerKind) { const nm = markerMesh(n.marker); nm.visible = v.marker.visible; /* (a new one stood over the supper) */ this.group.remove(v.marker); this.group.add(nm); v.marker = nm; v.markerKind = n.marker; }
      v.marker.position.set(p.x, p.y + (v.f ? v.f.height + 0.32 : 2.25 * v.baseScale) + Math.sin(this.time * 2.4 + p.x) * 0.08, p.z);
      faceMark(v.marker, this.eye, this.time + p.x, n.marker === 'main' || n.marker === 'main_turnin' ? 1.2 : 0.95);
    }
  }

  private syncItems(dt: number, cam: THREE.Vector3): void {
    for (const it of this.quests.interactables) {
      let v = this.items.get(it.id);
      const d2 = (it.pos.x - cam.x) ** 2 + (it.pos.y - cam.y) ** 2 + (it.pos.z - cam.z) ** 2;
      const want = it.visible && d2 < 110 * 110;
      if (!v) {
        if (!want) continue;
        const pr = this.staticIds.has(it.id) ? { obj: new THREE.Group(), glint: false, fire: it.kind === 'campfire', bob: false } : interactProp(it);
        pr.obj.position.set(it.pos.x, it.pos.y, it.pos.z);
        pr.obj.rotation.y = (it.pos.x * 12.9898 + it.pos.z * 78.233) % 6.283;
        if (it.kind === 'lamp') {
          // the flame of a lit lamp: hidden until the lamp is used
          const f = new THREE.Mesh(flameGeo(), (propMat ??= toonMaterial({ rim: 0.6, side: THREE.DoubleSide, screenDoor: true }))); f.name = 'flame'; f.visible = false; f.position.y = 2.1; pr.obj.add(f);
        }
        this.group.add(pr.obj);
        v = { it, obj: pr.obj, t: Math.random() * 6, spark: 0, glint: pr.glint, fire: pr.fire, baseY: it.pos.y, bob: pr.bob };
        this.items.set(it.id, v);
      }
      v.obj.visible = want && !(it.used && (it.kind === 'pickup' || it.kind === 'questItem' || it.kind === 'bottle' || it.kind === 'shell' || it.kind === 'net'));
      if (!v.obj.visible) continue;
      v.t += dt;
      v.obj.position.set(it.pos.x, it.pos.y + (v.bob ? 0.25 + Math.sin(v.t * 2.2) * 0.12 : 0), it.pos.z);
      if (v.bob) v.obj.rotation.y += dt * 1.2;
      if (it.kind === 'lamp') {
        const f = v.obj.getObjectByName('flame');
        if (f) { f.visible = it.used; if (it.used) { f.rotation.y += dt * 1.5; f.scale.setScalar(1 + Math.sin(v.t * 9) * 0.07); if (d2 < 70 * 70 && Math.random() < dt * 10) this.vfx.fire(it.pos.x, it.pos.y + 2.9, it.pos.z, 0.9); } }
      }
      if (d2 < 45 * 45) {
        v.spark -= dt;
        if (v.fire && Math.random() < dt * 14) this.vfx.fire(it.pos.x, it.pos.y + 0.25, it.pos.z, 0.55);
        if (v.glint && it.enabled && !it.used && v.spark < 0) {
          v.spark = 0.25 + Math.random() * 0.35;
          const r = Math.min(1.2, it.radius * 0.5);
          this.vfx.p(PT.star, it.pos.x + (Math.random() - 0.5) * r * 2, it.pos.y + 0.3 + Math.random() * 1.4, it.pos.z + (Math.random() - 0.5) * r * 2, 0, 0.5, 0, 0.7, it.kind === 'lamp' || it.kind === 'net' ? 0x7ffff0 : 0xffe07a, 0.16, 0);
        }
      }
    }
  }

  /** World position above an enemy (for damage numbers). */
  enemyTop(id: number, out: THREE.Vector3): THREE.Vector3 | null {
    const v = this.enemies.get(id);
    if (!v) return null;
    return out.set(v.e.pos.x, v.e.pos.y + (v.height + 0.3) * v.e.scale, v.e.pos.z);
  }

  /** §6.4: grass lies down round the hero and round the foes near him, so nothing that bites hides in it (U.uTread) */
  private tread(hero: THREE.Vector3): void {
    const t = U.uTread.value;
    t[0].set(hero.x, hero.z, 1.5, hero.y);
    let n = 1;
    for (const v of this.enemies.values()) {
      if (n >= t.length) break;
      const e = v.e;
      if (!e.alive || e.pos.distanceToSquared(hero) > 26 * 26) continue;
      t[n++].set(e.pos.x, e.pos.z, e.radius + 1.3, e.pos.y);
    }
    for (; n < t.length; n++) t[n].set(1e6, 1e6, 0.001, 0);
  }

  private raw = 0; private readonly qy = new THREE.Quaternion(); private readonly reel = new THREE.Euler();
  /** `held`: the freeze of a blow is on, and every foe holds its pose */
  update(dt: number, hero: THREE.Vector3, cam: THREE.Vector3, held = false): void {
    this.time += dt; this.raw = dt; this.dropped.update(held ? 0 : dt);
    if (LOOK_NEW) this.tread(hero);
    if (this.discs) {
      this.discs.begin();
      if (!this.world.inWater(hero.x, hero.y + 0.6, hero.z)) this.discs.add(this.discs, hero.x, hero.y, hero.z, 0.34, discFar(hero.distanceToSquared(cam)));
    }
    this.syncEnemies(held ? 0 : dt, cam, hero);
    if (this.beaten) { if (this.beaten.deck.stay()) this.beaten.update(held ? 0 : dt, hero, cam, this.speaking?.id === 'scuttle' ? this.speaking.shape : null, this.speaking?.id === 'scuttle'); else { this.beaten.dispose(); this.beaten = null; } }
    this.syncProjectiles(dt);
    this.syncHazards(dt);
    this.syncNpcs(dt, hero, cam);
    this.syncItems(dt, cam);
    this.discs?.end();
  }
}
void (0 as unknown as World);
