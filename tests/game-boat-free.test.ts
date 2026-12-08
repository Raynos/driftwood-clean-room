// A boat pinned against the land or a solid never stays pinned: backing or turning, it works itself
// free within 2 s (Boat.findFree), and a hull already touching a wall may always draw away from it.
import { beforeAll, describe, expect, it } from 'vitest';
import { Boat, UNSTICK_T } from '../src/game/boat';
import { initPhysics, Physics } from '../src/game/physics';
import { EventBus } from '../src/sim/bus';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { buildSites } from '../src/render/sites';
import { CAMP_CHANNEL, CHANNEL_DEPTH, TIDE_LOW } from '../src/world/layout';

const DT = 1 / 60;
const T = getTerrain();
let physics: Physics;
beforeAll(async () => {
  await initPhysics();
  physics = new Physics(T);
  // the camp's jetty and every other built thing on the islands
  for (const s of buildSites(T)) {
    if (!s.collision || s.layer !== 'upper') continue;
    const p = s.collision.getAttribute('position'), ix = s.collision.getIndex();
    physics.addMesh(new Float32Array(p.array), new Uint32Array(ix ? ix.array : [...Array(p.count).keys()]));
  }
});

function rig(x: number, z: number, yaw: number, tide = 0) {
  const env = new Env(); env.tidePhase = tide;
  const world = new GameWorld(env, T); world.solids = physics;
  const boat = new Boat({ world, physics, bus: new EventBus() }, x, z, yaw);
  const hullClear = () => [1.5, -1.4, 0].every((f) => !physics.overlapSphere(boat.pos.x + Math.sin(boat.yaw) * f, boat.pos.y + 0.75, boat.pos.z + Math.cos(boat.yaw) * f, 0.9));
  const run = (s: number, throttle = 0, steer = 0, each?: (t: number) => void) => {
    for (let i = 0; i < Math.round(s / DT); i++) { env.step(DT); physics.update(DT); boat.step(DT, { throttle, steer, boost: false }); each?.(i * DT); }
  };
  return { boat, run, hullClear };
}

describe('a grounded boat', () => {
  it('jammed into a solid, backing and turning, works itself clear within 2 s', () => {
    expect(UNSTICK_T).toBeLessThan(1);
    const box = physics.addBox(40, 0.5, 23, 3, 2, 1);
    const { boat, run, hullClear } = rig(40, 20.5, 0);
    expect(hullClear()).toBe(false);
    let freeAt = Infinity;
    run(2, -1, 1, (t) => { if (freeAt === Infinity && hullClear()) freeAt = t; });
    physics.remove(box);
    expect(freeAt).toBeLessThan(2);
  });

  it('driven onto every beach of Driftwood, backs off it within 2 s', () => {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, x = -49 + Math.sin(a) * 12, z = 121 + Math.cos(a) * 12;
      const { boat, run } = rig(x, z, a + Math.PI);
      if (boat.depthAt(x, z) < 2) continue;
      run(6, 1);
      if (!boat.grounded) continue;
      const p0 = boat.pos.clone();
      run(2, -1);
      expect(boat.pos.distanceTo(p0), `heading in from ${x.toFixed(0)},${z.toFixed(0)}`).toBeGreaterThan(1);
    }
  });

  it('never sails in under the camp jetty and sticks there', () => {
    // the line that used to wedge the hull under the jetty's deck
    const { boat, run } = rig(-49 + Math.sin((3 / 24) * Math.PI * 2) * 12, 121 + Math.cos((3 / 24) * Math.PI * 2) * 12, (3 / 24) * Math.PI * 2 + Math.PI);
    run(6, 1);
    const p0 = boat.pos.clone();
    run(2, -1);
    expect(boat.pos.distanceTo(p0)).toBeGreaterThan(1);
  });
});

describe('the camp channel', () => {
  it('sails out from the cove to open sea at the lowest tide without grounding', () => {
    const P = CAMP_CHANNEL;
    const { boat, run } = rig(P[0][0], P[0][1], Math.atan2(P[1][0] - P[0][0], P[1][1] - P[0][1]), 0.5);
    let i = 1, grounded = 0;
    for (let t = 0; t < 60 && i < P.length; t += 0.1) {
      const [x, z] = P[i], dx = x - boat.pos.x, dz = z - boat.pos.z;
      if (Math.hypot(dx, dz) < 3) { i++; continue; }
      const diff = Math.atan2(Math.sin(Math.atan2(dx, dz) - boat.yaw), Math.cos(Math.atan2(dx, dz) - boat.yaw));
      run(0.1, 0.6, Math.max(-1, Math.min(1, -diff * 2)), () => { if (boat.grounded) grounded++; });
    }
    expect(i, 'reached the open sea').toBe(P.length);
    expect(grounded).toBe(0);
  });

  it('is marked by stakes at its turns, each outside the deep water', () => {
    const site = buildSites(T).find((s) => s.name === 'channel')!;
    const stakes = Object.entries(site.anchors);
    expect(stakes.length).toBeGreaterThanOrEqual(4);
    for (const [id, p] of stakes) {
      expect(TIDE_LOW - T.upperAt(p.x, p.z), id).toBeLessThan(CHANNEL_DEPTH + 0.6);
      // and the hull's way between them stays deep
      const i = Number(id.slice(5, -1)), [cx, cz] = CAMP_CHANNEL[i];
      expect(Math.hypot(p.x - cx, p.z - cz), id).toBeGreaterThan(1.8);
    }
    expect(site.collision).toBeNull();
  });
});
