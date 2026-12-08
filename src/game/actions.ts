// What the hero does with a weapon: melee combos, weapon skills, first-person ranged fire,
// and the feel layer on top (hit-stop, shake, sparks, recoil).

import * as THREE from 'three';
import type { DamageKind, EnemyState, SfxName } from '../sim/api';
import { MELEE_WEAPONS, RANGED_WEAPONS, type MeleeId, type RangedId } from '../data/items';
import type { AttackName } from '../render/models/humanoid';
import { weaponModel, type WeaponModel } from '../render/models/weapons';
import { Builder, T } from '../render/geo';
import { toonMaterial } from '../render/toon';
import { PT } from '../render/vfx';
import type { Game } from './game';
import { blowShake, hitStop } from './combat/feel';
import { CombatMoments } from './combat/moments';

interface Move {
  anim: AttackName; windup: number; active: number; recover: number;
  range: number; arc: number; power: number; kind: DamageKind; knock: number;
  /** forward step taken during the windup */
  lunge: number; sfx: SfxName; shake: number; stop: number;
  /** ground slam: hits a circle this wide, centred `range` * 0.55 ahead */
  aoe?: number;
}
const mv = (anim: AttackName, windup: number, active: number, recover: number, range: number, arc: number, power: number, kind: DamageKind, knock: number, lunge: number, sfx: SfxName, shake: number, stop: number, aoe?: number): Move =>
  ({ anim, windup, active, recover, range, arc, power, kind, knock, lunge, sfx, shake, stop, aoe });

const COMBO: Record<MeleeId, Move[]> = {
  driftSword: [
    mv('slash1', 0.08, 0.1, 0.3, 2.9, 2.5, 1.0, 'slash', 3, 1.3, 'swing_light', 0.12, 0.04),
    mv('slash2', 0.08, 0.1, 0.3, 2.9, 2.5, 1.1, 'slash', 3, 1.3, 'swing_light', 0.12, 0.04),
    mv('slash3', 0.14, 0.12, 0.42, 3.2, 2.9, 1.75, 'slash', 8, 2.3, 'swing_heavy', 0.3, 0.085),
  ],
  anchor: [
    mv('sweep', 0.24, 0.14, 0.44, 3.5, 3.4, 2.0, 'blunt', 7, 1.2, 'swing_anchor', 0.3, 0.08),
    mv('slam', 0.32, 0.12, 0.52, 3.2, 6.3, 2.8, 'blunt', 9, 1.6, 'swing_anchor', 0.6, 0.12, 3.6),
  ],
  trident: [
    mv('thrust', 0.07, 0.09, 0.22, 4.0, 0.9, 0.85, 'pierce', 3, 1.8, 'thrust', 0.1, 0.035),
    mv('thrust', 0.07, 0.09, 0.22, 4.0, 0.9, 0.9, 'pierce', 3, 1.6, 'thrust', 0.1, 0.035),
    mv('sweep', 0.13, 0.12, 0.36, 3.6, 3.1, 1.45, 'slash', 6, 1.2, 'swing_heavy', 0.25, 0.07),
  ],
};
/** Each weapon's heavy does a different job (src/game/combat/kit.ts WEAPON_FEEL): the sword spins (a crowd round
 *  you), the anchor uppercuts (one foe, launched), the trident skewers (a long lunge through a line). */
const HEAVY: Record<MeleeId, Move> = {
  driftSword: mv('spin', 0.2, 0.18, 0.4, 3.3, 6.3, 2.1, 'slash', 8, 0.6, 'swing_heavy', 0.35, 0.09),
  anchor: mv('uppercut', 0.28, 0.14, 0.5, 3.3, 2.4, 2.6, 'blunt', 12, 1.4, 'swing_anchor', 0.45, 0.11),
  trident: mv('thrust', 0.16, 0.14, 0.36, 5.6, 0.75, 1.9, 'pierce', 8, 3.4, 'thrust', 0.3, 0.09),
};
/**
 * A heavy that answers a tell (sim MeleeSpec.read: the long stagger). It must be pressed at least `react`
 * after the foe's tell began, by a player whose press before it came `quiet` or more before the tell: a
 * masher's heavy that happens to land on a wind-up was pressed before the tell, or on the heels of
 * another press, and gets nothing.
 */
export const READ = { react: 0.1, quiet: 0.25 } as const;
export function readsTell(press: number, before: number, tellStart: number): boolean {
  return press >= tellStart + READ.react && before <= tellStart - READ.quiet;
}

/** share of a swing's step taken when nothing is in reach */
export const LUNGE_NO_TARGET = 0.3;

/** How far along (dx, dz) the hero can lunge from (x, y, z) before the water would pass the knees. */
export function dryReach(w: { sea: { level: number }; groundAt(x: number, z: number, y: number): number; inWater(x: number, y: number, z: number): boolean }, x: number, y: number, z: number, dx: number, dz: number, dist: number): number {
  if (w.inWater(x, y + 0.5, z)) return dist; // already wading or swimming: the water is the fight
  for (let d = 0.5; d <= dist + 1e-6; d += 0.5) {
    const px = x + dx * d, pz = z + dz * d, gy = w.groundAt(px, pz, y + 1);
    if (!Number.isFinite(gy) || w.sea.level - gy > 0.45) return Math.max(0, d - 0.5);
  }
  return dist;
}

/** A light attack pressed out of a roll: a lunging counter that closes the gap and lands like a finisher
 *  (knock enough to flip a crab or crack a ward). After a perfect dodge it is the riposte. */
const ROLL_STRIKE: Record<MeleeId, Move> = {
  driftSword: mv('slash3', 0.06, 0.12, 0.34, 3.2, 2.6, 1.5, 'slash', 7, 3.2, 'swing_heavy', 0.28, 0.08),
  anchor: mv('uppercut', 0.12, 0.14, 0.44, 3.3, 2.4, 2.1, 'blunt', 9, 2.8, 'swing_anchor', 0.4, 0.1),
  trident: mv('thrust', 0.05, 0.12, 0.3, 4.4, 1.0, 1.4, 'pierce', 7, 3.8, 'thrust', 0.25, 0.075),
};
/** seconds after a roll ends in which a light press becomes the roll strike */
export const ROLL_STRIKE_WINDOW = 0.3;
export const SKILLS: Record<string, { name: string; icon: string; cd: number }> = {
  whirl: { name: 'Whirl', icon: 'whirl', cd: 5 },
  wave: { name: 'Breaking Wave', icon: 'wave', cd: 6.5 },
  drop: { name: 'Anchor Drop', icon: 'anchor', cd: 9 },
  storm: { name: 'Stormcall', icon: 'bolt', cd: 2.5 },
};
const HIT_COLOR: Partial<Record<DamageKind, number>> = { slash: 0xfff0c0, blunt: 0xffd8a0, pierce: 0xdff4ff, shot: 0xffe07a, bolt: 0x9fe8ff, shock: 0xbfe8ff, fire: 0xff9a3a, water: 0x9ffff0, poison: 0x9aff6a };

const V = () => new THREE.Vector3();

export class Actions {
  // ---- state the HUD reads
  aimMode = false;
  comboIndex = 0;
  /** trident charge 0..6 */
  charge = 0;
  skillCd = 0; skillCdMax = 1;
  clip = 2; reloadT = 0; barrel: 'air' | 'water' = 'air';
  rangedCd = 0;
  /** seconds since the last confirmed hit / kill with a ranged shot (hit marker) */
  hitMarkT = 9; killMarkT = 9;
  /** crosshair is over an enemy */
  onTarget = false;
  /** hero is busy swinging */
  get busy(): boolean { return this.move !== null || this.dropping; }
  /** look-speed multiplier the game applies (aim friction on touch) */
  lookScale = 1;
  locked = false;
  hurtT = 0;
  /** perfect dodges, crits, tricks and boss beats */
  readonly moments: CombatMoments;

  private move: Move | null = null;
  private t = 0; private struck = false;
  private already = new Set<number>();
  private queued: 'light' | 'heavy' | 'skill' | null = null; private queueT = 0;
  /** combat-clock times of the last attack press, and of the last heavy press and the press before it (readsTell) */
  private pressT = -1e9; private heavyAt = -1e9; private heavyBefore = -1e9;
  /** the foes the heavy under way answers (sim MeleeSpec.read) */
  private readonly reads = new Set<number>();
  private comboT = 0; private holdT = 0;
  private dropping = false; private dropT = 0;
  private stormPending = false;
  private chest = V(); private dir = V(); private tmp = V(); private tmp2 = V(); private end = V();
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

    g.bus.on('hit', (h) => this.onHit(h));
    this.moments = new CombatMoments(g);
    g.bus.on('player:damaged', (d) => {
      g.cam.shake(Math.min(0.7, 0.25 + (d.amount / g.progress.sheet.maxHp) * 1.6));
      g.hero.body.rig.flash(1);
      this.hurtT = 0.28;
      g.hitStop = Math.max(g.hitStop, 0.05);
      const p = g.player.pos;
      g.vfx.spark({ x: p.x, y: p.y + 1.1, z: p.z }, 0xff6a5a, 8, 6);
    });
    g.bus.on('enemy:death', (d) => {
      if (d.boss) { g.timeScale = 0.25; g.cam.shake(0.8); }
      else if (!g.combat.enemies.some((e) => e.alive && e.aggro)) g.timeScale = Math.min(g.timeScale, 0.55);
    });
    g.bus.on('loot:drop', (l) => { if (l.dollars > 0) g.vfx.coins(this.tmp.set(l.pos.x, l.pos.y + 0.5, l.pos.z), Math.ceil(l.dollars / 4)); });
    g.bus.on('item:equip', () => { g.bus.emit('sfx', { name: 'equip' }); });
  }

  private onHit(h: { targetId: number; amount: number; crit: boolean; kind: DamageKind; pos: THREE.Vector3; dir: THREE.Vector3; killed: boolean; blocked: boolean; weak: boolean }): void {
    const g = this.g, melee = h.kind === 'slash' || h.kind === 'blunt' || h.kind === 'pierce';
    const m = this.move;
    const heavy = !!m && m.stop > 0.07;
    const big = h.crit || h.killed || heavy;
    if (h.blocked) { g.vfx.spark(h.pos, 0xcfd8e8, 6, 5); g.hitStop = Math.max(g.hitStop, 0.03); return; }
    g.vfx.hit(h.pos as THREE.Vector3, h.dir as THREE.Vector3, HIT_COLOR[h.kind] ?? 0xfff0c0, big);
    if (h.kind === 'fire' || h.kind === 'poison') return; // dots tick quietly
    // the hold and the shake follow what the blow did to its target, not only which swing it was
    const tg = g.combat.get(h.targetId);
    const blow = { amount: h.amount, maxHp: tg?.maxHp ?? h.amount * 6, crit: h.crit, killed: h.killed, boss: !!tg?.boss, melee, heavy };
    g.hitStop = Math.max(g.hitStop, hitStop(blow));
    g.cam.shake(blowShake(blow, m ? m.shake : 0.12));
    if (h.kind === 'shot' || h.kind === 'bolt') { this.hitMarkT = 0; if (h.killed) this.killMarkT = 0; }
    if (h.killed) g.vfx.p(PT.ring, h.pos.x, h.pos.y, h.pos.z, 0, 0, 0, 0.35, 0xffffff, 0.3, 2.4);
    if (melee && m && g.progress.melee === 'trident' && this.charge < 6) {
      this.charge++;
      const t = g.hero.tipWorld; g.vfx.p(PT.star, t.x, t.y, t.z, 0, 0, 0, 0.25, 0xbfe8ff, 0.7, 0.1);
    }
  }

  get skillId(): string {
    const m = this.g.progress.melee;
    return m === 'driftSword' ? (this.g.progress.swordTier >= 2 ? 'wave' : 'whirl') : m === 'anchor' ? 'drop' : 'storm';
  }

  // ---- melee ------------------------------------------------------------------------
  private begin(m: Move): void {
    const g = this.g, pl = g.player;
    this.move = m; this.t = 0; this.struck = false; this.already.clear();
    // face: stick direction if pushed, else the camera; then snap to a nearby enemy
    let yaw = pl.yaw;
    const ix = g.input.move.x, iy = g.input.move.y;
    if (Math.hypot(ix, iy) > 0.3) { const d = { x: 0, z: 0 }; g.cam.moveDir(ix, iy, d); yaw = Math.atan2(d.x, d.z); }
    this.chest.set(pl.pos.x, pl.pos.y + 1, pl.pos.z);
    this.dir.set(Math.sin(yaw), 0, Math.cos(yaw));
    // with nothing to swing at, a swing barely steps: tapping on after a kill must not walk the hero away
    let lunge = m.lunge * LUNGE_NO_TARGET;
    const tg = g.combat.bestTarget(this.chest, this.dir, 6.5, 0.35) ?? g.combat.bestTarget(this.chest, this.dir, 3.2, -0.6);
    if (tg && Math.abs(tg.pos.y - pl.pos.y) < 3.5) {
      const dx = tg.pos.x - pl.pos.x, dz = tg.pos.z - pl.pos.z, d = Math.hypot(dx, dz);
      yaw = Math.atan2(dx, dz);
      lunge = Math.max(0, Math.min(m.lunge * 2.4 + 0.8, d - tg.radius - m.range * 0.55));
    }
    // and never steps into the sea: cut the lunge where the water gets past the knees
    if (lunge > 0.05) lunge = dryReach(g.world, pl.pos.x, pl.pos.y, pl.pos.z, Math.sin(yaw), Math.cos(yaw), lunge);
    pl.lockYaw = true; pl.yaw = yaw;
    const swim = pl.mode === 'swim';
    if (!swim) pl.plant(m.windup + m.active + 0.08);
    if (lunge > 0.05 && pl.mode !== 'sail') pl.lunge(Math.sin(yaw), Math.cos(yaw), lunge, m.windup + m.active * 0.6);
    g.bus.emit('sfx', { name: m.sfx, pitch: 0.94 + Math.random() * 0.12 });
  }

  private strike(m: Move): void {
    const g = this.g, pl = g.player, yaw = pl.yaw;
    this.chest.set(pl.pos.x, pl.pos.y + 1, pl.pos.z);
    const w = g.progress.melee;
    if (m.aoe) {
      const cx = pl.pos.x + Math.sin(yaw) * m.range * 0.55, cz = pl.pos.z + Math.cos(yaw) * m.range * 0.55;
      this.tmp.set(cx, pl.pos.y + 0.8, cz);
      if (!this.struck) {
        const gy = g.world.groundAt(cx, cz, pl.pos.y + 1);
        g.vfx.p(PT.ring, cx, gy + 0.15, cz, 0, 0, 0, 0.4, 0xfff0c0, 0.5, m.aoe * 1.15);
        g.vfx.dust(cx, gy, cz, 10, 0.45);
        g.vfx.burst({ x: cx, y: gy + 0.2, z: cz }, { type: PT.diamond, n: 12, color: 0xd9c9a0, color2: 0xffffff, speed: [3, 8], up: 6, life: [0.4, 0.8], size: [0.1, 0.22], sizeEnd: 0.02, gravity: 18 });
        g.cam.shake(m.shake);
        g.bus.emit('aoe', { pos: this.tmp.clone(), r: m.aoe, kind: m.kind, source: 'player' });
        g.bus.emit('sfx', { name: 'enemy_slam', vol: 0.9 });
      }
      g.combat.melee({ origin: this.tmp, yaw, range: m.aoe, arc: Math.PI * 2, vertical: 2.5, weapon: w, power: m.power, kind: m.kind, knock: m.knock, already: this.already, read: m === HEAVY[w] ? this.reads : undefined });
    } else {
      g.combat.melee({ origin: this.chest, yaw, range: m.range, arc: m.arc, vertical: 2.4, weapon: w, power: m.power, kind: m.kind, knock: m.knock, already: this.already, read: m === HEAVY[w] ? this.reads : undefined });
    }
    this.struck = true;
  }

  private skill(): void {
    const g = this.g, pl = g.player, id = this.skillId, sk = SKILLS[id];
    if (this.skillCd > 0) { g.bus.emit('sfx', { name: 'ui_deny', vol: 0.5 }); return; }
    if (id === 'storm' && this.charge === 0) { g.bus.emit('sfx', { name: 'ui_deny', vol: 0.5 }); g.bus.emit('toast', { text: 'Land hits to charge the trident', kind: 'info' }); return; }
    this.skillCd = this.skillCdMax = sk.cd;
    if (id === 'whirl') this.begin(mv('spin', 0.12, 0.3, 0.35, 3.6, 6.3, 1.5, 'slash', 9, 2.2, 'swing_heavy', 0.4, 0.09));
    else if (id === 'wave') { this.begin(mv('sweep', 0.2, 0.1, 0.4, 3.2, 3.0, 1.2, 'slash', 6, 0.4, 'swing_heavy', 0.35, 0.08)); this.stormPending = true; }
    else if (id === 'storm') { this.begin(mv('cast', 0.3, 0.12, 0.4, 4.2, 0.9, 1.0, 'pierce', 4, 0.2, 'thrust', 0.4, 0.08)); this.stormPending = true; }
    else if (id === 'drop') {
      if (pl.mode === 'swim') { this.begin(COMBO.anchor[1]); return; }
      this.dropping = true; this.dropT = 0; this.move = null;
      pl.lockYaw = true;
      pl.push(Math.sin(pl.yaw) * 5, 13, Math.cos(pl.yaw) * 5);
      g.bus.emit('sfx', { name: 'jump', pitch: 0.8 });
    }
  }

  /** the part of a skill that happens on the strike frame */
  private skillStrike(): void {
    const g = this.g, pl = g.player, yaw = pl.yaw, id = this.skillId;
    this.dir.set(Math.sin(yaw), 0, Math.cos(yaw));
    if (id === 'wave') {
      this.tmp.set(pl.pos.x + this.dir.x * 1.4, pl.pos.y + 0.4, pl.pos.z + this.dir.z * 1.4);
      g.combat.fire({ kind: 'wave', origin: this.tmp, dir: this.dir, speed: 17, radius: 1.7, range: 28, weapon: 'driftSword', power: 2.6, damageKind: 'water', pierce: true, hugGround: true });
      g.vfx.splash(this.tmp.x, this.tmp.y, this.tmp.z, 1.6);
      g.cam.kick(5); g.cam.shake(0.35);
      g.bus.emit('sfx', { name: 'wave_cast' });
    } else if (id === 'storm') {
      const n = this.charge; this.charge = 0;
      this.chest.set(pl.pos.x, pl.pos.y + 1.1, pl.pos.z);
      const tip = g.hero.tipWorld;
      const tg = g.combat.bestTarget(this.chest, this.dir, 16, 0.5) ?? g.combat.bestTarget(this.chest, this.dir, 6, -0.5);
      g.bus.emit('sfx', { name: 'lightning' });
      g.cam.shake(0.3 + n * 0.07); g.cam.kick(3 + n);
      if (!tg) {
        this.tmp.set(pl.pos.x + this.dir.x * 9, pl.pos.y + 0.2, pl.pos.z + this.dir.z * 9);
        g.vfx.bolt(tip, this.tmp, 0xbfe8ff, 0.14 + n * 0.02);
        return;
      }
      const hits = g.combat.chain(tg.id, 'trident', 1.1 + n * 0.55 + g.progress.mods.chainBonus, 2 + n, 10);
      let from = tip.clone();
      for (const h of hits) { g.vfx.bolt(from, h.pos as THREE.Vector3, 0xbfe8ff, 0.14 + n * 0.02, 0.22); from = (h.pos as THREE.Vector3).clone(); }
      if (!hits.length) { this.tmp.set(tg.pos.x, tg.pos.y + tg.height * 0.5, tg.pos.z); g.vfx.bolt(tip, this.tmp, 0xbfe8ff, 0.16); }
      g.hitStop = Math.max(g.hitStop, 0.08 + n * 0.01);
    }
  }

  private land(): void {
    // Anchor Drop touches down
    const g = this.g, pl = g.player;
    this.dropping = false;
    const m = mv('slam', 0, 0.1, 0.5, 0, 6.3, 4.2, 'blunt', 12, 0, 'swing_anchor', 0.85, 0.14, 5.6);
    this.move = m; this.t = m.windup; this.struck = false; this.already.clear();
    pl.root(0.35);
    const gy = pl.pos.y;
    g.vfx.p(PT.ring, pl.pos.x, gy + 0.2, pl.pos.z, 0, 0, 0, 0.55, 0xa8c8ff, 0.6, 7);
    g.vfx.explosion(this.tmp.set(pl.pos.x, gy + 0.3, pl.pos.z), 2.4, 0xa8c8ff);
    g.cam.kick(7);
  }

  // ---- ranged -----------------------------------------------------------------------
  setAim(on: boolean): void {
    const g = this.g;
    if (on && !g.progress.ranged) { g.bus.emit('toast', { text: 'No ranged weapon yet', kind: 'info' }); return; }
    if (on === this.aimMode) return;
    this.aimMode = on;
    g.bus.emit('sfx', { name: on ? 'equip' : 'holster' });
    if (on) { this.move = null; this.queued = null; g.cam.yaw = g.cam.yaw; }
    else g.player.lockYaw = false;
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

  cycleWeapon(): void {
    const g = this.g, P = g.progress;
    if (this.aimMode) {
      const own = P.ownedWeapons('ranged') as RangedId[];
      if (own.length < 2) return;
      const order = RANGED_WEAPONS.filter((w) => own.includes(w));
      P.equip('ranged', order[(order.indexOf(P.ranged as RangedId) + 1) % order.length]);
      this.clip = 2; this.reloadT = 0;
    } else {
      const own = P.ownedWeapons('melee') as MeleeId[];
      if (own.length < 2 || this.busy) return;
      const order = MELEE_WEAPONS.filter((w) => own.includes(w));
      P.equip('melee', order[(order.indexOf(P.melee) + 1) % order.length]);
      this.comboIndex = 0;
    }
  }

  // ---- per frame --------------------------------------------------------------------
  /** dt is sim time (0 during hit-stop). raw is real time. */
  update(dt: number, raw: number): void {
    const g = this.g, I = g.input, pl = g.player, cam = g.cam;
    this.moments.update(dt, raw);
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.rangedCd = Math.max(0, this.rangedCd - dt);
    this.hitMarkT += raw; this.killMarkT += raw; this.hurtT -= dt;
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { this.clip = 2; g.bus.emit('sfx', { name: 'equip', vol: 0.5, pitch: 1.3 }); } }
    const can = pl.alive && !this.locked && pl.mode !== 'scripted';
    const sailing = pl.mode === 'sail' || pl.mode === 'ride';

    // ---- mode switches
    if (can && I.pressed('ranged')) this.setAim(!this.aimMode);
    if (this.aimMode && (!pl.alive || !g.progress.ranged)) this.setAim(false);
    if (can && I.pressed('swap')) this.cycleWeapon();
    if (can && I.pressed('barrel') && g.progress.ranged === 'flintlock') { this.barrel = this.barrel === 'air' ? 'water' : 'air'; g.bus.emit('sfx', { name: 'equip', pitch: 1.4, vol: 0.6 }); }
    cam.wantFp = this.aimMode && pl.alive;
    I.aiming = this.aimMode;
    g.heroHand = this.aimMode ? 'ranged' : 'melee';

    if (this.aimMode) {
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
    } else {
      pl.aiming = false; this.lookScale = 1; this.onTarget = false;
      // ---- melee input (buffered)
      if (I.held('attack')) this.holdT += raw; else this.holdT = 0;
      if (can && !sailing) {
        const now = this.g.combat.time;
        if (I.pressed('attack')) { this.queued = 'light'; this.queueT = 0.32; this.pressT = now; }
        if (I.pressed('heavy')) { this.queued = 'heavy'; this.queueT = 0.32; this.heavyBefore = this.pressT; this.pressT = this.heavyAt = now; }
        if (I.pressed('skill')) { this.queued = 'skill'; this.queueT = 0.4; }
      }
      this.queueT -= raw; if (this.queueT < 0) this.queued = null;
    }

    // ---- anchor drop in flight
    if (this.dropping) {
      this.dropT += dt;
      g.heroAttack = { name: 'slam', phase: 0, u: Math.min(1, this.dropT / 0.35), full: true, trail: true };
      if (this.dropT > 0.38 && pl.vel.y > -26) pl.push(0, -60 * dt, 0);
      if ((this.dropT > 0.2 && pl.grounded) || pl.mode === 'swim' || this.dropT > 3) this.land();
      this.vmUpdate(raw);
      return;
    }

    // ---- run the current move
    const m = this.move;
    if (m) {
      if (pl.dodging || !pl.alive) { this.move = null; pl.lockYaw = false; this.stormPending = false; }
      else {
        this.t += dt;
        const t = this.t, a0 = m.windup, a1 = m.windup + m.active, end = a1 + m.recover;
        if (t >= a0 && t < a1 + 0.02) {
          if (this.stormPending) { this.stormPending = false; this.skillStrike(); }
          this.strike(m);
        }
        const full = pl.grounded && pl.mode === 'ground';
        if (t < a0) g.heroAttack = { name: m.anim, phase: 0, u: t / Math.max(0.001, a0), full, trail: false };
        else if (t < a1) g.heroAttack = { name: m.anim, phase: 1, u: (t - a0) / m.active, full, trail: true };
        else g.heroAttack = { name: m.anim, phase: 2, u: Math.min(1, (t - a1) / m.recover), full, trail: t < a1 + 0.1 };
        // chain into the next move partway through recovery; moving cancels the tail
        const chainAt = a1 + m.recover * 0.3;
        if (t >= chainAt && this.queued && !this.aimMode) { this.next(); }
        else if (t >= end || (t > a1 + m.recover * 0.55 && Math.hypot(I.move.x, I.move.y) > 0.4)) { this.move = null; pl.lockYaw = false; this.comboT = 0.45; }
      }
    } else {
      if (!this.aimMode) pl.lockYaw = false;
      g.heroAttack = null;
      this.comboT -= dt; if (this.comboT < 0) this.comboIndex = 0;
      if (this.queued && can && !sailing && !pl.dodging && pl.mode !== 'zip' && pl.mode !== 'grapple') this.next();
    }
    if (!this.move && !this.dropping) g.heroAttack = null;
    g.heroMoveOverride = this.hurtT > 0 && !this.move ? 'hurt' : this.aimMode && pl.mode === 'ground' && pl.anim.speed < 0.5 ? 'aim' : null;

    // trident hums with stored charge
    if (this.charge > 0 && g.progress.melee === 'trident' && !this.aimMode && Math.random() < raw * (3 + this.charge * 4)) {
      const t = g.hero.tipWorld;
      g.vfx.p(PT.streak, t.x, t.y, t.z, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0.14, 0xbfe8ff, 0.07 + this.charge * 0.012, 0.01);
    }
    this.vmUpdate(raw);
  }
  private wasUnder = false;

  private next(): void {
    const g = this.g, q = this.queued, w = g.progress.melee;
    this.queued = null;
    if (q === 'skill') { this.skill(); return; }
    const combo = COMBO[w];
    // out of a roll, the first light is a lunging counter
    if (q === 'light' && this.moments.sinceRoll < ROLL_STRIKE_WINDOW) { this.comboIndex = 1; this.begin(ROLL_STRIKE[w]); return; }
    // holding the button at the end of a string finishes with the heavy
    if (q === 'heavy' || (this.holdT > 0.34 && this.comboIndex > 0)) {
      this.comboIndex = 0; this.begin(HEAVY[w]);
      // a pressed heavy that answers the tell of a foe winding up near the hero
      this.reads.clear();
      if (q === 'heavy') for (const e of g.combat.enemies) {
        if (e.alive && e.ai === 'windup' && e.pos.distanceTo(g.player.pos) < 8 && readsTell(this.heavyAt, this.heavyBefore, g.combat.time - e.atkT)) this.reads.add(e.id);
      }
      return;
    }
    const m = combo[this.comboIndex % combo.length];
    this.comboIndex = (this.comboIndex + 1) % combo.length;
    this.begin(m);
  }

  // ---- first-person view model ------------------------------------------------------
  private vmUpdate(raw: number): void {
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
