// Bespoke boss visuals on top of the shared rigs: Old Hunger's tentacles, wall-face and eye,
// Bosun Rustjaw's bell, the Pearl Warden's pearl, the Admiral's rage. Reads the vars/parts the
// boss scripts publish (see src/sim/combat/bosses.ts).

import * as THREE from 'three';
import type { Bus, CombatApi, EnemyState } from '../sim/api';
import { Builder, T, mixc } from './geo';
import { glowc } from './models/flora';
import { U, toonMaterial } from './toon';
import { PT, type Vfx } from './vfx';
import { BossMoves } from './fx/bossMoves';
import { foeWorn, foesAhead } from './foes';
import { HungerArms } from './foes/hunger';
import { FOES_V3 } from './foes/load';

import { CEIL } from '../world/layout';

const FLOOR = -212;
const RIM: [number, number][] = [[-30, -30], [30, -30], [40, 10], [-40, 10]];
const SEG = 14;
const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t: number) => { t = sat(t); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Tent { up: number; slam: number; yaw: number; sweep: number; grow: number; dead: number; hurt: number; lastHp: number; tip: THREE.Vector3 }

/**
 * Where Old Hunger's face stands in the wall of water, as a bearing from the Throne (rad, 0 south): it rises just
 * clear of the chair's back as his entrance sees it, then swims round to a gap between two pillars with an arm on
 * either side. (Straight behind the chair, its spikes hid the last boss of the game until you walked off.)
 */
export const HUNGER_AT = { rise: 2.86, stay: 1.75, r: 46, high: 15, secs: 1.3 } as const;

export class BossFx {
  private group = new THREE.Group();
  private mat = toonMaterial({ rim: 0.9 });
  // Old Hunger
  private tents: THREE.InstancedMesh;
  private sacs: THREE.Mesh[] = [];
  private tent: Tent[] = RIM.map(([x, z]) => ({ up: 0, slam: 0, yaw: Math.atan2(-x, -z), sweep: 0, grow: 0, dead: 0, hurt: 0, lastHp: -1, tip: new THREE.Vector3() }));
  /** V3's arms, once their file is here */
  private arms: HungerArms | null = null; private landed = false;
  private eye: THREE.Group;
  private lid: THREE.Mesh;
  private hungerId = -1;
  /** his entrance is over: he goes round to where he stays (game/combat/moments.ts turns the lens to him) */
  hungerRound = false;
  private round = 0; private inWall = false; private wall = new THREE.Vector3();
  // others
  private bell: THREE.Mesh;
  private bellK = 0;
  private lampK = 0; private lampOn = false;
  private pearl: THREE.Mesh;
  private t = 0;
  /** tells and effects of the moves that have no model of their own (pulls, lobs, grapeshot, muster, nova, rout) */
  private moves: BossMoves;
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private s = new THREE.Vector3();
  private readonly Y = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene, private combat: CombatApi, private vfx: Vfx, bus: Bus) {
    scene.add(this.group);
    this.moves = new BossMoves(scene, combat, vfx, bus);
    // one unit segment: a faceted trunk slice, pale underside with glowing suckers on +Z
    const sg = new Builder(71);
    sg.cyl(0.9, 1, 1, 7, (p) => (p.z > 0.45 ? mixc(0x6a8ad0, 0x9fc0f0, sat(p.y)) : mixc(0x1a2452, 0x2c3c7a, sat(p.x * 0.5 + 0.5))), T(), { jitter: 0.035 });
    sg.ico(0.2, 0, glowc(0x5ff0ff, 1.2), T(0.22, 0.3, 0.9)).ico(0.2, 0, glowc(0x5ff0ff, 1.2), T(-0.22, 0.72, 0.88));
    sg.cone(0.2, 0.5, 4, 0x10183a, T(0, 0.5, -0.92, -1.2, 0, 0));
    this.tents = new THREE.InstancedMesh(sg.build(), this.mat, SEG * 4);
    this.tents.frustumCulled = false; this.tents.castShadow = true; this.tents.visible = false;
    this.group.add(this.tents);
    const sacGeo = new Builder(72).ico(1, 1, glowc(0xff7ad8, 1.1), T(), { jitter: 0.06 }).ico(0.62, 1, glowc(0xffffff, 1.6), T(0, 0, 0.5)).build();
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(sacGeo, this.mat); m.visible = false; this.group.add(m); this.sacs.push(m); }

    // the eye that opens when the beast is stranded
    this.eye = new THREE.Group();
    this.eye.add(new THREE.Mesh(new Builder(73).ico(1.5, 1, glowc(0xffd24a, 1.5), T(0, 0, 0, 0, 0, 0, 1, 1, 0.7), { jitter: 0.02 }).ico(0.5, 1, 0x0a0a18, T(0, 0, 0.82, 0, 0, 0, 0.5, 1.9, 0.5)).build(), this.mat));
    this.lid = new THREE.Mesh(new Builder(74).ico(1.62, 1, 0x1a2452, T(0, 0, 0, 0, 0, 0, 1, 1, 0.74), { jitter: 0.03 }).build(), this.mat);
    this.eye.add(this.lid);
    this.eye.visible = false;
    this.group.add(this.eye);

    // Rustjaw hides under the Marigold's bell while the tide is in
    const bb = new Builder(75);
    bb.lathe([[3.3, 0], [3.1, 0.25], [2.7, 0.9], [2.35, 2.2], [1.9, 3.2], [1.1, 3.9], [0.4, 4.15], [0.001, 4.2]], 10, (p) => mixc(0x3f8a78, 0xc89a3a, sat(p.y / 4.2 + Math.sin(p.x * 3 + p.z * 5) * 0.25)), T(), { jitter: 0.05 });
    bb.lathe([[3.42, 0], [3.42, 0.3], [3.2, 0.34]], 10, 0xd9a03a, T());
    bb.cyl(0.3, 0.3, 0.6, 6, 0x8a6a34, T(0, 4.1, 0)).lathe([[0.5, 4.6], [0.62, 4.75], [0.5, 4.9]], 6, 0x8a6a34, T());
    for (let i = 0; i < 16; i++) { const a = i * 2.39, y = 0.3 + ((i * 7) % 10) * 0.3, r = 3.15 - y * 0.42; bb.cone(0.2, 0.26, 5, 0xd8d0e4, T(Math.cos(a) * r, y, Math.sin(a) * r, Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3), { jitter: 0.04 }); }
    this.bell = new THREE.Mesh(bb.build(), toonMaterial({ rim: 0.8, side: THREE.DoubleSide }));
    this.bell.castShadow = true; this.bell.visible = false;
    this.group.add(this.bell);

    this.pearl = new THREE.Mesh(new Builder(76).ico(1, 1, (p) => glowc(p.y > 0.2 ? 0xfff0fa : p.y > -0.4 ? 0xffc8ec : 0xd8a8ff, 0.22), T(), { jitter: 0.02 }).build(), this.mat);
    this.pearl.visible = false;
    this.group.add(this.pearl);

    bus.on('enemy:telegraph', (t) => {
      if (t.id !== this.hungerId) return;
      // which tentacle is winding up, and where it will come down
      let best = -1, bd = 64;
      for (let i = 0; i < 4; i++) { const d = Math.hypot(t.pos.x - RIM[i][0], t.pos.z - RIM[i][1]); if (d < bd) { bd = d; best = i; } }
      if (best >= 0) this.tent[best].yaw = t.yaw;
    });
    bus.on('boss:phase', (e) => {
      if (e.defId !== 'oldHunger') return;
      for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; this.vfx.p(PT.drop, Math.sin(a) * 44, FLOOR + 1 + Math.random() * 30, Math.cos(a) * 44, -Math.sin(a) * 6, 4, -Math.cos(a) * 6, 1.4, 0xdff8ff, 0.9, 0.2, 9, 0.3, false); }
    });
  }

  /** Where the rig of this enemy should be drawn (bosses that are not where the sim keeps them). */
  place(e: EnemyState, root: THREE.Object3D): void {
    this.moves.place(e, root);
    if (e.defId !== 'oldHunger') return;
    const die = e.alive ? 1 : Math.max(0.001, 1 - Math.max(0, e.deadT - (foeWorn.has('oldHunger') ? 2.3 : 0.75)) * 5);
    if (!this.hungerOpen && e.alive) {
      // asleep: a shadow the size of a ship, circling in the sea above the Throne
      const a = this.t * 0.11;
      root.position.set(Math.sin(a) * 30, CEIL + 13 + Math.sin(this.t * 0.4) * 2, Math.cos(a) * 30);
      root.rotation.set(0, a + Math.PI / 2, 0.12, 'YXZ');
      root.scale.setScalar(2.6);
    } else if (e.phase === 0 && e.alive) {
      // a face the size of a house, pushing through the wall of water behind the throne
      const k = ease(e.vars.sea ?? 0), w = sat((e.vars.wind ?? 0) * 1.5);
      const g = ease(this.round), at = HUNGER_AT.rise + (HUNGER_AT.stay - HUNGER_AT.rise) * g + Math.sin(this.t * 0.31) * 0.05, rr = HUNGER_AT.r + 20 * (1 - k) - w * 3;
      root.position.set(Math.sin(at) * rr, FLOOR + HUNGER_AT.high + Math.sin(this.t * 0.7) * 1.1, Math.cos(at) * rr);
      // (it looks at the middle; under way it turns a little into its course)
      root.rotation.set(0.16 + Math.sin(this.t * 0.5) * 0.04, at - Math.PI + Math.sin(this.t * 0.23) * 0.14 - Math.sin(g * Math.PI) * 0.5, Math.sin(this.t * 0.37) * 0.05, 'YXZ');
      root.scale.setScalar(4.2);
      this.wall.copy(root.position); this.inWall = true;
    } else if (e.phase === 2 || !e.alive) {
      // stranded: the head lies on the arena floor, one eye up
      root.position.set(e.vars.headX ?? e.pos.x, FLOOR + 4.3, e.vars.headZ ?? e.pos.z);
      root.rotation.set(0.06, e.yaw, 0.32, 'YXZ');
      root.scale.setScalar(2.3 * die);
    } else {
      root.scale.setScalar(2.3);
      // the sea falls in: it comes out of the wall from where it was
      const u = this.inWall && e.sp === 'phase' ? ease(e.spT / 1.4) : 1;
      if (u < 1) { root.position.lerpVectors(this.wall, this.v.copy(root.position), u); root.scale.setScalar(lerp(4.2, 2.3, u)); } else this.inWall = false;
    }
  }

  update(dt: number, cam: THREE.Vector3): void {
    this.t += dt;
    this.moves.update(dt);
    foesAhead(cam);
    let hunger: EnemyState | null = null, rust: EnemyState | null = null, warden: EnemyState | null = null;
    for (const e of this.combat.enemies) {
      if (e.defId === 'oldHunger') hunger = e;
      else if (e.defId === 'rustjaw') rust = e;
      else if (e.defId === 'pearlWarden') warden = e;
      else if (e.defId === 'admiralMaw' && e.alive && e.vars.enrage && Math.random() < dt * 22) {
        const a = Math.random() * 6.283;
        this.vfx.p(PT.streak, e.pos.x + Math.cos(a) * 0.9, e.pos.y + Math.random() * 2.6, e.pos.z + Math.sin(a) * 0.9, 0, 3 + Math.random() * 2, 0, 0.5, Math.random() < 0.5 ? 0x7ff0ff : 0xff5a4a, 0.22, 0.02, 0, 0, true);
      }
      if (e.vars.echo && e.alive && Math.random() < dt * 8) this.vfx.p(PT.glow, e.pos.x + (Math.random() - 0.5) * e.radius * 2, e.pos.y + Math.random() * e.height, e.pos.z + (Math.random() - 0.5) * e.radius * 2, 0, 0.8, 0, 0.9, 0x8ff0ff, 0.5, 0, 0, 0, true);
    }
    if (!hunger || hunger.phase !== 0 || !this.hungerOpen) { this.hungerRound = false; this.round = 0; } else if (this.hungerRound) this.round = Math.min(1, this.round + dt / HUNGER_AT.secs);
    this.hunger(dt, hunger);
    // the fight is lit by the beast itself: a cold glare from its lure, warm when the eye opens
    const lit = !!hunger && hunger.alive && this.hungerOpen;
    this.lampK += ((lit ? 1 : 0) - this.lampK) * Math.min(1, dt * 1.5);
    if (this.lampK > 0.01 && hunger) {
      const warm = hunger.phase === 2 ? 1 : 0;
      const wall = hunger.phase === 0; U.uLampPos.value.set(wall ? this.wall.x * 0.74 : hunger.pos.x, FLOOR + (wall ? 26 : 16), wall ? this.wall.z * 0.74 : hunger.pos.z, 120);
      U.uLampColor.value.setRGB(lerp(0.55, 1.5, warm) * this.lampK, lerp(1.05, 1.0, warm) * this.lampK, lerp(1.5, 0.55, warm) * this.lampK);
      this.lampOn = true;
    } else this.lampOn = false;
    this.rustjaw(dt, rust, cam);
    // the pearl: the one soft spot on the Warden
    const pp = warden?.parts[0];
    const bright = !!(warden && warden.alive && pp && pp.alive);
    this.pearl.visible = bright && !foeWorn.has('pearlWarden');
    if (bright && pp) {
      this.pearl.position.copy(pp.pos as THREE.Vector3);
      this.pearl.scale.setScalar(pp.radius * (0.85 + Math.sin(this.t * 5) * 0.08) + sat(1 - warden!.hitT / 0.2) * 0.3);
      this.pearl.rotation.y += dt * 1.4;
      if (Math.random() < dt * 9) this.vfx.p(PT.star, pp.pos.x + (Math.random() - 0.5) * 1.6, pp.pos.y + (Math.random() - 0.5) * 1.6, pp.pos.z + (Math.random() - 0.5) * 1.6, 0, 0.4, 0, 0.6, 0xffd8f4, 0.3, 0, 0, 0, true);
    }
  }

  private rustjaw(dt: number, e: EnemyState | null, cam: THREE.Vector3): void {
    const want = e && e.alive && (e.vars.shell || e.vars.tuck) ? 1 : 0;
    const was = this.bellK;
    this.bellK += (want - this.bellK) * Math.min(1, dt * (want ? 9 : 5));
    this.bell.visible = !!e && this.bellK > 0.02 && !foeWorn.has('rustjaw'); // (his V3 body wears it)
    if (!e || this.bellK <= 0.02) return;
    const up = 1 - this.bellK;
    this.bell.position.set(e.pos.x - Math.sin(e.yaw) * up * 3, e.pos.y + up * up * 5, e.pos.z - Math.cos(e.yaw) * up * 3);
    this.bell.rotation.set(-up * 1.3, e.yaw, Math.sin(this.t * 24) * 0.02 * sat(1 - e.hitT / 0.3), 'YXZ');
    this.bell.scale.setScalar(Math.max(0.05, 1 - up * 0.6) * (e.vars.tuck ? 0.92 : 1));
    if (want && was < 0.9 && this.bellK >= 0.9 && cam.distanceToSquared(this.bell.position) < 3600) { this.vfx.dust(e.pos.x, e.pos.y + 0.2, e.pos.z, 12, 0.6); this.vfx.p(PT.ring, e.pos.x, e.pos.y + 0.2, e.pos.z, 0, 0, 0, 0.45, 0xffe6a0, 2, 7); }
  }

  private hunger(dt: number, e: EnemyState | null): void {
    this.hungerId = e ? e.id : -1;
    const fight = !!e && e.alive && (e.vars.sea ?? 0) > 0 && this.hungerOpen;
    const show = fight && e!.phase === 0;
    let any = false;
    if (FOES_V3 && show && !this.arms) { this.arms = HungerArms.make(RIM); if (this.arms) this.group.add(this.arms.group); }
    if (this.arms) {
      this.arms.update(dt, e, show, (i) => this.tent[i].yaw);
      // the arm lands: spray all down its length
      const a = show ? e!.atk : null, down = !!a && a.id === 'tentacleSlam' && e!.ai === 'attack' && e!.atkT > a.windup + 0.16, k = down ? [0, 1, 2, 3].findIndex((i) => (e!.vars['t' + i] ?? 0) > 0.24) : -1;
      if (down && !this.landed && k >= 0) for (let d = 8; d < 46; d += 5) { const x = RIM[k][0] + Math.sin(this.tent[k].yaw) * d, z = RIM[k][1] + Math.cos(this.tent[k].yaw) * d; this.vfx.dust(x, FLOOR + 0.3, z, 4, 0.9, 0xb8c8e8); this.vfx.p(PT.ring, x, FLOOR + 0.3, z, 0, 0, 0, 0.4, 0xbfe8ff, 1, 5); }
      this.landed = down;
    } else for (let i = 0; i < 4; i++) {
      const tn = this.tent[i], part = e?.parts[i];
      const alive = show && !!part && part.alive;
      tn.grow += ((alive ? 1 : 0) - tn.grow) * Math.min(1, dt * (alive ? 1.6 : 2.2));
      if (tn.grow < 0.01) { this.sacs[i].visible = false; this.hide(i); continue; }
      any = true;
      const r = e ? e.vars['t' + i] ?? 0 : 0;
      const active = alive && r > 0.24;
      const striking = active && (e!.ai === 'attack' || e!.ai === 'recover');
      const sweep = striking && e!.atk?.id === 'tentacleSweep';
      tn.slam += ((striking ? 1 : 0) - tn.slam) * Math.min(1, dt * (striking ? 18 : 2.4));
      tn.up += ((active && !striking ? sat((r - 0.2) / 0.8) : 0) - tn.up) * Math.min(1, dt * 7);
      if (!active) tn.yaw += Math.atan2(Math.sin(Math.atan2(-RIM[i][0], -RIM[i][1]) - tn.yaw), Math.cos(Math.atan2(-RIM[i][0], -RIM[i][1]) - tn.yaw)) * Math.min(1, dt * 1.5);
      const a = e?.atk, u = sweep && a ? sat((e!.atkT - a.windup) / Math.max(0.01, a.active)) : 0.5;
      tn.sweep += ((sweep ? (u - 0.5) * 2.2 : 0) - tn.sweep) * Math.min(1, dt * 14);
      if (part) { if (tn.lastHp >= 0 && part.hp < tn.lastHp) tn.hurt = 1; tn.lastHp = part.hp; }
      tn.hurt = Math.max(0, tn.hurt - dt * 4);
      const hit = this.lay(i, tn, dt);
      if (hit && striking) { this.vfx.dust(tn.tip.x, FLOOR + 0.3, tn.tip.z, 10, 0.9, 0xb8c8e8); this.vfx.p(PT.ring, tn.tip.x, FLOOR + 0.3, tn.tip.z, 0, 0, 0, 0.5, 0xbfe8ff, 2, 10); }
      // the soft sac at the base: this is what you hit
      const sac = this.sacs[i];
      sac.visible = alive && !!part;
      if (part && sac.visible) {
        sac.position.set(part.pos.x - RIM[i][0] * 0.045, part.pos.y, part.pos.z - RIM[i][1] * 0.045);
        sac.scale.setScalar(part.radius * 0.62 * tn.grow * (1 + Math.sin(this.t * 4 + i) * 0.07 + tn.hurt * 0.35));
        sac.lookAt(0, part.pos.y, 0);
      }
    }
    this.tents.visible = any;
    if (any) this.tents.instanceMatrix.needsUpdate = true;

    // the eye
    const eye = e?.parts[4], open = e && e.alive && e.phase === 2 ? e.vars.eye ?? 0 : 0;
    const seen = !!eye && open > 0.01; this.eye.visible = seen && !foeWorn.has('oldHunger');
    if (eye && seen) {
      this.eye.position.copy(eye.pos as THREE.Vector3);
      this.eye.rotation.y = e!.yaw;
      this.eye.scale.setScalar(1.5 + sat(1 - e!.hitT / 0.2) * 0.3);
      this.lid.position.y = ease(open) * 2.4; this.lid.scale.set(1, Math.max(0.05, 1 - ease(open) * 0.9), 1);
      if (Math.random() < dt * 12) this.vfx.p(PT.star, eye.pos.x + (Math.random() - 0.5) * 3, eye.pos.y + (Math.random() - 0.5) * 3, eye.pos.z + (Math.random() - 0.5) * 3, 0, 0.6, 0, 0.6, 0xffe07a, 0.34, 0, 0, 0, true);
    }
    if (!e || !fight) return;
    // whirlpool: the flooded arena spins into its mouth
    const wh = e.vars.whirl ?? 0;
    if (wh > 0.02) for (let k = 0; k < 3; k++) if (Math.random() < dt * 60 * wh) {
      const a = Math.random() * 6.283, r = 6 + Math.random() * 18, y = e.pos.y + (Math.random() - 0.3) * 10;
      this.vfx.p(PT.bubble, e.pos.x + Math.cos(a) * r, y, e.pos.z + Math.sin(a) * r, -Math.sin(a) * 9 - Math.cos(a) * 5, 0.5, Math.cos(a) * 9 - Math.sin(a) * 5, 0.9, 0xdffaff, 0.4, 0.1, 0, 0.2, false);
    }
    if (e.vars.charge && Math.random() < dt * 50) this.vfx.p(PT.bubble, e.pos.x + (Math.random() - 0.5) * 8, e.pos.y + Math.random() * 7, e.pos.z + (Math.random() - 0.5) * 8, -e.vel.x * 0.2, 1, -e.vel.z * 0.2, 1.1, 0xffffff, 0.55, 0.1, 0, 0.3, false);
  }

  /** set true while the Throne column is open or flooded */
  hungerOpen = false;

  private hide(i: number): void {
    this.m4.makeScale(0, 0, 0);
    for (let k = 0; k < SEG; k++) this.tents.setMatrixAt(i * SEG + k, this.m4);
  }

  /** Lay one tentacle's segments along its pose. Returns true on the frame the slam lands. */
  private lay(i: number, tn: Tent, dt: number): boolean {
    const g = tn.grow, up = tn.up, sl = ease(tn.slam);
    const len = (lerp(lerp(17, 36, up), 47, sl)) * g, seg = len / SEG;
    const yaw = tn.yaw + tn.sweep * (0.25 + sl * 0.75);
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
    const a = this.a.set(RIM[i][0] - fx * 2, FLOOR - 1.5, RIM[i][1] - fz * 2), b = this.b;
    const before = tn.tip.y;
    for (let k = 0; k < SEG; k++) {
      const t = k / (SEG - 1);
      // lean from vertical, in the plane of the strike: idle curls over, raised arcs back, slammed lies flat
      const idle = 0.12 + t * t * 2.3 + Math.sin(this.t * 1.3 + k * 0.45 + i * 1.7) * 0.11;
      const high = -0.5 + t * 0.75 + Math.sin(this.t * 7 + k) * 0.03;
      const flat = 0.55 + t * 1.45;
      const th = lerp(lerp(idle, high, up), Math.min(flat, 1.62), sl);
      const side = Math.sin(this.t * 0.9 + k * 0.6 + i) * 0.1 * (1 - sl);
      const sy = Math.cos(th), sh = Math.sin(th);
      b.set(a.x + (fx * sh + rx * side) * seg, a.y + sy * seg, a.z + (fz * sh + rz * side) * seg);
      const rad = lerp(2.5, 0.35, Math.pow(t, 0.8)) * g;
      if (b.y < FLOOR + rad * 0.55) b.y = FLOOR + rad * 0.55;
      this.v.subVectors(b, a);
      const l = this.v.length() || 1;
      this.q.setFromUnitVectors(this.Y, this.v.multiplyScalar(1 / l));
      // keep the suckers (+Z) facing the strike direction
      this.s.set(rad, l * 1.06, rad);
      this.m4.compose(a, this.q, this.s);
      this.tents.setMatrixAt(i * SEG + k, this.m4);
      a.copy(b);
    }
    tn.tip.copy(a);
    void dt;
    return sl > 0.6 && before > FLOOR + 3 && a.y <= FLOOR + 3;
  }
}
