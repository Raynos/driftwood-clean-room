// The route graph (src/world/ways.ts): the waypoint's next leg reads as an instruction and follows
// the ways the world builds, and the tracker routes again after a fall.
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getTerrain } from '../src/world/terrain';
import { buildSites } from '../src/render/sites';
import { buildWays, WayTracker, type Ways } from '../src/world/ways';
import { TRAILS } from '../src/world/layout';

const T = getTerrain();
let W: Ways;
beforeAll(() => { W = buildWays(T, buildSites(T).flatMap((s) => s.flights)); });
const at = (x: number, z: number) => new Vector3(x, T.upperAt(x, z), z);
const deep = (x: number, z: number) => new Vector3(x, T.lowerAt(x, z), z);
const CAMP = new Vector3(-70, 2.4, 103), FITCH = at(-120, -136);
const labels = (a: Vector3, b: Vector3, o = { boat: true } as Parameters<Ways['route']>[2]) => W.route(a, b, o)?.map((l) => W.label(l)) ?? null;

describe('routes', () => {
  it('camp to the crab meadow goes by the meadow stair, not up the bank', () => {
    expect(labels(CAMP, at(-80, 83))).toEqual(['Walk to the foot of the meadow stair', 'Climb the meadow stair']);
  });

  it('camp to the lookout climbs the meadow stair and then the lookout stairs', () => {
    expect(labels(CAMP, new Vector3(-93, 18.5, 83))?.slice(-1)).toEqual(['Climb the stairs to the lookout']);
  });

  it("camp to Keeper Fitch sails to Lighthouse Rock and climbs the keeper's path", () => {
    const l = labels(CAMP, FITCH)!;
    expect(l[0]).toBe('Sail to Lighthouse Rock');
    expect(l[l.length - 1]).toBe("Climb the keeper's path");
    // aboard already, the route starts at sea
    expect(labels(new Vector3(-40, 0.5, 130), FITCH, { boat: true, sailing: true })![0]).toBe('Sail to Lighthouse Rock');
    // with no boat there is no way across
    expect(labels(CAMP, FITCH, { boat: false })).toBeNull();
  });

  it('a plain walk is no route at all', () => {
    expect(labels(CAMP, at(-75, 100))).toEqual([]);
  });

  it('the Dry Deep comes up by the root lift once it is open, and not before', () => {
    expect(labels(deep(-80, 95), CAMP, { boat: true, flag: () => false })).toBeNull();
    expect(labels(deep(-80, 95), CAMP, { boat: true, flag: (f) => f === 'lift_driftwood' })).toContain('Ride the Driftwood Root Lift up to Castaway Camp');
  });

  it('Emberpeak climbs vent by vent to the caldera', () => {
    const l = labels(new Vector3(150, 5, 22), new Vector3(210, 219, 5))!;
    expect(l.length).toBe(5);
    expect(l[4]).toBe('Ride the vent up to the caldera');
  });

  it('every trail is a way, and every route is quick to find', () => {
    for (const t of TRAILS) expect(W.ways.some((w) => w.id === t.id && w.kind === 'trail'), t.id).toBe(true);
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) W.route(CAMP, FITCH, { boat: true });
    expect((performance.now() - t0) / 20).toBeLessThan(5);
  });
});

describe('the tracker', () => {
  it("shows the leg in hand and routes again after a fall off the keeper's path", () => {
    const tr = new WayTracker(W), o = { boat: true };
    const trail = W.ways.find((w) => w.id === 'keepers_path')!;
    const foot = trail.from.pos, mid = trail.path[1];
    tr.update(at(-125, -100), FITCH, o, 0.1);
    expect(tr.label).toBe("Walk to the foot of the keeper's path");
    expect(tr.aim.distanceTo(foot)).toBeLessThan(0.1);
    // at the foot: the climb
    tr.update(foot.clone(), FITCH, o, 0.1);
    expect(tr.label).toBe("Climb the keeper's path");
    // up the path, still the climb
    const up = foot.clone().lerp(mid, 0.6);
    tr.update(up, FITCH, o, 0.1);
    expect(tr.label).toBe("Climb the keeper's path");
    const before = tr.routes;
    // fall: off the side, far below the path
    const dx = mid.x - foot.x, dz = mid.z - foot.z, l = Math.hypot(dx, dz);
    const side = (k: number) => at(up.x - (dz / l) * 7 * k, up.z + (dx / l) * 7 * k);
    const fell = side(1).y < side(-1).y ? side(1) : side(-1);
    expect(fell.y).toBeLessThan(up.y - 3);
    tr.update(fell, FITCH, o, 0.1);
    expect(tr.routes).toBe(before + 1);
    expect(tr.label).toBe("Walk to the foot of the keeper's path");
  });

  it('names who waits at the end of the last walk, and points at them (playtest 2, #4)', () => {
    const tr = new WayTracker(W), nana = at(-71, 101), from = at(-82, 100);
    tr.update(from, nana, { boat: true }, 0.1);
    expect(tr.label).toBe('Walk to Castaway Camp');
    tr.update(from, nana, { boat: true }, 0.1, 'Nana Koa');
    expect(tr.label).toBe('Walk to Nana Koa');
    expect(tr.aim.distanceTo(nana)).toBeLessThan(0.01);
  });

  it('points straight at the waypoint on a plain walk', () => {
    const tr = new WayTracker(W), goal = at(-75, 100);
    tr.update(CAMP, goal, { boat: true }, 0.1);
    expect(tr.label).toBeNull();
    expect(tr.aim.distanceTo(goal)).toBeLessThan(0.01);
  });
});
