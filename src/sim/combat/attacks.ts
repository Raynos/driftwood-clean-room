// Enemy attacks: choose, telegraph (windup), resolve (active window), recover.
// Every attack with a shape emits `enemy:telegraph` at windup start and `enemy:attack` when the active window opens.
// Damage is never instant: the shortest windup in the tuning table is 0.45 s.

import { Vector3 } from 'three';
import type { SfxName } from '../api';
import type { Combat } from './index';
import type { Enemy } from './enemy';
import type { EAtk } from './types';
import { WINDUP_MIN } from '../../data/difficulty';
import { atkById } from './defs';
import { airBase, moveEnemy, walkHeight } from './move';
import { capsuleDist, clamp, shapeHits, turnTo, TAU, wrap, yawOf } from './geom';
import { landsIn, leadFor } from './threat-logic';
import { DAZED_TAKEN, GROUNDED_TAKEN } from './tricks';

const chest = new Vector3();
const tmp = new Vector3();
const scratch: EAtk[] = [];

/** Is the player behind the enemy (for tail whips)? */
/** the hero stands out of the water (on a beach, a dock, a deck): a fish can only reach them by leaping */
export function playerAshore(c: Combat): boolean {
  const P = c.ctx.player;
  return P.mode !== 'swim' && !P.submerged && !c.ctx.world.sea.inWater(P.pos.x, P.pos.y + 0.3, P.pos.z);
}

function playerBehind(c: Combat, e: Enemy): boolean {
  const P = c.ctx.player;
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  return (Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / d < -0.35;
}

/** Melee strikes that close in while winding up may start this far (m) outside their range. */
export const REACH_IN = 1.2;

/** A melee strike whose telegraph follows the body: it steps in during the tracking part of the windup. */
export function stepsIn(e: Enemy, a: EAtk): boolean {
  return a.fx === 'strike' && !!a.follow && !a.atTarget && !e.script && !e.flyer && e.def.style !== 'rooted' && e.def.run > 0;
}

/** Weighted random pick among attacks that are off cooldown and in range. */
export function pickAttack(c: Combat, e: Enemy, d: number, list: readonly EAtk[] = e.def.attacks): EAtk | null {
  let n = 0, total = 0;
  const slack = e.grounded ? 0.25 : e.radius * 0.5;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.auto || e.cds[a.idx] > 0) continue;
    if (d > a.range + slack + (stepsIn(e, a) ? REACH_IN : 0) || d < (a.minRange ?? 0)) continue;
    if (a.when === 'behind' && !playerBehind(c, e)) continue;
    if (a.when === 'ashore' && !playerAshore(c)) continue;
    if (a.when === 'ward' && !e.vars.ward) continue;
    if (a.when === 'frenzy' && !e.vars.frenzy) continue;
    scratch[n++] = a;
    total += a.weight ?? 1;
  }
  if (!n) return null;
  let r = c.rand() * total;
  for (let i = 0; i < n; i++) { const a = scratch[i]; r -= a.weight ?? 1; if (r <= 0) return a; }
  return scratch[n - 1];
}

function sfxFor(a: EAtk): SfxName {
  switch (a.anim) {
    case 'slam': return 'enemy_slam';
    case 'ranged': return a.proj?.kind === 'bullet' ? 'gun_fire' : 'enemy_spit';
    case 'cast': case 'burst': case 'special1': return a.kind === 'shock' ? 'enemy_zap' : 'enemy_screech';
    case 'lunge': case 'charge': return 'enemy_bite';
    default: return 'enemy_swing';
  }
}

/** How long until the attack can hurt: what the telegraph should show. */
function telegraphTime(a: EAtk): number {
  let t = a.windup;
  if (a.fx === 'leap') t += a.active;
  if (a.proj?.lob) t += a.proj.lob + Math.max(0, a.proj.fuse ?? 0);
  return t;
}

/** Ground or water surface under a point (for telegraph decals of flyers). */
function floorUnder(c: Combat, e: Enemy, x: number, z: number): number {
  return airBase(c.ctx.world, e, x, z);
}

/**
 * Start an attack. `force` skips the token (chained follow-ups, boss scripts).
 * If `origin` is given the shape is centred there (tentacles, erupting burrowers).
 */
export function beginAttack(c: Combat, e: Enemy, a: EAtk, origin?: Vector3 | null): void {
  const P = c.ctx.player, w = c.ctx.world, slow = c.difficulty.windup;
  if (slow !== 1) a = { ...a, windup: Math.max(WINDUP_MIN, a.windup * slow) };
  e.cur = a; e.atk = a;
  e.atkT = 0; e.ai = 'windup'; e.aiT = 0; e.pulse = 0; e.atkHit = false; e.npts = 0;
  // a quick blow from off the screen waits out a lead first, so its edge arc shows for EDGE_LEAD
  let lead = 0;
  if (c.offScreen && c.offScreen(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z)) {
    lead = leadFor(landsIn(a, 0, Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z)), true);
    e.atkT = -lead;
  }
  e.arcA = e.arcB = -1;
  e.cds[a.idx] = a.cd * e.cdMul;
  c.playerChest(chest);
  const rx = origin ? origin.x : e.pos.x, rz = origin ? origin.z : e.pos.z;
  e.aimYaw = a.back ? wrap(e.yaw + Math.PI) : yawOf(P.pos.x - rx, P.pos.z - rz);
  const threeD = !e.grounded;
  e.aimPitch = threeD ? Math.atan2(chest.y - e.pos.y, Math.max(0.5, Math.hypot(chest.x - e.pos.x, chest.z - e.pos.z))) : 0;
  if (e.swimmer || e.flyer) e.tgt.copy(chest); else e.tgt.copy(P.pos);

  if (origin) e.aim.copy(origin);
  else if (a.atTarget) {
    if (e.swimmer || P.mode === 'swim' || P.mode === 'ride') e.aim.copy(chest);
    else e.aim.copy(P.pos);
  } else {
    e.aim.copy(e.pos);
    if (e.flyer) e.aim.y = floorUnder(c, e, e.pos.x, e.pos.z);
  }

  // scripted point sets (boss spouts) or scattered circles around the player
  const n = Math.min(a.count ?? 1, e.pts.length);
  if (e.script?.points && a.fx !== 'proj') e.npts = e.script.points(e, a);
  if (!e.npts && a.atTarget && n > 1) {
    const spread = a.spread ?? 4;
    for (let i = 0; i < n; i++) {
      const p = e.pts[i];
      if (i === 0) p.copy(e.aim);
      else {
        let x = 0, z = 0, g = NaN;
        // (aboard a ship: a few tries at a spot with deck under it, not the sea beside)
        for (let k = e.tag?.startsWith('gull') ? 8 : 1; k > 0 && !(Math.abs(g - e.aim.y) < 1.6); k--) {
          const ang = c.rand() * TAU, rr = spread * (0.35 + 0.65 * Math.sqrt(c.rand()));
          x = e.aim.x + Math.sin(ang) * rr; z = e.aim.z + Math.cos(ang) * rr;
          g = w.groundAt(x, z, e.aim.y + 2);
        }
        p.set(x, Number.isFinite(g) && Math.abs(g - e.aim.y) < 6 ? (a.hazard?.sphere ? e.aim.y : g) : e.aim.y, z);
      }
    }
    e.npts = n;
  }

  // leaps must land on valid ground; the body lands just short of the circle's centre (the player)
  if (a.fx === 'leap' && e.grounded) {
    const y = walkHeight(w, e, e.aim.x, e.aim.z, e.aim.y + 1);
    if (Number.isNaN(y)) { e.aim.copy(e.pos); } else e.aim.y = y;
    e.tgt.copy(e.aim);
    const dx = e.aim.x - e.pos.x, dz = e.aim.z - e.pos.z, d = Math.hypot(dx, dz);
    const back = e.radius + P.radius + 0.05;
    if (d > back) {
      const x = e.aim.x - (dx / d) * back, z = e.aim.z - (dz / d) * back;
      const ly = walkHeight(w, e, x, z, e.aim.y + 1);
      if (!Number.isNaN(ly) && Math.abs(ly - e.aim.y) < 1.5) e.tgt.set(x, ly, z);
    }
  }

  if (a.shape) {
    const dur = telegraphTime(a) + lead;
    const follow = !!a.follow && !a.atTarget && !origin;
    if (e.npts > 0) {
      for (let i = 0; i < e.npts; i++) c.emit('enemy:telegraph', { id: e.id, attackId: a.id, shape: a.shape, pos: e.pts[i].clone(), yaw: e.aimYaw, duration: dur, follow: false });
    } else {
      c.emit('enemy:telegraph', { id: e.id, attackId: a.id, shape: a.shape, pos: e.aim.clone(), yaw: e.aimYaw, duration: dur, follow });
    }
  }

  // stormglass wisps: arcs to up to two nearby wisps
  if (a.fx === 'zap' && e.def.arcs) {
    for (const o of c.enemies) {
      if (o === e || !o.alive || o.defId !== e.defId) continue;
      const d = o.pos.distanceTo(e.pos);
      if (d > 12 || d < 1) continue;
      if (e.arcA < 0) e.arcA = o.id; else if (e.arcB < 0) { e.arcB = o.id; break; }
    }
    for (const id of [e.arcA, e.arcB]) {
      if (id < 0) continue;
      const o = c.get(id)!;
      c.emit('enemy:telegraph', { id: e.id, attackId: a.id + ':arc', shape: { kind: 'line', len: o.pos.distanceTo(e.pos), width: 0.9 }, pos: e.pos.clone(), yaw: yawOf(o.pos.x - e.pos.x, o.pos.z - e.pos.z), duration: a.windup, follow: false });
    }
  }
}

export function cancelAttack(c: Combat, e: Enemy): void {
  c.releaseToken(e);
  e.cur = null; e.atk = null; e.atkT = 0; e.npts = 0;
  e.vars.wind = 0;
}

/** metres a roll may carry the hero clear of a blow and still be a perfect dodge */
export const NEAR_MISS = 1.6;

/** Shape test at (x, y, z) facing yaw/pitch; damages the player once. */
function strikeAt(c: Combat, e: Enemy, a: EAtk, x: number, y: number, z: number, yaw: number, pitch: number, mult: number, shape = a.shape): boolean {
  if (!shape || !c.playerValid()) return false;
  const P = c.ctx.player;
  const threeD = e.swimmer && !a.atTarget;
  const ylo = -1.2, yhi = e.grounded ? Math.max(2.2, e.height + 0.8) : 3.2;
  if (!shapeHits(shape, x, y, z, yaw, pitch, threeD, ylo, yhi, P.pos.x, P.pos.y, P.pos.z, P.radius, P.height)) {
    // a roll that carried the hero out of the blow by a hair still counts as reading it (perfect dodge)
    if (P.invulnerable && shapeHits(shape, x, y, z, yaw, pitch, threeD, ylo, yhi, P.pos.x, P.pos.y, P.pos.z, P.radius + NEAR_MISS, P.height)) c.nearMiss(e.id, e.pos);
    return false;
  }
  if (!e.script && !a.atTarget && !c.seesHero(e)) return false; // (a wall stops a claw)
  c.hurtPlayer(c.baseDamage(e) * mult, a.kind, e.id, e.pos, a.knock ?? 0);
  if (a.root) P.root(a.root);
  return true;
}

function fireProjectiles(c: Combat, e: Enemy, a: EAtk): void {
  const d = a.proj!;
  const dmg = c.baseDamage(e) * a.dmg;
  const fx = Math.sin(e.aimYaw), fz = Math.cos(e.aimYaw);
  const ox = e.pos.x + fx * e.radius * 0.8, oz = e.pos.z + fz * e.radius * 0.8;
  const oy = e.grounded ? e.pos.y + e.height * 0.7 : e.pos.y;
  if (a.radial) {
    const n = a.count ?? 8;
    for (let i = 0; i < n; i++) {
      const ang = e.yaw + (i / n) * TAU;
      c.proj.fireEnemy(e, d, dmg, a.kind, e.pos.x, e.grounded ? oy : e.pos.y, e.pos.z, Math.sin(ang), 0, Math.cos(ang));
    }
    if (a.inner) strikeAt(c, e, a, e.pos.x, e.pos.y, e.pos.z, e.yaw, 0, a.innerDmg ?? a.dmg, { kind: 'circle', r: a.inner });
    return;
  }
  if (d.lob) {
    if (e.npts > 0) for (let i = 0; i < e.npts; i++) c.proj.lobEnemy(e, d, dmg, a.kind, ox, oy, oz, e.pts[i].x, e.pts[i].y, e.pts[i].z);
    else c.proj.lobEnemy(e, d, dmg, a.kind, ox, oy, oz, e.aim.x, e.aim.y, e.aim.z);
    return;
  }
  const n = a.count ?? 1;
  const spread = a.spread ?? 0;
  const pitch = Math.atan2(e.tgt.y + (e.grounded ? 1.1 : 0) - oy, Math.max(1, Math.hypot(e.tgt.x - ox, e.tgt.z - oz)));
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  for (let i = 0; i < n; i++) {
    const yaw = e.aimYaw + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
    c.proj.fireEnemy(e, d, dmg, a.kind, ox, oy, oz, Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp);
  }
}

function openActive(c: Combat, e: Enemy, a: EAtk): void {
  e.ai = 'attack';
  e.vars.wind = 0;
  if (e.sp === 'burrow') { e.sp = ''; e.targetable = true; e.vars.burrow = 0; }
  c.emit('enemy:attack', { id: e.id, attackId: a.id });
  c.emit('sfx', { name: sfxFor(a), pos: e.pos.clone() });
  switch (a.fx) {
    case 'strike':
      if (e.npts > 0) {
        for (let i = 0; i < e.npts; i++) strikeAt(c, e, a, e.pts[i].x, e.pts[i].y, e.pts[i].z, e.aimYaw, 0, a.dmg);
        c.emit('aoe', { pos: e.pts[0].clone(), r: (a.shape as { r?: number }).r ?? 2, kind: a.kind, source: 'enemy' });
        // (an eruption leaves its ground burning)
        if (a.hazard) for (let i = 0; i < e.npts; i++) c.proj.addHazard(a.hazard, e.pts[i].x, e.pts[i].y, e.pts[i].z, c.baseDamage(e) * a.hazard.dmg, e.id);
      } else {
        // a body-following telegraph strikes from where the body is now
        const o = stepsIn(e, a) ? e.pos : e.aim;
        e.atkHit = strikeAt(c, e, a, o.x, o.y, o.z, e.aimYaw, e.aimPitch, a.dmg);
        if (a.anim === 'slam' || a.anim === 'burst') c.emit('aoe', { pos: e.aim.clone(), r: (a.shape as { r?: number; len?: number }).r ?? 2, kind: a.kind, source: 'enemy' });
      }
      e.pulse = 1;
      break;
    case 'dash': {
      if (e.grounded) e.dashDir.set(Math.sin(e.aimYaw), 0, Math.cos(e.aimYaw));
      else {
        const pitch = clamp(Math.atan2(e.tgt.y - e.pos.y, Math.max(0.5, Math.hypot(e.tgt.x - e.pos.x, e.tgt.z - e.pos.z))), -1.2, 0.6);
        e.dashDir.set(Math.sin(e.aimYaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(e.aimYaw) * Math.cos(pitch));
      }
      e.trailT = 0;
      break;
    }
    case 'leap':
      e.from.copy(e.pos);
      if (a.breach) {
        // out of the water and onto the ground where the hero stood
        const g = c.ctx.world.groundAt(e.aim.x, e.aim.z, e.aim.y + 2);
        e.tgt.set(e.aim.x, Number.isFinite(g) ? g + e.radius * 0.5 : e.aim.y, e.aim.z);
        c.emit('enemy:trick', { id: e.id, what: 'breach', pos: e.pos.clone() });
      }
      break;
    case 'proj':
      fireProjectiles(c, e, a);
      e.pulse = 1;
      if (e.def.duck) e.volley++;
      break;
    case 'ring': {
      const sh = a.shape as { kind: 'ring'; r0: number; r1: number };
      const ring = c.proj.addRing(e.aim.x, e.aim.y, e.aim.z, sh.r0, sh.r1, a.active, c.baseDamage(e) * a.dmg, a.kind, a.knock ?? 4, e.id);
      // one slam, one hit: a hero caught under the slam itself is not struck again by its wave, and one answer:
      // a hero mid-roll as it lands has read the slam (the wave doesn't catch them as the i-frames run out)
      if (a.inner && strikeAt(c, e, a, e.aim.x, e.aim.y, e.aim.z, 0, 0, a.innerDmg ?? a.dmg, { kind: 'circle', r: a.inner })) ring.hit = true;
      if (c.ctx.player.invulnerable) ring.hit = true;
      break;
    }
    case 'buff':
      for (const o of c.enemies) {
        if (!o.alive || o.defId !== e.defId || o.pos.distanceTo(e.pos) > 18) continue;
        o.speedMul = 1.35; o.buffT = 6; o.howled = true;
      }
      c.emit('sfx', { name: 'enemy_screech', pos: e.pos.clone(), vol: 1.2 });
      break;
    case 'hazard': {
      const h = a.hazard!;
      const dmg = c.baseDamage(e) * a.dmg;
      if (e.npts > 0) for (let i = 0; i < e.npts; i++) c.proj.addHazard(h, e.pts[i].x, e.pts[i].y, e.pts[i].z, dmg, e.id);
      else c.proj.addHazard(h, e.aim.x, e.aim.y, e.aim.z, dmg, e.id);
      break;
    }
    case 'zap': {
      const hit = strikeAt(c, e, a, e.pos.x, e.pos.y - 1.2, e.pos.z, e.aimYaw, 0, a.dmg);
      if (!hit && c.playerValid()) {
        const P = c.ctx.player;
        for (const id of [e.arcA, e.arcB]) {
          const o = id >= 0 ? c.get(id) : undefined;
          if (!o || !o.alive) continue;
          // distance from the player's chest to the segment e -> o
          c.playerChest(chest);
          tmp.copy(o.pos).sub(e.pos);
          const len2 = tmp.lengthSq() || 1;
          const t = clamp(((chest.x - e.pos.x) * tmp.x + (chest.y - e.pos.y) * tmp.y + (chest.z - e.pos.z) * tmp.z) / len2, 0, 1);
          const px = e.pos.x + tmp.x * t, py = e.pos.y + tmp.y * t, pz = e.pos.z + tmp.z * t;
          if (capsuleDist(px, py, pz, P.pos.x, P.pos.y, P.pos.z, P.radius, P.height) <= 0.6) {
            c.hurtPlayer(c.baseDamage(e) * a.dmg * 0.8, 'shock', e.id, e.pos, 0);
            break;
          }
        }
      }
      break;
    }
    case 'summon':
      e.script?.onSummon?.(e, a);
      break;
    case 'custom':
      e.script?.onActive?.(e, a, 0, true);
      break;
    case 'pull':
      e.vars.lure = 2;
      break;
  }
}

/** Per-frame work while the active window is open. Returns true if it moved the body itself. */
function activeTick(c: Combat, e: Enemy, a: EAtk, dt: number): boolean {
  const P = c.ctx.player, w = c.ctx.world;
  const t = e.atkT - a.windup;
  switch (a.fx) {
    case 'strike': {
      const n = a.pulses ?? 1;
      while (e.pulse < n && t >= (a.active * e.pulse) / n) {
        strikeAt(c, e, a, a.follow ? e.pos.x : e.aim.x, a.follow ? e.pos.y : e.aim.y, a.follow ? e.pos.z : e.aim.z, e.aimYaw, e.aimPitch, a.dmg);
        e.pulse++;
      }
      return false;
    }
    case 'proj': {
      const n = a.pulses ?? 1;
      while (e.pulse < n && t >= (a.active * e.pulse) / n) { fireProjectiles(c, e, a); e.pulse++; }
      return false;
    }
    case 'dash': {
      const sp = (a.speed ?? 10) * e.speedMul;
      // a beast's charge runs straight: a wall, a drop or the surf ahead stops it dead, dazed
      if (a.wallStun && e.grounded) {
        const ax = e.pos.x + e.dashDir.x * (e.radius + 0.5), az = e.pos.z + e.dashDir.z * (e.radius + 0.5);
        const y = walkHeight(w, e, ax, az, e.pos.y);
        if (Number.isNaN(y) || y - e.pos.y > 0.55 || e.pos.y - y > 1.2) { wallStun(c, e, a.wallStun); return true; }
      }
      e.vel.set(e.dashDir.x * sp, e.dashDir.y * sp, e.dashDir.z * sp);
      if (e.flyer) {
        // level out near the ground
        const base = airBase(w, e, e.pos.x, e.pos.z);
        if (e.pos.y < base + 1.4 && e.vel.y < 0) { e.vel.y = 0; e.dashDir.y = 0; }
      }
      if (e.script?.moveFree) e.script.moveFree(e, dt); else moveEnemy(w, e, dt, true);
      if (!e.atkHit && c.playerValid()) {
        e.centre(chest);
        if (capsuleDist(chest.x, chest.y, chest.z, P.pos.x, P.pos.y, P.pos.z, P.radius, P.height) <= e.radius + 0.35) {
          e.atkHit = true;
          c.hurtPlayer(c.baseDamage(e) * a.dmg, a.kind, e.id, e.pos, a.knock ?? 3);
        }
      }
      if (a.embers) {
        e.trailT -= dt;
        if (e.trailT <= 0) {
          e.trailT = a.embers;
          c.proj.lobEmber(e, e.pos.x, e.pos.y - 0.3, e.pos.z);
        }
      }
      return true;
    }
    case 'leap': {
      const k = clamp(t / a.active, 0, 1);
      const dist = Math.hypot(e.tgt.x - e.from.x, e.tgt.z - e.from.z);
      const arc = (1 + dist * 0.18) * 4 * k * (1 - k);
      e.pos.set(e.from.x + (e.tgt.x - e.from.x) * k, e.from.y + (e.tgt.y - e.from.y) * k + arc, e.from.z + (e.tgt.z - e.from.z) * k);
      e.vel.set(0, 0, 0);
      return true;
    }
    case 'pull': {
      if (!c.playerValid()) return false;
      const r = (a.shape as { r: number }).r;
      c.playerChest(chest);
      e.centre(tmp);
      const dx = tmp.x - chest.x, dy = tmp.y - chest.y, dz = tmp.z - chest.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < r && d > e.radius + 1) {
        const k = (a.pull ?? 6) * dt / d;
        P.push(dx * k, e.grounded ? 0 : dy * k, dz * k);
      }
      return false;
    }
    case 'custom':
      e.script?.onActive?.(e, a, dt, false);
      return false;
  }
  return false;
}

function wallStun(c: Combat, e: Enemy, secs: number): void {
  c.emit('enemy:trick', { id: e.id, what: 'wall', pos: e.pos.clone() });
  cancelAttack(c, e);
  e.vel.set(-e.dashDir.x * 2.5, 0, -e.dashDir.z * 2.5);
  e.ai = 'stagger'; e.aiT = 0; e.stagT = secs; e.vars.daze = 1; e.dmgIn = DAZED_TAKEN;
}

function endActive(c: Combat, e: Enemy, a: EAtk): void {
  if (a.fx === 'leap') {
    e.pos.copy(e.tgt);
    strikeAt(c, e, a, e.aim.x, e.aim.y, e.aim.z, 0, 0, a.dmg);
    c.emit('aoe', { pos: e.aim.clone(), r: (a.shape as { r: number }).r, kind: a.kind, source: 'enemy' });
  }
  if (a.fx === 'pull') e.vars.lure = e.def.lure ? 1 : 0;
  e.ai = 'recover';
  c.releaseToken(e);
  if (a.fx === 'leap' && a.breach && e.swimmer) {
    // ashore: it flops where it landed, soft, then hops back to the water (ai.ts stagger)
    cancelAttack(c, e);
    e.ai = 'stagger'; e.aiT = 0; e.sp = 'flop'; e.spT = 0; e.vars.flop = 1; e.vars.breach = 1; e.dmgIn = GROUNDED_TAKEN;
    e.vel.set(0, 0, 0);
    return;
  }
  if (a.fx === 'dash') {
    e.vel.multiplyScalar(0.25);
    if (a.groundedOnMiss && !e.atkHit && e.flyer) {
      // the gull thumps into the ground and sits there, stunned
      e.pos.y = airBase(c.ctx.world, e, e.pos.x, e.pos.z) + e.radius * 0.6;
      cancelAttack(c, e);
      e.ai = 'stagger'; e.sp = 'grounded'; e.stagT = a.groundedOnMiss; e.vars.grounded = 1; e.dmgIn = GROUNDED_TAKEN;
    }
  }
}

/** Advance windup / attack / recover. Returns true if the body was moved by the attack. */
export function stepAttack(c: Combat, e: Enemy, dt: number): boolean {
  const a = e.cur;
  if (!a) { e.ai = 'chase'; return false; }
  const P = c.ctx.player;
  e.atkT += dt;
  if (e.ai === 'windup') {
    e.vars.wind = Math.max(0, Math.min(1, e.atkT / a.windup));
    const lockAt = a.windup - (a.lockLast ?? 0.3);
    if (a.track && e.atkT < lockAt && c.playerValid()) {
      const ref = a.atTarget || (a.follow && !e.script) ? e.pos : e.aim;
      e.aimYaw = turnTo(e.aimYaw, yawOf(P.pos.x - ref.x, P.pos.z - ref.z), a.track * dt);
      c.playerChest(chest);
      if (e.swimmer || e.flyer) {
        e.tgt.copy(chest);
        e.aimPitch = Math.atan2(chest.y - e.pos.y, Math.max(0.5, Math.hypot(chest.x - e.pos.x, chest.z - e.pos.z)));
      } else e.tgt.copy(P.pos);
      if (a.follow && !a.atTarget && e.npts === 0 && !e.script) {
        e.aim.copy(e.pos);
        if (e.flyer) e.aim.y = floorUnder(c, e, e.pos.x, e.pos.z);
      }
    }
    e.dv.set(0, 0, 0);
    // close the last metre while winding up (the telegraph follows the body)
    const stepEnd = a.windup - 0.12;
    if (stepsIn(e, a) && e.atkT < stepEnd && c.playerValid()) {
      const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dh = Math.hypot(dx, dz);
      const want = Math.max(e.radius + P.radius + 0.3, a.range * 0.75);
      if (dh > want) {
        const sp = Math.min(Math.max(e.def.run, 3) * e.speedMul, (dh - want) / Math.max(0.1, stepEnd - e.atkT) + 0.5);
        e.dv.set((dx / dh) * sp, 0, (dz / dh) * sp);
      }
    }
    e.yaw = turnTo(e.yaw, a.back ? wrap(e.aimYaw + Math.PI) : e.aimYaw, e.def.turn * 1.6 * dt);
    if (e.atkT >= a.windup) openActive(c, e, a);
    return false;
  }
  if (e.ai === 'attack') {
    const moved = activeTick(c, e, a, dt);
    if (e.atkT >= a.windup + a.active) endActive(c, e, a);
    return moved;
  }
  if (e.ai === 'recover') {
    e.dv.set(0, 0, 0);
    if (e.atkT >= a.windup + a.active + a.recover) finishAttack(c, e, a);
    return false;
  }
  return false;
}

function finishAttack(c: Combat, e: Enemy, a: EAtk): void {
  e.cur = null; e.atk = null;
  if (a.next && c.playerValid()) {
    const n = atkById(e.def, a.next);
    if (n) { beginAttack(c, e, n); return; }
  }
  if (e.script) { e.ai = 'chase'; return; }
  if (e.def.duck && e.volley >= e.def.duck) {
    e.volley = 0;
    e.ai = 'special'; e.sp = 'duck'; e.spT = 0; e.aiT = 0;
    return;
  }
  if (e.def.backoff && a.pulses && a.pulses > 1) {
    e.ai = 'special'; e.sp = 'backoff'; e.spT = 0; e.aiT = 0;
    return;
  }
  if (e.def.fleeAfter) { e.ai = 'flee'; e.fleeT = e.def.fleeAfter; e.aiT = 0; return; }
  e.ai = 'chase'; e.aiT = 0;
}
