// First-person ranged fire: drawing and holstering, aim help, the three guns, and the gun in the hands.
// Owned by the `aim` lane. Actions (melee, skills) calls it and never looks inside:
//   tick(dt, raw)      timers, first thing each frame
//   setAim(on)         draw / holster; true when it changed (Actions then drops the swing in hand)
//   modes(can)         the draw, barrel buttons and the camera's stance
//   frame(raw, can)    while aiming: facing, aim help, the trigger
//   view(raw)          the view model and the rope, last thing each frame
//   onHit(kind, killed) the hit marker
// The camera's half of first person is cameraFp.ts.

import * as THREE from 'three';
import type { DamageKind, EnemyState } from '../sim/api';
import { RANGED_WEAPONS, type RangedId } from '../data/items';
import { weaponModel, type WeaponModel } from '../render/models/weapons';
import { Builder, T } from '../render/geo';
import { toonMaterial } from '../render/toon';
import { PT } from '../render/vfx';
import type { Game } from './game';

const V = () => new THREE.Vector3();

export class Aim {
  // ---- state the HUD reads (through Actions)
  aimMode = false;
  clip = 2; reloadT = 0; barrel: 'air' | 'water' = 'air';
  rangedCd = 0;
  /** seconds since the last confirmed hit / kill with a ranged shot (hit marker) */
  hitMarkT = 9; killMarkT = 9;
  /** crosshair is over an enemy */
  onTarget = false;
  /** look-speed multiplier the game applies (aim friction on touch) */
  lookScale = 1;

  private dir = V(); private tmp = V(); private tmp2 = V(); private end = V();
  private wasUnder = false;
  // first-person view model
  private vm = new THREE.Group();
  private vmWeapon: WeaponModel | null = null; private vmKey = '';
  private vmKick = 0; private vmSwayX = 0; private vmSwayY = 0; private vmBob = 0;
  private muzzle = V();
  // harpoon rope
  private rope: THREE.Mesh; private ropeT = 0; private ropeTo = V(); private ropeEnemy: EnemyState | null = null;
  private lastYaw = 0; private lastPitch = 0;

  constructor(private g: Game) {
    const cam = g.gfx.camera;
    if (!cam.parent) g.gfx.scene.add(cam);
    cam.add(this.vm);
    this.vm.visible = false;
    const arm = new Builder(77).box(0.085, 0.085, 0.36, 0xfff4e4, T(0, -0.02, -0.26), { jitter: 0.04 }).box(0.09, 0.1, 0.1, 0xf2b98a, T(0, -0.01, -0.05), { jitter: 0.04 }).box(0.095, 0.03, 0.37, 0xe8483a, T(0, 0.03, -0.26));
    const armMesh = new THREE.Mesh(arm.build(), toonMaterial({ rim: 0.5, noWater: true }));
    armMesh.name = 'arm';
    this.vm.add(armMesh);
    const rg = new THREE.CylinderGeometry(0.018, 0.018, 1, 5); rg.rotateX(Math.PI / 2); rg.translate(0, 0, 0.5);
    this.rope = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xcbb994 }));
    this.rope.visible = false; this.rope.frustumCulled = false;
    g.gfx.scene.add(this.rope);
  }

  // ---- timers and stance --------------------------------------------------------------
  tick(dt: number, raw: number): void {
    this.rangedCd = Math.max(0, this.rangedCd - dt);
    this.hitMarkT += raw; this.killMarkT += raw;
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { this.clip = 2; this.g.bus.emit('sfx', { name: 'equip', vol: 0.5, pitch: 1.3 }); } }
  }

  /** Draw or holster. True when that changed anything. */
  setAim(on: boolean): boolean {
    const g = this.g;
    if (on && !g.progress.ranged) { g.bus.emit('toast', { text: 'No ranged weapon yet', kind: 'info' }); return false; }
    if (on === this.aimMode) return false;
    this.aimMode = on;
    g.bus.emit('sfx', { name: on ? 'equip' : 'holster' });
    if (!on) g.player.lockYaw = false;
    return true;
  }

  /** The barrel button, and the stance the camera, the input and the hero's hand take from the aim. */
  modes(can: boolean): void {
    const g = this.g, I = g.input;
    if (can && I.pressed('barrel') && g.progress.ranged === 'flintlock') { this.barrel = this.barrel === 'air' ? 'water' : 'air'; g.bus.emit('sfx', { name: 'equip', pitch: 1.4, vol: 0.6 }); }
    g.cam.wantFp = this.aimMode && g.player.alive;
    I.aiming = this.aimMode;
    g.heroHand = this.aimMode ? 'ranged' : 'melee';
  }

  /** The next ranged weapon owned. */
  cycle(): void {
    const P = this.g.progress, own = P.ownedWeapons('ranged') as RangedId[];
    if (own.length < 2) return;
    const order = RANGED_WEAPONS.filter((w) => own.includes(w));
    P.equip('ranged', order[(order.indexOf(P.ranged as RangedId) + 1) % order.length]);
    this.clip = 2; this.reloadT = 0;
  }

  onHit(kind: DamageKind, killed: boolean): void {
    if (kind === 'shot' || kind === 'bolt') { this.hitMarkT = 0; if (killed) this.killMarkT = 0; }
  }

  /** Holstered: nothing under the crosshair, the look at full speed. */
  idle(): void { this.g.player.aiming = false; this.lookScale = 1; this.onTarget = false; }

  // ---- aiming ---------------------------------------------------------------------------
  frame(raw: number, can: boolean): void {
    const g = this.g, I = g.input, pl = g.player, cam = g.cam;
    pl.lockYaw = true; pl.yaw = cam.yaw; pl.aiming = true;
    // the flintlock picks the right barrel when you change medium
    const under = g.world.inWater(cam.eyePos.x, cam.eyePos.y, cam.eyePos.z);
    if (g.progress.ranged === 'flintlock' && under !== this.wasUnder) { this.barrel = under ? 'water' : 'air'; this.wasUnder = under; }
    const tg = g.combat.bestTarget(cam.eyePos, cam.forward, 60, 0.9985);
    this.onTarget = !!tg;
    // aim friction + a soft pull on touch: the thumb only has to get close
    const touch = I.device === 'touch' || I.device === 'pad';
    const near = touch ? g.combat.bestTarget(cam.eyePos, cam.forward, 50, 0.985) : null;
    this.lookScale = near ? (tg ? 0.5 : 0.75) : 1;
    if (near && I.lookIdle < 0.4 || (near && Math.hypot(I.move.x, I.move.y) > 0.2)) {
      const n = near!;
      const dx = n.pos.x - cam.eyePos.x, dy = n.pos.y + n.height * 0.55 * n.scale - cam.eyePos.y, dz = n.pos.z - cam.eyePos.z;
      const wy = Math.atan2(dx, dz), wp = Math.atan2(dy, Math.hypot(dx, dz));
      let ey = wy - cam.yaw; ey = Math.atan2(Math.sin(ey), Math.cos(ey));
      const k = Math.min(1, raw * 2.2);
      cam.yaw += ey * k; cam.pitch += (wp - cam.pitch) * k;
    }
    if (can && (I.pressed('fire') || I.pressed('attack') || ((I.held('fire') || I.held('attack')) && g.progress.ranged === 'flintlock' && this.clip > 0 && this.rangedCd <= 0))) this.fire();
  }

  private aimDir(range: number, out: THREE.Vector3): EnemyState | null {
    const g = this.g, eye = g.cam.eyePos;
    out.copy(g.cam.forward);
    const assist = g.input.device === 'touch' ? 0.997 : g.input.device === 'pad' ? 0.9975 : 0.9996;
    const tg = g.combat.bestTarget(eye, out, range, assist);
    if (tg) { out.set(tg.pos.x - eye.x, tg.pos.y + tg.height * 0.55 * tg.scale - eye.y, tg.pos.z - eye.z).normalize(); }
    return tg;
  }

  private fire(): void {
    const g = this.g, w = g.progress.ranged as RangedId | null, pl = g.player;
    if (!w || this.rangedCd > 0) return;
    if (g.cam.fp < 0.6) return; // still raising the gun
    const eye = g.cam.eyePos, dir = this.dir, mz = this.muzzle;
    const under = g.world.inWater(eye.x, eye.y, eye.z);
    if (w === 'harpoon') {
      this.aimDir(46, dir);
      this.rangedCd = 0.95;
      const r = g.combat.shoot({ origin: eye, dir, range: 46, weapon: 'harpoon', power: 1.35, kind: 'pierce', knock: 2 });
      this.end.copy(r.end as THREE.Vector3);
      g.bus.emit('sfx', { name: 'harpoon_fire' });
      g.vfx.muzzle(mz, dir, 0xdff4ff, 0.6);
      g.cam.recoil(0.035); this.vmKick = 1;
      const first = r.hits[0];
      this.ropeT = 0.5; this.ropeTo.copy(this.end); this.ropeEnemy = null;
      if (first) {
        g.bus.emit('sfx', { name: 'harpoon_hit', pos: first.pos });
        if (first.killed) { /* nothing to reel */ }
        else if (g.combat.reel(first.enemy.id)) { this.ropeEnemy = first.enemy; this.ropeT = 0.9; g.bus.emit('sfx', { name: 'harpoon_reel' }); }
        else { pl.grappleTo(this.tmp.set(first.pos.x, first.pos.y, first.pos.z), 30); this.ropeEnemy = first.enemy; this.ropeT = 2; g.bus.emit('sfx', { name: 'harpoon_reel' }); }
      } else if (r.hitWorld && eye.distanceTo(this.end) > 4) {
        // the Gull is moving: haul to where her mast will be
        if (g.setPieces.onGull(this.end)) pl.grappleTo(g.setPieces.gullGrapplePoint(pl.pos, 30, this.tmp), 30); else pl.grappleTo(this.end, 30);
        this.ropeT = 2.5;
        g.bus.emit('sfx', { name: 'harpoon_reel' });
        g.vfx.spark(this.end, 0xfff0c0, 6, 5);
      }
      return;
    }
    if (w === 'flintlock') {
      if (this.clip <= 0) { g.bus.emit('sfx', { name: 'gun_dry' }); return; }
      this.clip--; this.rangedCd = 0.24;
      if (this.clip === 0) this.reloadT = 1.05;
      const water = this.barrel === 'water';
      this.aimDir(water ? 48 : 70, dir);
      if (water) {
        g.combat.fire({ kind: 'waterbolt', origin: this.tmp.copy(eye).addScaledVector(dir, 0.6), dir, speed: under ? 44 : 36, radius: 0.32, range: 50, weapon: 'flintlock', power: under ? 1.9 : 1.35, damageKind: 'bolt', pierce: true });
        g.bus.emit('sfx', { name: 'bolt_fire' });
        g.vfx.muzzle(mz, dir, 0x7fe8ff, 0.8);
        if (under) g.vfx.bubbles(mz.x, mz.y, mz.z, 8, 0.3);
      } else if (under) {
        // powder barrel fizzles under water
        g.bus.emit('sfx', { name: 'gun_dry' });
        g.vfx.bubbles(mz.x, mz.y, mz.z, 14, 0.4);
        g.combat.shoot({ origin: eye, dir, range: 5, weapon: 'flintlock', power: 0.5, kind: 'shot' });
      } else {
        const r = g.combat.shoot({ origin: eye, dir, range: 70, weapon: 'flintlock', power: 1.55, kind: 'shot', knock: 3 });
        this.tracer(mz, r.end as THREE.Vector3, 0xffe8a0);
        if (r.hitWorld) g.vfx.spark(r.end, 0xffe8a0, 5, 5);
        g.bus.emit('sfx', { name: 'gun_fire' });
        g.vfx.muzzle(mz, dir, 0xffd88a, 1);
      }
      g.cam.recoil(0.05, (Math.random() - 0.5) * 0.02); g.cam.kick(-2.2); g.cam.shake(0.14); this.vmKick = 1;
      return;
    }
    // blunderbuss: a fistful of shells
    this.rangedCd = 1.25;
    this.aimDir(14, dir);
    const right = this.tmp.set(dir.z, 0, -dir.x).normalize(), up = this.tmp2.crossVectors(dir, right).normalize();
    const d2 = V();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + Math.random(), r0 = i === 0 ? 0 : 0.05 + Math.random() * 0.1;
      d2.copy(dir).addScaledVector(right, Math.cos(a) * r0).addScaledVector(up, Math.sin(a) * r0).normalize();
      const r = g.combat.shoot({ origin: eye, dir: d2, range: under ? 7 : 15, weapon: 'blunderbuss', power: 0.52, kind: 'shot', knock: 6 });
      this.tracer(mz, r.end as THREE.Vector3, 0xffc878);
      if (r.hitWorld) g.vfx.spark(r.end, 0xffc878, 3, 4);
    }
    g.bus.emit('sfx', { name: 'blunderbuss_fire' });
    g.vfx.muzzle(mz, dir, 0xffb85a, 2.2);
    g.cam.recoil(0.13, (Math.random() - 0.5) * 0.05); g.cam.kick(-5); g.cam.shake(0.45); this.vmKick = 1.8;
    pl.push(-dir.x * 5, pl.grounded ? 0 : -dir.y * 4, -dir.z * 5);
  }

  private tracer(a: THREE.Vector3, b: THREE.Vector3, color: number): void {
    const v = this.g.vfx, d = a.distanceTo(b), n = Math.min(14, Math.max(3, Math.round(d / 3)));
    const dx = (b.x - a.x) / d, dy = (b.y - a.y) / d, dz = (b.z - a.z) / d;
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; v.p(PT.streak, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, dx * 30, dy * 30, dz * 30, 0.07 + k * 0.05, color, 0.09, 0.02); }
  }

  // ---- first-person view model ------------------------------------------------------
  /** the gun in the hands and the harpoon's rope: once a frame, last */
  view(raw: number): void {
    const g = this.g, cam = g.cam, w = g.progress.ranged;
    const show = cam.fp > 0.35 && !!w && this.aimMode;
    this.vm.visible = show;
    // rope
    if (this.ropeT > 0) {
      this.ropeT -= raw;
      const pl = g.player;
      if (this.ropeEnemy) { const e = this.ropeEnemy; if (!e.alive) this.ropeT = 0; this.ropeTo.set(e.pos.x, e.pos.y + e.height * 0.5 * e.scale, e.pos.z); }
      const from = show ? this.muzzle : this.tmp.set(pl.pos.x, pl.pos.y + 1.2, pl.pos.z);
      const d = from.distanceTo(this.ropeTo);
      if (pl.mode !== 'grapple' && !this.ropeEnemy && this.ropeT < 2) this.ropeT = Math.min(this.ropeT, 0.25);
      if (d < 1.2 || this.ropeT <= 0) { this.rope.visible = false; this.ropeT = 0; }
      else { this.rope.visible = true; this.rope.position.copy(from); this.rope.lookAt(this.ropeTo); this.rope.scale.set(1, 1, d); }
    } else this.rope.visible = false;
    if (!show || !w) return;
    if (w !== this.vmKey) {
      this.vmWeapon?.mesh.removeFromParent();
      this.vmWeapon = weaponModel(w); this.vmKey = w;
      this.vm.add(this.vmWeapon.mesh);
      this.vmWeapon.mesh.rotation.set(0, Math.PI, 0);
    }
    const c = cam.camera, aspect = c.aspect;
    // on a portrait phone the right thumb's buttons own the bottom-right corner, so the gun rides higher and nearer the middle;
    // the wide portrait lens also needs it further out or the stock balloons
    const port = aspect < 0.8;
    const half = Math.tan((c.fov * Math.PI) / 360), z = port ? -1.08 : -0.78;
    const x = Math.min(0.3, half * aspect * -z * (port ? 0.4 : 0.52)), y = -half * -z * (port ? 0.26 : aspect < 1 ? 0.42 : 0.6);
    // sway lags behind the look, bob follows the feet
    const dyaw = Math.atan2(Math.sin(cam.yaw - this.lastYaw), Math.cos(cam.yaw - this.lastYaw)), dp = cam.pitch - this.lastPitch;
    this.lastYaw = cam.yaw; this.lastPitch = cam.pitch;
    this.vmSwayX += (Math.max(-0.08, Math.min(0.08, dyaw * 0.9)) - this.vmSwayX) * Math.min(1, raw * 9);
    this.vmSwayY += (Math.max(-0.06, Math.min(0.06, dp * 0.9)) - this.vmSwayY) * Math.min(1, raw * 9);
    const sp = g.player.anim.speed;
    this.vmBob += raw * (2 + sp * 1.5);
    const bob = Math.min(1, sp / 6) * 0.012;
    this.vmKick = Math.max(0, this.vmKick - raw * 7);
    const k = this.vmKick * this.vmKick, raise = 1 - Math.min(1, (cam.fp - 0.35) / 0.65);
    const rl = this.reloadT > 0 ? Math.sin(Math.min(1, this.reloadT / 1.05) * Math.PI) : 0;
    this.vm.position.set(x + this.vmSwayX + Math.cos(this.vmBob) * bob, y - this.vmSwayY - raise * 0.5 + Math.abs(Math.sin(this.vmBob)) * bob - rl * 0.16, z + k * 0.09);
    this.vm.rotation.set(k * 0.22 - this.vmSwayY * 1.5 - rl * 0.7, -0.05 + this.vmSwayX * 1.6, -this.vmSwayX * 1.2 + rl * 0.3);
    this.vm.updateWorldMatrix(true, true);
    this.muzzle.copy(this.vmWeapon!.tip);
    this.vmWeapon!.mesh.localToWorld(this.muzzle);
  }
}
