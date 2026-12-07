// The edge arc (review M7, BORROW-R1 1): every blow from a foe off the screen is preceded by a warning
// at the screen's edge for at least 0.6 s. Pure clock first, then whole fights in the sim.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { calmWorld, makeSim } from '../src/sim/combat/testkit';
import { EDGE_LEAD, edgeWarn, landsIn, leadFor, shotLeft } from '../src/sim/combat/threat-logic';
import type { EnemyId } from '../src/data/roster';

describe('blow clock (pure)', () => {
  const swing = { windup: 0.5, active: 0.2, fx: 'melee', dmg: 1 };
  it('a swing lands as its active frames open', () => {
    expect(landsIn(swing, 0.2, 2)).toBeCloseTo(0.3);
    expect(landsIn(swing, -0.3, 2)).toBeCloseTo(0.8); // during a lead
    expect(landsIn(swing, 0.55, 2)).toBeNull();
  });
  it('a leap lands at the end of its flight; a shot when it has flown; a bomb when its fuse burns', () => {
    expect(landsIn({ windup: 0.6, active: 0.5, fx: 'leap', dmg: 1 }, 0.3, 4)).toBeCloseTo(0.8);
    expect(landsIn({ windup: 0.5, active: 0.1, fx: 'proj', dmg: 1, proj: { speed: 20 } }, 0, 11)).toBeCloseTo(1.0);
    expect(landsIn({ windup: 0.5, active: 0.1, fx: 'proj', dmg: 1, proj: { speed: 20, lob: 1, fuse: 0.5 } }, 0.25, 8)).toBeCloseTo(1.75);
    expect(landsIn({ windup: 0.5, active: 0, fx: 'buff', dmg: 0 }, 0, 1)).toBeNull();
  });
  it('a shot on course reaches the hero; one going by does not', () => {
    expect(shotLeft(0, 1, 0, 10, 0, 0, 5.6, 1, 0, 0.6)).toBeCloseTo(0.5);
    expect(shotLeft(0, 1, 0, 10, 0, 0, -5, 1, 0)).toBeNull();
    expect(shotLeft(0, 1, 0, 10, 0, 0, 5, 1, 4)).toBeNull();
  });
  it('the edge shows a blow off the screen in its last 0.65 s only', () => {
    expect(EDGE_LEAD).toBeGreaterThanOrEqual(0.6);
    expect(edgeWarn(0.3, false)).toBe(true);
    expect(edgeWarn(0.3, true)).toBe(false);
    expect(edgeWarn(EDGE_LEAD + 0.05, false)).toBe(false);
    expect(edgeWarn(-0.01, false)).toBe(false);
  });
  it('a quick blow from off the screen waits out a lead; one in view never does', () => {
    expect(leadFor(0.45, true)).toBeCloseTo(EDGE_LEAD - 0.45);
    expect(leadFor(0.45, false)).toBe(0);
    expect(leadFor(1.2, true)).toBe(0);
  });
});

const world = new GameWorld();
const PAD = new Vector3(-3, 3.0, 172);

describe('every off-screen blow is warned 0.6 s ahead', () => {
  for (const [id, level] of [['cutthroat', 8], ['sandCrab', 4], ['biscuitGull', 4], ['powderMonkey', 8], ['bilgeDeckhand', 5], ['ashHawk', 12]] as [EnemyId, number][]) {
    it(id, () => {
      const s = makeSim({ level, world, seed: 9 });
      calmWorld(s.world);
      s.combat.naturalSpawns = false;
      s.combat.offScreen = () => true; // the camera looks the other way
      s.player.pos.copy(PAD);
      const fly = id === 'biscuitGull' || id === 'ashHawk';
      s.combat.spawn(id, PAD.x + 5, PAD.y + (fly ? 7 : 0), PAD.z, { level, aggro: true });
      // since when has a warning been up at the edge, unbroken (a wind-up's arc, then its shot's)?
      let up = -1, warnedAhead = Infinity, hits = 0, lastTaken = 0, lastHitT = -9;
      s.step(25, 1 / 60, () => {
        // (a blow that lands this step left the list this step: read the warning as it stood before)
        if (s.player.taken.length > lastTaken) {
          lastTaken = s.player.taken.length;
          // the later pulses of one blow (a flurry, a double pinch) are the same warning's
          const fresh = s.t - lastHitT > 1.0;
          lastHitT = s.t;
          if (fresh) { hits++; warnedAhead = Math.min(warnedAhead, up < 0 ? 0 : s.t - up); }
        }
        if (s.combat.threats.length) { if (up < 0) up = s.t; } else up = -1;
      });
      expect(hits, `${id} landed hits`).toBeGreaterThan(0);
      expect(warnedAhead, `${id} shortest warning`).toBeGreaterThanOrEqual(0.6 - 1 / 60);
    });
  }

  it('in view, nothing waits: the wind-up is the authored one', () => {
    const s = makeSim({ level: 8, world, seed: 9 });
    calmWorld(s.world);
    s.combat.naturalSpawns = false;
    s.player.pos.copy(PAD);
    const tele: number[] = [];
    s.bus.on('enemy:telegraph', (t) => tele.push(t.duration));
    s.combat.spawn('cutthroat', PAD.x + 3, PAD.y, PAD.z, { level: 8, aggro: true });
    s.step(8);
    const s2 = makeSim({ level: 8, world, seed: 9 });
    calmWorld(s2.world);
    s2.combat.naturalSpawns = false;
    s2.combat.offScreen = () => true;
    s2.player.pos.copy(PAD);
    const tele2: number[] = [];
    s2.bus.on('enemy:telegraph', (t) => tele2.push(t.duration));
    s2.combat.spawn('cutthroat', PAD.x + 3, PAD.y, PAD.z, { level: 8, aggro: true });
    s2.step(8);
    expect(tele.length).toBeGreaterThan(0);
    expect(Math.min(...tele2)).toBeGreaterThanOrEqual(EDGE_LEAD - 1e-6);
    expect(Math.min(...tele)).toBeLessThanOrEqual(Math.min(...tele2));
  });
});
