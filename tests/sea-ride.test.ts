// The swell the game rides (world/sea.ts rideSwell): big on open water, small over shoals, none at a jetty, and a
// hull and a swimmer ride it without being thrown about.
import { beforeAll, describe, expect, it } from 'vitest';
import { Boat, BOAT_TUNING } from '../src/game/boat';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController, type PlayerEvent, type PlayerIntent } from '../src/game/player';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

const DT = 1 / 60;
const T = getTerrain();
let physics: Physics;
beforeAll(async () => {
  await initPhysics();
  physics = new Physics(T);
});

/** open water between the Crown Stones and Driftwood Isle (the sunset-sea frame sails here) */
const OPEN = { x: -40, z: 30 };
/** every jetty's end and Port Barnacle's quay */
const JETTIES: [string, number, number][] = [
  ["Castaway Camp's jetty", -49.3, 120.7], ["Stiltwick's dock", -200.5, -4], ['the east pier', 9, -170.5], ['the west pier', -8, -170.5],
  ["Port Barnacle's quay", 0, -184], ["Skull Cove's jetty", 84.3, -46.5], ['Emberpeak landing', 129.5, 22], ['Mossback landing', -3, 151],
  ["Hermit's Islet", -198, 209],
];

function range(world: GameWorld, env: Env, x: number, z: number, secs = 120): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (let t = 0; t < secs; t += 0.1) { env.time = t; const s = world.sea.surfaceAt(x, z) - world.sea.level; lo = Math.min(lo, s); hi = Math.max(hi, s); }
  return [lo, hi];
}

describe('the swell', () => {
  it('stands 1.5 to 3.5 m from trough to crest on open water, the same for the game and every reader', () => {
    const env = new Env(); env.tidePhase = 0.25;
    const world = new GameWorld(env, T);
    const [lo, hi] = range(world, env, OPEN.x, OPEN.z);
    expect(hi - lo).toBeGreaterThan(1.5);
    expect(hi - lo).toBeLessThan(3.5);
    // the same function every time (deterministic on the sea's clock)
    env.time = 37.5;
    const a = world.sea.surfaceAt(OPEN.x, OPEN.z);
    const w2 = new GameWorld(env, T);
    expect(w2.sea.surfaceAt(OPEN.x, OPEN.z)).toBe(a);
  });

  it('is none at a jetty or in the harbour, at every tide', () => {
    for (const phase of [0, 0.25, 0.5, 0.75]) {
      const env = new Env(); env.tidePhase = phase;
      const world = new GameWorld(env, T);
      const S = world.sea;
      for (const [name, x, z] of JETTIES) {
        expect(S.exposureAt(x, z), name).toBe(0);
        for (let t = 0; t < 60; t += 0.7) expect(S.rideSwell(x, z, t, 30, S.swellAt(x, z)), name).toBe(0);
        // what is left there is the low sine swell under it, damped: a hull lies still against the boards
        const [lo, hi] = range(world, env, x, z, 60);
        expect(hi - lo, name).toBeLessThan(0.9);
      }
    }
  });

  it('is small over a shoal and in Halo Atoll\'s lagoon', () => {
    const env = new Env(); env.tidePhase = 0;
    const world = new GameWorld(env, T);
    const [lo, hi] = range(world, env, 70, 112, 60);
    expect(hi - lo).toBeLessThan(0.4);
  });
});

describe('riding the swell', () => {
  it('a boat heaves with it, pitches and rolls inside the caps, and does not leave it', () => {
    const env = new Env(); env.tidePhase = 0.25;
    const world = new GameWorld(env, T);
    world.solids = physics;
    const boat = new Boat({ world, physics }, OPEN.x, OPEN.z, 0.6);
    let lo = Infinity, hi = -Infinity, maxP = 0, maxR = 0, maxOff = 0;
    const step = (secs: number, throttle: number, steer: number) => {
      for (let i = 0; i < secs / DT; i++) {
        env.step(DT); physics.update(DT);
        boat.step(DT, { throttle, steer, boost: false });
        lo = Math.min(lo, boat.pos.y); hi = Math.max(hi, boat.pos.y);
        maxP = Math.max(maxP, Math.abs(boat.pitch)); maxR = Math.max(maxR, Math.abs(boat.roll));
        if (!boat.airborne) maxOff = Math.max(maxOff, Math.abs(boat.pos.y - world.sea.surfaceAt(boat.pos.x, boat.pos.z)));
      }
    };
    // lying to: she rises and falls with the swell under her
    step(40, 0, 0);
    expect(hi - lo).toBeGreaterThan(1.0);
    expect(maxOff).toBeLessThan(0.6);
    // under way across it, turning
    step(20, 1, 0.5);
    expect(maxP).toBeLessThanOrEqual(BOAT_TUNING.maxPitch);
    expect(maxR).toBeLessThanOrEqual(BOAT_TUNING.maxRoll);
    expect(maxOff).toBeLessThan(0.8);
    expect(boat.grounded).toBe(false);
    expect(boat.speed).toBeGreaterThan(10);
  });

  it('a swimmer on open water floats through a minute of it, still and swimming, and can still dive', () => {
    const env = new Env(); env.tidePhase = 0.25;
    const world = new GameWorld(env, T);
    world.solids = physics;
    const bus = new EventBus();
    const ctx = { bus, combat: { inCombat: false }, player: { submerged: false }, world, quests: {}, rand: Math.random } as unknown as SimContext;
    const progress = createProgress(ctx);
    ctx.progress = progress;
    const p = new PlayerController({ world, physics, bus, progress });
    const events: PlayerEvent[] = [];
    p.onEvent.push((e) => events.push(e));
    let t = 0;
    const run = (secs: number, it: Partial<PlayerIntent> | ((t: number) => Partial<PlayerIntent>), each?: () => void) => {
      for (let i = 0; i < secs / DT; i++) { env.step(DT); physics.update(DT); p.step(DT, { ...emptyIntent(), ...(typeof it === 'function' ? it(t) : it) }); t += DT; each?.(); }
    };
    p.teleport(OPEN.x, world.sea.surfaceAt(OPEN.x, OPEN.z) - 1, OPEN.z, 0);
    run(2, {});
    expect(p.mode).toBe('swim');
    events.length = 0;
    const check = () => {
      expect(p.mode).toBe('swim');
      expect(p.submerged).toBe(false);
      expect(p.underwater).toBe(false);
    };
    run(60, {}, check);
    // (round and round in open water, the stick held)
    run(60, (t) => ({ moveX: Math.sin(t * 0.3), moveZ: Math.cos(t * 0.3) }), check);
    for (const bad of ['land', 'splash', 'fallReset', 'dive'] as const) expect(events.some((e) => e.type === bad), bad).toBe(false);
    // the dive still takes her under, and she comes back up
    run(1.5, { vertical: -1 });
    expect(p.underwater).toBe(true);
    run(10, { vertical: 1 }, () => {});
    expect(p.underwater).toBe(false);
    run(1.5, {});
    expect(p.submerged).toBe(false);
  });
});
