// First-person ranged fire: drawing and holstering, aim help, the three guns, and the gun in the hands.
// Owned by the `aim` lane. Actions (melee, skills) calls it and never looks inside:
//   tick(dt, raw)      timers, first thing each frame
//   setAim(on)         draw / holster; true when it changed (Actions then drops the swing in hand)
//   modes(can)         the draw, barrel buttons and the camera's stance
//   frame(raw, can)    while aiming: facing, aim help, the trigger
//   view(raw)          the view model and the rope, last thing each frame
//   onHit(kind, killed) the hit marker
// The camera's half of first person is cameraFp.ts; the numbers and settings are aimFeel.ts (`prefs` holds the
// live ones), aim help aimAssist.ts, the gun's weight aimMotion.ts.

import * as THREE from 'three';
import type { DamageKind, EnemyState } from '../sim/api';
import { RANGED_WEAPONS, type RangedId } from '../data/items';
import { fpGun, type FpGun } from '../render/models/fpGuns';
import { PT } from '../render/vfx';
import type { Game } from './game';
import { AimPrefs, GUN_FEEL, zoomScale } from './aimFeel';
import { AimAssist } from './aimAssist';
import { AimMotion } from './aimMotion';
import { Gunplay, canFinish } from './combat/gunplay';
import { BLUNDER, FLINT, REEL } from '../data/gunplay';

/** a shot pressed while the gun comes up waits for it; one pressed this soon (s) before the next can go waits too */
export const SHOT_QUEUE = 0.25;
/** a mouse or pad draw held this long (s) holsters when it is let go; a shorter press leaves the gun up */
export const HOLD_TO_AIM = 0.28;
/** with a mouse a shot still bends this far (deg) onto a foe: the crosshair is a point, a crab's leg is thin */
const MOUSE_BEND = 0.6;

const V = () => new THREE.Vector3();
function storage(): Storage | null { try { return globalThis.localStorage ?? null; } catch { return null; } }

export class Aim {
  // ---- state the HUD reads (through Actions)
  aimMode = false;
  barrel: 'air' | 'water' = 'air';
  /** the guns' rhythms and finishers: combat/gunplay.ts (`combat` lane) */
  readonly gun = new Gunplay();
  get clip(): number { return this.gun.clip; }
  get reloadT(): number { return this.gun.reloadT; }
  rangedCd = 0;
  /** seconds since the last confirmed hit / kill with a ranged shot (hit marker) */
  hitMarkT = 9; killMarkT = 9;
  /** crosshair is over an enemy */
  onTarget = false;
  /** look-speed multiplier the game applies (aim friction on touch) */
  lookScale = 1;

  private dir = V(); private tmp = V(); private tmp2 = V(); private end = V();
  private wasUnder = false;
  /** the player's settings and the feel in use */
  readonly prefs = new AimPrefs(storage(), typeof location === 'undefined' ? '' : location.search);
  readonly assist = new AimAssist();
  readonly motion = new AimMotion();
  private readonly still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** shots pressed and not yet fired, and how long they still wait once the gun is up */
  private pend = 0; private pendT = 0;
  /** seconds since the draw, while its button is still down */
  private drawT = -1;
  private readonly spin = { yaw: 0, pitch: 0 };
  // first-person view model
  private vm = new THREE.Group();
  private vmGun: FpGun | null = null; private vmKey = '';
  private muzzle = V();
  // harpoon rope
  private rope: THREE.Mesh; private ropeT = 0; private ropeTo = V(); private ropeEnemy: EnemyState | null = null;

  constructor(private g: Game) {
    const cam = g.gfx.camera;
    if (!cam.parent) g.gfx.scene.add(cam);
    cam.add(this.vm);
    this.vm.visible = false;
    const rg = new THREE.CylinderGeometry(0.018, 0.018, 1, 5); rg.rotateX(Math.PI / 2); rg.translate(0, 0, 0.5);
    this.rope = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xcbb994 }));
    this.rope.visible = false; this.rope.frustumCulled = false;
    g.gfx.scene.add(this.rope);
    g.cam.eyes.foeAt = (o, d, far) => g.combat.rayEnemies(o, d, far)?.dist ?? null;
  }

  // ---- timers and stance --------------------------------------------------------------
  tick(dt: number, raw: number): void {
    this.rangedCd = Math.max(0, this.rangedCd - dt);
    this.hitMarkT += raw; this.killMarkT += raw;
    const was = this.gun.inWindow;
    if (this.gun.tick(dt)) this.g.bus.emit('sfx', { name: 'equip', vol: 0.5, pitch: 1.3 });
    // the click that says: now
    else if (!was && this.gun.inWindow) this.g.bus.emit('sfx', { name: 'equip', vol: 0.35, pitch: 1.9 });
  }

  /** Draw or holster. True when that changed anything. */
  setAim(on: boolean): boolean {
    const g = this.g;
    if (on && !g.progress.ranged) { g.bus.emit('toast', { text: 'No ranged weapon yet', kind: 'info' }); return false; }
    if (on === this.aimMode) return false;
    this.aimMode = on;
    this.pend = 0; this.drawT = on ? 0 : -1;
    if (on) this.motion.reset();
    g.bus.emit('sfx', { name: on ? 'equip' : 'holster' });
    if (!on) g.player.lockYaw = false;
    return true;
  }

  /** The barrel button, and the stance the camera, the input and the hero's hand take from the aim. */
  modes(can: boolean): void {
    const g = this.g, I = g.input;
    if (can && I.pressed('barrel') && g.progress.ranged === 'flintlock') { this.barrel = this.barrel === 'air' ? 'water' : 'air'; g.bus.emit('sfx', { name: 'equip', pitch: 1.4, vol: 0.6 }); }
    const F = this.prefs.feel, E = g.cam.eyes, w = g.progress.ranged as RangedId | null;
    I.feel = E.feel = F; I.invert = this.prefs.v.invert;
    E.zoom = w ? GUN_FEEL[w].zoom : 1; E.extraFov = this.prefs.v.fov;
    g.cam.wantFp = this.aimMode && g.player.alive;
    I.aiming = this.aimMode;
    g.heroHand = this.aimMode ? 'ranged' : 'melee';
  }

  /** Hold to aim (mouse, key or pad): true when a draw held a while has just been let go. Touch taps. */
  letGo(raw: number): boolean {
    if (this.drawT < 0) return false;
    this.drawT += raw;
    const I = this.g.input;
    if (I.held('ranged') && !I.released('ranged')) return false;
    const held = this.drawT;
    this.drawT = -1;
    return this.aimMode && held > HOLD_TO_AIM && I.device !== 'touch';
  }

  /** The next ranged weapon owned. */
  cycle(): void {
    const P = this.g.progress, own = P.ownedWeapons('ranged') as RangedId[];
    if (own.length < 2) return;
    const order = RANGED_WEAPONS.filter((w) => own.includes(w));
    P.equip('ranged', order[(order.indexOf(P.ranged as RangedId) + 1) % order.length]);
    this.gun.reset();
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
    this.onTarget = !!g.combat.rayEnemies(cam.eyePos, cam.forward, this.sightRange(), 0.12);
    // turning the phone turns the aim, at its own speed
    const v = this.prefs.v, F = this.prefs.feel;
    I.gyro.take(v.gyro, this.spin);
    if (this.spin.yaw || this.spin.pitch) { cam.look(-this.spin.yaw * v.gyroSpeed, -this.spin.pitch * v.gyroSpeed); I.lookIdle = 0; }
    // aim help for a thumb or a stick (aimAssist.ts)
    const help = I.device === 'mouse' ? 0 : v.assist, A = this.assist;
    A.update({
      dt: raw, eye: cam.eyePos, yaw: cam.yaw, pitch: cam.pitch, foes: g.combat.enemies, sees: this.sees,
      lookYaw: -I.turned.x * this.lookScale + this.spin.yaw, lookPitch: -I.turned.y * this.lookScale + this.spin.pitch,
      busy: Math.hypot(I.move.x, I.move.y) > 0.2 || I.held('fire') || I.held('attack'), strength: help,
    }, F);
    cam.yaw += A.yaw; cam.pitch += A.pitch;
    this.lookScale = A.slow * v.speed * zoomScale(cam.camera.fov, cam.eyes.third);
    this.trigger(raw, can);
  }

  /** The trigger: a press while the gun comes up, or just before it can fire again, waits and is not lost. */
  private trigger(raw: number, can: boolean): void {
    const g = this.g, I = g.input, flint = g.progress.ranged === 'flintlock';
    if (!can) { this.pend = 0; return; }
    if (I.pressed('fire') || I.pressed('attack')) { this.pend = Math.min(2, this.pend + 1); this.pendT = SHOT_QUEUE; }
    if (g.cam.fp < this.prefs.feel.ready) return;
    // a foe on the harpoon's rope: the press waits for it, and stabs as they meet
    if (this.pend > 0 && this.gun.hookId >= 0 && g.progress.ranged === 'harpoon') {
      const foe = g.combat.get(this.gun.hookId) ?? null, now = this.gun.reelPress(foe, g.player.pos);
      if (now === 'wait') { this.pendT = SHOT_QUEUE; return; }
      if (now === 'strike') { this.reelStrike(foe!); this.pend = 0; return; }
    }
    const auto = flint && this.clip > 0 && (I.held('fire') || I.held('attack'));
    if (this.pend > 0 || auto) {
      if (flint && this.clip <= 0) {
        // empty: a press in the window loads at once, one late in the reload waits for it, any other clicks
        if (I.pressed('fire') || I.pressed('attack')) {
          if (this.gun.snap()) { this.snapped(); this.pend = 0; return; }
        }
        if (this.reloadT > SHOT_QUEUE) { g.bus.emit('sfx', { name: 'gun_dry' }); this.pend = 0; }
        else this.pendT = SHOT_QUEUE;
      } else if (this.rangedCd <= 0) { this.fire(); this.pend = Math.max(0, this.pend - 1); this.pendT = SHOT_QUEUE + 0.1; }
    }
    if ((this.pendT -= raw) < 0) this.pend = 0;
  }

  private sightRange(): number { const w = this.g.progress.ranged; return w === 'harpoon' ? 46 : w === 'blunderbuss' ? 15 : this.barrel === 'water' ? 48 : 70; }
  /** nothing solid between the eyes and a point */
  private readonly sees = (x: number, y: number, z: number): boolean => {
    const e = this.g.cam.eyePos, dx = x - e.x, dy = y - e.y, dz = z - e.z, d = Math.hypot(dx, dy, dz);
    return d < 0.6 || !this.g.world.raycast(e.x, e.y, e.z, dx / d, dy / d, dz / d, d - 0.4);
  };

  private aimDir(range: number, out: THREE.Vector3): EnemyState | null {
    const g = this.g, mouse = g.input.device === 'mouse';
    out.copy(g.cam.forward);
    return this.assist.bend({ eye: g.cam.eyePos, foes: g.combat.enemies, sees: this.sees, strength: this.prefs.v.assist }, out, range, mouse ? MOUSE_BEND : this.prefs.feel.bend);
  }
  /** a shot's throw: the view climbs, the gun jumps in the hands */
  private kick(w: RangedId): void {
    const G = GUN_FEEL[w];
    this.g.cam.recoil(G.up, (Math.random() * 2 - 1) * G.side);
    this.motion.shot(G, this.prefs.feel);
  }

  /** the timed reload went home */
  private snapped(): void {
    const g = this.g, m = this.muzzle;
    g.bus.emit('sfx', { name: 'equip', vol: 0.8, pitch: 1.6 }); g.bus.emit('sfx', { name: 'hit_crit', vol: 0.35, pitch: 1.5 });
    g.vfx.p(PT.star, m.x, m.y, m.z, 0, 0, 0, 0.22, 0xffd88a, 0.16, 0.02);
    this.rangedCd = 0.06;
  }
  /** the stab that meets a reeled foe, or the big one the rope hauled the hero to */
  private reelStrike(foe: EnemyState): void {
    const g = this.g, p = g.player.pos, o = this.tmp.set(p.x, p.y + 1, p.z), yaw = Math.atan2(foe.pos.x - p.x, foe.pos.z - p.z);
    const s = this.gun.strike(foe);
    this.rangedCd = REEL.cd; this.ropeT = 0; this.ropeEnemy = null;
    g.bus.emit('sfx', { name: 'thrust' });
    g.combat.melee({ origin: o, yaw, range: REEL.range, arc: REEL.arc, vertical: 3, weapon: 'harpoon', power: s.power, brk: s.brk, finisher: s.finisher, kind: 'pierce', knock: REEL.knock });
    this.gun.big = false;
    this.motion.shot(GUN_FEEL.harpoon, this.prefs.feel); g.cam.shake(s.finisher ? 0.6 : 0.3);
  }
  /** the foe a finisher would go to: broken, and under the shot's own line */
  private open(range: number): EnemyState | null {
    const e = this.g.combat.rayEnemies(this.g.cam.eyePos, this.dir, range)?.enemy ?? null;
    return canFinish(e) ? e : null;
  }

  private fire(): void {
    const g = this.g, w = g.progress.ranged as RangedId | null, pl = g.player;
    if (!w || this.rangedCd > 0) return;
    const eye = g.cam.eyePos, dir = this.dir, mz = this.muzzle;
    const under = g.world.inWater(eye.x, eye.y, eye.z);
    if (w === 'harpoon') {
      this.aimDir(46, dir);
      this.rangedCd = 0.95;
      const r = g.combat.shoot({ origin: eye, dir, range: 46, weapon: 'harpoon', ...this.gun.single('harpoon', this.open(46), 'harpoon', 1.35, 1.35), kind: 'pierce', knock: 2 });
      this.gun.big = false; this.gun.unhook();
      this.end.copy(r.end as THREE.Vector3);
      g.bus.emit('sfx', { name: 'harpoon_fire' });
      g.vfx.muzzle(mz, dir, 0xdff4ff, 0.6);
      this.kick(w);
      const first = r.hits[0];
      this.ropeT = 0.5; this.ropeTo.copy(this.end); this.ropeEnemy = null;
      if (first) {
        g.bus.emit('sfx', { name: 'harpoon_hit', pos: first.pos });
        if (!first.killed) this.gun.hook(first.enemy.id);
        if (first.killed) { /* nothing to reel */ }
        else if (g.combat.reel(first.enemy.id)) { this.ropeEnemy = first.enemy; this.ropeT = 0.9; g.bus.emit('sfx', { name: 'harpoon_reel' }); }
        else { pl.grappleTo(this.tmp.set(first.pos.x, first.pos.y, first.pos.z), 30); this.ropeEnemy = first.enemy; this.ropeT = 2; g.bus.emit('sfx', { name: 'harpoon_reel' }); }
      } else if (r.hitWorld && eye.distanceTo(this.end) > 4) {
        // the Gull is moving: haul to where her mast will be
        if (g.setPieces.onGull(this.end)) pl.grappleTo(g.setPieces.gullGrapplePoint(pl.pos, 30, this.tmp), 30); else pl.grappleTo(this.end, 30, true);
        this.ropeT = 2.5;
        g.bus.emit('sfx', { name: 'harpoon_reel' });
        g.vfx.spark(this.end, 0xfff0c0, 6, 5);
      }
      return;
    }
    if (w === 'flintlock') {
      if (this.clip <= 0) { g.bus.emit('sfx', { name: 'gun_dry' }); return; }
      this.rangedCd = 0.24;
      const water = this.barrel === 'water', far = water ? 48 : 70;
      this.aimDir(far, dir);
      // (powder is wet under water: only the water barrel finishes there)
      const s = this.gun.shot(under && !water ? null : this.open(far));
      if (s.finisher) {
        const r = g.combat.shoot({ origin: eye, dir, range: far, weapon: 'flintlock', power: s.power, finisher: true, kind: water ? 'bolt' : 'shot', knock: 10 });
        this.tracer(mz, r.end as THREE.Vector3, water ? 0x7fe8ff : 0xffe8a0);
        g.bus.emit('sfx', { name: water ? 'bolt_fire' : 'gun_fire', pitch: 0.8 });
        g.vfx.muzzle(mz, dir, water ? 0x7fe8ff : 0xffd88a, 1.6); g.cam.shake(0.4);
      } else if (water) {
        g.combat.fire({ kind: 'waterbolt', origin: this.tmp.copy(eye).addScaledVector(dir, 0.6), dir, speed: under ? 44 : 36, radius: 0.32, range: 50, weapon: 'flintlock', power: (under ? 1.9 : 1.35) * s.power, brk: s.brk, damageKind: 'bolt', pierce: true });
        g.bus.emit('sfx', { name: 'bolt_fire' });
        g.vfx.muzzle(mz, dir, 0x7fe8ff, 0.8);
        if (under) g.vfx.bubbles(mz.x, mz.y, mz.z, 8, 0.3);
      } else if (under) {
        // powder barrel fizzles under water
        g.bus.emit('sfx', { name: 'gun_dry' });
        g.vfx.bubbles(mz.x, mz.y, mz.z, 14, 0.4);
        g.combat.shoot({ origin: eye, dir, range: 5, weapon: 'flintlock', power: 0.5, kind: 'shot' });
      } else {
        const r = g.combat.shoot({ origin: eye, dir, range: 70, weapon: 'flintlock', power: 1.55 * s.power, brk: s.brk, kind: 'shot', knock: 3 });
        this.tracer(mz, r.end as THREE.Vector3, 0xffe8a0);
        if (r.hitWorld) g.vfx.spark(r.end, 0xffe8a0, 5, 5);
        g.bus.emit('sfx', { name: 'gun_fire' });
        g.vfx.muzzle(mz, dir, 0xffd88a, 1);
      }
      this.gun.big = false;
      this.kick(w); g.cam.kick(-1.6); g.cam.shake(0.12);
      return;
    }
    // blunderbuss: a fistful of shells
    this.aimDir(14, dir);
    const caught = new Set<number>(), mid = this.gun.single('blunderbuss', this.open(under ? 7 : 15), 'blunderbuss', 0.52, BLUNDER.brk);
    const right = this.tmp.set(dir.z, 0, -dir.x).normalize(), up = this.tmp2.crossVectors(dir, right).normalize();
    const d2 = V();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + Math.random(), r0 = i === 0 ? 0 : 0.05 + Math.random() * 0.15;
      d2.copy(dir).addScaledVector(right, Math.cos(a) * r0).addScaledVector(up, Math.sin(a) * r0).normalize();
      const r = g.combat.shoot({ origin: eye, dir: d2, range: under ? 7 : 15, weapon: 'blunderbuss', ...(i === 0 ? mid : { power: 0.52, brk: BLUNDER.brk }), kind: 'shot', knock: 6 });
      for (const h of r.hits) caught.add(h.enemy.id);
      this.tracer(mz, r.end as THREE.Vector3, 0xffc878);
      if (r.hitWorld) g.vfx.spark(r.end, 0xffc878, 3, 4);
    }
    this.gun.big = false;
    this.rangedCd = this.gun.loading(caught.size);
    g.bus.emit('sfx', { name: 'blunderbuss_fire' });
    g.vfx.muzzle(mz, dir, 0xffb85a, 2.2);
    this.kick('blunderbuss'); g.cam.kick(-4); g.cam.shake(0.4);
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
      this.vmGun?.group.removeFromParent();
      this.vmGun = fpGun(w as RangedId); this.vmKey = w;
      this.vm.add(this.vmGun.group);
      this.vmGun.group.rotation.set(0, Math.PI, 0);
    }
    const c = cam.camera, aspect = c.aspect;
    // on a portrait phone the right thumb's buttons own the bottom-right corner, so the gun rides higher and nearer the middle;
    // the wide portrait lens also needs it further out or the stock balloons
    const port = aspect < 0.8;
    const half = Math.tan((c.fov * Math.PI) / 360), z = port ? -1.08 : -0.78;
    const x = Math.min(0.3, half * aspect * -z * (port ? 0.4 : 0.52)), y = -half * -z * (port ? (w === 'flintlock' ? 0.27 : 0.33) : aspect < 1 ? 0.42 : 0.6);
    // the gun's weight (aimMotion.ts)
    const M = this.motion, pl = g.player, v = pl.vel;
    M.update(raw, {
      yaw: cam.yaw, pitch: cam.pitch, vx: v.x, vy: pl.grounded ? 0 : v.y, vz: v.z,
      stride: pl.grounded ? Math.min(1, pl.anim.speed / 7) : 0, landing: pl.anim.landImpact, underwater: pl.underwater,
    }, GUN_FEEL[w as RangedId], this.prefs.feel, this.still);
    const raise = 1 - Math.min(1, (cam.fp - 0.35) / 0.65), up = raise * raise;
    const rl = this.reloadT > 0 ? Math.sin(Math.min(1, this.reloadT / FLINT.reload) * Math.PI) : 0;
    this.vm.position.set(x + M.x, y + M.y - up * 0.42 - rl * 0.16, z + M.z);
    this.vm.rotation.set(M.nose - up * 0.5 - rl * 0.7, -0.05 - M.turn, -M.roll + rl * 0.3);
    // the harpoon is out on its rope, and slides back in as the gun comes ready
    const bolt = this.vmGun!.bolt;
    if (bolt) { const k = Math.max(0, Math.min(1, (this.rangedCd - 0.1) / 0.2)); bolt.visible = this.ropeT <= 0 && k < 1; bolt.position.z = -0.16 * k; }
    this.vm.updateWorldMatrix(true, true);
    this.muzzle.copy(this.vmGun!.tip);
    this.vmGun!.group.localToWorld(this.muzzle);
  }
}
