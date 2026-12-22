// The sailors' bodies: the nearest few get a rig (src/render/models/humanoid.ts), their boats a
// little dinghy in their own colours, and everyone else at sea a sail on the horizon.
// Capped for the phone budget: at most RIGS rigs and BOATS dinghies near the hero, one draw for
// every far sail, and one staged foe per fighting rig.

import * as THREE from 'three';
import { Builder, T, mixc } from '../../render/geo';
import { Humanoid, type HumanLook } from '../../render/models/humanoid';
import { makeCreature, type Creature, type CreatureInput } from '../../render/models/creatures';
import { weaponModel } from '../../render/models/weapons';
import { Folk } from '../../render/chars/folk';
import { Foe } from '../../render/chars/foe';
import { FOES, FOLK, folkDue, folkKit, wantFolk } from '../../render/chars/load';
import { toonMaterial } from '../../render/toon';
import type { Vfx } from '../../render/vfx';
import { PT } from '../../render/vfx';
import { ROSTER } from '../../data/roster';
import type { GameWorld } from '../../world/world';
import type { SailorState, Sailors } from './sailors';

export const RIGS = 4;
export const BOATS = 2;
const RIG_R = 95;
const BOAT_R = 170;
const FAR_R = 460;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ST: [number, number, number, number][] = [[-1.8, 0.6, -0.2, 0.5], [-0.7, 0.86, -0.4, 0.45], [0.5, 0.8, -0.38, 0.47], [1.4, 0.46, -0.26, 0.55], [2.0, 0.03, 0.22, 0.78]];

/** A dinghy: hull, mast and a sail in the sailor's colours (one mesh, one draw). */
function dinghyGeo(sail: number, stripe: number, far = false): THREE.BufferGeometry {
  const b = new Builder(611);
  const HULL = far ? 0x6a5a50 : 0x8a5c3c, HULL2 = far ? 0x5a4a44 : 0x6e4630, TRIM = far ? 0xd8d0c0 : 0xf2e4c8;
  const sec = ([z, hb, keel, gy]: [number, number, number, number]) => [V(hb, gy, z), V(hb * 0.96, 0.12, z), V(0, keel, z), V(-hb * 0.96, 0.12, z), V(-hb, gy, z)];
  for (let i = 0; i < ST.length - 1; i++) {
    const a = sec(ST[i]), c = sec(ST[i + 1]);
    for (let k = 0; k < 4; k++) b.quad(a[k], c[k], c[k + 1], a[k + 1], k === 0 || k === 3 ? TRIM : mixc(HULL, HULL2, (i % 2) * 0.6), true);
    if (!far) b.quad(V(ST[i][1] * 0.9, 0.38, ST[i][0]), V(ST[i + 1][1] * 0.9, 0.38, ST[i + 1][0]), V(-ST[i + 1][1] * 0.9, 0.38, ST[i + 1][0]), V(-ST[i][1] * 0.9, 0.38, ST[i][0]), 0xc99a64, true);
  }
  const t = sec(ST[0]);
  b.quad(t[0], t[1], t[3], t[4], TRIM, true).quad(t[1], t[2], t[2], t[3], HULL2, true);
  b.cyl(0.05, 0.07, 3.9, 5, 0x9a6a44, T(0, 0.3, 0.45));
  // the sail: a bellied triangle with a stripe, on a boom
  const top = V(0, 4.1, 0.45), tack = V(0, 0.95, 0.45), clew = V(0, 0.95, -1.75);
  const N = 4;
  const P = (u: number, v: number) => { const a = tack.clone().lerp(top, v), c = clew.clone().lerp(top, v); const p = a.lerp(c, u); p.x += Math.sin(u * Math.PI) * Math.sin(Math.min(1, v + 0.1) * Math.PI) * 0.35; return p; };
  for (let j = 0; j < N; j++) for (let i = 0; i < 2; i++) b.quad(P(i / 2, j / N), P((i + 1) / 2, j / N), P((i + 1) / 2, (j + 1) / N), P(i / 2, (j + 1) / N), j === 1 ? stripe : sail, true);
  b.cyl(0.035, 0.04, 2.3, 4, 0x9a6a44, T(0, 0.92, -0.65, Math.PI / 2, 0, 0));
  if (!far) b.box(0.32, 0.26, 0.32, 0xc9955f, T(0.3, 0.52, 0.9, 0, 0.4, 0)).cyl(0.16, 0.16, 0.34, 6, 0xa8703c, T(-0.35, 0.55, -0.3));
  return b.build();
}

/** a fishing rod held out from the hand */
function rodGeo(): THREE.BufferGeometry {
  // the butt behind the hand, the tip two metres out and up, the line straight down from it to a red float
  return new Builder(612).cyl(0.018, 0.03, 2.4, 5, 0x8a6a44, T(0, -0.07, -0.24, Math.PI / 2 - 0.3, 0, 0)).cyl(0.026, 0.026, 0.26, 6, 0x5a3a2a, T(0, -0.05, -0.16, Math.PI / 2 - 0.3, 0, 0)).cyl(0.004, 0.004, 1.9, 3, 0xf0f0f0, T(0, -1.24, 2.05)).ico(0.05, 0, 0xe8483a, T(0, -1.26, 2.05)).build();
}

const FOE_LOOK = new Map<string, { arch: string; look: string }>();
for (const r of ROSTER) FOE_LOOK.set(r.name, { arch: r.archetype, look: r.look });

interface Body { s: SailorState; h: Humanoid; /** their V3 body, once its files are in; `h` is then out of the scene */ f: Folk | null; weapon: THREE.Object3D; inHand: boolean; rod: THREE.Mesh; foe: Creature | null; /** a staged foe who is a person, in their V3 body (`foe` is then not drawn) */ man: Foe | null; foeName: string; foeIn: CreatureInput; lastSwing: number; swingT: number; lastBlows: number; hurtT: number }
interface BoatBody { s: SailorState; mesh: THREE.Mesh }

/** the n-th sailor's looks: the same whoever is met first, so that the body can be built ahead (render/ready.ts) */
export const sailorLook = (s: SailorState, n: number): HumanLook => ({ ...s.def.look, seed: 60 + n });

export class SailorView {
  readonly group = new THREE.Group();
  private bodies = new Map<string, Body>();
  private boats = new Map<string, BoatBody>();
  private far: THREE.InstancedMesh;
  private mat = toonMaterial({ rim: 0.5, side: THREE.DoubleSide });
  private rodG = rodGeo();
  private t = 0;
  private q = new THREE.Quaternion(); private e = new THREE.Euler(); private m = new THREE.Matrix4(); private v = new THREE.Vector3(); private sc = new THREE.Vector3(1, 1, 1); private c = new THREE.Color();
  private seat = new THREE.Vector3(); private eye = new THREE.Vector3(); private km = new THREE.Matrix4();
  /** rigs drawn this frame (for the budget check) */
  drawnRigs = 0; drawnBoats = 0; drawnFar = 0;

  constructor(private sim: Sailors, private world: GameWorld, private vfx: Vfx) {
    this.far = new THREE.InstancedMesh(dinghyGeo(0xffffff, 0xffffff, true), toonMaterial({ rim: 0.4, side: THREE.DoubleSide }), sim.list.length);
    this.far.frustumCulled = false; this.far.count = 0; this.far.castShadow = false;
    this.group.add(this.far);
  }

  private body(s: SailorState): Body {
    let b = this.bodies.get(s.def.id);
    if (b) return b;
    const h = new Humanoid(sailorLook(s, this.sim.list.indexOf(s)));
    h.root.scale.setScalar(s.def.scale);
    h.params.time = Math.random() * 10;
    const weapon = weaponModel(s.def.weapon).mesh;
    const rod = new THREE.Mesh(this.rodG, this.mat); rod.visible = false; h.handR.add(rod);
    const fi: CreatureInput = { speed: 0, atk: null, atkPhase: 0, atkU: 0, dead: -1, hurt: 0, aggro: true, pitch: 0, turn: 0, special: false, stagger: false, time: 0 };
    b = { s, h, f: null, weapon, inHand: true, rod, foe: null, man: null, foeName: '', foeIn: fi, lastSwing: s.swings, swingT: 9, lastBlows: 0, hurtT: 0 };
    this.stow(b, false);
    this.group.add(h.root);
    this.bodies.set(s.def.id, b);
    return b;
  }

  /** the weapon in the hand (fighting) or on the back */
  private stow(b: Body, hand: boolean): void {
    if (b.inHand === hand) return;
    b.inHand = hand;
    const w = b.weapon;
    w.removeFromParent(); w.position.set(0, 0, 0); w.rotation.set(0, 0, 0);
    if (hand) (b.f ? b.f.char.sock.handR : b.h.handR).add(w);
    else if (b.f) { b.f.char.sock.back.add(w); w.position.set(0.12, 0.30, 0.09); w.rotation.set(-Math.PI / 2 - 0.12, 0, 0.5); }
    else { b.h.back.add(w); w.position.set(0.1, 0.4, -0.05); w.rotation.set(-Math.PI / 2 - 0.25, 0, 0.5); }
  }

  /** the V3 body steps in as soon as its files are here (render/chars/); the weapon and the rod change hands */
  private swap(b: Body): void {
    const id = b.s.def.id; if (b.f || !FOLK.has(id)) return; wantFolk(id); const kit = folkKit(id); if (!kit) return;
    const f = b.f = new Folk(kit, 1 + this.bodies.size * 0.83); f.mood = 'smile';
    f.groundAt = (x, z, y) => this.world.groundAt(x, z, y);
    b.h.root.removeFromParent(); this.group.add(f.root); f.char.sock.handR.add(b.rod); const hand = b.inHand; b.inHand = !hand; this.stow(b, hand);
  }

  private boatMesh(s: SailorState): BoatBody {
    let bb = this.boats.get(s.def.id);
    if (bb) return bb;
    const mesh = new THREE.Mesh(dinghyGeo(s.def.sail, s.def.stripe), this.mat);
    mesh.castShadow = true;
    this.group.add(mesh);
    bb = { s, mesh };
    this.boats.set(s.def.id, bb);
    return bb;
  }

  /** where a boat floats: on the sea, or sat on the sand when the tide has gone out under it */
  private boatY(x: number, z: number): number {
    return Math.max(this.world.sea.surfaceAt(x, z), this.world.terrain.upperAt(x, z) + 0.35);
  }
  private boatPose(s: SailorState, out: THREE.Matrix4): void {
    const b = s.boat, y = this.boatY(b.x, b.z), k = s.def.id.length;
    const roll = Math.sin(this.t * 1.3 + k) * (b.moored ? 0.04 : 0.07) + (b.moored ? 0 : 0.05), pitch = Math.sin(this.t * 0.9 + k * 2) * 0.04;
    this.e.set(pitch, b.yaw, roll, 'YXZ'); this.q.setFromEuler(this.e);
    out.compose(this.v.set(b.x, y + Math.sin(this.t * 1.7 + k) * 0.05, b.z), this.q, this.sc);
  }

  update(dt: number, hero: THREE.Vector3): void {
    this.t += dt;
    const list = this.sim.list;
    const d = (x: number, z: number) => Math.hypot(x - hero.x, z - hero.z);
    // ---- the nearest RIGS sailors get a body (in their boats when sailing)
    const near = list.filter((s) => d(s.x, s.z) < RIG_R).sort((a, b) => d(a.x, a.z) - d(b.x, b.z)).slice(0, RIGS);
    const nearBoats = list.filter((s) => d(s.boat.x, s.boat.z) < BOAT_R).sort((a, b) => d(a.boat.x, a.boat.z) - d(b.boat.x, b.boat.z)).slice(0, BOATS);
    // a sailor under sail is drawn in their boat, so their boat comes first
    for (const s of near) if (s.mode === 'sail' && !nearBoats.includes(s)) { if (nearBoats.length >= BOATS) nearBoats.pop(); nearBoats.unshift(s); }
    for (const [id, b] of this.bodies) if (!near.includes(b.s)) { b.h.root.visible = false; if (b.f) b.f.root.visible = false; if (b.foe) b.foe.root.visible = false; if (b.man) b.man.root.visible = false; void id; }
    for (const [, bb] of this.boats) if (!nearBoats.includes(bb.s)) bb.mesh.visible = false;
    this.drawnRigs = near.length; this.drawnBoats = nearBoats.length;
    // ---- dinghies
    for (const s of nearBoats) {
      const bb = this.boatMesh(s);
      bb.mesh.visible = true;
      this.boatPose(s, bb.mesh.matrix);
      bb.mesh.matrixAutoUpdate = false;
      bb.mesh.matrixWorldNeedsUpdate = true;
      // a little spray off the bow under way
      if (s.mode === 'sail' && Math.random() < dt * 8) {
        const fx = Math.sin(s.boat.yaw), fz = Math.cos(s.boat.yaw), y = this.boatY(s.boat.x, s.boat.z);
        this.vfx.p(PT.drop, s.boat.x + fx * 1.9, y + 0.1, s.boat.z + fz * 1.9, fz * (Math.random() - 0.5) * 3, 1.4 + Math.random(), -fx * (Math.random() - 0.5) * 3, 0.5, 0xffffff, 0.12, 0.03, 12, 0.5, false);
      }
    }
    // ---- the far sails: everyone at sea not drawn near, one draw
    let n = 0;
    for (const s of list) {
      if (nearBoats.includes(s)) continue;
      const dd = d(s.boat.x, s.boat.z);
      if (dd > FAR_R) continue;
      this.boatPose(s, this.m);
      // far sails grow a little with distance so they still read on the horizon
      const k = 1 + Math.max(0, dd - 150) / 260;
      this.m.multiply(this.km.makeScale(k, k, k));
      this.far.setMatrixAt(n, this.m);
      this.far.setColorAt(n, this.c.set(s.def.sail));
      n++;
    }
    this.far.count = n; this.drawnFar = n;
    this.far.instanceMatrix.needsUpdate = true;
    if (this.far.instanceColor) this.far.instanceColor.needsUpdate = true;
    // ---- rigs
    for (const s of near) this.pose(this.body(s), dt, hero);
  }

  private pose(b: Body, dt: number, hero: THREE.Vector3): void {
    this.swap(b); const s = b.s, h = b.h, W = this.world;
    h.root.visible = !folkDue(s.def.id);
    let move: Parameters<Humanoid['setMove']>[0] = 'idle';
    if (s.mode === 'sail') {
      // at the tiller, astern
      this.boatPose(s, this.m);
      this.seat.set(0, 0.42, -1.15).applyMatrix4(this.m);
      h.root.position.copy(this.seat);
      h.root.rotation.set(0, s.boat.yaw, 0);
      move = 'sail';
    } else {
      const gy = W.groundAt(s.x, s.z, Math.max(W.terrain.upperAt(s.x, s.z), 1.9) + 1);
      const y = Number.isFinite(gy) ? Math.max(gy, W.sea.surfaceAt(s.x, s.z) - 0.4) : W.sea.surfaceAt(s.x, s.z);
      h.root.position.set(s.x, y, s.z);
      h.root.rotation.set(0, s.yaw, 0);
      h.params.speed = s.speed;
      if (s.speed > 0.1) move = 'run';
      else if (s.doing === 'fire' || s.doing === 'rest') move = 'sit';
      else if (s.doing === 'shop') move = 'talk';
      else if (s.doing === 'fish') move = 'idle';
    }
    if (s.held) move = 'hurt';
    if (s.wave > 0 || s.cheer > 0) move = 'cheer';
    const fighting = s.mode === 'do' && (s.doing === 'fight' || s.doing === 'happening') && !!s.foe;
    this.stow(b, fighting);
    b.rod.visible = s.mode === 'do' && s.doing === 'fish' && !(s.wave > 0);
    h.setMove(move, 0.25);
    // swings: one strike per count the sim made
    if (s.swings !== b.lastSwing) { b.lastSwing = s.swings; b.swingT = 0; }
    b.swingT += dt;
    if (fighting && b.swingT < 0.6) { const u = b.swingT / 0.6; h.setAttack(s.swings % 2 ? 'slash1' : 'slash2', u < 0.35 ? 0 : u < 0.55 ? 1 : 2, u < 0.35 ? u / 0.35 : u < 0.55 ? (u - 0.35) / 0.2 : (u - 0.55) / 0.45); }
    else h.clearAttack();
    const v3 = b.f;
    if (v3) { // (the V3 clips' own words: chars' tools/blender/chars/clips_sailors.py; at the tiller they sit with their feet in the bilge)
      const p = h.root.position, d = p.distanceTo(hero), blow = fighting && b.swingT < 0.6 ? (s.swings % 2 ? 'slash1' : 'slash2') : null; v3.root.visible = true;
      if (blow && v3.scene !== blow) v3.play(blow, 0.06); else if (!blow && v3.scene) v3.release();
      const m = move === 'idle' && fighting ? 'ready' : move === 'idle' && s.mode === 'do' && s.doing === 'fish' ? 'fish' : move === 'run' && s.speed < 2.2 ? 'walk' : move;
      v3.update(dt, { x: p.x, y: p.y - (move === 'sail' ? 0.42 : 0), z: p.z, yaw: h.root.rotation.y, speed: move === 'run' ? s.speed : 0, move: m, gaze: d < 8 && !fighting && s.mode !== 'sail' ? this.eye.copy(hero).setY(hero.y + 1.5) : null, mouth: null, far: d });
      if (move === 'sail') { v3.root.rotation.copy(this.e); } else v3.root.rotation.set(0, h.root.rotation.y, 0);
    } else h.update(dt);
    // ---- the staged foe
    const f = s.foe;
    if (fighting && f && f.name) {
      if (!b.foe || b.foeName !== f.name) {
        if (b.foe) this.group.remove(b.foe.root);
        b.man?.dispose(); b.man = null;
        const fl = FOE_LOOK.get(f.name) ?? { arch: 'crab', look: 'sand' };
        // (makeCreature makes no people: a man's place is held by an empty group until his V3 body is in)
        b.foe = makeCreature(fl.arch, fl.look, false) ?? (FOES.has(fl.look) ? { root: new THREE.Group(), update: () => {} } as unknown as Creature : null); b.foeName = f.name;
        if (b.foe) { b.foe.root.scale.setScalar(0.85); this.group.add(b.foe.root); }
      }
      if (b.foe) {
        const fr = b.foe.root, fi = b.foeIn;
        fr.visible = true;
        const gy = W.groundAt(f.x, f.z, Math.max(W.terrain.upperAt(f.x, f.z), 1.9) + 1);
        fr.position.set(f.x, Number.isFinite(gy) ? gy : W.sea.surfaceAt(f.x, f.z), f.z);
        fr.rotation.y = Math.atan2(s.x - f.x, s.z - f.z);
        if (b.swingT < 0.25 && f.dead < 0) b.hurtT = 1;
        b.hurtT = Math.max(0, b.hurtT - dt * 3);
        if (f.blows !== b.lastBlows) { b.lastBlows = f.blows; fi.atk = 'quick'; fi.atkU = 0; }
        if (fi.atk) { fi.atkU += dt / 0.4; fi.atkPhase = fi.atkU < 0.5 ? 0 : fi.atkU < 0.75 ? 1 : 2; if (fi.atkU >= 1) fi.atk = null; }
        fi.dead = f.dead; fi.hurt = b.hurtT; fi.time = this.t;
        const look = FOE_LOOK.get(f.name)?.look ?? '', kit = b.man || !FOES.has(look) ? null : (wantFolk(look), folkKit(look));
        if (kit) { b.man = new Foe(kit, look, 1 + s.x); b.man.groundAt = (x, z, y) => W.groundAt(x, z, y); this.group.add(b.man.root); }
        if (b.man) {
          const p = fr.position, m = b.man; m.root.position.copy(p); m.root.rotation.y = fr.rotation.y; m.root.visible = f.dead <= 1.6; fr.visible = false;
          m.update(dt, { x: p.x, y: p.y, z: p.z, yaw: fr.rotation.y, speed: 0, scale: 1, atk: fi.atk ? { id: 'slash', anim: 'quick', windup: 0.2, active: 0.1, recover: 0.1 } : null, atkT: fi.atkU * 0.4, hitT: b.hurtT > 0 ? (1 - b.hurtT) / 3 : 9, deadT: f.dead, stagger: false, aggro: true, gaze: null, far: p.distanceTo(hero) });
        } else b.foe.update(dt, fi);
        if (f.dead > 1.6) fr.visible = false;
      }
    } else { if (b.foe) b.foe.root.visible = false; if (b.man) b.man.root.visible = false; }
  }
}
