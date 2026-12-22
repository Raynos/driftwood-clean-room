// Enemy AI: idle/wander near home, notice, chase with steering and separation, attack through tokens,
// stagger, flee, leash home, plus the per-type specials (burrow, blink, duck, dodge, backoff, flop...).

import { resetAffix } from './affix';
import { Vector3 } from 'three';
import { STAGGER_IMMUNE, type Combat } from './index';
import type { Enemy } from './enemy';
import type { EAtk, EnemyDef, ProjDef } from './types';
import { WINDUP_MIN } from '../../data/difficulty';
import { atkById } from './defs';
import { beginAttack, cancelAttack, pickAttack, playerAshore, stepAttack } from './attacks';
import { BREACH_FLOP, HOP_BACK_T } from './tricks';
import { airBase, airCeil, moveEnemy, orient, swimBand, walkHeight } from './move';
import { clamp, TAU, yawOf } from './geom';
import { crowd, steerApart } from './crowd';
import { pushOutOfSafe, safeZoneAt, SAFE_EDGE, SAFE_IDLE_EDGE, townBound } from './safe';
import { holdRadius, leashOf } from './slots-logic';

const DUST: ProjDef = { kind: 'dust', speed: 1.4, radius: 0.35, range: 14, homing: 0.8, life: 6 };
const chest = new Vector3();
const tmp = new Vector3();
const band = new Float64Array(2);

// ---------------------------------------------------------------- helpers

/** Can this enemy reach the player where they are? */
function reachable(c: Combat, e: Enemy): boolean {
  const P = c.ctx.player;
  if (e.swimmer) return P.submerged || P.mode === 'swim' || P.mode === 'ride' || c.ctx.world.sea.inWater(P.pos.x, P.pos.y + 0.3, P.pos.z);
  if (e.flyer) return !P.submerged;
  return !P.submerged && P.mode !== 'ride';
}

/** Preferred fighting distance (melee styles): a little inside the shortest attack, never inside the player. */
const breaches = new Map<object, boolean>();
function canBreach(e: Enemy): boolean {
  let b = breaches.get(e.def);
  if (b === undefined) breaches.set(e.def, b = e.def.attacks.some((a) => a.breach));
  return b;
}

const frees = new Map<object, readonly EAtk[]>();
function freeAttacks(d: EnemyDef): readonly EAtk[] {
  let l = frees.get(d);
  if (!l) frees.set(d, l = d.attacks.filter((a) => a.free));
  return l;
}

/** shortest plain attack range per def (defs are frozen tables: computed once) */
const shortest = new Map<object, number>();
function engageDist(c: Combat, e: Enemy): number {
  let r = shortest.get(e.def);
  if (r === undefined) {
    r = Infinity;
    for (const a of e.def.attacks) if (!a.auto && !a.minRange && a.range < r) r = a.range;
    if (!Number.isFinite(r)) r = 2;
    shortest.set(e.def, r);
  }
  return Math.max(e.radius + c.ctx.player.radius + 0.35, r * 0.8);
}

function hasRanged(e: Enemy): boolean {
  for (const a of e.def.attacks) if (!a.auto && a.range >= 8) return true;
  return false;
}

/** Set desired velocity toward a point; true when arrived. 3D for swimmers and flyers. */
function steerTo(e: Enemy, x: number, y: number, z: number, speed: number, arrive: number): boolean {
  const dx = x - e.pos.x, dz = z - e.pos.z, dy = e.grounded ? 0 : y - e.pos.y;
  const d = Math.hypot(dx, dy, dz);
  if (d < arrive) { e.dv.set(0, 0, 0); return true; }
  const k = (speed * Math.min(1, d / (arrive * 2 + 0.5))) / d;
  e.dv.set(dx * k, dy * k, dz * k);
  return false;
}

/** Target altitude for a flyer at its current spot. */
function flyY(c: Combat, e: Enemy): number {
  const w = c.ctx.world;
  const base = airBase(w, e, e.pos.x, e.pos.z);
  const want = base + (e.def.alt[0] + e.def.alt[1]) * 0.5;
  return Math.min(want, airCeil(w, e, e.pos.x, e.pos.z) - e.radius - 0.5);
}

export function toReturn(c: Combat, e: Enemy): void {
  cancelAttack(c, e);
  e.aggro = false;
  e.ai = 'return'; e.aiT = 0;
  e.invuln = true; e.sp = ''; e.targetable = true; e.dmgIn = 1; e.stuckT = 0;
  e.vars.duck = 0; e.vars.taunt = 0; e.vars.burrow = 0; e.vars.fade = 0;
  c.douse(e);
}

function calm(c: Combat, e: Enemy): void {
  cancelAttack(c, e);
  e.aggro = false; e.ai = 'idle'; e.thinkT = 1; e.sp = ''; e.targetable = true; e.dmgIn = 1;
}

// ---------------------------------------------------------------- perception

function perceive(c: Combat, e: Enemy, dt: number): boolean {
  e.senseT -= dt;
  if (e.senseT > 0) return false;
  e.senseT = 0.25;
  if (!c.playerValid() || c.peace > 0) return false;
  if (c.playerInTown && townBound(e)) return false;
  c.playerChest(chest);
  tmp.set(e.pos.x, e.grounded ? e.pos.y + Math.max(0.6, e.height * 0.85) : e.pos.y, e.pos.z);
  const dx = chest.x - tmp.x, dy = chest.y - tmp.y, dz = chest.z - tmp.z;
  const d = Math.hypot(dx, dy, dz);
  const r = e.def.aggro * (e.elite ? 1.15 : 1);
  if (d > r || Math.abs(dy) > 16) return false;
  const dh = Math.hypot(dx, dz) || 1;
  const behind = (Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / dh < -0.3;
  if (behind && d > r * 0.55) return false;
  // (a fish that can breach notices a hero on the beach: it comes out of the water for them)
  if (!reachable(c, e) && !(e.swimmer && canBreach(e) && playerAshore(c))) return false;
  if (!c.ctx.world.lineOfSight(tmp, chest)) return false;
  c.aggroOn(e, true);
  return true;
}

// ---------------------------------------------------------------- states

/** seconds a perched flyer takes to lift off once it aggroes: a screech with its wings spread, then the climb (no attack in it) */
export const PERCH_LIFT = 0.6;

/** the height a perched flyer sits at: its feet on its home spot (the lowest the air lets a flyer go) */
export function perchY(c: Combat, e: Enemy): number {
  return airBase(c.ctx.world, e, e.home.x, e.home.z) + Math.max(0.5, e.radius * 0.8);
}

function idle(c: Combat, e: Enemy, dt: number): void {
  if (perceive(c, e, dt)) return;
  const d = e.def;
  if (d.camo) e.vars.camo = 1;
  if (d.lure) e.vars.lure = 1;
  if (e.flyer && d.perch) {
    // out of a fight it flies home and sits there, wings folded
    // (perched it settles onto its spot: the air's floor holds it there)
    if (e.sp === 'perch') { e.dv.set(0, -2, 0); e.vel.x = 0; e.vel.z = 0; e.spT += dt; return; }
    if (steerTo(e, e.home.x, perchY(c, e), e.home.z, d.walk, 0.4)) { e.sp = 'perch'; e.spT = 0; e.dv.set(0, 0, 0); e.vel.set(0, 0, 0); }
    e.ai = 'wander';
    return;
  }
  if (e.flyer) {
    const ang = c.time * 0.35 + e.spreadAng;
    const R = d.orbitR * 1.2 + 2;
    tmp.set(e.home.x + Math.sin(ang) * R, e.pos.y, e.home.z + Math.cos(ang) * R);
    if (townBound(e)) pushOutOfSafe(tmp, SAFE_IDLE_EDGE);
    steerTo(e, tmp.x, flyY(c, e), tmp.z, d.walk, 0.5);
    e.ai = 'wander';
    return;
  }
  if (d.style === 'rooted' || d.wander <= 0) { e.dv.set(0, 0, 0); return; }
  e.thinkT -= dt;
  if (e.ai === 'idle') {
    e.dv.set(0, 0, 0);
    if (e.thinkT <= 0) {
      const ang = c.rand() * TAU, r = c.rand() * d.wander;
      e.tgt.set(e.home.x + Math.sin(ang) * r, e.home.y, e.home.z + Math.cos(ang) * r);
      if (townBound(e) && safeZoneAt(e.tgt.x, e.tgt.y, e.tgt.z, SAFE_IDLE_EDGE)) e.tgt.copy(e.home);
      if (e.swimmer && swimBand(c.ctx.world, e, e.tgt.x, e.tgt.z, band)) e.tgt.y = band[0] + (band[1] - band[0]) * (0.2 + 0.6 * c.rand());
      e.ai = 'wander'; e.thinkT = 8;
    }
  } else if (steerTo(e, e.tgt.x, e.tgt.y, e.tgt.z, d.walk * 0.8, 0.6) || e.thinkT <= 0) {
    e.ai = 'idle'; e.thinkT = 2 + c.rand() * 4;
  }
}

/** The notice beat (length set by Combat.noticeBeat when it aggroed). */
function alert(c: Combat, e: Enemy, dt: number): void {
  e.dv.set(0, 0, 0);
  if (e.sp === 'lift') {
    // the take-off: it screeches with its wings spread, then climbs toward its band
    e.spT += dt;
    if (e.spT > PERCH_LIFT * 0.4) e.dv.y = clamp((flyY(c, e) - e.pos.y) * 2, 0, e.def.run);
  }
  if (e.aiT >= e.noticeT) { e.ai = 'chase'; e.aiT = 0; e.vars.camo = 0; if (e.sp === 'lift') e.sp = ''; }
}

/** Returns true when the enemy should face the player. */
function chase(c: Combat, e: Enemy, dt: number): boolean {
  const P = c.ctx.player, d = e.def;
  if (!c.playerValid() || c.peace > 0) { toReturn(c, e); return false; }
  c.playerChest(chest);
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z;
  const dh = Math.hypot(dx, dz) || 1e-3;
  e.centre(tmp);
  const dist = e.grounded
    ? Math.hypot(dh, Math.max(0, Math.abs(P.pos.y - e.pos.y) - 1))
    : Math.max(0, Math.hypot(chest.x - tmp.x, chest.y - tmp.y, chest.z - tmp.z) - e.radius * 0.5);
  const homeD = e.grounded ? Math.hypot(e.pos.x - e.home.x, e.pos.z - e.home.z) : e.pos.distanceTo(e.home);
  if (homeD > leashOf(e.leash, townBound(e)) || dist > Math.max(d.aggro * 2.5, 30)) { toReturn(c, e); return false; }
  if (!reachable(c, e)) {
    e.stuckT += dt;
    if (e.stuckT > 5) { toReturn(c, e); return false; }
  }
  if (d.skittish && e.hp < e.maxHp * d.skittish && e.skitCd <= 0) {
    e.ai = 'flee'; e.fleeT = 2.5; e.skitCd = 7; e.aiT = 0;
    return false;
  }
  // specials that start from the chase
  const waiting = !c.mayAttack(e) && d.style !== 'rooted';
  if (d.blink && !waiting && e.blinkCd <= 0 && (e.flyer ? c.rand() < dt * 0.5 : dist > 5.5)) { e.ai = 'special'; e.sp = 'blink'; e.spT = 0; e.flag = false; return true; }
  if (d.burrow && e.grounded && dist > 5 && dist < 16) {
    const er = atkById(d, 'erupt');
    if (er && e.cds[er.idx] <= 0 && c.tryToken(e)) { e.ai = 'special'; e.sp = 'burrow'; e.spT = 0; return true; }
  }
  if (d.howl && !e.howled) {
    // a pack call: a lone hound does not waste its opening on it
    const h = atkById(d, 'howl');
    let kin = false;
    for (const o of c.enemies) if (o !== e && o.alive && o.defId === e.defId && o.pos.distanceTo(e.pos) < 18) { kin = true; break; }
    if (h && kin) { e.howled = true; beginAttack(c, e, h); return true; }
  }
  // without a slot only token-free attacks can start: do not weigh the rest every frame
  const a = pickAttack(c, e, dist, waiting ? freeAttacks(d) : e.atkList);
  if (a && (a.free || c.tryToken(e, a))) { beginAttack(c, e, a); return true; }

  // ---- movement by style
  const want = engageDist(c, e);
  const run = d.run * e.speedMul, walk = d.walk * e.speedMul;
  const ux = dx / dh, uz = dz / dh;
  let hovering = false;
  if (e.strafeT <= 0) { e.strafeT = 2.5 + c.rand() * 3; if (c.rand() < 0.35) e.strafe = -e.strafe; }
  e.strafeT -= dt;
  if (waiting && d.style !== 'kite') {
    // no attack slot: circle 6-10 m off, facing the hero, until one frees (slots-logic.ts)
    const R = holdRadius((e.id * 0.618034) % 1);
    const radial = clamp((dh - R) * 0.6, -1, 1);
    let vx = -uz * e.strafe * 0.55 + ux * radial, vz = ux * e.strafe * 0.55 + uz * radial;
    const l = Math.hypot(vx, vz) || 1;
    const sp = Math.abs(dh - R) > 2 ? run * 0.8 : walk * 0.6;
    vx = (vx / l) * sp; vz = (vz / l) * sp;
    let vy = 0;
    if (e.flyer) vy = clamp((flyY(c, e) - e.pos.y) * 1.2, -run, run);
    else if (e.swimmer) vy = clamp((chest.y - e.pos.y) * 1.0, -walk, walk);
    e.dv.set(vx, vy, vz);
    hovering = Math.abs(dh - R) < 2.5;
  } else switch (d.style) {
    case 'rooted':
      e.dv.set(0, 0, 0);
      hovering = true;
      break;
    case 'orbit':
    case 'flyer': {
      // step in when a short attack is ready and a token is free (crabs sidestep, then pinch)
      let ready = 0;
      for (const q of d.attacks) if (!q.auto && e.cds[q.idx] <= 0 && q.range > ready) ready = q.range;
      const R = Math.max(e.radius + P.radius + 0.35, ready > 0 && ready < d.orbitR + 0.5 && c.canToken(e) ? ready * 0.7 : d.orbitR);
      const radial = clamp((dh - R) * 0.8, -1, 1);
      let vx = -uz * e.strafe * 0.85 + ux * radial, vz = ux * e.strafe * 0.85 + uz * radial;
      const l = Math.hypot(vx, vz) || 1;
      const sp = d.style === 'flyer' ? run * 0.8 : run * 0.7;
      vx = (vx / l) * sp; vz = (vz / l) * sp;
      let vy = 0;
      if (e.flyer) vy = clamp((flyY(c, e) - e.pos.y) * 1.2, -run, run);
      else if (e.swimmer) vy = clamp((chest.y - e.pos.y) * 1.0, -walk, walk);
      e.dv.set(vx, vy, vz);
      hovering = Math.abs(dh - R) < 2;
      break;
    }
    case 'kite': {
      if (dh < d.kite[0]) e.dv.set(-ux * run, 0, -uz * run);
      else if (dh > d.kite[1]) e.dv.set(ux * run, 0, uz * run);
      else { e.dv.set(-uz * e.strafe * walk * 0.6, 0, ux * e.strafe * walk * 0.6); hovering = true; }
      if (e.swimmer) e.dv.y = clamp((chest.y - e.pos.y), -walk, walk);
      break;
    }
    default: {
      // melee, ambush, drift: approach a spread point around the player
      const speed = d.style === 'drift' ? walk : dh > 6 ? run : Math.max(walk, run * 0.7);
      if (dh > want + 0.4) {
        let ang = yawOf(-ux, -uz);
        if (d.flank) ang = P.yaw + Math.PI + e.spreadAng * 0.45;
        else ang += e.spreadAng * (d.formation ? 0.22 : 0.3);
        const tx = P.pos.x + Math.sin(ang) * want, tz = P.pos.z + Math.cos(ang) * want;
        steerTo(e, tx, chest.y, tz, speed, 0.3);
      } else {
        hovering = true;
        const s = d.style === 'drift' ? 0.2 : 0.45;
        e.dv.set(-uz * e.strafe * walk * s, e.swimmer ? clamp(chest.y - e.pos.y, -walk, walk) : 0, ux * e.strafe * walk * s);
      }
      if (e.flyer) e.dv.y = clamp((flyY(c, e) - e.pos.y) * 1.2, -run, run);
    }
  }
  steerApart(c, e, 0.6, 3);
  e.ai = hovering ? 'circle' : 'chase';
  // give up if we cannot get there
  if (!hovering && d.style !== 'rooted' && dh > want + 1 && Math.hypot(e.vel.x, e.vel.z) < 0.3 && e.aiT > 1) e.stuckT += dt;
  else if (reachable(c, e)) e.stuckT = Math.max(0, e.stuckT - dt);
  if (e.stuckT > 6 && !hasRanged(e)) { toReturn(c, e); return false; }
  return dh < 9 || waiting || d.style === 'rooted' || (e.flyer && hovering);
}

function stagger(c: Combat, e: Enemy, dt: number): void {
  e.dv.set(0, 0, 0);
  if (e.sp === 'flop') {
    e.spT += dt;
    // a fish that breached flops a beat, then hops back the way it came
    if (e.vars.breach && e.spT > BREACH_FLOP) {
      e.tgt.copy(e.from); e.from.copy(e.pos);
      e.ai = 'special'; e.sp = 'hopback'; e.spT = 0; e.vars.flop = 0;
    }
    return;
  }
  e.stagT -= dt;
  if (e.stagT <= 0) {
    if (e.vars.broken) c.endBreak(e);
    e.stagImmune = STAGGER_IMMUNE;
    if (e.sp === 'grounded') { e.sp = ''; e.vars.grounded = 0; e.dmgIn = 1; }
    if (e.vars.daze) { e.vars.daze = 0; e.dmgIn = 1; }
    if (e.vars.flip) e.vars.flip = 0;
    e.ai = e.aggro ? 'chase' : 'idle'; e.aiT = 0;
  }
}

function flee(c: Combat, e: Enemy, dt: number): void {
  const P = c.ctx.player, d = e.def;
  e.fleeT -= dt;
  if (d.retreatHome) steerTo(e, e.home.x, e.home.y, e.home.z, d.run, 0.8);
  else {
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, l = Math.hypot(dx, dz) || 1;
    e.dv.set((dx / l) * d.run + (-dz / l) * e.strafe * 1.5, 0, (dz / l) * d.run + (dx / l) * e.strafe * 1.5);
    if (e.swimmer) e.dv.y = 0.5;
    if (e.flyer) e.dv.y = clamp((flyY(c, e) - e.pos.y), -2, 2);
  }
  if (e.fleeT <= 0) { e.ai = c.playerValid() ? 'chase' : 'return'; e.aiT = 0; if (e.ai === 'return') toReturn(c, e); }
}

function ret(c: Combat, e: Enemy, dt: number): void {
  const arrived = steerTo(e, e.home.x, e.home.y, e.home.z, e.def.run * 1.15 || 2, 1.0) || (e.def.style === 'rooted');
  e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.4 * dt);
  if (arrived || e.aiT > 12) {
    if (!arrived) e.pos.copy(e.home);
    e.ai = 'idle'; e.invuln = false; e.hp = e.maxHp; e.thinkT = 1; e.howled = false;
    e.vel.set(0, 0, 0);
    resetAffix(e);
  }
}

/** 0 = normal movement, 1 = moved itself, 2 = normal movement and face the player */
/** seconds a boss's add runs from the hero once its boss is down, before it fades */
export const ROUT_T = 2.2;

function special(c: Combat, e: Enemy, dt: number): number {
  const P = c.ctx.player, w = c.ctx.world, d = e.def;
  e.spT += dt;
  switch (e.sp) {
    case 'hopback': {
      const k = Math.min(1, e.spT / HOP_BACK_T);
      const arc = 2.2 * 4 * k * (1 - k);
      e.pos.set(e.from.x + (e.tgt.x - e.from.x) * k, e.from.y + (e.tgt.y - e.from.y) * k + arc, e.from.z + (e.tgt.z - e.from.z) * k);
      e.vel.set(0, 0, 0);
      if (k >= 1) { e.sp = ''; e.vars.breach = 0; e.dmgIn = 1; e.ai = e.aggro ? 'chase' : 'idle'; e.aiT = 0; }
      return 1;
    }
    case 'burrow': {
      if (e.spT < 0.6) { e.dv.set(0, 0, 0); e.vars.burrow = e.spT / 0.6; return 2; }
      e.targetable = false; e.vars.burrow = 1;
      if (!c.playerValid()) { e.targetable = true; e.vars.burrow = 0; toReturn(c, e); return 0; }
      const dh = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
      if (dh < 0.8 || e.spT > 3.6) {
        // it comes up on the hero's own floor, never on the roof of what stands on it
        const g = w.groundAt(e.pos.x, e.pos.z, P.pos.y + 1.2);
        if (P.mode === 'ground' && Math.abs(g - P.pos.y) < 2.5) e.pos.y = g;
        const er = atkById(d, 'erupt')!;
        beginAttack(c, e, er, e.pos);
        return 0;
      }
      steerTo(e, P.pos.x, P.pos.y, P.pos.z, 7, 0.5);
      return 0;
    }
    case 'dodge': {
      const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, l = Math.hypot(dx, dz) || 1;
      e.vel.set((-dz / l) * e.strafe * 9 - (dx / l) * 2, 0, (dx / l) * e.strafe * 9 - (dz / l) * 2);
      moveEnemy(w, e, dt, true);
      if (e.spT >= 0.35) {
        e.invuln = false; e.sp = ''; e.ai = 'chase'; e.aiT = 0;
        const fl = atkById(d, 'flurry');
        if (fl) e.cds[fl.idx] = 0;
      }
      return 1;
    }
    case 'blink': {
      e.dv.set(0, 0, 0);
      if (e.spT < 0.35) { e.targetable = false; e.vars.fade = e.spT / 0.35; return 2; }
      if (!e.flag) { e.flag = true; blinkTo(c, e); }
      if (e.spT < 0.7) { e.vars.fade = 1 - (e.spT - 0.35) / 0.35; return 2; }
      e.targetable = true; e.vars.fade = 0; e.sp = ''; e.ai = 'chase'; e.aiT = 0; e.blinkCd = d.blink ?? 4;
      return 2;
    }
    case 'duck':
      e.dv.set(0, 0, 0); e.dmgIn = 0.25; e.vars.duck = 1;
      if (e.spT >= 2.5) { e.dmgIn = 1; e.vars.duck = 0; e.sp = ''; e.ai = 'chase'; e.aiT = 0; }
      return 2;
    case 'backoff': {
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, l = Math.hypot(dx, dz) || 1;
      e.dv.set((dx / l) * d.walk, 0, (dz / l) * d.walk);
      if (e.spT >= (d.backoff ?? 1)) { e.sp = 'taunt'; e.spT = 0; e.vars.taunt = 1; }
      return 2;
    }
    case 'taunt':
      e.dv.set(0, 0, 0);
      if (e.spT >= 1.0) { e.vars.taunt = 0; e.sp = ''; e.ai = 'chase'; e.aiT = 0; }
      return 2;
    case 'rout': {
      // its boss is down: it breaks and runs from the hero, then is gone (bosses.ts onDeath)
      const P = c.ctx.player, dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, l = Math.hypot(dx, dz) || 1, sp = e.def.run || e.def.walk || 2;
      e.dv.set((dx / l) * sp, 0, (dz / l) * sp);
      if (e.spT >= ROUT_T) { e.sp = 'fade'; e.spT = 0; }
      return 0;
    }
    case 'fade':
      e.dv.set(0, 0, 0); e.targetable = false;
      e.vars.fade = Math.min(1, e.spT / 1.5);
      if (e.spT >= 1.5) c.despawn(e, 5);
      return 0;
    default:
      e.sp = ''; e.ai = e.aggro ? 'chase' : 'idle';
      return 0;
  }
}

function blinkTo(c: Combat, e: Enemy): void {
  const P = c.ctx.player, w = c.ctx.world;
  const base = yawOf(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
  for (let k = 0; k < 5; k++) {
    if (e.flyer) {
      const ang = c.rand() * TAU, r = 3 + c.rand() * 2;
      const x = e.pos.x + Math.sin(ang) * r, z = e.pos.z + Math.cos(ang) * r;
      const b = airBase(w, e, x, z), top = airCeil(w, e, x, z);
      const y = b + (e.def.alt[0] + e.def.alt[1]) * 0.5;
      if (y < top - e.radius && !w.sea.inWater(x, y, z) && e.home.distanceTo(tmp.set(x, y, z)) < e.leash) { e.pos.set(x, y, z); return; }
    } else {
      const ang = base + (c.rand() < 0.5 ? -1 : 1) * (0.7 + c.rand() * 1.1);
      const x = P.pos.x + Math.sin(ang) * 3, z = P.pos.z + Math.cos(ang) * 3;
      const y = walkHeight(w, e, x, z, P.pos.y + 1);
      if (!Number.isNaN(y) && Math.abs(y - P.pos.y) < 2) { e.pos.set(x, y, z); return; }
    }
  }
}

function stepReel(c: Combat, e: Enemy, dt: number): void {
  const P = c.ctx.player;
  e.spT += dt;
  const k = clamp(e.spT / 0.5, 0, 1);
  const s = k * k * (3 - 2 * k);
  const dx = e.from.x - P.pos.x, dz = e.from.z - P.pos.z, dh = Math.hypot(dx, dz) || 1;
  const stop = P.radius + e.radius + 0.5;
  c.playerChest(chest);
  const tx = P.pos.x + (dx / dh) * stop, tz = P.pos.z + (dz / dh) * stop;
  const ty = e.grounded ? P.pos.y : chest.y;
  e.pos.set(e.from.x + (tx - e.from.x) * s, e.from.y + (ty - e.from.y) * s + (e.grounded ? Math.sin(k * Math.PI) * 1.2 : 0), e.from.z + (tz - e.from.z) * s);
  e.vel.set(0, 0, 0);
  e.yaw = yawOf(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
  if (k >= 1) {
    e.sp = ''; e.ai = 'stagger'; e.stagT = 1.0; e.aiT = 0;
    if (e.grounded) {
      const g = c.ctx.world.groundAt(e.pos.x, e.pos.z, e.pos.y + 1);
      if (Number.isFinite(g)) e.pos.y = g;
    }
  }
}

/** Water and tide: stranded swimmers flop, flooded walkers hide, night ghosts fade at dawn. */
function habitat(c: Combat, e: Enemy): void {
  const w = c.ctx.world;
  // a routed add that runs off the deck or into the surf just goes (it doesn't hide and wait there)
  if (e.vars.rout) {
    if (e.sp === 'rout' && !e.swimmer && !e.flyer && w.sea.level - e.pos.y > 0.6) { e.sp = 'fade'; e.spT = 0; }
    return;
  }
  if (e.swimmer) {
    // (in the air on purpose: a breach and the hop back)
    if (e.sp === 'hopback' || (e.ai === 'attack' && e.cur?.breach) || (e.sp === 'flop' && e.vars.breach)) return;
    const wet = swimBand(w, e, e.pos.x, e.pos.z, band) && w.sea.inWater(e.pos.x, Math.max(e.pos.y, band[0]), e.pos.z);
    if (!wet) {
      if (e.sp !== 'flop') {
        cancelAttack(c, e);
        e.ai = 'stagger'; e.sp = 'flop'; e.spT = 0; e.vars.flop = 1;
        e.pos.y = w.groundAt(e.pos.x, e.pos.z, e.pos.y + 1) + e.radius * 0.5;
        e.vel.set(0, 0, 0);
      } else if (e.spT > 4) c.despawn(e, 20);
    } else if (e.sp === 'flop') {
      e.sp = ''; e.vars.flop = 0; e.ai = e.aggro ? 'chase' : 'idle'; e.aiT = 0;
    }
  } else if (e.habitat === 'land') {
    const depth = w.sea.level - e.pos.y;
    if (depth > 0.95 && e.ai !== 'hidden') {
      cancelAttack(c, e);
      e.aggro = false; e.ai = 'hidden'; e.aiT = 0; e.targetable = false; e.vars.hidden = 1; e.hiddenT = 0; e.sp = '';
    } else if (e.ai === 'hidden') {
      if (depth < 0.5) { e.targetable = true; e.vars.hidden = 0; e.ai = 'idle'; e.thinkT = 1; }
      else if ((e.hiddenT += 0.5) > 25) c.despawn(e, 10);
    }
  }
  if (e.nocturnal && e.sp !== 'fade' && w.env.night < 0.5) {
    cancelAttack(c, e);
    e.ai = 'special'; e.sp = 'fade'; e.spT = 0; e.targetable = false;
  }
}

function passives(c: Combat, e: Enemy, dt: number): void {
  const d = e.def;
  if (!e.aggro || !e.targetable || !c.playerValid()) return;
  if (d.dust) {
    e.dustT -= dt;
    if (e.dustT <= 0) {
      e.dustT = d.dust;
      c.playerChest(chest);
      tmp.copy(chest).sub(e.pos);
      // (never from on top of the hero: a cloud nobody could see coming)
      if (tmp.length() - DUST.radius - 0.5 < DUST.speed * WINDUP_MIN * 2) return;
      tmp.normalize();
      c.proj.fireEnemy(e, DUST, c.baseDamage(e) * 0.5, 'blunt', e.pos.x, e.pos.y - 0.2, e.pos.z, tmp.x, tmp.y, tmp.z);
    }
  }
  // no trail from the telegraphed step-in of a windup (it would land at the player's feet unannounced)
  const trail = d.trail ?? e.trail;
  if (trail && e.grounded && e.ai !== 'windup' && Math.hypot(e.vel.x, e.vel.z) > 0.6) {
    e.trailT -= dt;
    if (e.trailT <= 0) {
      e.trailT = trail.every;
      // it is seen before it burns: dropped beside the hero, it still gives them a wind-up's time to step off
      c.proj.addHazard(trail, e.pos.x, e.pos.y, e.pos.z, c.baseDamage(e) * trail.dmg, e.id).tickT = WINDUP_MIN;
    }
  }
}

// ---------------------------------------------------------------- main entry

export function stepEnemy(c: Combat, e: Enemy, dt: number): void {
  e.aiT += dt; e.hitT += dt;
  const cds = e.cds;
  for (let i = 0; i < cds.length; i++) if (cds[i] > 0) cds[i] -= dt;
  if (e.buffT > 0) { e.buffT -= dt; if (e.buffT <= 0) e.speedMul = e.baseSpeed; }
  if (e.blinkCd > 0) e.blinkCd -= dt;
  if (e.skitCd > 0) e.skitCd -= dt;
  if (e.stagImmune > 0) e.stagImmune -= dt;
  if (e.sp === 'reel') { stepReel(c, e, dt); return; }
  if (e.script) { e.script.step(e, dt); return; }

  e.habT -= dt;
  if (e.habT <= 0) {
    e.habT = 0.5;
    habitat(c, e);
    if (e.removed || !e.alive) return;
  }
  if (c.peace > 0 && e.aggro) calm(c, e);
  // settlements are safe: a wild foe drops the fight when the hero is in town or it reaches the edge
  if (e.aggro && townBound(e) && (c.playerInTown || safeZoneAt(e.pos.x, e.pos.y, e.pos.z, SAFE_EDGE))) toReturn(c, e);

  let moved = false, face = false;
  switch (e.ai) {
    case 'idle': case 'wander': idle(c, e, dt); break;
    case 'alert': alert(c, e, dt); face = true; break;
    case 'chase': case 'circle': face = chase(c, e, dt); break;
    case 'windup': case 'attack': case 'recover': moved = stepAttack(c, e, dt); break;
    case 'stagger': stagger(c, e, dt); break;
    case 'flee': flee(c, e, dt); break;
    case 'return': ret(c, e, dt); break;
    case 'hidden': e.dv.set(0, 0, 0); e.vel.set(0, 0, 0); return;
    case 'special': { const r = special(c, e, dt); moved = r === 1; face = r === 2; break; }
    default: return;
  }
  if (e.removed) return;
  if (!moved && (e.ai as string) !== 'hidden' && !(e.ai === 'attack' && e.cur?.fx === 'leap')) moveEnemy(c.ctx.world, e, dt);
  if (e.ai === 'windup') orient(e, 0);
  else if (face && c.playerValid()) orient(e, dt, c.ctx.player.pos.x, c.ctx.player.pos.z);
  else orient(e, dt);
  crowd(c, e, dt);
  passives(c, e, dt);
}
