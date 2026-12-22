// The tide serves the Marigold (halfway review #3), and the marker goes to the right bell (#10).
import { describe, expect, it } from 'vitest';
import { WreckTide } from '../src/game/wreckTide';
import type { Enemy } from '../src/sim/combat/enemy';
import { makeSim } from '../src/sim/combat/testkit';
import { harness } from '../src/sim/quests/testkit';
import { GameWorld } from '../src/world/world';

const DONE = { mq01_ashore: { s: 'done', step: 1, c: [] }, mq02_boat: { s: 'done', step: 0, c: [] }, mq03_lighthouse: { s: 'done', step: 3, c: [] } };
const at = (step: number) => ({ quests: { ...DONE, mq04_wreck: { s: 'active', step, c: [0] } }, flags: ['intro_done', 'boat_ready'] });

function wreck(step: number) {
  const world = new GameWorld(), h = harness(world, { level: 6 });
  h.q.deserialize(at(step));
  h.progress.give('tideBell');
  const tide = new WreckTide({ env: world.env, bus: h.bus, combat: h.combat, quests: h.q, player: h.player });
  const run = (s: number) => { for (let t = 0; t < s; t += 1 / 20) { tide.step(); world.env.step(1 / 20); h.q.step(1 / 20); } };
  return { world, env: world.env, h, run };
}

describe('the tide at the Marigold', () => {
  it('a death, a save or a long way round with the tide in: it is out again within 20 s, and says so once', () => {
    for (const step of [2, 3, 4]) {
      const w = wreck(step);
      w.env.tidePhase = 0.7; // (the sea has come back)
      w.h.player.pos.set(-224, 4, -4); // Stiltwick, where the fallen wake
      w.run(20);
      expect(w.env.lowness, `step ${step}`).toBeGreaterThan(0.99);
      expect(w.h.of('toast').filter((t) => /Marigold/.test(t.text) && /sea/.test(t.text)).length).toBe(1);
    }
  });
  it('it stays out for as long as the step takes, and turns once the chest is open', () => {
    const w = wreck(3);
    w.env.tidePhase = 0.5;
    w.h.player.pos.set(-172, -2.6, 52);
    w.run(900);
    expect(w.env.lowness).toBeGreaterThan(0.99);
    w.h.q.deserialize(at(5));
    w.run(60);
    expect(w.env.lowness).toBeLessThan(0.2);
  });
  it('far away, or before the bell is rung, the sea keeps its own time', () => {
    for (const [step, x] of [[0, -172], [3, 150]] as const) {
      const w = wreck(step);
      w.env.tidePhase = 0.7; w.h.player.pos.set(x, 2, 52);
      w.run(20);
      expect(w.env.lowness).toBeLessThan(0.05);
    }
  });
});

describe('the bell of the first step', () => {
  it('is the Stepping Sands\' own, from Fitch\'s door too, and no other bell counts', () => {
    const w = wreck(0);
    w.h.player.pos.set(-125, 32, -138);
    w.h.q.step(1);
    const m = w.h.q.tracked()!.marker!, sands = w.h.q.interactables.find((i) => i.id === 'bell_sands')!.pos;
    expect(Math.hypot(m.x - sands.x, m.z - sands.z)).toBeLessThan(0.1);
    w.h.q.use('bell_stiltwick');
    expect(w.h.q.questState('mq04_wreck').step).toBe(0);
    w.h.q.use('bell_sands');
    expect(w.h.q.questState('mq04_wreck').step).toBeGreaterThan(0);
  });
});

describe('a boss the main quest asks for', () => {
  it('is at home, however lately it was beaten', () => {
    const s = makeSim({ level: 15 });
    s.player.pos.set(205, 219, 25);
    const mouse = () => s.combat.enemies.find((e) => e.defId === 'emberTyrant' && e.alive) as Enemy | undefined;
    s.step(1);
    const e = mouse()!;
    e.hp = 1; e.invuln = false; s.combat.strike(e.id, 'driftSword', 50, 'slash');
    s.step(3);
    s.player.pos.set(205, 219, -40);
    s.step(5);
    expect(mouse()).toBeUndefined();
    (s.ctx.quests as unknown as { hunts(id: string): boolean }).hunts = (id) => id === 'emberTyrant';
    s.step(1);
    expect(mouse()).toBeDefined();
  });
});
