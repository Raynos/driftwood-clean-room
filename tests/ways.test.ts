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

  it('the Dry Deep comes up by the root lift once it is open, and by a riser before', () => {
    const shut = labels(deep(-80, 95), CAMP, { boat: true, flag: () => false })!;
    expect(shut.join(' / ')).not.toContain('Root Lift');
    expect(shut.some((l) => /^Ride the .* Riser up$/.test(l))).toBe(true);
    expect(labels(deep(-80, 95), CAMP, { boat: true, flag: (f) => f === 'lift_driftwood' })).toContain('Ride the Driftwood Root Lift up to Castaway Camp');
  });

  // STORYRUN findings 1 and 8: the Glasswater riser's foot shared the falls' spot and its id was lost,
  // the Throne riser's out the shoals'; and on the rough floor of the Deep no straight line held, so
  // nothing walked to a riser and nothing routed up from the gorge below Glasswater Falls
  it('every riser has its foot and its out, and the floor of the Deep walks to it', () => {
    for (const w of W.ways.filter((v) => v.kind === 'riser')) {
      const id = w.id;
      expect(W.spot(`${id}:foot`), id).toBe(w.from);
      expect(W.spot(`${id}:out`), id).toBe(w.to);
      if (id === 'riser_quarry') continue; // the quarry's terraces: down its stairs, not across the floor
      expect(W.ways.some((v) => v.kind === 'walk' && (v.from === w.from || v.to === w.from)), id).toBe(true);
    }
    const gorge = deep(-116, -12);
    const up = labels(gorge, CAMP, { boat: true, flag: () => false })!;
    expect(up[0]).toBe('Ride the Glasswater Riser up');
    // with no boat: across the floor to the riser that comes up by Driftwood Isle
    expect(labels(gorge, CAMP, { boat: false, flag: () => false })).toContain('Ride the Lanternroot Riser up');
    // a riser that comes up by a reef no walk leaves swims on to a shore that walks on
    const reef = W.ways.find((v) => v.id === 'swim:riser_falls:out');
    expect(reef?.kind).toBe('swim');
  });

  it('a zipline that ends on a pier sets you down on it, not at the bottom of the Deep', () => {
    const off = W.spot('zip_stormwatch:off')!;
    expect(off.layer).toBe('surface');
    expect(Number.isFinite(off.pos.y)).toBe(true);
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
