import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController, type PlayerEvent, type PlayerIntent } from '../src/game/player';
import { restPitch, SWIM_TUNING } from '../src/game/swim';
import { Currents } from '../src/game/currents';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

// Plan 5.5: turning round takes 0.3 s and letting go glides; a thumb at rest never sinks the swimmer; just
// under the surface is a place to swim, not a line to be popped back over; ledges are hauled out onto.
const DT = 1 / 60, T = getTerrain(), SEA = { x: 20, z: 60 };
let physics: Physics;
beforeAll(async () => { await initPhysics(); physics = new Physics(T); });

function swimmer(depth: number, yaw = 0) {
  const env = new Env(); env.tidePhase = 0.25;
  const world = new GameWorld(env, T); world.solids = physics;
  const bus = new EventBus();
  const ctx = { bus, combat: { inCombat: false }, player: { submerged: false }, world, quests: {}, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress });
  const events: PlayerEvent[] = []; p.onEvent.push((e) => events.push(e));
  p.teleport(SEA.x, world.sea.surfaceAt(SEA.x, SEA.z) - SWIM_TUNING.floatDepth - depth, SEA.z, yaw);
  const run = (secs: number, it: Partial<PlayerIntent> = {}, each?: (i: number) => boolean | void): number => {
    const n = Math.round(secs / DT);
    for (let i = 0; i < n; i++) { env.step(DT); physics.update(DT); p.step(DT, { ...emptyIntent(), ...it }); if (each?.(i)) return (i + 1) * DT; }
    return n * DT;
  };
  run(0.5);
  return { p, world, env, events, run };
}

describe('strokes', () => {
  for (const [name, depth, sprint] of [['under', 5, false], ['under, sprinting', 5, true], ['afloat', 0, false], ['afloat, sprinting', 0, true]] as const) {
    it(`${name}: turns round in 0.3 s, and glides when let go`, () => {
      const s = swimmer(depth);
      s.run(1.5, { moveZ: 1, sprint });
      const top = s.p.vel.z;
      expect(top).toBeGreaterThan(4);
      const t = s.run(1, { moveZ: -1, sprint }, () => s.p.vel.z <= -0.9 * top);
      expect(t).toBeLessThanOrEqual(0.36);
      expect(t).toBeGreaterThan(0.2); // water, not a switch
      s.run(1, { moveZ: -1, sprint });
      const z0 = s.p.pos.z, stop = s.run(3, {}, () => Math.abs(s.p.vel.z) < 0.1 * top);
      expect(z0 - s.p.pos.z).toBeGreaterThan(top * 0.3);
      expect(z0 - s.p.pos.z).toBeLessThan(top * 0.6);
      expect(stop).toBeGreaterThan(0.6);
      expect(stop).toBeLessThan(1.3);
    });
  }
});

describe('hands off', () => {
  it('a lens at rest is level, from anywhere it comes to rest; a real look down or up still steers', () => {
    for (const p of [-0.3, -0.2, -0.16, 0]) expect(Math.abs(restPitch(p, false))).toBe(0);
    expect(restPitch(-0.7, false)).toBeLessThan(-0.4);
    expect(restPitch(0.4, false)).toBeGreaterThan(0.4);
    expect(Math.abs(restPitch(0.03, true))).toBe(0);
    expect(restPitch(-0.5, true)).toBeCloseTo(-0.46, 1);
  });
  it('neither sinks nor rises: still, and swimming ahead with the lens at rest', () => {
    const s = swimmer(5);
    const y = s.p.pos.y;
    s.run(10);
    expect(Math.abs(s.p.pos.y - y)).toBeLessThan(0.05);
    s.run(8, { moveZ: 1, camPitch: restPitch(-0.16, false) });
    expect(Math.abs(s.p.pos.y - y)).toBeLessThan(0.1);
  });
});

describe('just under the surface', () => {
  it('swims there for ten seconds of swell without coming up, and comes up when asked', () => {
    const s = swimmer(1.2);
    s.run(0.4, { vertical: -1 });
    expect(s.p.underwater).toBe(true);
    let up = 0, deep = 0, n = 0;
    s.run(3, { moveZ: 1, camPitch: 0.15 });
    s.run(10, { moveZ: 1, camPitch: 0.1 }, () => { n++; if (!s.p.underwater) up++; if (s.world.sea.surfaceAt(s.p.pos.x, s.p.pos.z) - s.p.pos.y - 1.6 > 1.2) deep++; });
    expect(up).toBe(0);
    expect(deep / n).toBeLessThan(0.1);
    expect(s.p.swim.motion.skim).toBe(true);
    const t = s.run(2, { vertical: 1 }, () => !s.p.underwater);
    expect(t).toBeLessThan(0.6);
  });
});

describe('a hole opening in the sea', () => {
  it('lets the swimmer fall into it at a sane speed (the lid under the surface once made it infinite)', () => {
    const s = swimmer(5), sea = s.world.sea, at = sea.surfaceAt.bind(sea);
    s.run(1, { moveZ: 0.4 });
    (sea as unknown as { surfaceAt: unknown }).surfaceAt = () => -Infinity;
    let top = 0;
    s.run(0.5, {}, () => { top = Math.max(top, s.p.vel.length()); expect(Number.isFinite(s.p.vel.lengthSq())).toBe(true); });
    expect(top).toBeLessThan(25); // a fall under gravity
    expect(Math.hypot(s.p.pos.x - SEA.x, s.p.pos.z - SEA.z)).toBeLessThan(6);
    (sea as unknown as { surfaceAt: unknown }).surfaceAt = at;
  });
});

describe('hauling out', () => {
  it('a push at a ledge a metre over the water puts the hero on it; a wall too high does not', () => {
    for (const [h, onto] of [[1, true], [2.4, false]] as const) {
      const s = swimmer(0), y = s.world.sea.level;
      const box = physics.addBox(SEA.x, y + h - 3, SEA.z + 6, 3, 3, 3);
      physics.update(DT);
      s.run(4, { moveZ: 1 }, () => s.p.mode === 'ground');
      expect(s.p.mode, `ledge ${h} m`).toBe(onto ? 'ground' : 'swim');
      expect(s.events.some((e) => e.type === 'haul')).toBe(onto);
      if (onto) { expect(s.p.pos.y).toBeGreaterThan(y + h - 0.1); expect(s.p.swim.motion.outBy).toBe('haul'); s.run(0.5); expect(s.p.mode).toBe('ground'); }
      physics.remove(box); physics.update(DT);
    }
  });
});

describe('what the animation reads', () => {
  it('speed, turn, bank, stroke, dash and the ways in', () => {
    const s = swimmer(5), M = s.p.swim.motion;
    expect(M.under).toBe(true);
    s.run(1, { moveZ: 1 });
    expect(M.speed).toBeGreaterThan(4.5); expect(M.effort).toBeGreaterThan(0.6);
    let turn = 0, bank = 0;
    s.run(0.2, { moveX: 1 }, () => { turn = Math.max(turn, Math.abs(M.turnRate)); bank = Math.max(bank, Math.abs(M.bank)); });
    expect(turn).toBeGreaterThan(3); expect(bank).toBeGreaterThan(0.12);
    const n0 = s.events.filter((e) => e.type === 'stroke').length;
    s.run(4, { moveX: 1 });
    expect(s.events.filter((e) => e.type === 'stroke').length - n0).toBeGreaterThanOrEqual(3);
    s.run(DT, { moveX: 1, dodgePressed: true }); expect(M.dash).toBeGreaterThanOrEqual(0);
    s.p.teleport(SEA.x, 25, SEA.z); s.run(3, {}, () => s.p.mode === 'swim');
    expect(M.inBy).toBe('plunge'); expect(M.sinceIn).toBeLessThan(0.1);
  });
});

describe('a current', () => {
  const lay = (s: ReturnType<typeof swimmer>, speed = 8) => {
    const y = s.p.pos.y + 0.9;
    s.p.swim.currents = new Currents([{ id: 'test', points: [[SEA.x, y, SEA.z - 4], [SEA.x, y, SEA.z + 20], [SEA.x, y, SEA.z + 44]], radius: 5, speed }]);
  };
  it('carries a swimmer with the hands off, near its middle, and sets them down at the end', () => {
    const s = swimmer(5); s.p.pos.x += 2; lay(s);
    const z = s.p.pos.z;
    s.run(3);
    expect(s.p.vel.z).toBeGreaterThan(6.5);
    expect(s.p.pos.z - z).toBeGreaterThan(15);
    expect(Math.abs(s.p.pos.x - SEA.x)).toBeLessThan(1);
    expect(s.p.swim.motion.current).toBe('test');
    expect(s.p.swim.motion.speed).toBeLessThan(0.5); // its own strokes: none
    s.run(8);
    expect(s.p.swim.motion.current === '' || s.p.swim.motion.carried < 0.3).toBe(true);
    expect(s.p.vel.length()).toBeLessThan(1.5);
  });
  it('a stroke across it gets out, and a stroke along it goes faster', () => {
    const s = swimmer(5); lay(s, 10);
    s.run(1);
    const t = s.run(4, { moveX: 1 }, () => s.p.swim.motion.current === '');
    expect(t).toBeLessThan(2);
    const q = swimmer(5); lay(q);
    q.run(1.5, { moveZ: 1 });
    expect(q.p.vel.z).toBeGreaterThan(11);
  });
  it('one switched off carries nothing', () => {
    const s = swimmer(5); lay(s); s.p.swim.currents!.set('test', false);
    s.run(2);
    expect(s.p.vel.length()).toBeLessThan(0.05);
  });
});
