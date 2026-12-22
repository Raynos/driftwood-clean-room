// Fair fights (review M7): attack slots, the rouse cap and the leash. Pure rules first, then in the sim.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { calmWorld, lowTide, makeSim, type Sim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';
import { ROSTER, type EnemyId } from '../src/data/roster';
import { bossLairs, echoLairs } from '../src/sim/combat/lairs';
import { generateSlots } from '../src/sim/combat/spawner';
import {
  ATTACKERS, BOSS_ENGAGE, HIT_FIRST, HOLD_FAR, HOLD_NEAR, LEASH, ROUSE_CAP, SLOT_DROP, SLOT_IDLE,
  assignSlots, holdRadius, leashOf, mayRouse, slotCap, type SlotCandidate,
} from '../src/sim/combat/slots-logic';

const c = (uid: number, dist: number, o: Partial<SlotCandidate> = {}): SlotCandidate => ({ uid, dist, boss: false, held: false, ...o });

describe('attack slots (pure)', () => {
  it('lets two attack at once, the nearest, however many are roused', () => {
    const all = [c(1, 12), c(2, 3), c(3, 8), c(4, 5), c(5, 20), c(6, 2.5), c(7, 9), c(8, 30), c(9, 14), c(10, 6)];
    const s = assignSlots(all);
    expect(s.size).toBe(ATTACKERS);
    expect([...s].sort()).toEqual([2, 6]);
  });
  it('lets only one attack a hero of level 1-3', () => {
    expect(slotCap(1)).toBe(1);
    expect(slotCap(3)).toBe(1);
    expect(slotCap(4)).toBe(2);
    expect(assignSlots([c(1, 3), c(2, 4), c(3, 5)], slotCap(2)).size).toBe(1);
  });
  it("keeps a slot with whoever has it, so a newcomer at arm's length waits", () => {
    expect([...assignSlots([c(1, 9, { held: true }), c(2, 7, { held: true }), c(3, 1.5)])].sort()).toEqual([1, 2]);
  });
  it('frees a slot when a holder falls or drifts off, and the nearest waiting takes it', () => {
    expect([...assignSlots([c(2, SLOT_DROP + 1, { held: true }), c(3, 11), c(4, 13), c(5, 40)])].sort()).toEqual([3, 4]);
  });
  it('a holder that stops swinging yields when someone waits', () => {
    expect([...assignSlots([c(1, 6, { held: true, idle: SLOT_IDLE + 1 }), c(2, 4, { held: true, idle: 1 }), c(3, 12), c(4, 14)])].sort()).toEqual([2, 3]);
    expect([...assignSlots([c(1, 6, { held: true, idle: 99 }), c(2, 4, { held: true, idle: 1 })])].sort()).toEqual([1, 2]);
  });
  it('puts one the hero has just hit first in line, without pushing a working holder out', () => {
    expect([...assignSlots([c(1, 3, { held: true, idle: 1 }), c(2, 5), c(3, 13, { hitAgo: 1 })])].sort()).toEqual([1, 3]);
    expect([...assignSlots([c(1, 3, { held: true, idle: 1 }), c(2, 5, { held: true, idle: 2 }), c(3, 13, { hitAgo: 0.5 })])].sort()).toEqual([1, 2]);
    expect(HIT_FIRST).toBeGreaterThan(0);
  });
  it('gives a boss in the fight one slot, so its crew come one at a time', () => {
    const s = assignSlots([c(1, 6, { boss: true }), c(2, 4), c(3, 6), c(4, 8), c(5, 10)]);
    expect(s.has(1)).toBe(true);
    expect(s.size).toBe(2);
    expect(s.has(2)).toBe(true);
  });
  it('does not count a boss far off until it closes in', () => {
    const s = assignSlots([c(1, BOSS_ENGAGE + 20, { boss: true }), c(2, 4), c(3, 6), c(4, 8)]);
    expect([...s].filter((u) => u !== 1).sort()).toEqual([2, 3]);
  });
  it('waiting foes circle 6-10 m off', () => {
    expect(holdRadius(0)).toBe(HOLD_NEAR);
    expect(holdRadius(1)).toBe(HOLD_FAR);
    expect(HOLD_NEAR).toBe(8);
    expect(HOLD_FAR).toBe(12);
  });
  it('a pull in bands 1-6 rouses at most three; higher bands are not capped', () => {
    expect(ROUSE_CAP).toBe(3);
    expect(mayRouse(2, 2)).toBe(true);
    expect(mayRouse(5, 3)).toBe(false);
    expect(mayRouse(8, 9)).toBe(true);
  });
  it('a wild foe leashes at 25 m from home', () => {
    expect(LEASH).toBe(25);
    expect(leashOf(40, true)).toBe(25);
    expect(leashOf(14, true)).toBe(14);
    expect(leashOf(200, false)).toBe(200);
  });
});

// ---------------------------------------------------------------- in the sim
const world = new GameWorld();
const PAD = new Vector3(-3, 3.0, 172); // Mossback landing: flat dry land outside any settlement

function sim(level: number): Sim {
  const s = makeSim({ level, world, seed: 3 });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  s.player.pos.copy(PAD);
  return s;
}
function ring(s: Sim, id: EnemyId, n: number, r: number, level: number, aggro = true): Enemy[] {
  const out: Enemy[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(s.combat.spawn(id, PAD.x + Math.sin(a) * r, PAD.y, PAD.z + Math.cos(a) * r, { level, aggro }) as Enemy);
  }
  return out;
}
const swinging = (s: Sim) => s.combat.enemies.filter((e) => e.alive && (e.ai === 'windup' || e.ai === 'attack')).length;

describe('attack slots in a fight', () => {
  it('six roused pirates: at most two swing, the rest circle 6-10 m off', () => {
    const s = sim(8);
    s.player.invulnerable = true;
    const foes = ring(s, 'cutthroat', 6, 4, 8);
    let maxSwing = 0, maxSlotted = 0;
    const waitDist: number[] = [];
    s.step(20, 1 / 60, () => {
      maxSwing = Math.max(maxSwing, swinging(s));
      maxSlotted = Math.max(maxSlotted, foes.filter((e) => e.atkSlot).length);
      if (s.t > 6) for (const e of foes) if (e.alive && !e.atkSlot && e.ai === 'circle') waitDist.push(Math.hypot(e.pos.x - s.player.pos.x, e.pos.z - s.player.pos.z));
    });
    expect(maxSwing).toBeGreaterThan(0);
    expect(maxSwing).toBeLessThanOrEqual(2);
    expect(maxSlotted).toBe(2);
    expect(s.combat.fight.peakRoused).toBe(6);
    expect(waitDist.length).toBeGreaterThan(100);
    const sorted = waitDist.sort((a, b) => a - b), med = sorted[sorted.length >> 1];
    expect(med).toBeGreaterThan(HOLD_NEAR - 1.5);
    expect(med).toBeLessThan(HOLD_FAR + 1.5);
  });

  it('a level 1-3 hero is swung at by one at a time', () => {
    const s = sim(2);
    s.player.invulnerable = true;
    ring(s, 'sandCrab', 4, 3, 2);
    let maxSwing = 0;
    s.step(15, 1 / 60, () => { maxSwing = Math.max(maxSwing, swinging(s)); });
    expect(maxSwing).toBe(1);
  });

  it('a boss takes one slot: its crew swing one at a time', () => {
    const s = sim(12);
    s.player.invulnerable = true;
    const boss = s.combat.spawn('captainScuttle', PAD.x, PAD.y, PAD.z - 3, { aggro: true }) as Enemy;
    const crew = ring(s, 'gullCorsair', 3, 5, 11).map((e) => { e.tag = 'boss:test'; return e; });
    let maxCrew = 0;
    s.step(12, 1 / 60, () => { maxCrew = Math.max(maxCrew, crew.filter((e) => e.alive && (e.ai === 'windup' || e.ai === 'attack')).length); });
    expect(boss.alive).toBe(true);
    expect(maxCrew).toBe(1);
  });

  it('a pull in bands 1-6 rouses at most three', () => {
    const s = sim(5);
    s.player.invulnerable = true;
    s.player.pos.set(PAD.x + 30, PAD.y, PAD.z); // out of sight
    const camp = ring(s, 'sandCrab', 6, 2.5, 4, false);
    s.step(0.5);
    // walk up to the camp: it notices (and calls its mates) but no more than three come
    s.step(6, 1 / 60, () => { s.player.pos.set(PAD.x + 3, PAD.y, PAD.z); });
    expect(camp.filter((e) => e.aggro).length).toBe(ROUSE_CAP);
    // hitting a sleeper always wakes it
    const sleeper = camp.find((e) => !e.aggro)!;
    s.combat.damageEnemy(sleeper, 1, false, 'slash', sleeper.pos.clone(), new Vector3(1, 0, 0), 0, null);
    expect(sleeper.aggro).toBe(true);
  });

  it('a wild foe gives up 25 m from home', () => {
    const s = sim(5);
    s.player.invulnerable = true;
    const hawk = s.combat.spawn('cutthroat', PAD.x, PAD.y, PAD.z, { level: 8, aggro: true }) as Enemy;
    expect(hawk.leash).toBeGreaterThan(LEASH);
    let far = 0;
    // run off: it follows, then turns back by 25 m from home
    s.step(14, 1 / 60, () => {
      const d = Math.hypot(hawk.pos.x - hawk.home.x, hawk.pos.z - hawk.home.z);
      far = Math.max(far, d);
      const x = hawk.pos.x + 4, z = hawk.pos.z;
      s.player.pos.set(x, s.world.groundAt(x, z, hawk.pos.y + 3), z);
    });
    expect(hawk.aggro).toBe(false);
    expect(far).toBeLessThan(LEASH + 2);
  });
});

// Halfway review M7: "never more than two attackers", for every kind the zone has, where it lives, six roused at once and
// two of them elites; and beside every boss, his own calls included.
describe('never more than two strike at once', () => {
  const harms = (s: Sim) => s.combat.enemies.filter((e) => e.alive && !!e.cur && (e.cur.dmg > 0 || !!e.cur.next) && (e.ai === 'windup' || e.ai === 'attack')).length;
  const slots = generateSlots(world);
  for (const r of ROSTER) {
    it(`six of ${r.id}`, () => {
      const at = slots.find((q) => q.defId === r.id)!, s = sim(at.band[1] + 3);
      if (at.nocturnal) s.world.env.dayPhase = 0.8;
      if (r.habitat === 'water') { s.player.mode = 'swim'; s.player.submerged = true; }
      s.player.invulnerable = true;
      s.player.pos.set(at.x, at.y, at.z);
      for (let i = 0; i < 6; i++) s.combat.spawn(r.id, at.x + Math.sin(i) * 3, at.y, at.z + Math.cos(i) * 3, { level: at.band[1], elite: i > 3, aggro: true });
      let most = 0;
      s.step(20, 1 / 60, () => { most = Math.max(most, harms(s)); });
      expect(most).toBeGreaterThan(0);
      expect(most).toBeLessThanOrEqual(2);
    });
  }
  for (const l of [...echoLairs(world), bossLairs(world.terrain).find((q) => q.id === 'emberTyrant')!]) {
    it(`${l.id}, his crew and three who live near`, () => {
      const s = sim(20);
      if (l.swim) { s.player.mode = 'swim'; s.player.submerged = true; }
      if (l.lowTide) lowTide(s.world);
      s.player.invulnerable = true;
      s.player.pos.set(l.x, l.y, l.z + 7);
      const e = s.combat.spawn(l.id, l.x, l.y, l.z, { tag: 'echo' }) as Enemy;
      for (let i = 0; i < 3; i++) s.combat.spawn(l.swim ? 'trenchAngler' : l.y < -50 ? 'keepMarine' : 'cutthroat', l.x + i * 2 - 2, l.y, l.z + 9, { level: 15, aggro: true });
      let most = 0;
      s.step(40, 1 / 60, () => { if (s.t > 8 && e.hp > e.maxHp * 0.2) e.hp -= e.maxHp * 0.0006; most = Math.max(most, harms(s)); });
      expect(e.phase).toBe(2);
      expect(most).toBe(2);
    });
  }
});
