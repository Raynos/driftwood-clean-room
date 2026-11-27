import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Boat, BOAT_TUNING, type BoatEvent, type BoatInput } from '../src/game/boat';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { Env } from '../src/world/env';
import { MAELSTROM } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

const DT = 1 / 60;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const T = getTerrain();
let physics: Physics;

beforeAll(async () => {
  await initPhysics();
  physics = new Physics(T);
});

function rig(x = 40, z = 20, yaw = 0) {
  const env = new Env();
  env.tidePhase = 0;
  const world = new GameWorld(env, T);
  world.solids = physics;
  const bus = new EventBus();
  const boat = new Boat({ world, physics, bus }, x, z, yaw);
  const events: BoatEvent[] = [];
  boat.onEvent.push((e) => events.push(e));
  const run = (seconds: number, input: Partial<BoatInput> = {}, each?: () => void) => {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n; i++) {
      env.step(DT);
      physics.update(DT);
      boat.step(DT, { throttle: 0, steer: 0, boost: false, ...input });
      each?.();
    }
  };
  return { env, world, bus, boat, events, run };
}

/** min water depth under the hull probes */
function minHullDepth(b: Boat): number {
  let m = Infinity;
  for (const [f, r] of [[2.5, 0], [-2.4, 0], [1.3, 0.95], [1.3, -0.95], [-1.2, 1], [-1.2, -1], [0, 1.05], [0, -1.05]]) {
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    m = Math.min(m, b.depthAt(b.pos.x + fx * f - fz * r, b.pos.z + fz * f + fx * r));
  }
  return m;
}

describe('boat', () => {
  it('floats on the animated surface and sits still', () => {
    const { boat, run, world } = rig(40, 20);
    run(1);
    const start = boat.pos.clone();
    for (let i = 0; i < 40; i++) {
      run(0.1);
      const s = world.sea.surfaceAt(boat.pos.x, boat.pos.z);
      expect(Math.abs(boat.pos.y - s)).toBeLessThan(0.35);
      expect(Math.abs(boat.pitch)).toBeLessThan(0.15);
      expect(Math.abs(boat.roll)).toBeLessThan(0.3);
    }
    expect(Math.hypot(boat.pos.x - start.x, boat.pos.z - start.z)).toBeLessThan(0.05);
    expect(boat.speed).toBe(0);
    expect(boat.sailAmount).toBeLessThan(0.01);
  });

  it('accelerates like a toy to 13 m/s (17 with the big sail), reverses at 3, drifts to a stop', () => {
    const { boat, run } = rig(40, 20, 3.93);
    let t = 0;
    let maxWake = 0;
    run(8, { throttle: 1 }, () => { t += DT; if (boat.speed < 12.9) expect(t).toBeLessThan(3); if (t > 5) maxWake = Math.max(maxWake, boat.wake); });
    expect(boat.speed).toBeCloseTo(13, 1);
    expect(Math.hypot(boat.vel.x, boat.vel.z)).toBeCloseTo(13, 0);
    expect(boat.sailAmount).toBeGreaterThan(0.9);
    expect(maxWake).toBeGreaterThan(0.9);
    // coast down
    let tStop = 0;
    run(15, {}, () => { if (boat.speed > 0) tStop += DT; });
    expect(tStop).toBeGreaterThan(4);
    expect(tStop).toBeLessThan(12);
    expect(boat.speed).toBe(0);
    run(4, { throttle: -1 });
    expect(boat.speed).toBeCloseTo(-3, 2);
    const b2 = rig(40, 20, 3.93);
    b2.boat.bigSail = true;
    b2.run(8, { throttle: 1 });
    expect(b2.boat.speed).toBeCloseTo(17, 1);
  });

  it('turns faster with speed and heels in the turn', () => {
    const { boat, run } = rig(40, 20, 3.93);
    // slow: barely turns
    const y0 = boat.yaw;
    run(1, { steer: 1 });
    const slowTurn = Math.abs(wrap(boat.yaw - y0));
    expect(slowTurn).toBeLessThan(0.5);
    run(4, { throttle: 1 });
    const y1 = boat.yaw;
    let maxRoll = 0;
    run(1, { throttle: 1, steer: 1 }, () => { maxRoll = Math.max(maxRoll, boat.roll); });
    const d = wrap(y1 - boat.yaw); // steer right -> yaw decreases
    expect(d).toBeGreaterThan(0.8);
    expect(d).toBeGreaterThan(slowTurn * 2);
    expect(maxRoll).toBeGreaterThan(0.08);
    // drift: the hull velocity lags the heading in the turn
    const fx = Math.sin(boat.yaw), fz = Math.cos(boat.yaw);
    const along = (boat.vel.x * fx + boat.vel.z * fz) / Math.hypot(boat.vel.x, boat.vel.z);
    expect(along).toBeLessThan(0.999);
  });

  it('grounds softly on the camp beach without passing through, and backs off', () => {
    const { boat, run, events, world } = rig(-40, 140, Math.atan2(-70 + 40, 103 - 140));
    let minDepth = Infinity, wasGrounded = false;
    run(15, { throttle: 1 }, () => {
      minDepth = Math.min(minDepth, minHullDepth(boat));
      if (boat.grounded) wasGrounded = true;
      expect(T.upperAt(boat.pos.x, boat.pos.z)).toBeLessThan(world.sea.surfaceAt(boat.pos.x, boat.pos.z) - 0.4);
    });
    expect(wasGrounded).toBe(true);
    expect(events.some((e) => e.type === 'beach')).toBe(true);
    // waves passing under a beached hull can briefly thin the water a little below the limit
    expect(minDepth).toBeGreaterThan(BOAT_TUNING.minDepth - 0.25);
    expect(Math.hypot(boat.vel.x, boat.vel.z)).toBeLessThan(1);
    // it got close to the shore though
    const beached = boat.pos.clone();
    expect(Math.hypot(beached.x + 62, beached.z - 112)).toBeLessThan(8);
    // can back off
    run(4, { throttle: -1 });
    expect(boat.grounded).toBe(false);
    expect(boat.pos.distanceTo(beached)).toBeGreaterThan(5);
  });

  it('never passes through an island at any approach', () => {
    const { boat, run, world } = rig();
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      // start 60 m out from Twin Palms, aim at its centre
      const x = -8 + Math.sin(ang) * 60, z = 128 + Math.cos(ang) * 60;
      if (boat.depthAt(x, z) < 3) continue;
      boat.place(x, z, ang + Math.PI);
      boat.bigSail = true;
      run(12, { throttle: 1, boost: true }, () => {
        expect(T.upperAt(boat.pos.x, boat.pos.z)).toBeLessThan(world.sea.surfaceAt(boat.pos.x, boat.pos.z) - 0.4);
      });
      expect(Math.hypot(boat.pos.x + 8, boat.pos.z - 128)).toBeGreaterThan(9);
    }
  });

  it('collides with registered solids', () => {
    const { boat, run } = rig(40, 20, 3.93);
    const fx = Math.sin(3.93), fz = Math.cos(3.93);
    const wx = 40 + fx * 30, wz = 20 + fz * 30;
    const wall = physics.addBox(wx, 0, wz, 8, 4, 0.5, 3.93);
    run(10, { throttle: 1 });
    // never crossed the wall's plane
    const along = (boat.pos.x - 40) * fx + (boat.pos.z - 20) * fz;
    expect(along).toBeLessThan(30 - 0.5);
    expect(along).toBeGreaterThan(20);
    expect(boat.grounded).toBe(true);
    physics.remove(wall);
  });

  it('hops off swell crests at speed in rough weather', () => {
    const { boat, run, env, events } = rig(40, 20, 3.93);
    env.swell = 3.2;
    let maxAir = 0;
    run(14, { throttle: 1 }, () => { if (boat.airborne) maxAir = Math.max(maxAir, boat.pos.y - env.tide); });
    expect(events.some((e) => e.type === 'hop')).toBe(true);
    expect(events.some((e) => e.type === 'splash')).toBe(true);
  });

  it('summons near the camp, and refuses on a mountain top', () => {
    const { boat, world } = rig();
    const camp = new Vector3(-70, T.upperAt(-70, 103), 103);
    expect(boat.summonNear(camp)).toBe(true);
    expect(Math.hypot(boat.pos.x - camp.x, boat.pos.z - camp.z)).toBeLessThanOrEqual(40);
    expect(boat.depthAt(boat.pos.x, boat.pos.z)).toBeGreaterThanOrEqual(1.5);
    expect(minHullDepth(boat)).toBeGreaterThan(0.6);
    expect(Math.abs(boat.pos.y - world.sea.surfaceAt(boat.pos.x, boat.pos.z))).toBeLessThan(0.01);
    const peak = new Vector3(212, T.upperAt(212, 5), 5);
    const before = boat.pos.clone();
    expect(boat.summonNear(peak)).toBe(false);
    expect(boat.pos.equals(before)).toBe(true);
  });

  it('exit point: land within 6 m when beached, else water beside the hull', () => {
    const { boat, run, world } = rig(-40, 140, Math.atan2(-70 + 40, 103 - 140));
    run(15, { throttle: 1 });
    expect(boat.grounded || boat.speed < 1).toBe(true);
    const out = new Vector3();
    boat.exitPoint(out);
    expect(Math.hypot(out.x - boat.pos.x, out.z - boat.pos.z)).toBeLessThanOrEqual(6.01);
    expect(out.y).toBeGreaterThan(world.sea.surfaceAt(out.x, out.z));
    expect(Math.abs(out.y - T.upperAt(out.x, out.z))).toBeLessThan(0.1);
    boat.place(40, 20, 0);
    boat.exitPoint(out);
    expect(world.inWater(out.x, out.y + 0.9, out.z)).toBe(true);
    expect(Math.hypot(out.x - 40, out.z - 20)).toBeCloseTo(2.6, 1);
  });

  it('boarding, riding and dismounting with the player', () => {
    const { boat, world, env, bus } = rig(-40, 140, 0);
    const ctx = { bus, combat: { inCombat: false }, player: {}, world, quests: {}, rand: Math.random } as unknown as SimContext;
    const progress = createProgress(ctx);
    const p = new PlayerController({ world, physics, bus, progress });
    const side = new Vector3();
    boat.local(0, 2.4, 0, side);
    p.teleport(side.x, world.sea.surfaceAt(side.x, side.z) - 1.35, side.z);
    for (let i = 0; i < 30; i++) { env.step(DT); physics.update(DT); p.step(DT, emptyIntent()); boat.step(DT, { throttle: 0, steer: 0, boost: false }); }
    expect(p.mode).toBe('swim');
    expect(boat.canBoardFrom(p.pos)).toBe(true);
    expect(boat.canBoardFrom(new Vector3(-70, 2.4, 103))).toBe(false);
    p.mount(boat);
    for (let i = 0; i < 120; i++) { env.step(DT); physics.update(DT); boat.step(DT, { throttle: 1, steer: 0, boost: false }); p.step(DT, emptyIntent()); }
    expect(p.mode).toBe('sail');
    const seat = boat.seat(new Vector3());
    expect(p.pos.distanceTo(seat)).toBeLessThan(1e-6);
    expect(p.yaw).toBe(boat.yaw);
    const out = boat.exitPoint(new Vector3());
    p.dismount(out);
    for (let i = 0; i < 30; i++) { env.step(DT); physics.update(DT); p.step(DT, emptyIntent()); }
    expect(p.mode).toBe('swim');
  });

  it('rides the Maelstrom funnel; holes block unless allowed; currents via externalVel', () => {
    const M = MAELSTROM;
    const { boat, run, world } = rig(M.x + 45, M.z, 0);
    run(1);
    const s = world.sea.surfaceAt(boat.pos.x, boat.pos.z);
    expect(world.sea.funnel(boat.pos.x, boat.pos.z)).toBeGreaterThan(0.5);
    expect(Math.abs(boat.pos.y - s)).toBeLessThan(0.4);
    // a current pushes the boat around the whirlpool without throttle
    boat.externalVel.set(0, 0, 4);
    const z0 = boat.pos.z;
    run(2);
    expect(boat.pos.z - z0).toBeGreaterThan(7);
    boat.externalVel.set(0, 0, 0);
    // sailing straight at the hole: stopped at the rim
    boat.place(M.x + 45, M.z, -Math.PI / 2);
    run(10, { throttle: 1 });
    expect(Math.hypot(boat.pos.x - M.x, boat.pos.z - M.z)).toBeGreaterThan(M.rHole);
    expect(boat.airborne).toBe(false);
    // allowed: it falls in
    boat.allowHoles = true;
    run(4, { throttle: 1 });
    expect(Math.hypot(boat.pos.x - M.x, boat.pos.z - M.z)).toBeLessThan(M.rHole);
    expect(boat.airborne).toBe(true);
    expect(boat.inHole).toBe(true);
  });
});
