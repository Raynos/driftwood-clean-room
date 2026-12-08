// The route graph (src/world/ways.ts): the waypoint's next leg reads as an instruction and follows
// the ways the world builds, and the tracker routes again after a fall.
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getTerrain } from '../src/world/terrain';
import { buildSites } from '../src/render/sites';
import { Scatter } from '../src/render/scatter';
import { buildWays, WayTracker, type Ways } from '../src/world/ways';
import { PLACES, TIDE_LOW, TRAILS } from '../src/world/layout';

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
    // with no boat: up a riser, and on by water and on foot (the Lanternroot Riser comes up under the
    // meadow's south bluff, round the isle from the camp; the Glasswater one swims to the lookout's foot)
    const noBoat = labels(gorge, CAMP, { boat: false, flag: () => false })!;
    expect(noBoat.some((l) => /^Ride the .* Riser up$/.test(l))).toBe(true);
    expect(noBoat.some((l) => l.startsWith('Sail'))).toBe(false);
    expect(noBoat[noBoat.length - 1]).toBe('Walk to Castaway Camp');
    // a riser that comes up by a reef no walk leaves swims on to a shore that walks on
    const reef = W.ways.find((v) => v.id === 'swim:riser_falls:out');
    expect(reef?.kind).toBe('swim');
  });

  // STORYRUN finding 7: the Keep joined straight to the Keep Riser's foot through its curtain wall
  it('Maelstrom Keep is left by its gate, never through its wall', () => {
    const keep = deep(140, -145), foot = W.spot('riser_keep:foot')!.pos.clone();
    for (const r of [W.route(keep, foot, { boat: false }), W.route(foot, keep, { boat: false })]) {
      expect(r?.[0] && W.label(r[0])).toBe("Walk to Maelstrom Keep's gate");
      for (const l of r!) for (let i = 1; i < l.path.length; i++) {
        const a = l.path[i - 1], b = l.path[i];
        const ra = Math.hypot(a.x - 140, a.z + 145), rb = Math.hypot(b.x - 140, b.z + 145);
        if ((ra < 20.5) === (rb < 20.5)) continue;
        // crossing: at the main gate, south-west
        const m = a.clone().lerp(b, 0.5);
        expect(Math.atan2(m.x - 140, m.z + 145), `${W.label(l)}`).toBeCloseTo(-0.75 * Math.PI, 0);
      }
    }
  });

  // finding 5: a target on a built deck tested the land under the deck and read as a plain walk
  it('a target up on the lookout deck routes up its stairs, not as a plain walk', () => {
    expect(labels(CAMP, new Vector3(-93, 19.2, 80))?.slice(-1)).toEqual(['Climb the stairs to the lookout']);
    expect(labels(CAMP, new Vector3(-125, 53.6, -142))?.length).toBeGreaterThan(0);
  });

  // finding 4: sea lanes ran straight landing to landing over shoals that dry at low tide
  it('a sea lane keeps to water a boat floats in at low tide between its landings', () => {
    const at2 = (id: string) => { const p = PLACES.find((q) => q.id === id)!; return at(p.x, p.z); };
    const legs = W.route(at2('lighthouse'), at2('atoll'), { boat: true })!;
    const sail = legs.find((l) => l.kind === 'sail')!;
    const p = sail.path, depth = (x: number, z: number) => TIDE_LOW - T.upperRawAt(x, z);
    let straight = 0;
    for (let k = 0; k <= 100; k++) { const x = p[1].x + (p[p.length - 2].x - p[1].x) * k / 100, z = p[1].z + (p[p.length - 2].z - p[1].z) * k / 100; if (depth(x, z) < 1.2) straight++; }
    expect(straight).toBeGreaterThan(10);   // the straight line crosses dry shoals
    expect(p.length).toBeGreaterThan(4);
    // between the open water off each landing, never a sample in less than 1.2 m at low tide
    for (let i = 2; i < p.length - 3; i++) {
      const a = p[i], b = p[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 0; d <= L; d += 2) expect(depth(a.x + (b.x - a.x) * d / L, a.z + (b.z - a.z) * d / L)).toBeGreaterThanOrEqual(1.2);
    }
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

  // STORYRUN 14: the nearest water to the Emberpeak landing lay under a bank 2.6 m high in 2 m, and a
  // swimmer sent there stood in the shallows below it
  it('a swim to the Emberpeak landing comes ashore where the land climbs to it', () => {
    const s = W.spots.find((q) => q.id === 'ember_ledge0')!;
    const c = s.landing!, L = Math.hypot(s.pos.x - c.x, s.pos.z - c.z), hs: number[] = [];
    expect(1 - T.upperRawAt(c.x, c.z)).toBeGreaterThan(2);
    for (let d = 0; d <= L; d += 0.5) {
      const h = T.upperAt(c.x + ((s.pos.x - c.x) * d) / L, c.z + ((s.pos.z - c.z) * d) / L);
      if (!hs.length && h < 1 - 1.1) continue;
      hs.push(h);
      if (hs.length > 4) expect(Math.abs(h - hs[hs.length - 5])).toBeLessThan(2 * Math.tan((40 * Math.PI) / 180));
    }
    expect(hs.length).toBeGreaterThan(4);
  });

  // STORYRUN 15: the Forge riser comes up on a rock shelf in the surf under Emberpeak's bank; the walk from
  // it to the landing hid the bank in the 1.5 m an end of a walk is let off, and the hero stood under it
  it('a spot at the water\'s edge under a bank is left by water, not by a walk up the bank', () => {
    const out = W.spots.find((q) => q.id === 'riser_forge:out')!;
    expect(out.pos.y).toBeLessThan(3);
    expect(W.ways.some((w) => w.kind === 'walk' && (w.from === out || w.to === out))).toBe(false);
    expect(W.ways.some((w) => w.kind === 'swim' && w.from === out)).toBe(true);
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

// STORYRUN 17: the walk from Lanternroot to the Shell Dunes ran straight into a gully between the dunes'
// slabs, which the height map does not know; a plan on the land alone sent the hero back into it.
describe("walks on the Deep's floor", () => {
  let D: Ways;
  beforeAll(() => {
    const sites = buildSites(T), lower = sites.filter((s) => s.layer === 'lower' && s.collision);
    D = buildWays(T, sites.flatMap((s) => s.flights), { meshes: lower.map((s) => s.collision!.getAttribute('position').array), posts: new Scatter(T).colliders });
  });

  it('go round what stands on the floor, and the tracker steers by their turns', () => {
    const a = D.spot('lanternroot')!.pos, b = D.spot('dunes')!.pos;
    expect(D.deepClear(a, b)).toBe(false);
    const legs = D.route(a.clone(), b.clone(), { boat: false })!;
    expect(legs.length).toBe(1);
    const path = legs[0].path;
    expect(path.length).toBeGreaterThan(2);
    for (let i = 0; i + 1 < path.length; i++) expect(D.deepClear(path[i], path[i + 1])).toBe(true);
    // nowhere near the gully at -36,149
    for (let i = 0; i + 1 < path.length; i++) {
      const p = path[i], q = path[i + 1], dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((-36 - p.x) * dx + (149 - p.z) * dz) / l2));
      expect(Math.hypot(p.x + dx * t + 36, p.z + dz * t - 149)).toBeGreaterThan(3);
    }
    const tr = new WayTracker(D);
    tr.update(a, b, { boat: false }, 0.1);
    expect(tr.aim.distanceTo(path[1])).toBeLessThan(0.01);
  });

  // STORYRUN 17, on: from the floor of the Shell Dunes canyon (a V a body wide, walls 13 m high) the walk's
  // first turn went straight up the west wall; the floor's climb is judged between cells' lowest points
  it('from the bottom of a narrow canyon, leads along its floor and never up its wall', () => {
    const here = deep(22, 137.5), path = D.route(here, D.spot('dunes')!.pos.clone(), { boat: false })![0].path;
    expect(path.length).toBeGreaterThan(2);
    for (let i = 1; i < 6; i++) expect(T.lowerAt(path[i].x, path[i].z) - here.y, `${path[i].x},${path[i].z}`).toBeLessThan(3);   // the wall: 13 m
  });

  it('a walk the floor leaves clear stays straight, and the plain graph knows no obstacles', () => {
    const a = deep(-80, 95), b = deep(-70, 92);
    expect(D.deepClear(a, b)).toBe(true);
    expect(D.route(a, b, { boat: false })).toEqual([]);
    expect(W.deepClear(D.spot('lanternroot')!.pos, D.spot('dunes')!.pos)).toBe(true);
  });
});
