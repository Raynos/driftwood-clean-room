// What the hero does with a weapon, as the game shows it: the feel layer (hit-stop, shake, sparks, sounds) over the
// melee rules in combat/fighter.ts, whose timings are data/moves.ts. First-person ranged fire is aim.ts.

import * as THREE from 'three';
import type { DamageKind, SfxName } from '../sim/api';
import { MELEE_WEAPONS, type MeleeId } from '../data/items';
import { PT } from '../render/vfx';
import type { Game } from './game';
import { STOP, blowShake, hitStop } from './combat/feel';
import { CombatMoments } from './combat/moments';
import { Fighter, type FighterInput, type FighterView } from './combat/fighter';
import { Aim } from './aim';

export { LUNGE_NO_TARGET, ROLL_STRIKE_WINDOW } from '../data/moves';
export { READ, SKILLS, dryReach, readsTell } from './combat/fighter';

const HIT_COLOR: Partial<Record<DamageKind, number>> = { slash: 0xfff0c0, blunt: 0xffd8a0, pierce: 0xdff4ff, shot: 0xffe07a, bolt: 0x9fe8ff, shock: 0xbfe8ff, fire: 0xff9a3a, water: 0x9ffff0, poison: 0x9aff6a };

const V = () => new THREE.Vector3();

export class Actions {
  // ---- state the HUD reads
  /** the ranged half, first person: aim.ts (the getters below hand its state to the HUD) */
  readonly aim: Aim;
  get aimMode(): boolean { return this.aim.aimMode; }
  /** the melee rules (headless: the test bot swings the same one) */
  readonly fighter: Fighter;
  get comboIndex(): number { return this.fighter.comboIndex; }
  /** trident charge 0..6 */
  get charge(): number { return this.fighter.charge; }
  set charge(n: number) { this.fighter.charge = n; }
  get skillCd(): number { return this.fighter.skillCd; }
  get skillCdMax(): number { return this.fighter.skillCdMax; }
  get clip(): number { return this.aim.clip; }
  get reloadT(): number { return this.aim.reloadT; }
  get barrel(): 'air' | 'water' { return this.aim.barrel; }
  get rangedCd(): number { return this.aim.rangedCd; }
  get hitMarkT(): number { return this.aim.hitMarkT; }
  get killMarkT(): number { return this.aim.killMarkT; }
  get onTarget(): boolean { return this.aim.onTarget; }
  /** hero is busy swinging */
  get busy(): boolean { return this.fighter.busy; }
  get lookScale(): number { return this.aim.lookScale; }
  locked = false;
  hurtT = 0;
  /** perfect dodges, crits, tricks and boss beats */
  readonly moments: CombatMoments;

  private readonly press: FighterInput = { light: false, heavy: false, skill: false, swap: false, held: false, moveX: 0, moveZ: 0, camYaw: 0, can: false, aiming: false };
  private tmp = V(); private readonly stick = { x: 0, z: 0 };

  constructor(private g: Game) {
    this.aim = new Aim(g);
    this.fighter = new Fighter(g.player, g.combat, g.progress, g.world, this.view());

    g.bus.on('hit', (h) => this.onHit(h));
    // a blow met by a roll: a perfect dodge slows the world, and the next press is the counter
    g.bus.on('player:evade', (e) => { if (this.fighter.evaded(e.fromId)) this.moments.perfect(e.fromId, e.pos as THREE.Vector3); });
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
      // the last of them: the blow holds a beat longer, and he goes slowly
      else if (!g.combat.enemies.some((e) => e.alive && e.aggro)) { g.hitStop = Math.max(g.hitStop, STOP.cap); g.timeScale = Math.min(g.timeScale, 0.45); }
    });
    g.bus.on('loot:drop', (l) => { if (l.dollars > 0) g.vfx.coins(this.tmp.set(l.pos.x, l.pos.y + 0.5, l.pos.z), Math.ceil(l.dollars / 4)); });
    g.bus.on('item:equip', () => { g.bus.emit('sfx', { name: 'equip' }); });
  }

  private shotAt = -1; private shotAtId = -1;
  private onHit(h: { targetId: number; amount: number; crit: boolean; kind: DamageKind; pos: THREE.Vector3; dir: THREE.Vector3; killed: boolean; blocked: boolean; weak: boolean }): void {
    const g = this.g, melee = h.kind === 'slash' || h.kind === 'blunt' || h.kind === 'pierce';
    const m = this.fighter.move;
    const heavy = (!!m && m.heavy) || this.aim.gun.big;
    const big = h.crit || h.killed || heavy;
    if (h.blocked) { g.vfx.spark(h.pos, 0xcfd8e8, 6, 5); g.hitStop = Math.max(g.hitStop, 0.03); return; }
    // a cloud of shot is one blow: the first pellet bursts, the rest only spark, and the foe stays in sight
    const pellet = !melee && this.shotAt === g.vfx.now && this.shotAtId === h.targetId; this.shotAt = g.vfx.now; this.shotAtId = h.targetId;
    if (pellet && !h.killed) g.vfx.spark(h.pos, HIT_COLOR[h.kind] ?? 0xfff0c0, 3, 5);
    else g.vfx.hit(h.pos as THREE.Vector3, h.dir as THREE.Vector3, HIT_COLOR[h.kind] ?? 0xfff0c0, big);
    if (h.kind === 'fire' || h.kind === 'poison') return; // dots tick quietly
    // the hold and the shake follow what the blow did to its target, not only which swing it was
    const tg = g.combat.get(h.targetId);
    const blow = { amount: h.amount, maxHp: tg?.maxHp ?? h.amount * 6, crit: h.crit, killed: h.killed, boss: !!tg?.boss, melee, heavy };
    g.hitStop = Math.max(g.hitStop, hitStop(blow));
    g.cam.shake(blowShake(blow, m ? m.shake : 0.12));
    this.aim.onHit(h.kind, h.killed);
    if (h.killed) g.vfx.p(PT.ring, h.pos.x, h.pos.y, h.pos.z, 0, 0, 0, 0.35, 0xffffff, 0.3, 1.3);
    if (melee && this.fighter.landed()) {
      const t = g.hero.tipWorld; g.vfx.p(PT.star, t.x, t.y, t.z, 0, 0, 0, 0.25, 0xbfe8ff, 0.7, 0.1);
    }
  }

  get skillId(): string { return this.fighter.skillId; }

  // ---- melee: the look and sound of what the fighter does ------------------------------
  private view(): FighterView {
    const g = this.g;
    return {
      begin: (m) => { g.bus.emit('sfx', { name: m.sfx, pitch: 0.94 + Math.random() * 0.12 }); this.moments.bigMove(m); },
      slam: (m, at) => {
        const gy = g.world.groundAt(at.x, at.z, at.y + 0.2);
        g.vfx.p(PT.ring, at.x, gy + 0.15, at.z, 0, 0, 0, 0.3, 0xfff0c0, 0.5, Math.min(1.6, (m.aoe ?? 1) * 0.7)); // (it faces the lens, so its size is its height too)
        g.vfx.dust(at.x, gy, at.z, 10, 0.45);
        g.vfx.burst({ x: at.x, y: gy + 0.2, z: at.z }, { type: PT.diamond, n: 12, color: 0xd9c9a0, color2: 0xffffff, speed: [3, 8], up: 6, life: [0.4, 0.8], size: [0.1, 0.22], sizeEnd: 0.02, gravity: 18 });
        g.cam.shake(m.shake);
        g.bus.emit('aoe', { pos: at.clone(), r: m.aoe ?? 1, kind: m.kind, source: 'player' });
        g.bus.emit('sfx', { name: 'enemy_slam', vol: 0.9 });
      },
      deny: (why) => {
        g.bus.emit('sfx', { name: 'ui_deny', vol: 0.5 });
        if (why === 'charge') g.bus.emit('toast', { text: 'Land hits to charge the trident', kind: 'info' });
      },
      wave: (at) => {
        g.vfx.splash(at.x, at.y, at.z, 1.6);
        g.cam.kick(5); g.cam.shake(0.35);
        g.bus.emit('sfx', { name: 'wave_cast' });
      },
      storm: (n, dir, tg, hits) => {
        const tip = g.hero.tipWorld, p = g.player.pos;
        g.bus.emit('sfx', { name: 'lightning' });
        g.cam.shake(0.3 + n * 0.07); g.cam.kick(3 + n);
        if (!tg) { g.vfx.bolt(tip, this.tmp.set(p.x + dir.x * 9, p.y + 0.2, p.z + dir.z * 9), 0xbfe8ff, 0.14 + n * 0.02); return; }
        let from = tip.clone();
        for (const h of hits) { g.vfx.bolt(from, h.pos as THREE.Vector3, 0xbfe8ff, 0.14 + n * 0.02, 0.22); from = (h.pos as THREE.Vector3).clone(); }
        if (!hits.length) g.vfx.bolt(tip, this.tmp.set(tg.pos.x, tg.pos.y + tg.height * 0.5, tg.pos.z), 0xbfe8ff, 0.16);
        g.hitStop = Math.max(g.hitStop, 0.08 + n * 0.01);
      },
      leap: () => g.bus.emit('sfx', { name: 'jump', pitch: 0.8 }),
      land: () => {
        const p = g.player.pos;
        g.vfx.p(PT.ring, p.x, p.y + 0.2, p.z, 0, 0, 0, 0.55, 0xa8c8ff, 0.6, 7);
        g.vfx.explosion(this.tmp.set(p.x, p.y + 0.3, p.z), 2.4, 0xa8c8ff);
        g.cam.kick(7);
      },
    };
  }

  // ---- ranged: aim.ts ------------------------------------------------------------------
  setAim(on: boolean): void {
    if (this.aim.setAim(on) && on) this.fighter.drop();
  }

  /** the next weapon of the kind in hand (the panels' button; in a fight the swap key swings: fighter.ts) */
  cycleWeapon(): void {
    if (this.aimMode) { this.aim.cycle(); return; }
    const P = this.g.progress, own = P.ownedWeapons('melee') as MeleeId[];
    if (own.length < 2 || this.busy) return;
    const order = MELEE_WEAPONS.filter((w) => own.includes(w));
    P.equip('melee', order[(order.indexOf(P.melee) + 1) % order.length]);
    this.fighter.comboIndex = 0;
  }

  // ---- per frame --------------------------------------------------------------------
  /** dt is sim time (0 during hit-stop). raw is real time. */
  update(dt: number, raw: number): void {
    const g = this.g, I = g.input, pl = g.player;
    this.moments.update(dt, raw);
    this.hurtT -= dt;
    this.aim.tick(dt, raw);
    const can = pl.alive && !this.locked && pl.mode !== 'scripted';

    // ---- mode switches
    if (can && I.pressed('ranged')) this.setAim(!this.aimMode);
    if (this.aim.letGo(raw)) this.setAim(false);
    if (this.aimMode && (!pl.alive || !g.progress.ranged)) this.setAim(false);
    if (can && this.aimMode && I.pressed('swap')) this.aim.cycle();
    this.aim.modes(can);

    if (this.aimMode) this.aim.frame(raw, can); else this.aim.idle();

    // ---- melee
    const F = this.press, f = this.fighter;
    F.aiming = this.aimMode; F.can = can; F.camYaw = g.cam.yaw;
    F.held = I.held('attack');
    F.light = !F.aiming && I.pressed('attack'); F.heavy = !F.aiming && I.pressed('heavy'); F.skill = !F.aiming && I.pressed('skill'); F.swap = !F.aiming && I.pressed('swap');
    g.cam.moveDir(I.move.x, I.move.y, this.stick);
    F.moveX = this.stick.x; F.moveZ = this.stick.z;
    f.update(dt, raw, F);
    g.heroAttack = f.posing ? f.pose : null;
    g.heroMoveOverride = this.hurtT > 0 && !f.move ? 'hurt' : this.aimMode && pl.mode === 'ground' && pl.anim.speed < 0.5 ? 'aim' : null;

    // trident hums with stored charge
    if (this.charge > 0 && g.progress.melee === 'trident' && !this.aimMode && Math.random() < raw * (3 + this.charge * 4)) {
      const t = g.hero.tipWorld;
      g.vfx.p(PT.streak, t.x, t.y, t.z, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0.14, 0xbfe8ff, 0.07 + this.charge * 0.012, 0.01);
    }
    this.aim.view(raw);
  }
}
