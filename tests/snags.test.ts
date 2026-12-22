// The snag audit (tools/bots/snagwalk.ts): the game's own hero, with the stick held and never a jump,
// on the real land and every collider the game builds. Steps up to 0.5 m and slopes up to 45 degrees
// need no jump; the ways the quests send a player must walk end to end; and the count of snags over
// the whole walkable grid has a ceiling that only goes down (docs/look/snags.md, tools/bots/snags.sh).
import { beforeAll, describe, expect, it } from 'vitest';
import { buildSnagWorld, fmt, gridAudit, standAt, walkLine, type SnagWorld, type XZ } from '../tools/bots/snagwalk';
import { buildSites } from '../src/render/sites';
import { DOCKS, TRAILS } from '../src/world/layout';
import { WalkMap } from '../src/world/walkmap';
import { buildWays, WayTracker } from '../src/world/ways';
import { Vector3 } from 'three';
import { NPCS } from '../src/sim/quests/content/npcs';

/** Ceilings: lower them when the count drops, never raise them. */
export const SNAG_CEILING = { upper: 0, lower: 0 } as const;
/** and on a second grid the feet were not tuned on (5 and 9 m, eight ways): what is left there */
export const OFF_GRID_CEILING = { upper: 2, lower: 4 } as const;
const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

let w: SnagWorld;
beforeAll(async () => { w = await buildSnagWorld(); }, 30_000);

describe('the feet', () => {
  // the flat floor of the Throne of Tides, with a test kerb and a test ramp set on it
  const Y = -212;
  it('climb a step up to half a metre without a jump, and not one of 0.65 m', () => {
    for (const [h, ok] of [[0.2, true], [0.3, true], [0.4, true], [0.5, true], [0.65, false]] as const) {
      for (const depth of [0.5, 2]) {
        const box = w.physics.addBox(14, Y + h / 2 - 0.25, 10, depth / 2, h / 2 + 0.25, 3);
        const r = walkLine(w, `kerb ${h}`, [[10, 10], [14, 10]], { skip: 0, startY: Y + 1, arrive: 0.3, maxSeconds: 4 });
        w.physics.remove(box);
        expect(r.arrived && w.player.pos.y > Y + h - 0.05, `a ${h} m kerb ${depth} m deep`).toBe(ok);
      }
    }
  });

  it('walk up a slope of 45 degrees without a jump', () => {
    for (const deg of [20, 35, 45]) {
      const a = (deg * Math.PI) / 180, L = 6, x1 = 14 + Math.cos(a) * L, y1 = Y + Math.sin(a) * L;
      const ramp = w.physics.addMesh(new Float32Array([14, Y + 0.01, 8, x1, y1, 8, x1, y1, 12, 14, Y + 0.01, 12]), new Uint32Array([0, 2, 1, 0, 3, 2]));
      const r = walkLine(w, `ramp ${deg}`, [[10, 10], [x1 - 0.5, 10]], { skip: 0, startY: Y + 1, arrive: 0.3, maxSeconds: 5 });
      w.physics.remove(ramp);
      expect(r.arrived, `a ${deg} degree ramp: ${r.snags.map(fmt).join(' | ')}`).toBe(true);
    }
  });
});

describe('the ways the quests send you', () => {
  const routes: [string, XZ[]][] = [
    // mq01: from Nana's fire up the meadow stair to the Sand Scuttlers
    ['camp to the crab meadow', [[-70, 103], [-64.5, 92], [-63.5, 86], [-77.5, 81], [-84, 88]]],
    // mq02: the gull's nest on the lookout
    ['up the lookout stair to the nest', [[-93, 94], [-93, 81]]],
    // mq03: from the south beach of Lighthouse Rock up the keeper's path to Keeper Fitch
    ['beach to Keeper Fitch', [[-125, -90], [-125, -110], [-118, -118.5], [-132.5, -124.5], [-134, -126.5], [-119, -132.5], [-120, -136]]],
    // Mossback: off the landing beach, up the jungle steps and the ruins' stair (the bank stopped every walker)
    ['Mossback beach to the ruins', [[-3, 168], [1.5, 174.5], [4.5, 195], [4, 207.5]]],
    // Port Barnacle: off the boat, along a pier, up its stair and up the grand stair to the town
    ['pier to the upper town', [[9, -172], [9, -184], [9, -188.5], [0, -200], [0, -204], [0, -218], [0, -221]]],
  ];
  for (const [name, pts] of routes) {
    it(`${name} walks end to end`, () => {
      for (const way of [pts, [...pts].reverse()]) {
        const r = walkLine(w, name, way, { skip: 2 });
        expect(r.snags.map(fmt), name).toEqual([]);
        expect(r.arrived, name).toBe(true);
      }
    });
  }

  it('the first waypoint, from the camp, points to the foot of the meadow stair, and the way there is no bank', () => {
    const stair = w.T.trailLine(TRAILS.find((t) => t.id === 'meadow_stair')!);
    const W = buildWays(w.T, buildSites(w.T).flatMap((s) => s.flights), new WalkMap(w.T, w.physics.walkProbe()).bakeAll());
    const tr = new WayTracker(W), nana = new Vector3(-71, w.T.upperAt(-71, 101), 101);
    const goal = new Vector3(-80, w.T.upperAt(-80, 83), 83);
    for (let i = 0; i < 100 && !tr.routes; i++) tr.update(nana, goal, { boat: false }, 0.1);
    expect(tr.label).toBe('Walk to the foot of the meadow stair');
    const leg = tr.legs![0], end = leg.path[leg.path.length - 1];
    expect(Math.hypot(end.x - stair[0][0], end.z - stair[0][1])).toBeLessThan(2);
    // and the feet walk it, up no bank
    const r = walkLine(w, 'to the meadow stair', leg.path.map((q): [number, number] => [q.x, q.z]), { skip: 0, arrive: 1, lead: 1 });
    expect(r.snags.map(fmt)).toEqual([]);
    expect(r.arrived).toBe(true);
  });

  it('every dock is walked from its end to the land, and back, without a jump', () => {
    const M = new WalkMap(w.T, w.physics.walkProbe()).bakeAll(), bad: string[] = [];
    for (const { name, x, z, yaw, len } of DOCKS) {
      const sx = Math.sin(yaw), sz = Math.cos(yaw), ex = x + sx * (len - 1), ez = z + sz * (len - 1);
      const end = M.ground({ x: ex, y: 1.8, z: ez });
      if (!end || Math.abs(end.y - 1.8) > 0.4) { bad.push(`${name}: no deck at its end`); continue; }
      // the nearest bare land behind its root
      let way: { pts: { x: number; y: number; z: number }[] } | null = null;
      for (let r = 3; r <= 18 && !way; r += 1.5) for (const t of [0, 0.4, -0.4, 0.8, -0.8]) {
        const lx = x - Math.sin(yaw + t) * r, lz = z - Math.cos(yaw + t) * r, g = w.T.upperAt(lx, lz);
        const at = M.ground({ x: lx, y: g, z: lz });
        if (g < 1.3 || !at || Math.abs(at.y - g) > 0.2) continue;
        if ((way = M.path(end, at, 60))) break;
      }
      if (!way) { bad.push(`${name}: no way to the land`); continue; }
      const pts = way.pts.map((p): XZ => [p.x, p.z]);
      for (const [dir, line, y] of [['ashore', pts, end.y], ['out', [...pts].reverse(), way.pts[way.pts.length - 1].y]] as const) {
        const r = walkLine(w, `${name} ${dir}`, line, { skip: 0, startY: y + 1, arrive: 1, lead: 1 });
        if (!r.arrived) bad.push(`${name} ${dir}: ${r.snags.map(fmt).join()}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('every trail stays under 36 degrees and meets the land at its ends', () => {
    for (const t of TRAILS) {
      const line = w.T.trailLine(t);
      for (let i = 0; i < line.length - 1; i++) {
        const [ax, az, ay] = line[i], [bx, bz, by] = line[i + 1];
        expect((Math.atan2(Math.abs(by - ay), Math.hypot(bx - ax, bz - az)) * 180) / Math.PI, `${t.id} leg ${i}`).toBeLessThan(36);
      }
      for (const [x, z, y] of [line[0], line[line.length - 1]]) expect(Math.abs(w.T.upperAt(x, z) - y), `${t.id} end ${x},${z}`).toBeLessThan(0.3);
    }
  });

  it('every stair on land starts on the ground and walks from foot to top', () => {
    for (const s of buildSites(w.T)) {
      if (s.name === 'fleet' || s.name === 'wreck') continue; // ships' own deck stairs, on decks that lie where they sank
      for (const f of s.flights) {
        const dx = f.top.x - f.foot.x, dz = f.top.z - f.foot.z, l = Math.hypot(dx, dz);
        const out = (d: number): [number, number] => [f.foot.x - (dx / l) * d, f.foot.z - (dz / l) * d];
        const g = standAt(w, ...out(0.5), f.foot.y + 0.3);
        expect(f.foot.y - g, `${s.name} stair foot at ${f.foot.x.toFixed(1)},${f.foot.z.toFixed(1)}`).toBeLessThan(0.4);
        const r = walkLine(w, `${s.name} stair`, [out(2), [f.top.x + (dx / l) * 0.8, f.top.z + (dz / l) * 0.8]], { skip: 0, startY: f.foot.y + 0.5, arrive: 0.4 });
        expect(r.arrived, `${s.name} stair at ${f.foot.x.toFixed(1)},${f.foot.z.toFixed(1)}: ${r.snags.map(fmt).join(' | ')}`).toBe(true);
      }
    }
  });

  it('every speaker on land can be walked up to from somewhere close', () => {
    for (const n of NPCS) {
      const [x, z, kind] = n.at;
      if (kind !== 'land' && kind !== 'deep') continue;
      let ok = 0;
      for (let k = 0; k < 8 && !ok; k++) {
        const a = (k / 8) * Math.PI * 2, sx = x + Math.cos(a) * 6, sz = z + Math.sin(a) * 6;
        const g = standAt(w, sx, sz, kind === 'deep' ? -100 : 400);
        if (kind === 'deep' && g > -80) continue;
        if (walkLine(w, n.id, [[sx, sz], [x, z]], { skip: 0, startY: g + 1, arrive: 1.4, maxSeconds: 5 }).arrived) ok++;
      }
      expect(ok, n.id).toBeGreaterThan(0);
    }
  });
});

describe('the whole walkable grid', () => {
  it(`snags on the islands stay at or under ${SNAG_CEILING.upper}`, () => {
    const a = gridAudit(w, { layer: 'upper', step: 4, dirs: 4 });
    if (ENV.SNAGS) for (const s of a.spots) console.log(`SNAG| ${fmt(s)}`);
    if (ENV.SNAGS) console.log(`SNAG| upper: ${a.legs} legs, ${a.judged} judged, ${a.spots.length} snags`);
    expect(a.spots.length, a.spots.map(fmt).join('\n')).toBeLessThanOrEqual(SNAG_CEILING.upper);
  }, 60_000);

  // the Dry Deep floor is big: 25 s; run with SNAGS=1 (tools/bots/snags.sh)
  it.skipIf(!ENV.SNAGS)(`snags on the floor of the Dry Deep stay at or under ${SNAG_CEILING.lower}`, () => {
    const a = gridAudit(w, { layer: 'lower', step: 8, dirs: 4 });
    for (const s of a.spots) console.log(`SNAG| ${fmt(s)}`);
    console.log(`SNAG| lower: ${a.legs} legs, ${a.judged} judged, ${a.spots.length} snags`);
    expect(a.spots.length, a.spots.map(fmt).join('\n')).toBeLessThanOrEqual(SNAG_CEILING.lower);
  }, 120_000);

  it.skipIf(!ENV.SNAGS).each([['upper', 5, 243], ['lower', 9, 241]] as const)('off that grid, %s, no more than are known', (layer, step, from) => {
    const a = gridAudit(w, { layer, step, dirs: 8, box: [-from, -from, 246, 246] });
    for (const s of a.spots) console.log(`SNAG| off-grid ${fmt(s)}`);
    console.log(`SNAG| off-grid ${layer}: ${a.judged} judged, ${a.spots.length} snags`);
    expect(a.spots.length, a.spots.map(fmt).join('\n')).toBeLessThanOrEqual(OFF_GRID_CEILING[layer]);
  }, 240_000);
});
