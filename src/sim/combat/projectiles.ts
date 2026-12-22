// Projectiles (player and enemy), lingering ground hazards and expanding shockwave rings.

import { Vector3 } from 'three';
import type { DamageKind, EnemyPart, PlayerProjectileSpec, ProjectileKind, ProjectileState } from '../api';
import type { WeaponId } from '../../data/items';
import type { Combat } from './index';
import type { Enemy } from './enemy';
import type { HazardDef, HazardKind, ProjDef } from './types';
import { capsuleDist } from './geom';

let PID = 1;
let HID = 1;

export class Proj implements ProjectileState {
  readonly id = PID++;
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  alive = true;
  age = 0;
  // internal
  owner = 0;
  /** enemy projectiles: absolute damage; player: power multiplier */
  dmg = 0;
  dkind: DamageKind = 'pierce';
  weapon: WeaponId = 'driftSword';
  pierce = false;
  hug = false;
  gravity = 0;
  blast = 0;
  range = 30;
  travelled = 0;
  homing = 0;
  life = 10;
  fuse = -1;
  landed = false;
  hazard: HazardDef | null = null;
  hazardDmg = 0;
  root = 0;
  lastTop = NaN;
  hitSet: Set<number> | null = null;
  brk = 0;
  constructor(readonly kind: ProjectileKind, readonly fromPlayer: boolean, readonly radius: number) {}
}

export class Hazard {
  readonly id = HID++;
  readonly pos = new Vector3();
  remaining: number;
  tickT = 0;
  constructor(readonly kind: HazardKind, public r: number, life: number, readonly dmg: number, readonly dkind: DamageKind, readonly tick: number, readonly sphere: boolean, readonly seek: number, readonly owner: number) {
    this.remaining = life;
  }
}

export class Ring {
  readonly id = HID++;
  readonly pos = new Vector3();
  r: number;
  width = 0.7;
  hit = false;
  constructor(r0: number, readonly r1: number, readonly speed: number, readonly dmg: number, readonly dkind: DamageKind, readonly knock: number, readonly owner: number) {
    this.r = r0;
  }
}

/** An ash hawk's strafe leaves a line of these: step out of the line and they are only a wall for a moment.
 *  (A carpet that lasted and stung like a blow killed a player who rolled every strafe: balance pass.) */
const EMBER_BURN: HazardDef = { hk: 'burn', kind: 'fire', r: 1.2, life: 2.2, dmg: 0.16, tick: 0.5 };
/** a falling ember that lands on the hero: a spark, not a blow */
const EMBER_HIT = 0.2;
const tmp = new Vector3();
const tmp2 = new Vector3();
const chest = new Vector3();

export class ProjectileSystem {
  readonly list: Proj[] = [];
  readonly hazards: Hazard[] = [];
  readonly rings: Ring[] = [];

  constructor(private c: Combat) {}

  // ---------------------------------------------------------------- spawning

  firePlayer(s: PlayerProjectileSpec): Proj {
    const p = new Proj(s.kind, true, s.radius);
    p.pos.copy(s.origin);
    p.vel.copy(s.dir).multiplyScalar(s.speed);
    p.dmg = s.power;
    p.brk = s.brk ?? s.power;
    p.dkind = s.damageKind;
    p.weapon = s.weapon;
    p.pierce = !!s.pierce;
    p.hug = !!s.hugGround;
    p.gravity = s.gravity ?? 0;
    p.blast = s.blast ?? 0;
    p.range = s.range;
    p.life = s.range / Math.max(1, s.speed) + 2;
    if (p.pierce) p.hitSet = new Set();
    if (p.hug) { p.vel.y = 0; p.gravity = 0; }
    this.list.push(p);
    this.c.emit('projectile:spawn', { id: p.id });
    return p;
  }

  /** Enemy projectile along a direction (unit). */
  fireEnemy(e: Enemy, d: ProjDef, dmg: number, kind: DamageKind, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): Proj {
    const p = new Proj(d.kind, false, d.radius);
    p.pos.set(ox, oy, oz);
    p.vel.set(dx, dy, dz).multiplyScalar(d.speed);
    this.setup(p, e, d, dmg, kind);
    this.list.push(p);
    this.c.emit('projectile:spawn', { id: p.id });
    return p;
  }

  /** Enemy projectile lobbed to land on (tx, ty, tz) after d.lob seconds. */
  lobEnemy(e: Enemy, d: ProjDef, dmg: number, kind: DamageKind, ox: number, oy: number, oz: number, tx: number, ty: number, tz: number): Proj {
    const p = new Proj(d.kind, false, d.radius);
    const T = d.lob ?? 1, g = d.gravity ?? 16;
    p.pos.set(ox, oy, oz);
    p.vel.set((tx - ox) / T, (ty - oy) / T + 0.5 * g * T, (tz - oz) / T);
    this.setup(p, e, d, dmg, kind);
    p.gravity = g;
    p.life = T + 3;
    this.list.push(p);
    this.c.emit('projectile:spawn', { id: p.id });
    return p;
  }

  private setup(p: Proj, e: Enemy, d: ProjDef, dmg: number, kind: DamageKind): void {
    p.owner = e.id;
    p.dmg = dmg;
    p.dkind = kind;
    p.gravity = d.gravity ?? 0;
    p.blast = d.blast ?? 0;
    p.range = d.range;
    p.homing = d.homing ?? 0;
    p.life = d.life ?? d.range / Math.max(1, d.speed) + 1;
    p.fuse = d.fuse ?? -1;
    p.hazard = d.hazard ?? null;
    p.hazardDmg = d.hazard ? this.c.baseDamage(e) * d.hazard.dmg : 0;
    p.root = d.root ?? 0;
  }

  /** A falling ember (ash hawk strafes): burns where it lands. */
  lobEmber(e: Enemy, x: number, y: number, z: number): Proj {
    const p = new Proj('ember', false, 0.2);
    p.pos.set(x, y, z);
    p.vel.set(e.vel.x * 0.3, -1, e.vel.z * 0.3);
    p.owner = e.id;
    const base = this.c.baseDamage(e);
    p.dmg = base * EMBER_HIT;
    p.dkind = 'fire';
    p.gravity = 14;
    p.life = 4;
    p.range = 80;
    p.hazard = EMBER_BURN;
    p.hazardDmg = base * EMBER_BURN.dmg;
    this.list.push(p);
    this.c.emit('projectile:spawn', { id: p.id });
    return p;
  }

  addHazard(h: HazardDef, x: number, y: number, z: number, dmg: number, owner: number, emitAoe = true): Hazard {
    const hz = new Hazard(h.hk, h.r, h.life, dmg, h.kind, h.tick, !!h.sphere, h.seek ?? 0, owner);
    hz.pos.set(x, y, z);
    this.hazards.push(hz);
    if (emitAoe) this.c.emit('aoe', { pos: hz.pos.clone(), r: h.r, kind: h.kind, source: 'enemy' });
    return hz;
  }

  addRing(x: number, y: number, z: number, r0: number, r1: number, duration: number, dmg: number, kind: DamageKind, knock: number, owner: number): Ring {
    const r = new Ring(r0, r1, (r1 - r0) / Math.max(0.2, duration), dmg, kind, knock, owner);
    r.pos.set(x, y, z);
    this.rings.push(r);
    this.c.emit('aoe', { pos: r.pos.clone(), r: r1, kind, source: 'enemy' });
    return r;
  }

  /** A boss's defeat: its shots and waves stop, its lasting hazards die down over `secs` (not all at once). */
  fadeOwner(owner: number, secs: number): void {
    for (const h of this.hazards) if (h.owner === owner) h.remaining = Math.min(h.remaining, secs);
    for (const r of this.rings) if (r.owner === owner) r.r = r.r1 + 1;
    for (const p of this.list) if (!p.fromPlayer && p.owner === owner) p.alive = false;
  }

  clearOwner(owner: number): void {
    for (const h of this.hazards) if (h.owner === owner) h.remaining = 0;
    for (const r of this.rings) if (r.owner === owner) r.r = r.r1 + 1;
    for (const p of this.list) if (!p.fromPlayer && p.owner === owner) p.alive = false;
  }

  // ---------------------------------------------------------------- stepping

  step(dt: number): void {
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      if (!p.alive) continue;
      p.age += dt;
      if (p.fromPlayer) this.stepPlayer(p, dt); else this.stepEnemy(p, dt);
    }
    let n = 0;
    for (let i = 0; i < this.list.length; i++) if (this.list[i].alive) this.list[n++] = this.list[i];
    this.list.length = n;

    this.stepHazards(dt);
    this.stepRings(dt);
  }

  private impact(p: Proj, hitEnemy: boolean, hitWorld: boolean): void {
    this.c.emit('projectile:hit', { id: p.id, pos: p.pos.clone(), kind: p.kind, hitEnemy, hitWorld });
  }

  private stepPlayer(p: Proj, dt: number): void {
    const w = this.c.ctx.world;
    const sp = p.vel.length();
    const n = Math.min(8, Math.max(1, Math.ceil((sp * dt) / Math.max(0.3, p.radius))));
    const h = dt / n;
    for (let s = 0; s < n && p.alive; s++) {
      if (p.gravity) p.vel.y -= p.gravity * h;
      const px = p.pos.x, py = p.pos.y, pz = p.pos.z;
      p.pos.x += p.vel.x * h; p.pos.y += p.vel.y * h; p.pos.z += p.vel.z * h;
      const step = Math.hypot(p.pos.x - px, p.pos.y - py, p.pos.z - pz);
      p.travelled += step;
      // world
      if (p.hug) {
        const g = w.groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
        const sea = w.sea.surfaceAt(p.pos.x, p.pos.z);
        const top = Math.max(g, Number.isFinite(sea) && sea > g ? sea : -Infinity);
        if (!Number.isNaN(p.lastTop) && top - p.lastTop > 1.5) { this.playerBurst(p, false, true); return; }
        p.lastTop = top;
        p.pos.y = top + p.radius * 0.5;
      } else if (step > 1e-4) {
        const hit = w.raycast(px, py, pz, (p.pos.x - px) / step, (p.pos.y - py) / step, (p.pos.z - pz) / step, step);
        if (hit) { p.pos.set(hit.x, hit.y, hit.z); this.playerBurst(p, false, true); return; }
      }
      // enemies
      const list = this.c.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.hittable || (p.hitSet && p.hitSet.has(e.id))) continue;
        let part: EnemyPart | null = null;
        let touching = e.volumeDist(p.pos.x, p.pos.y, p.pos.z) <= p.radius;
        for (const pt of e.parts) {
          if (!pt.alive) continue;
          if (pt.pos.distanceTo(p.pos) <= pt.radius + p.radius) { part = pt; touching = true; break; }
        }
        if (!touching) continue;
        if (p.blast > 0) { this.playerBurst(p, true, false); return; }
        tmp.copy(p.vel).normalize();
        this.c.playerHit(e, p.weapon, p.dmg, p.dkind, p.pos, tmp, 2, part, true, p.brk);
        if (p.pierce) { p.hitSet!.add(e.id); this.impact(p, true, false); }
        else { this.impact(p, true, false); p.alive = false; return; }
      }
      if (p.travelled >= p.range || p.age > p.life) {
        if (p.blast > 0) this.playerBurst(p, false, false); else p.alive = false;
        return;
      }
    }
  }

  private playerBurst(p: Proj, hitEnemy: boolean, hitWorld: boolean): void {
    p.alive = false;
    this.impact(p, hitEnemy, hitWorld);
    if (p.blast <= 0) return;
    this.c.emit('aoe', { pos: p.pos.clone(), r: p.blast, kind: p.dkind, source: 'player' });
    const list = this.c.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.hittable) continue;
      if (e.volumeDist(p.pos.x, p.pos.y, p.pos.z) > p.blast) continue;
      e.centre(tmp2);
      tmp.copy(tmp2).sub(p.pos);
      if (tmp.lengthSq() < 1e-6) tmp.set(0, 1, 0); else tmp.normalize();
      this.c.playerHit(e, p.weapon, p.dmg, p.dkind, tmp2, tmp, 4, null);
    }
  }

  private stepEnemy(p: Proj, dt: number): void {
    const c = this.c, w = c.ctx.world, P = c.ctx.player;
    if (p.landed) {
      p.fuse -= dt;
      if (p.fuse <= 0) this.enemyBurst(p, false, true);
      return;
    }
    if (p.homing > 0 && c.playerValid()) {
      c.playerChest(chest);
      tmp.copy(chest).sub(p.pos).normalize();
      const sp = p.vel.length();
      tmp2.copy(p.vel).normalize();
      const k = Math.min(1, p.homing * dt);
      tmp2.lerp(tmp, k).normalize();
      p.vel.copy(tmp2).multiplyScalar(sp);
    }
    const sp = p.vel.length();
    const n = Math.min(8, Math.max(1, Math.ceil((sp * dt) / Math.max(0.3, p.radius + 0.2))));
    const h = dt / n;
    for (let s = 0; s < n && p.alive; s++) {
      if (p.gravity) p.vel.y -= p.gravity * h;
      const px = p.pos.x, py = p.pos.y, pz = p.pos.z;
      p.pos.x += p.vel.x * h; p.pos.y += p.vel.y * h; p.pos.z += p.vel.z * h;
      const step = Math.hypot(p.pos.x - px, p.pos.y - py, p.pos.z - pz);
      p.travelled += step;
      // player
      if (c.playerValid() && capsuleDist(p.pos.x, p.pos.y, p.pos.z, P.pos.x, P.pos.y, P.pos.z, P.radius, P.height) <= p.radius) {
        if (p.blast > 0) { this.enemyBurst(p, false, false); return; }
        // a web or a sap that met a roll's i-frames does not stick
        const dealt = c.hurtPlayer(p.dmg, p.dkind, p.owner, p.pos, p.kind === 'bullet' ? 2 : 3);
        if (p.root > 0 && dealt > 0) P.root(p.root);
        this.impact(p, false, false);
        p.alive = false;
        return;
      }
      // world: ground, water surface (lobs/embers), rock
      const g = w.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5);
      const lobbed = p.gravity > 0;
      if (lobbed && p.vel.y < 0) {
        const sea = w.sea.surfaceAt(p.pos.x, p.pos.z);
        const inSea = Number.isFinite(sea) && sea > g && p.pos.y <= sea;
        if (p.pos.y <= g + p.radius || inSea) {
          p.pos.y = Math.max(p.pos.y, inSea ? sea : g + p.radius);
          if (p.fuse > 0 && !inSea) { p.landed = true; p.vel.set(0, 0, 0); this.impact(p, false, true); return; }
          this.enemyBurst(p, false, true, inSea);
          return;
        }
      } else if (step > 1e-4 && !lobbed) {
        const hit = w.raycast(px, py, pz, (p.pos.x - px) / step, (p.pos.y - py) / step, (p.pos.z - pz) / step, step);
        if (hit) { p.pos.set(hit.x, hit.y, hit.z); this.enemyBurst(p, false, true); return; }
      }
      if (p.travelled >= p.range || p.age > p.life) {
        if (p.fuse > 0 || p.blast > 0) this.enemyBurst(p, false, false);
        else p.alive = false;
        return;
      }
    }
  }

  private enemyBurst(p: Proj, hitEnemy: boolean, hitWorld: boolean, inSea = false): void {
    const c = this.c, P = c.ctx.player;
    p.alive = false;
    this.impact(p, hitEnemy, hitWorld);
    if (p.blast > 0) {
      c.emit('aoe', { pos: p.pos.clone(), r: p.blast, kind: p.dkind, source: 'enemy' });
      if (c.playerValid() && capsuleDist(p.pos.x, p.pos.y, p.pos.z, P.pos.x, P.pos.y, P.pos.z, P.radius, P.height) <= p.blast) {
        const dealt = c.hurtPlayer(p.dmg, p.dkind, p.owner, p.pos, p.kind === 'bomb' ? 7 : 3);
        if (p.root > 0 && dealt > 0) P.root(p.root);
      }
    }
    if (p.hazard && !inSea) {
      const g = c.ctx.world.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5);
      this.addHazard(p.hazard, p.pos.x, g, p.pos.z, p.hazardDmg, p.owner);
    }
  }

  private stepHazards(dt: number): void {
    const c = this.c, P = c.ctx.player, w = c.ctx.world;
    const valid = c.playerValid();
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      h.remaining -= dt;
      h.tickT -= dt;
      if (h.remaining <= 0) continue;
      if (h.seek > 0 && valid) {
        const dx = P.pos.x - h.pos.x, dz = P.pos.z - h.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.3) {
          const nx = h.pos.x + (dx / d) * h.seek * dt, nz = h.pos.z + (dz / d) * h.seek * dt;
          const ny = w.groundAt(nx, nz, h.pos.y + 1);
          if (Math.abs(ny - h.pos.y) < 2) h.pos.set(nx, ny, nz);
        }
      }
      if (!valid || h.tickT > 0) continue;
      let inside: boolean;
      if (h.sphere) inside = capsuleDist(h.pos.x, h.pos.y, h.pos.z, P.pos.x, P.pos.y, P.pos.z, P.radius, P.height) <= h.r;
      else {
        const top = h.kind === 'spout' ? 8 : 1.6;
        inside = Math.hypot(P.pos.x - h.pos.x, P.pos.z - h.pos.z) <= h.r + P.radius && P.pos.y >= h.pos.y - 1 && P.pos.y <= h.pos.y + top;
      }
      if (inside) {
        h.tickT = h.tick;
        c.hurtPlayer(h.dmg, h.dkind, h.owner, h.pos, h.kind === 'spout' ? 4 : 0, false);
        // one foe's hazards of a kind don't stack: caught in two spouts or two ink clouds, the hero is hurt as by one
        for (const o of this.hazards) if (o !== h && o.kind === h.kind && o.owner === h.owner) o.tickT = Math.max(o.tickT, h.tick);
      }
    }
    let n = 0;
    for (let i = 0; i < this.hazards.length; i++) if (this.hazards[i].remaining > 0) this.hazards[n++] = this.hazards[i];
    this.hazards.length = n;
  }

  private stepRings(dt: number): void {
    const c = this.c, P = c.ctx.player, w = c.ctx.world;
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      r.r += r.speed * dt;
      if (r.hit || r.r > r.r1 || !c.playerValid()) continue;
      const d = Math.hypot(P.pos.x - r.pos.x, P.pos.z - r.pos.z);
      if (Math.abs(d - r.r) > r.width + P.radius) continue;
      if (Math.abs(P.pos.y - r.pos.y) > 1.8) continue;
      const airborne = P.mode === 'air' || P.mode === 'swim' || P.pos.y - w.groundAt(P.pos.x, P.pos.z, P.pos.y) > 0.4;
      if (airborne) continue;
      r.hit = true;
      c.hurtPlayer(r.dmg, r.dkind, r.owner, r.pos, r.knock);
    }
    let n = 0;
    for (let i = 0; i < this.rings.length; i++) if (this.rings[i].r <= this.rings[i].r1) this.rings[n++] = this.rings[i];
    this.rings.length = n;
  }
}
