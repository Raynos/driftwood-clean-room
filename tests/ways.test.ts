// The route graph (src/world/ways.ts): the waypoint's next leg reads as an instruction and follows
// the ways the world builds, and the tracker routes again after a fall.
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getTerrain } from '../src/world/terrain';
import { buildWays, WayTracker, type Leg, type Ways } from '../src/world/ways';
import { WalkMap } from '../src/world/walkmap';
import { browserSolids } from './world-solids';
import { LIFT_SPOTS, ZIP_SPOTS } from '../src/sim/quests/content/traversal';
import { MAELSTROM, PLACES, TIDE_LOW, TRAILS } from '../src/world/layout';

const T = getTerrain();
let W: Ways, M: WalkMap;
beforeAll(async () => {
  const { physics, sites } = await browserSolids(T);
  M = new WalkMap(T, physics.walkProbe()).bakeAll();
  W = buildWays(T, sites.flatMap((s) => s.flights), M);
}, 120000);
/** a tracker fed a frame at a time until it has made up its mind */
const settle = (tr: WayTracker, ...a: Parameters<WayTracker['update']>) => { const n = tr.routes; for (let i = 0; i < 900 && (i === 0 || tr.routes === n); i++) tr.update(...a); };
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
  // the Throne riser's out the shoals'; and nothing routed up from the gorge below Glasswater Falls
  it('every riser has its foot and its out, and there is a way up from every place in the Deep', () => {
    for (const w of W.ways.filter((v) => v.kind === 'riser')) {
      expect(W.spot(`${w.id}:foot`), w.id).toBe(w.from);
      if (w.id !== 'riser_palace') expect(W.spot(`${w.id}:out`), w.id).toBe(w.to);
    }
    for (const p of PLACES) if (p.layer === 'deep') {
      const up = labels(W.spot(p.id)!.pos, CAMP, { boat: true, flag: () => false });
      expect(up?.some((l) => /^Ride the .* Riser up$/.test(l)), p.id).toBe(true);
    }
    const gorge = deep(-116, -12);
    expect(labels(gorge, CAMP, { boat: true, flag: () => false })!.some((l) => /Riser up$/.test(l))).toBe(true);
    // with no boat: up a riser that comes up by a shore, and on foot
    const noBoat = labels(gorge, CAMP, { boat: false, flag: () => false })!;
    expect(noBoat.some((l) => l.startsWith('Sail'))).toBe(false);
    expect(noBoat[noBoat.length - 1]).toBe('Walk to Castaway Camp');
  });

  // STORYRUN finding 7: the Keep joined straight to the Keep Riser's foot through its curtain wall
  it('Maelstrom Keep is left by its gate, never through its wall', () => {
    const keep = deep(140, -145), foot = W.spot('riser_keep:foot')!.pos.clone();
    for (const r of [W.route(keep, foot, { boat: false })!, W.route(foot, keep, { boat: false })!]) {
      let through = 0;
      for (const l of r) for (let i = 1; i < l.path.length; i++) {
        const a = l.path[i - 1], b = l.path[i], ra = Math.hypot(a.x - 140, a.z + 145), rb = Math.hypot(b.x - 140, b.z + 145);
        if ((ra < 20.5) === (rb < 20.5)) continue;
        through++;
        // at the main gate, south-west, or the postern, east
        const at = Math.atan2(a.x + ((b.x - a.x) * (20.5 - ra)) / (rb - ra) - 140, a.z + ((b.z - a.z) * (20.5 - ra)) / (rb - ra) + 145);
        expect(Math.min(...[-0.75 * Math.PI, (7 / 12) * Math.PI].map((g) => Math.abs(Math.atan2(Math.sin(at - g), Math.cos(at - g)))))).toBeLessThan(0.15);
      }
      expect(through).toBe(1);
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
    const sail = legs.find((l) => l.kind === 'sail')!, depth = (x: number, z: number) => TIDE_LOW - T.upperRawAt(x, z);
    const p = sail.path.slice(sail.path.findIndex((q) => q.equals(sail.from.landing!)), sail.path.findIndex((q) => q.equals(sail.to.landing!)) + 1);
    let straight = 0;
    for (let k = 0; k <= 100; k++) { const x = p[0].x + ((p[p.length - 1].x - p[0].x) * k) / 100, z = p[0].z + ((p[p.length - 1].z - p[0].z) * k) / 100; if (depth(x, z) < 1.2) straight++; }
    expect(straight).toBeGreaterThan(10);   // the straight line crosses dry shoals
    expect(p.length).toBeGreaterThan(4);
    // between the open water off each landing, never a sample in less than 1.2 m at low tide
    for (let i = 1; i < p.length - 2; i++) {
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
  it('the caldera is left by its slide, not by a glide into its rim', () => {
    const kinds = W.route(W.spot('ember_ledge5')!.pos, W.spot('forge')!.pos, { boat: true, flag: () => true })!.map((l) => l.kind);
    expect(kinds).toContain('zip');
    expect(kinds).not.toContain('glide');
  });
  it('every landing has a walk up from the water to its spot, on ground feet climb', () => {
    for (const s of W.spots) if (s.landing && !s.water && s.layer === 'surface') {
      expect(s.shore.length, s.id).toBeGreaterThan(1);
      expect(1 - T.upperRawAt(s.landing.x, s.landing.z), s.id).toBeGreaterThan(2);
      expect(s.shore[s.shore.length - 1].distanceTo(s.pos), s.id).toBeLessThan(2.5);
      // the feet touch bottom where the walk starts
      expect(1 - T.upperAt(s.shore[0].x, s.shore[0].z), s.id).toBeLessThanOrEqual(1.1);
    }
  });

  it('every trail is a way, and every route is quick to find', () => {
    for (const t of TRAILS) expect(W.ways.some((w) => w.id === t.id && w.kind === 'trail'), t.id).toBe(true);
    // (counted, not timed: floors of the map looked at. A frame of the tracker's looks at about 10,000)
    const fresh = buildWays(T, [], M);
    fresh.route(CAMP, FITCH, { boat: true });
    expect(fresh.asked).toBeLessThan(150_000);
    fresh.route(CAMP, FITCH, { boat: true });
    expect(fresh.asked).toBe(0);
  });
});

describe('the tracker', () => {
  it('out of a riser and far under the sea, says to swim up before it says to sail', () => {
    const tr = new WayTracker(W), up = new Vector3(171, -73, -194);
    settle(tr, up, CAMP, { boat: true }, 0.1, 'Wick');
    expect(tr.label).toBe('Swim up to the surface');
    settle(tr, up.clone().setY(0), CAMP, { boat: true }, 4, 'Wick');
    expect(tr.label).toMatch(/^Sail to/);
  });

  it('up out of the Trench by swimming, is not sent back down to the riser it passed', () => {
    const tr = new WayTracker(W), o = { boat: true, flag: () => true }, lumen = deep(-78, 92);
    settle(tr, new Vector3(163, -229, 160), lumen, o, 0.1, 'Elder Lumen');
    expect(tr.label).toBe('Swim to the Palace Riser');
    settle(tr, new Vector3(161, -35, 168), lumen, o, 0.1, 'Elder Lumen');
    expect(tr.label).toBe('Swim up to the surface');
  });

  it('right under the thing it is about, says to climb (the quarry scaffold: "Stormglass" 4 m overhead and nothing said)', () => {
    const tr = new WayTracker(W), here = deep(210, -215), over = here.clone().setY(here.y + 4);
    settle(tr, here, over, { boat: true }, 0.1, 'Stormglass');
    expect(tr.label).toBe('Climb up to Stormglass');
  });

  it("shows the leg in hand and routes again after a fall off the keeper's path", () => {
    const tr = new WayTracker(W), o = { boat: true };
    const trail = W.ways.find((w) => w.id === 'keepers_path')!;
    const foot = trail.from.pos, mid = trail.path[1];
    settle(tr, at(-121, -112), FITCH, o, 0.1);
    expect(tr.label).toBe("Walk to the foot of the keeper's path");
    // the arrow is on the way there, somewhere the hero walks straight to
    expect(tr.legs![0].path.some((p) => p.distanceTo(tr.aim) < 0.1)).toBe(true);
    expect(tr.legs![0].to.pos.distanceTo(foot)).toBeLessThan(0.1);
    // at the foot: the climb
    settle(tr, foot.clone(), FITCH, o, 0.1);
    expect(tr.label).toBe("Climb the keeper's path");
    // up the path, still the climb
    const up = foot.clone().lerp(mid, 0.6);
    settle(tr, up, FITCH, o, 0.1);
    expect(tr.label).toBe("Climb the keeper's path");
    const before = tr.routes;
    // fall: off the side, far below the path
    const dx = mid.x - foot.x, dz = mid.z - foot.z, l = Math.hypot(dx, dz);
    const side = (k: number) => at(up.x - (dz / l) * 7 * k, up.z + (dx / l) * 7 * k);
    const fell = side(1).y < side(-1).y ? side(1) : side(-1);
    expect(fell.y).toBeLessThan(up.y - 3);
    settle(tr, fell, FITCH, o, 0.1);
    expect(tr.routes).toBe(before + 1);
    expect(tr.label).toBe("Walk to the foot of the keeper's path");
  });

  it('off the Keep mesa and down on the sea floor, sends the hero on from there (V3: "Walk to Keep Riser", 78 m overhead, for ten minutes)', () => {
    const tr = new WayTracker(W), o = { boat: true, flag: () => true }, wick = deep(-90, 88), p = new Vector3(113, -121, -128);
    settle(tr, p, wick, o, 1, 'Wick');
    expect(tr.label).toBe('Walk to Keep Riser');
    for (let i = 0; i <= 240; i++) { const f = i / 240; tr.update(p.set(113 - 23 * f, -121 - 77 * f * f, -128 + 9 * f), wick, o, 1 / 60, 'Wick'); }
    // on the slope at its foot, where no walk leads on, and then on the floor
    settle(tr, p, wick, o, 4, 'Wick');
    expect(tr.label).not.toBe('Walk to Keep Riser');
    settle(tr, deep(90, -119), wick, o, 5, 'Wick');
    expect(tr.label).toBe('Walk to Fleet Riser');
  });

  it('up any trail or stair, once on it, never sends the hero back to its foot (V3: the tracker flipped every 3 s)', () => {
    const bad: string[] = [];
    for (const w of W.ways.filter((x) => (x.kind === 'trail' || x.kind === 'stair') && x.from.layer === 'surface')) for (const back of w.oneWay ? [false] : [false, true]) {
      const path = back ? [...w.path].reverse() : w.path, end = back ? w.from : w.to, start = back ? w.to : w.from, tr = new WayTracker(W), said = new Set<string>();
      settle(tr, start.pos, end.pos, { boat: true }, 0.1);
      const leg = tr.legs?.[0];
      if (!leg || leg.way.id !== w.id) continue; // (another way is quicker)
      for (let i = 0; i + 1 < path.length; i++) for (let k = 0.1; k < 1; k += 0.1) {
        const p = path[i].clone().lerp(path[i + 1], k);
        if (p.distanceTo(start.pos) < 4 || p.distanceTo(end.pos) < 4) continue;
        for (let n = 0; n < 5; n++) tr.update(p, end.pos, { boat: true }, 0.7); // slow enough that it looks at the route again
        said.add(tr.label ?? 'straight');
        // the arrow keeps to the path: a bend is walked round, not cut across the bank
        const a = path[i], b = path[i + 1], hx = b.x - a.x, hz = b.z - a.z, ax = tr.aim.x - p.x, az = tr.aim.z - p.z;
        const cos = (hx * ax + hz * az) / (Math.hypot(hx, hz) * Math.hypot(ax, az) || 1), left = Math.hypot(b.x - p.x, b.z - p.z);
        if (left > 5.5 && Math.hypot(hx, hz) > 1 && cos < 0.98) bad.push(`${w.id}${back ? ' back' : ''} stretch ${i}: the arrow is ${Math.round((Math.acos(cos) * 180) / Math.PI)} degrees off the path, ${left.toFixed(1)} m from its end; it says ${tr.label} (${tr.legs?.map((l) => l.way.id).join()}) at ${p.toArray().map((v) => v.toFixed(1))} aim ${tr.aim.toArray().map((v) => v.toFixed(1))}`);
      }
      if (said.size > 1) bad.push(`${w.id}${back ? ' back' : ''}: ${[...said].join(' / ')}`);
    }
    expect(bad).toEqual([]);
  });

  it('goes down to the Dry Deep by a dive with Skimmer, before there is a bell (V3: the arrow pointed underfoot)', () => {
    const root = PLACES.find((p) => p.id === 'lanternroot')!, to = deep(root.x, root.z);
    for (const from of [CAMP, FITCH]) {
      expect(W.route(from, to, { boat: true })).toBeNull();
      const l = labels(from, to, { boat: true, skimmer: true })!;
      expect(l.join(' > ')).toMatch(/Sail to .* > Dive to /);
      expect(labels(from, to, { boat: true, skimmer: true, bell: true })!.join(' > ')).toMatch(/Take the bell down/);
    }
  });

  it('points down on a dive to the Deep, and up in a vent, not at the far end', () => {
    const root = PLACES.find((p) => p.id === 'lanternroot')!, to = deep(root.x, root.z), o = { boat: true, skimmer: true };
    const over = W.route(CAMP, to, o)!.find((l) => l.kind === 'dive')!.path[0], tr = new WayTracker(W);
    settle(tr, over.clone().add(new Vector3(1, -1, 0)), to, o, 0.1);
    for (let i = 0; i < 5; i++) tr.update(over.clone().add(new Vector3(1, -4, 0)), to, o, 0.7);
    expect(tr.label).toBe('Dive to Lanternroot');
    expect(Math.hypot(tr.aim.x - over.x, tr.aim.z - over.z), 'under the hero').toBeLessThan(12);
    const v = W.ways.find((w) => w.id === 'vent_1')!, up = new WayTracker(W);
    settle(up, v.from.pos, v.to.pos, { boat: true }, 0.1);
    expect(up.legs![0].way.id).toBe('vent_1');
    up.update(new Vector3(v.path[1].x, v.from.pos.y + 20, v.path[1].z), v.to.pos, { boat: true }, 0.1);
    expect(up.aim.distanceTo(v.path[1])).toBeLessThan(0.1);
    // from the ledge up the next vent, the line is about the next vent
    const n = W.ways.find((w) => w.id === 'vent_2')!;
    expect(W.onLeg(up.legs![0], new Vector3(n.path[1].x, n.path[1].y - 2, n.path[1].z)), 'still on the first vent').toBe(false);
  });

  it('points at the start of a zipline or a lift until the hero rides it', () => {
    for (const w of W.ways.filter((x) => x.kind === 'zip' || x.kind === 'lift' || x.kind === 'riser')) {
      const tr = new WayTracker(W);
      settle(tr, w.from.pos.clone().add(new Vector3(1, 0, 1)), w.to.pos, { boat: true }, 0.1);
      const leg = tr.legs?.[0];
      if (leg?.way.id !== w.id || leg.from !== w.from) continue;
      const z = ZIP_SPOTS.find((q) => q.id === w.id), l = LIFT_SPOTS.find((q) => `lift_${q.id}` === w.id), on = z ? z.at : l ? [l.path[0][0], l.path[0][2]] : [w.path[0].x, w.path[0].z];
      expect(Math.hypot(tr.aim.x - on[0], tr.aim.z - on[1]), w.id).toBeLessThan(0.1);
      const up = w.path.find((q) => q.distanceTo(w.from.pos) > 12);
      if (!up) continue;
      tr.update(up, w.to.pos, { boat: true }, 0.1);
      expect(tr.aim.distanceTo(w.from.pos), `${w.id}, riding`).toBeGreaterThan(5);
    }
  });

  it('names who waits at the end of the last walk, and points at them (playtest 2, #4)', () => {
    const tr = new WayTracker(W), nana = at(-71, 101), from = at(-82, 100);
    settle(tr, from, nana, { boat: true }, 0.1);
    expect(tr.label).toBe('Walk to Castaway Camp');
    settle(tr, from, nana, { boat: true }, 0.1, 'Nana Koa');
    expect(tr.label).toBe('Walk to Nana Koa');
  });

  it('has done with a riser at the top of it, wherever the sea takes the hero then', () => {
    const tr = new WayTracker(W), r = W.ways.find((w) => w.id === 'riser_lanternroot')!, foot = r.path[0], top = r.path[1], o = { boat: true };
    settle(tr, foot.clone(), CAMP, o, 0.1);
    expect(tr.legs![0].kind).toBe('riser');
    tr.update(new Vector3(top.x + 1, -0.8, top.z), CAMP, o, 0.02);
    expect(tr.legs![0].kind).not.toBe('riser');
  });
  it('at the top of a riser, inside the sea where it lets go, says to swim up', () => {
    const tr = new WayTracker(W), r = W.ways.find((w) => w.id === 'riser_fleet')!, foot = r.path[0], port = at(0, -196), o = { boat: true, flag: () => true };
    settle(tr, foot.clone(), port, o, 0.1);
    expect(tr.label).toBe('Ride the Fleet Riser up');
    settle(tr, new Vector3(42, -67.4, -95), port, o, 0.5);
    expect(tr.label).toBe('Swim up to the surface');
  });
  it('points straight at the waypoint on a plain walk', () => {
    const tr = new WayTracker(W), goal = at(-75, 100);
    settle(tr, CAMP, goal, { boat: true }, 0.1);
    expect(tr.label).toBeNull();
    expect(tr.aim.distanceTo(goal)).toBeLessThan(0.01);
  });
});

// Places in the sea were in no route at all, and the Trench's arrow pointed through the sea bed.
describe('by sea, and down', () => {
  const ends = (r: Leg[] | null) => r!.map((l) => l.kind);
  it('the Trench is sailed to and dived, down open water all the way', () => {
    const palace = W.spot('palace')!.pos, r = W.route(CAMP, palace, { boat: true })!;
    expect(r.map((l) => W.label(l))).toEqual(['Sail to The Trench', 'Dive to The Sunken Palace']);
    expect(palace.y).toBeLessThan(-200);
    const [a, b] = [r[1].path[0], r[1].path[r[1].path.length - 1]];
    for (let k = 0; k < 40; k++) { const q = a.clone().lerp(b, k / 40); expect(T.lowerAt(q.x, q.z), `at ${q.y.toFixed(0)}`).toBeLessThan(q.y - 1); }
    // and back: the riser at the bottom, or up by swimming, then the boat
    expect(ends(W.route(palace, CAMP, { boat: true }))).toContain('sail');
    expect(labels(CAMP, W.spot('trench')!.pos)).toEqual(['Sail to The Trench']);
  });
  it('aboard over the Trench, the next thing is the dive', () => {
    const tr = new WayTracker(W), palace = W.spot('palace')!.pos;
    settle(tr, new Vector3(158, 0.5, 160), palace, { boat: true, sailing: true }, 0.1, 'the Pearl Warden');
    expect(tr.legs!.map((l) => l.kind).pop()).toBe('dive');
  });
  it('without a boat a place in the sea is swum to when it is near', () => {
    const c = W.spot('kelpshelf')!.pos, near = W.spots.filter((s) => s.landing && !s.water).sort((a, b) => a.landing!.distanceTo(c) - b.landing!.distanceTo(c))[0];
    const r = W.route(near.pos, c, { boat: false });
    if (near.landing!.distanceTo(c) < 160) expect(ends(r)).toContain('swim'); else expect(r).toBeNull();
  });
  it('no lane runs through the Maelstrom, unless it goes there (the polish run: Skimmer pinned at the hole for 300 s)', () => {
    const off = (p: readonly Vector3[]) => { let m = Infinity; for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k <= 50; k++) { const q = p[i].clone().lerp(p[i + 1], k / 50); m = Math.min(m, Math.hypot(q.x - MAELSTROM.x, q.z - MAELSTROM.z)); } return m; };
    const v = (x: number, z: number) => new Vector3(x, 1, z);
    expect(off(W.seaPath(v(70, -86), v(225, -150)))).toBeGreaterThan(60);
    // out of the whirl: round the hole; into it: straight there
    expect(off(W.seaPath(v(88, -145), v(210, -150)))).toBeGreaterThan(38);
    const to = W.seaPath(v(70, -86), v(MAELSTROM.x, MAELSTROM.z));
    expect(to[to.length - 1].x).toBe(MAELSTROM.x);
    expect(off(to)).toBe(0);
  });
  it('aboard beside a pier, or on Skimmer in a leap: still the way by sea (no words for 3 s, or "Walk to Skull Cove", before)', () => {
    const halo = new Vector3(70, 1.8, 105), ember = new Vector3(213, 219.1, 5), all = () => true;
    expect(W.route(new Vector3(-124.9, 1.4, -78.1), halo, { boat: true, sailing: true, flag: all })?.[0]?.kind).toBe('sail');
    for (const p of [new Vector3(68.5, 4.4, -64.7), new Vector3(68.5, 4.2, -91.1)]) {
      const r = W.route(p, ember, { boat: true, skimmer: true, manta: true, flag: all })!;
      expect(r[0].kind, r.map((l) => l.way.id).join()).toBe('sail');
    }
  });

  it('Last Light: from the south beach to the bell on foot, no jump (55 degrees all round before)', () => {
    expect(M.path({ x: 222, y: 0.2, z: 235 }, { x: 224, y: 6.4, z: 224 })).toBeTruthy(); // (hops not allowed)
  });

  it('off a wreck no walk leaves: over the side, and by water (mq04: "straight at the marker", into the hull)', () => {
    const r = W.route(new Vector3(-169.3, 0.7, 57.3), new Vector3(-131, -2.6, 74), { boat: true })!;
    expect(r).not.toBeNull();
    expect(r[0].path[0].y).toBeCloseTo(0.7);
    expect(['swim', 'sail']).toContain(r[0].kind);
    // and in the water beside her, round the hull
    const s = W.route(new Vector3(-170.5, -2.6, 53.5), new Vector3(-131, -2.6, 74), { boat: true })!;
    expect(s[0].kind).toBe('swim');
    expect(s[0].path.length).toBeGreaterThan(2);
    for (let i = 0; i + 1 < s[0].path.length; i++) { const [a, b] = [s[0].path[i], s[0].path[i + 1]]; expect(M.open({ x: a.x, y: 0, z: a.z }, { x: b.x, y: 0, z: b.z })).toBe(true); }
    // swum by the arrow, 3 m/s: never under the hero, never into the hull, and there in the end
    const tr = new WayTracker(W), p = new Vector3(-169.3, 0.7, 57.3), goal = new Vector3(-131, -2.6, 74);
    let t = 0;
    for (; t < 60 && Math.hypot(goal.x - p.x, goal.z - p.z) > 5; t += 0.1) {
      tr.update(p, goal, { boat: true }, 0.1);
      const dx = tr.aim.x - p.x, dz = tr.aim.z - p.z, l = Math.hypot(dx, dz) || 1, q = new Vector3(p.x + (dx / l) * 0.3, t < 1.3 ? 0.7 : -0.3, p.z + (dz / l) * 0.3); // (off the deck first)
      if (p.y < 0) expect(M.open({ x: p.x, y: 0, z: p.z }, { x: q.x, y: 0, z: q.z }), `into the hull at ${q.toArray()}`).toBe(true);
      p.copy(q);
    }
    expect(t).toBeLessThan(40);
  });
  it('with the bell on her, the Sandpiper goes down for places in the Deep', () => {
    const falls = W.spot('falls')!.pos;
    expect(labels(CAMP, falls, { boat: true })).toBeNull();
    const r = W.route(CAMP, falls, { boat: true, bell: true })!;
    expect(ends(r)).toEqual(['sail', 'bell']);
    // over open sea: no shelf under her
    const o = r[1].path[0];
    expect(T.upperAt(o.x, o.z)).toBe(-Infinity);
  });
});

// STORYRUN 17: the walk from Lanternroot to the Shell Dunes ran straight into a gully between the dunes'
// slabs, which the height map does not know; a plan on the land alone sent the hero back into it.
describe("walks go by the walk map", () => {
  it('round what stands in the way, and the tracker steers by turns the hero can walk straight to', () => {
    const a = W.spot('lanternroot')!.pos, b = W.spot('dunes')!.pos;
    expect(M.clear(a, b)).toBe(false);
    const legs = W.route(a.clone(), b.clone(), { boat: false })!;
    expect(legs.length).toBe(1);
    expect(legs[0].path.length).toBeGreaterThan(2);
    const tr = new WayTracker(W);
    settle(tr, a, b, { boat: false }, 0.1);
    expect(legs[0].path.some((p) => p.distanceTo(tr.aim) < 0.01)).toBe(true);
    expect(M.clear(a, tr.aim) || tr.aim.distanceTo(legs[0].path[1]) < 0.01).toBe(true);
  });

  it('Lanternroot is walked down from and up to on every side, and the quarry by its ramp', () => {
    const main = M.pieceOf(deep(98, 66)).id;
    expect(M.pieceOf(deep(-78, 92)).id).toBe(main);
    expect(M.pieceOf(deep(200, -203)).id).toBe(main);
    expect(M.pieceOf(W.spot('quarry')!.pos).id).toBe(main);
    for (const id of ['quarry', 'kelpwood', 'fleet', 'hollow', 'forge']) for (const [a, b] of [[id, 'lanternroot'], ['lanternroot', id]]) expect(W.route(W.spot(a)!.pos, W.spot(b)!.pos, { boat: false }), `${a} to ${b}`).not.toBeNull();
  });
  it('works a long way out over several frames, and says nothing until it knows', () => {
    const tr = new WayTracker(buildWays(T, [], M)), a = W.spot('hollow')!.pos, b = W.spot('falls')!.pos;
    let frames = 0;
    for (; !tr.routes && frames < 200; frames++) { tr.update(a, b, { boat: false }, 0.016); if (!tr.routes) expect(tr.label).toBeNull(); }
    expect(frames).toBeGreaterThan(1);
    expect(frames).toBeLessThan(200);
    expect(tr.ways.thinking).toBe(false);
  });
});
