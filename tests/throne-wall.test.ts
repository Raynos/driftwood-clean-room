// Nobody may ever be shut in the wall of water round the Throne before it opens (halfway review #1).
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import { ringAt, ThroneWall } from '../src/game/throneWall';
import { RING_FLOOR, RING_R } from '../src/render/deep/throneState';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { Env } from '../src/world/env';
import { CEIL } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

const DT = 1 / 60, T = getTerrain();
let physics: Physics;
beforeAll(async () => { await initPhysics(); physics = new Physics(T); });

function rig() {
  const env = new Env(), world = new GameWorld(env, T), bus = new EventBus();
  world.solids = physics;
  const ctx = { bus, world, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress }); ctx.player = p;
  const wall = new ThroneWall(physics, p), I = emptyIntent();
  const run = (s: number, stands: boolean, each: () => boolean | void = () => {}) => {
    for (let i = 0; i < s * 60; i++) { Object.assign(I, emptyIntent()); if (each()) return i / 60; env.step(DT); physics.update(DT); wall.step(stands); p.step(DT, I); }
    return s;
  };
  return { p, wall, I, run, done: () => { p.teleport(60, -200, 60); wall.step(false); } };
}
const r = (p: { pos: { x: number; z: number } }) => Math.hypot(p.pos.x, p.pos.z);

describe('the wall of water round the Throne', () => {
  for (const [x, z] of [[7, -2], [0, 0], [-9, 4], [14, 0], [0, -19]] as const) {
    it(`a swimmer who falls through the sea's floor at (${x}, ${z}), holding the stick inward, lands outside it`, () => {
      const g = rig();
      g.p.teleport(x, CEIL + 4, z);
      g.run(40, true, () => {
        const d = Math.max(0.01, r(g.p));
        g.I.moveX = -g.p.pos.x / d; g.I.moveZ = -g.p.pos.z / d; g.I.vertical = -1;
        return g.p.mode === 'ground';
      });
      expect(g.p.mode).toBe('ground');
      g.run(1, true);
      expect(r(g.p)).toBeGreaterThan(RING_R + 0.5);
      g.done();
    });
  }
  it('put down inside it (a save, Unstuck, a teleport), he is outside within 2 s and it closes behind him', () => {
    const g = rig();
    for (const [x, z] of [[0, 4], [7, -2], [0, -6]] as const) {
      g.run(0.5, true); // (it stands, closed)
      g.p.teleport(x, physics.groundAt(x, z, RING_FLOOR + 3)! + 0.05, z);
      g.run(2, true);
      expect(r(g.p), `${x}, ${z}`).toBeGreaterThan(RING_R + 0.5);
      g.run(1, true);
      expect(g.wall.up).toBe(true);
    }
    g.done();
  });
  it('from outside it is a wall, all the way round', () => {
    const g = rig();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, x = Math.sin(a) * 15, z = Math.cos(a) * 15;
      g.p.teleport(x, physics.groundAt(x, z, RING_FLOOR + 3)! + 0.05, z);
      let near = 99;
      g.run(4, true, () => { const d = r(g.p); near = Math.min(near, d); g.I.moveX = -g.p.pos.x / d; g.I.moveZ = -g.p.pos.z / d; g.I.sprint = true; if (i % 2) g.I.jumpPressed = true; });
      expect(near).toBeGreaterThan(RING_R);
    }
    g.done();
  });
  it('open, it leaves everybody alone', () => {
    const g = rig();
    g.p.teleport(0, physics.groundAt(0, 4, RING_FLOOR + 3)! + 0.05, 4);
    g.run(2, false);
    expect(r(g.p)).toBeLessThan(5);
    expect(g.wall.up).toBe(false);
    g.done();
  });
  it('is as wide as it is drawn: a pipe at the floor, a trumpet under the sky', () => {
    expect(ringAt(0)).toBe(RING_R); expect(ringAt(90)).toBe(RING_R); expect(ringAt(132)).toBeCloseTo(RING_R * 1.9, 1);
  });
});
