// The Sandpiper must never get pinned nose-on against a pier: a stick pointing anywhere gets
// the boat going that way. The camp pier's collision (a thin deck slab) is rebuilt here from
// the numbers in render/sites.ts, since headless physics has terrain only.

import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, Physics } from '../src/game/physics';
import { PlayerController } from '../src/game/player';
import { Systems } from '../src/game/systems';
import { EventBus } from '../src/sim/bus';
import type { CombatApi, SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { createQuests } from '../src/sim/quests';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

const DT = 1 / 60;
const T = getTerrain();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
let physics: Physics;

// the camp pier: from (-58.5, 111.5) toward (-49, 121), 13 m long, 2.2 m wide, deck top at 1.75
const P0 = { x: -58.5, z: 111.5 };
const PYAW = Math.atan2(-49 - P0.x, 121 - P0.z);
const U = { x: Math.sin(PYAW), z: Math.cos(PYAW) };
const PIER_END = { x: P0.x + U.x * 13, z: P0.z + U.z * 13 };

beforeAll(async () => {
  await initPhysics();
  physics = new Physics(T);
  physics.addBox(P0.x + U.x * 6.5, 1.75 - 0.09, P0.z + U.z * 6.5, 1.1, 0.09, 6.5, PYAW);
  physics.sync();
});

function rig(tidePhase = 0) {
  const env = new Env();
  env.tidePhase = tidePhase;
  env.dayPhase = 0.3;
  const world = new GameWorld(env, T);
  world.solids = physics;
  const bus = new EventBus();
  const combat = { inCombat: false, setPeace() {} };
  const ctx = { bus, world, combat, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress }); ctx.player = p;
  const quests = createQuests(ctx); ctx.quests = quests;
  const sys = new Systems({ world, physics, bus, player: p, progress, combat: combat as unknown as CombatApi, quests, storage: null });
  progress.give('boat');
  sys.preStep(DT);
  const boat = sys.boat!;
  const run = (seconds: number, mx: number, mz: number) => {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n; i++) {
      env.step(DT);
      physics.update(DT);
      sys.steerToward(mx, mz, false);
      sys.preStep(DT);
      p.step(DT, { moveX: 0, moveZ: 0, sprint: false, jumpPressed: false, jumpHeld: false, dodgePressed: false, vertical: 0, camYaw: 0, camPitch: 0 });
      sys.step(DT);
    }
  };
  return { sys, boat, p, run };
}

describe('the Sandpiper at the camp pier', () => {
  const cases = [
    ['high tide, bow on the pier end', 0, 3.4],
    ['mid tide, bow on the pier end', 0.25, 3.4],
    ['low tide, bow on the pier end', 0.5, 3.4],
    ['high tide, at the boat home (-49, 121) nosed into the pier', 0, 0],
    ['mid tide, at the boat home nosed into the pier', 0.3, 0],
  ] as const;
  for (const [label, tide, off] of cases) {
    it(`backs off the pier and heads out to sea (${label})`, () => {
      const r = rig(tide);
      // facing the pier, bow touching (or under) it
      const cx = off ? PIER_END.x + U.x * off : -49, cz = off ? PIER_END.z + U.z * off : 121;
      r.boat.place(cx, cz, Math.atan2(-U.x, -U.z));
      // push into it for a second first, as a player would
      r.p.mount(r.boat);
      r.run(1, -U.x * 0.3, -U.z * 0.3);
      expect(r.sys.sailing).toBe(true);
      const want = Math.atan2(U.x, U.z);
      r.run(4, U.x, U.z);
      const d = Math.hypot(r.boat.pos.x - cx, r.boat.pos.z - cz);
      expect(d).toBeGreaterThan(8);
      expect(Math.abs(wrap(r.boat.yaw - want))).toBeLessThan((30 * Math.PI) / 180);
    });
  }

  it('turns round within ~2 s for a stick pointing anywhere in open water', () => {
    const r = rig();
    r.boat.place(40, 20, 0);
    r.p.mount(r.boat);
    for (const a of [Math.PI, -Math.PI * 0.6, Math.PI * 0.55, 0]) {
      r.run(2.5, Math.sin(a), Math.cos(a));
      expect(Math.abs(wrap(r.boat.yaw - a)), `heading ${a.toFixed(2)}`).toBeLessThan(0.45);
    }
  });

  it('slides along the pier instead of pinning when driven into it at an angle', () => {
    const r = rig();
    // beside the pier's middle, bow angled 45 degrees into it
    const side = { x: U.z, z: -U.x };
    const mx = P0.x + U.x * 7 + side.x * 4, mz = P0.z + U.z * 7 + side.z * 4;
    const yaw = Math.atan2(-side.x + U.x, -side.z + U.z);
    r.boat.place(mx, mz, yaw);
    r.p.mount(r.boat);
    // stick held along the pier toward its end
    r.run(4, U.x, U.z);
    const along = (r.boat.pos.x - mx) * U.x + (r.boat.pos.z - mz) * U.z;
    expect(along).toBeGreaterThan(8);
  });
});
