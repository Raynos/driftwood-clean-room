// The currents laid in the world (src/world/currentLines.ts) are ridden here by the game's own body among the
// browser's solids: hands off from its mouth, each carries a swimmer to its end. The way down into the Trench takes
// hold of whoever dives at the buoy, at any tide, and sets them down out of the Pearl Warden's sight.
import { beforeAll, describe, expect, it } from 'vitest';
import { Currents } from '../src/game/currents';
import { initPhysics, type Physics } from '../src/game/physics';
import { emptyIntent, PlayerController, type PlayerIntent } from '../src/game/player';
import { SWIM_TUNING } from '../src/game/swim';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { LAIRS } from '../src/sim/combat/spawner';
import { createProgress } from '../src/sim/progress';
import { CURRENT_LINES, TRENCH_MOUTH } from '../src/world/currentLines';
import { Env } from '../src/world/env';
import { PLACES } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

const DT = 1 / 60, T = getTerrain(), C = new Currents(CURRENT_LINES);
let physics: Physics;
beforeAll(async () => { await initPhysics(); physics = (await browserSolids(T)).physics; }, 120000);

function swimmer(x: number, y: number | null, z: number, tide: number) {
  const env = new Env(); env.tidePhase = tide;
  const world = new GameWorld(env, T); world.solids = physics;
  const bus = new EventBus();
  const ctx = { bus, combat: { inCombat: false }, player: { submerged: false }, world, quests: {}, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress });
  p.swim.currents = C;
  p.teleport(x, y ?? world.sea.surfaceAt(x, z) - SWIM_TUNING.floatDepth, z, 0);
  const run = (secs: number, it: Partial<PlayerIntent>, each: () => boolean | void): number => {
    const n = Math.round(secs / DT);
    for (let i = 0; i < n; i++) { physics.update(DT); p.step(DT, { ...emptyIntent(), ...it }); if (each()) return (i + 1) * DT; }
    return Infinity;
  };
  return { p, run };
}

describe('riding the currents', () => {
  for (const c of C.list) for (const [name, tide] of [['low', 0.5], ['high', 0]] as const) {
    it(`${c.id} carries a swimmer all its way with the hands off, at ${name} tide`, () => {
      const from = c.pts[2], s = swimmer(from.x, from.y - 0.9, from.z, tide), end = c.pts[c.pts.length - 1];
      const half = c.pts[Math.floor(c.pts.length / 2)];
      const near = (q: { x: number; y: number; z: number }, d: number) => () => Math.hypot(s.p.pos.x - q.x, s.p.pos.y + 0.9 - q.y, s.p.pos.z - q.z) < d;
      const t = s.run((c.length / c.speed) * 1.4 + 6, {}, near(half, c.radius)) + s.run((c.length / c.speed) * 1.4 + 6, {}, near(end, 9));
      console.log(`[current] ${c.id} ${name}: ${t.toFixed(1)} s for ${c.length.toFixed(0)} m`);
      expect(t).toBeLessThan((c.length / c.speed) * 1.5 + 4);
    });
  }

  it('the dive buoy rides over the mouth of the way down, on both legs of the quest', () => {
    for (const id of ['trench', 'palace']) { const p = PLACES.find((q) => q.id === id)!; expect(Math.hypot(p.x - TRENCH_MOUTH.x, p.z - TRENCH_MOUTH.z), id).toBeLessThan(3); }
  });
  for (const from of ['trench', 'palace']) for (const [name, tide] of [['low', 0.5], ['high', 0]] as const) it(`a dive at the buoy (${from}) is taken down to the Trench's floor, at ${name} tide`, () => {
    const at = PLACES.find((q) => q.id === from)!, s = swimmer(at.x, null, at.z, tide), lair = LAIRS.find((l) => l.defId === 'pearlWarden')!;
    s.run(1.2, { vertical: -1 }, () => {});
    let close = Infinity;
    const floor = T.lowerAt(lair.x, lair.z);
    const t = s.run(45, {}, () => { close = Math.min(close, Math.hypot(s.p.pos.x - lair.x, s.p.pos.y - floor - 2, s.p.pos.z - lair.z)); return s.p.pos.y < -228; });
    expect(t).toBeLessThan(35);
    expect(close).toBeGreaterThan(21); // (she notices at 18 m)
  });
});
