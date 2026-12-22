// Happenings that call (src/game/life/calls.ts, signal.ts and the runner's rules in
// src/sim/quests/happenings.ts): a signal for each, the Ghost Tide rescue, no happening in a boss
// fight, the flags they leave, and the sailors who come.

import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/world/world';
import { HAPPENINGS } from '../src/sim/quests/content/happenings';
import { harness, type Harness } from '../src/sim/quests/testkit';
import { callsSailors, flagsFor, holdsSailor, siteOf } from '../src/game/life/calls';
import { SIGNAL_COLOR } from '../src/game/life/signal';
import { Sailors } from '../src/game/life/sailors';
import { getTerrain } from '../src/world/terrain';

const world = new GameWorld();
function setup(level: number, x: number, y: number, z: number): Harness {
  const h = harness(world, { level });
  h.ctx.world.env.dayPhase = 0.9;
  h.ctx.world.env.storm.active = false;
  h.player.pos.set(x, y, z);
  h.q.step(0.1);
  return h;
}
const live = (h: Harness, id: string) => h.combat.spawned.filter((s) => s.tag === `hap:${id}` && !h.of('enemy:death').some((d) => d.id === s.id));

describe('happenings that call', () => {
  it('every kind of happening has a signal colour, and its sites are named', () => {
    for (const d of HAPPENINGS) {
      expect(SIGNAL_COLOR[d.type], d.id).toBeTruthy();
      const p = d.sites[0].at ?? d.sites[0].rings?.[0] ?? [0, 0];
      expect(siteOf(d.id, p[0], p[1])?.site, d.id).toBe(d.sites[0].name);
    }
  });

  it('the Ghost Tide is a two-minute, two-wave rescue', () => {
    const def = HAPPENINGS.find((d) => d.id === 'ghost_tide')!;
    expect(def.duration).toBe(120);
    expect(def.waves).toBe(2);
    expect(holdsSailor(def.type)).toBe(true);
    const h = setup(3, -110, 3, 97);
    expect(h.q.startHappening('ghost_tide', 'driftwood_west')).toBe(true);
    const first = live(h, 'ghost_tide');
    for (const s of first) h.kill(s.defId, { id: s.id });
    const second = live(h, 'ghost_tide');
    expect(second.length).toBe(def.perWave);
    expect(h.q.happening).not.toBeNull();
    for (const s of second) h.kill(s.defId, { id: s.id });
    expect(h.of('happening:end')).toMatchObject([{ id: 'ghost_tide', success: true, joined: true }]);
    // and the fail branch: two minutes run out
    const f = setup(3, -110, 3, 97);
    f.q.startHappening('ghost_tide', 'driftwood_west');
    f.step(119);
    expect(f.q.happening).not.toBeNull();
    f.step(2);
    expect(f.of('happening:end')).toMatchObject([{ id: 'ghost_tide', success: false }]);
  });

  it('no happening starts during a boss fight, and a running one is called off', () => {
    const h = setup(3, -70, 2.4, 103);
    h.q.deserialize({ v: 1, quests: { mq01_ashore: { s: 'done' } } });
    (h.combat as { activeBoss: unknown }).activeBoss = { id: 99 };
    h.step(600);
    expect(h.of('happening:start').length).toBe(0);
    (h.combat as { activeBoss: unknown }).activeBoss = null;
    h.step(60);
    expect(h.of('happening:start').length).toBe(1);
    (h.combat as { activeBoss: unknown }).activeBoss = { id: 99 };
    h.step(1);
    expect(h.q.happening).toBeNull();
    expect(h.of('happening:end')).toEqual([]);
  });

  it('a win and a loss leave flags quests can count', () => {
    const set = new Set<string>();
    const win = () => flagsFor('ghost_tide', true, (f) => set.has(f)).forEach((f) => set.add(f));
    win(); win(); win();
    expect([...set]).toEqual(expect.arrayContaining(['hap_won', 'hap_won:ghost_tide', 'hap_won_1', 'hap_won_2', 'hap_won_3']));
    expect(set.has('hap_won_4')).toBe(false);
    expect(flagsFor('pirate_raid', false, () => false)).toEqual(['hap_lost', 'hap_lost:pirate_raid']);
  });

  it('sailors come to shore happenings; the Ghost Tide holds one until it is won', () => {
    expect(['ghosts', 'raid', 'swarm', 'dig'].every(callsSailors)).toBe(true);
    expect(['storm', 'race', 'whale'].some(callsSailors)).toBe(false);
    const T = getTerrain(), s = new Sailors((x, z) => T.upperAt(x, z), 4);
    const at = { x: -110, z: 97 };
    const held = s.capture(at.x, at.z, 120, 'Ghost Tide')!;
    const came = s.summon(at.x, at.z, 120, 'Ghost Tide', 2);
    expect(came).not.toContain(held);
    for (let t = 0; t < 100; t += 0.25) s.step(0.25, { hx: 0, hz: 0, night: true, time: t });
    expect(held.held).toBe(true);
    expect(Math.hypot(held.x - at.x, held.z - at.z)).toBeLessThan(3);
    expect(held.swings).toBe(0);
    for (const p of came) expect(Math.hypot(p.x - at.x, p.z - at.z), p.def.id).toBeLessThan(18);
    s.release(true);
    expect(held.held).toBe(false);
    expect(held.cheer).toBeGreaterThan(0);
  });
});
