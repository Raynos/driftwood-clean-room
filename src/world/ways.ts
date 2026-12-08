/**
 * The ways around the zone, ported from sky-reach's: every graded trail, stair, zipline, root lift,
 * riser, Emberpeak vent and sea lane, recorded as data, plus the spots they join and the route search
 * the quest tracker uses. Headless: points and rules only, nothing is drawn.
 *
 *   const ways = buildWays(getTerrain(), sites.flatMap((s) => s.flights));
 *   const legs = ways.route(player.pos, marker, { boat: true, flag: (f) => quests.flag(f) });
 *   legs?.[0] && ways.label(legs[0]); // "Climb the meadow stair"
 *
 * Spots are the places (world/layout.ts PLACES, at their marks) and the ends of every way. Walks are
 * derived, not built: two spots on the same land join on foot when the land between them is walkable
 * (no stretch steeper than WALK_MAX, no deep water). So the camp does not walk straight up the bank to
 * the crab meadow: it walks to the foot of the meadow stair, climbs it, and walks on.
 *
 * WayTracker is the hook for the HUD: feed it the hero and the waypoint each frame; it keeps the current
 * leg, says what to do on it, and routes again when the hero leaves it (a fall off the keeper's path).
 */
import { Vector3 } from 'three';
import { CEIL, HALF, ISLE_LIST, MAELSTROM, PLACES, TIDE_HIGH, TIDE_LOW, TRAILS } from './layout';
import type { Terrain } from './terrain';
import { LIFT_SPOTS, RISER_SPOTS, VENT_SPOTS, EMBER_LEDGES, ZIP_SPOTS } from '../sim/quests/content/traversal';

export type WayKind = 'walk' | 'trail' | 'stair' | 'zip' | 'lift' | 'riser' | 'vent' | 'glide' | 'sail' | 'swim';

export interface Spot {
  readonly id: string;
  /** what a label calls it ("Castaway Camp", "the top of the meadow stair") */
  readonly name: string;
  readonly pos: Vector3;
  readonly layer: 'surface' | 'deep';
  /** stands on something built (a deck), not the land: walks join it only to spots close by */
  readonly built: boolean;
  /** a point in the water a boat can lie off (shore spots) */
  readonly landing: Vector3 | null;
}

export interface Way {
  readonly id: string;
  readonly kind: WayKind;
  readonly from: Spot;
  readonly to: Spot;
  /** the line along it, from `from` to `to` */
  readonly path: readonly Vector3[];
  readonly oneWay: boolean;
  /** a quest flag that opens it (the root lifts) */
  readonly gate: string | null;
  /** its own name, for the label ("the meadow stair", "the Lookout Zipline") */
  readonly name: string | null;
  /** the verb up it, for trails and stairs ("Climb") */
  readonly verb: string | null;
  /** typical speed along it (m/s) */
  readonly speed: number;
  /** how far either side of the path counts as on it */
  readonly width: number;
}

/** One step of a route: a way taken in a direction. */
export interface Leg {
  readonly way: Way;
  readonly kind: WayKind;
  readonly from: Spot;
  readonly to: Spot;
  readonly reversed: boolean;
  /** seconds, estimated */
  readonly cost: number;
  /** the line in the direction taken */
  readonly path: readonly Vector3[];
}

export interface RouteOpts {
  /** the Sandpiper is the player's */
  boat: boolean;
  /** quest flags (gated ways) */
  flag?: (id: string) => boolean;
  /** aboard the boat now: the route starts with a sail */
  sailing?: boolean;
}

/** A stair as the sites build it (render/models/kit.ts Flight). */
export interface FlightLike { foot: Vector3; top: Vector3; w: number }

/**
 * What stands on the Dry Deep's floor that the height map does not know (the sites' slabs and shells, the
 * scatter's rocks): a walk there goes round it. `meshes`: collision triangles (xyz triples, world space);
 * `posts`: upright cylinders (scatter colliders: base y, height h, radius r).
 */
export interface Obstacles {
  meshes?: readonly ArrayLike<number>[];
  posts?: readonly { x: number; y: number; z: number; r: number; h: number }[];
}

/** steepest stretch (over 2 m) a derived walk may cross, degrees */
export const WALK_MAX = 38;
/** deepest water (at high tide) a derived walk may wade */
const WADE_MAX = 1.1;
/** derived walks join spots this far apart at most */
const WALK_REACH = 140;
/** seconds added to a leg (finding it, lining up); a sail adds fetching the boat */
const LEG_OVERHEAD = 4;
const SAIL_OVERHEAD = 25;
/** a shore spot a boat can land at stands at most this far over high water, with water this close */
const LANDING_RISE = 7;
const LANDING_REACH = 30;
/** the grid (m) a walk on the Deep's floor is found on round what stands on it (Ways.deepPath) */
const DEEP_CELL = 1;
/** what stands this high over the floor (m) is in the body's way: over a stride, under the head and a hand */
const BODY_BAND: readonly [number, number] = [0.55, 2.2];
/** the ends of a walk on the Deep's floor are let off this far (a spot on a deck, a stair's foot) */
const DEEP_FREE = 2.5;
/** how far (m) round the two ends a walk on the Deep's floor may stray to go round */
const DEEP_BOX = 80;
/** the body's radius (m), round a post; and the steepest face (deg) of the floor the feet walk up (the mover's own) */
const BODY_R = 0.6, STEEP_DEG = 45;
/** a step over floor steeper than STEEP_DEG costs this many level ones: the search goes round where it can */
const STEEP_COST = 12;
/** a walk on the Deep's floor keeps within this (m) of the lowest point of each cell it crosses */
const ON_FLOOR = 0.3;
const STEEP_TAN = Math.tan((STEEP_DEG * Math.PI) / 180);
/** a climb between two cells' floors steeper than this (60 deg) is a cliff: never walked, only left from or come to as an end */
const CLIFF_TAN = Math.tan((60 * Math.PI) / 180);
/** a surface spot under this height over high tide stands at the water's edge (joins) */
const SHORE_SPOT = 2.5;
/**
 * Walls a walk may not cross but by a gate (src/render/sitesDeep.ts keep: the curtain wall, r 20.5, 1.6 m
 * thick, its main gate south-west by the quay and a postern east). `gates`: compass bearings (sin, cos).
 */
const WALLS: readonly { id: string; name: string; x: number; z: number; r: number; gates: readonly { a: number; name: string }[] }[] = [
  { id: 'keep', name: "Maelstrom Keep's wall", x: MAELSTROM.x, z: MAELSTROM.z, r: 20.5, gates: [{ a: (7.5 / 12) * 2 * Math.PI, name: "Maelstrom Keep's gate" }, { a: (3.5 / 12) * 2 * Math.PI, name: "Maelstrom Keep's postern" }] },
];
/** the sea lanes keep to water this deep at low tide (the Sandpiper grounds in less), on a grid this fine */
const SEA_DEPTH = 1.2;
const SEA_CELL = 4;
/** a swimmer makes for a shore this far away at most */
const SWIM_REACH = 160;
const SPEED: Record<WayKind, number> = { walk: 5, trail: 3.5, stair: 3, zip: 14, lift: 10, riser: 15, vent: 12, glide: 9, sail: 14, swim: 2.5 };
const WIDTH: Record<WayKind, number> = { walk: 6, trail: 3, stair: 2, zip: 3, lift: 4, riser: 4, vent: 4, glide: 12, sail: 20, swim: 10 };

const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
const flat = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
function pathLength(p: readonly Vector3[]): number { let l = 0; for (let i = 1; i < p.length; i++) l += p[i].distanceTo(p[i - 1]); return l; }

export class Ways {
  readonly spots: Spot[] = [];
  readonly ways: Way[] = [];
  private readonly byId = new Map<string, Spot>();

  constructor(private readonly T: Terrain, private readonly obstacles: Obstacles = {}) {}

  spot(id: string): Spot | undefined { return this.byId.get(id); }

  /**
   * Add a spot, or return the one already standing within 4 m (and 2.5 m of height) of it (its id then
   * names that spot too). `own`: a spot of its own even so (a riser's foot by a place's mark: the riser
   * is found by its own ids, and the walk derived between the two joins them).
   */
  addSpot(id: string, name: string, pos: Vector3, built = false, own = false): Spot {
    const layer = pos.y < CEIL ? 'deep' : 'surface';
    if (!own) for (const s of this.spots) if (s.layer === layer && flat(s.pos, pos) < 4 && Math.abs(s.pos.y - pos.y) < 2.5) { if (!this.byId.has(id)) this.byId.set(id, s); return s; }
    const s: Spot = { id, name, pos, layer, built, landing: null };
    this.spots.push(s);
    this.byId.set(id, s);
    return s;
  }

  addWay(w: Omit<Way, 'speed' | 'width' | 'gate' | 'name' | 'verb' | 'oneWay'> & Partial<Way>): Way {
    const way: Way = { oneWay: false, gate: null, name: null, verb: null, speed: SPEED[w.kind], width: WIDTH[w.kind], ...w };
    this.ways.push(way);
    return way;
  }

  /** Height of the land at (x, z) on a layer; -Infinity where there is none. */
  landAt(x: number, z: number, layer: 'surface' | 'deep'): number {
    return layer === 'deep' ? this.T.lowerAt(x, z) : this.T.upperAt(x, z);
  }

  /**
   * Can the land between a and b be walked: nothing steeper than WALK_MAX over 2 m, no deep water. On the
   * floor of the Dry Deep, which is rough all over (fault gorges, pits, spires) and has no trails or
   * stairs to prefer, a straight line rarely holds: there the two need only stand on one stretch of
   * floor the feet can cross both ways (deepPatch), however the way between winds.
   */
  walkable(a: Vector3, b: Vector3, layer: 'surface' | 'deep', skipA = 0, skipB = 0): boolean {
    const L = flat(a, b);
    if (L < 0.5) return true;
    if (layer === 'deep') { const pa = this.deepPatch(a); return pa >= 0 && pa === this.deepPatch(b); }
    const n = Math.max(1, Math.ceil(L / 2)), tan = Math.tan((WALK_MAX * Math.PI) / 180);
    let prev = NaN;
    for (let i = 0; i <= n; i++) {
      const d = (L * i) / n;
      if (d < skipA || d > L - skipB) { prev = NaN; continue; }
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n, h = this.landAt(x, z, layer);
      if (h === -Infinity || (layer === 'surface' && TIDE_HIGH - h > WADE_MAX)) return false;
      if (prev === prev && Math.abs(h - prev) > tan * (L / n)) return false;
      prev = h;
    }
    return true;
  }

  private patch: Int32Array | null = null;
  private patchSize: Int32Array | null = null;

  /**
   * Which stretch of the Deep's floor a point stands on (-1: none, or a scrap under 40 m2): stretches are
   * the floor's grid vertices joined where the land between neighbours (8 of them) rises no more than
   * WALK_MAX. A point takes the largest stretch among the 4 vertices round it, so a point on a facet
   * too steep to stand on still belongs to the floor it slides down to or climbs out onto.
   */
  deepPatch(p: Vector3): number {
    const T = this.T, n = T.n;
    if (!this.patch) this.patch = this.buildPatches();
    const fx = (p.x - T.origin) / T.cell, fz = (p.z - T.origin) / T.cell;
    const i0 = Math.floor(fx), j0 = Math.floor(fz);
    let best = -1, size = 0;
    for (let j = j0; j <= j0 + 1; j++) for (let i = i0; i <= i0 + 1; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const c = this.patch[j * n + i];
      if (c >= 0 && this.patchSize![c] > size) { size = this.patchSize![c]; best = c; }
    }
    return size * T.cell * T.cell >= 40 ? best : -1;
  }

  private buildPatches(): Int32Array {
    const T = this.T, n = T.n, L = T.lower, tan = Math.tan((WALK_MAX * Math.PI) / 180);
    const lab = new Int32Array(n * n).fill(-1), sizes: number[] = [], st: number[] = [];
    const floor = (k: number) => L[k] < CEIL - 3;
    for (let k0 = 0; k0 < n * n; k0++) {
      if (lab[k0] >= 0 || !floor(k0)) continue;
      const c = sizes.length;
      let cnt = 0;
      lab[k0] = c; st.push(k0);
      while (st.length) {
        const k = st.pop()!, i = k % n, j = (k - i) / n;
        cnt++;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj;
          if ((!di && !dj) || ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
          const q = jj * n + ii;
          if (lab[q] >= 0 || !floor(q) || Math.abs(L[q] - L[k]) > tan * T.cell * Math.hypot(di, dj)) continue;
          lab[q] = c; st.push(q);
        }
      }
      sizes.push(cnt);
    }
    this.patchSize = Int32Array.from(sizes);
    return lab;
  }

  /** Derive the walks and the sea lanes. Call once every spot and built way is in. */
  derive(): void {
    for (let i = 0; i < this.spots.length; i++) {
      const a = this.spots[i];
      for (let j = i + 1; j < this.spots.length; j++) {
        const b = this.spots[j];
        if (a.layer !== b.layer || flat(a.pos, b.pos) > WALK_REACH) continue;
        if (!this.joins(a, b)) continue;
        // two ends of a trail or a stair: the way between them is that (a walk alongside a graded flight
        // would read as a plain walk up the bank it climbs)
        if (this.ways.some((w) => w.kind !== 'walk' && ((w.from === a && w.to === b) || (w.from === b && w.to === a)))) continue;
        this.addWay({ id: `walk:${a.id}>${b.id}`, kind: 'walk', from: a, to: b, path: [a.pos, b.pos] });
      }
    }
    // a boat can lie off every surface spot down by the water (a clifftop is no landing)
    for (const s of this.spots) if (s.layer === 'surface' && !s.built && s.pos.y < TIDE_HIGH + LANDING_RISE) (s as { landing: Vector3 | null }).landing = this.findLanding(s.pos);
  }

  /** Two spots join on foot: both on the land and the land between walkable; or both close on one deck. */
  private joins(a: Spot, b: Spot): boolean {
    if (crossesWall(a.pos, b.pos)) return false;
    if (a.built || b.built) return flat(a.pos, b.pos) < 8 && Math.abs(a.pos.y - b.pos.y) < 1.5;
    // (the ends are let off 1.5 m, for a spot on a boulder or a step, but not one at the water's edge:
    // there the first 1.5 m is the bank out of the surf, the climb that matters; STORYRUN 15)
    const skip = (s: Spot) => (s.layer === 'surface' && s.pos.y < TIDE_HIGH + SHORE_SPOT ? 0 : 1.5);
    return this.walkable(a.pos, b.pos, a.layer, skip(a), skip(b));
  }

  private findLanding(p: Vector3): Vector3 | null {
    // the nearest deep water from which the swim (or the walk off the boat) comes ashore on a slope the
    // feet climb up to the spot; failing that, the nearest deep water. (Emberpeak's landing: the nearest
    // water lay under a bank 2.6 m high in 2 m, where a swimmer stood in the shallows; STORYRUN 14.)
    let near: Vector3 | null = null;
    for (let r = 0; r <= LANDING_REACH; r += 3) {
      const n = Math.max(1, Math.round(r));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
        if (TIDE_HIGH - this.T.upperRawAt(x, z) <= 2) continue;
        const c = v3(x, TIDE_HIGH, z);
        if (this.climbsAshore(c, p)) return c;
        near ??= c;
      }
    }
    return near;
  }

  /**
   * From the water at `c` straight to `p`: once the feet touch (wading depth), does the land rise no
   * steeper than WALK_MAX over any 2 m of the way?
   */
  private climbsAshore(c: Vector3, p: Vector3): boolean {
    const L = flat(c, p), tan2 = 2 * Math.tan((WALK_MAX * Math.PI) / 180), hs: number[] = [];
    for (let d = 0; d <= L; d += 0.5) {
      const x = c.x + ((p.x - c.x) * d) / L, z = c.z + ((p.z - c.z) * d) / L, h = this.T.upperAt(x, z);
      if (!(h > -Infinity)) return false;
      if (!hs.length && TIDE_HIGH - h > WADE_MAX) continue;
      hs.push(h);
      if (hs.length > 4 && Math.abs(h - hs[hs.length - 5]) > tan2) return false;
    }
    return true;
  }

  /** The legs leaving a spot. */
  legsFrom(s: Spot, o: RouteOpts): Leg[] {
    const out: Leg[] = [];
    for (const w of this.ways) {
      if (w.gate && !o.flag?.(w.gate)) continue;
      const base = LEG_OVERHEAD + pathLength(w.path) / w.speed;
      if (w.from === s) out.push({ way: w, kind: w.kind, from: w.from, to: w.to, reversed: false, cost: base, path: w.path });
      else if (w.to === s && !w.oneWay) out.push({ way: w, kind: w.kind, from: w.to, to: w.from, reversed: true, cost: base, path: [...w.path].reverse() });
    }
    // sea lanes: from any shore to any other, with the boat
    if (o.boat && s.landing) {
      for (const d of this.spots) {
        if (d === s || !d.landing || flat(s.pos, d.pos) < 30) continue;
        const path = [s.pos, s.landing, d.landing, d.pos];
        out.push({ way: this.sea('sail', s, d, path), kind: 'sail', from: s, to: d, reversed: false, cost: SAIL_OVERHEAD + pathLength(path) / SPEED.sail, path });
      }
    }
    return out;
  }

  private readonly seaCache = new Map<string, Way>();
  private sea(kind: 'sail', a: Spot, b: Spot, path: Vector3[]): Way {
    const key = `${kind}:${a.id}>${b.id}`;
    let w = this.seaCache.get(key);
    if (!w) { w = { id: key, kind, from: a, to: b, path, oneWay: true, gate: null, name: null, verb: null, speed: SPEED[kind], width: WIDTH[kind] }; this.seaCache.set(key, w); }
    return w;
  }

  /** The spot a point belongs to: the nearest the hero can walk to from there (null if none). */
  spotFor(p: Vector3, layer = p.y < CEIL ? 'deep' as const : 'surface' as const): Spot | null {
    let best: Spot | null = null, bd = Infinity;
    for (const s of this.spots) {
      if (s.layer !== layer) continue;
      const d = flat(s.pos, p) + Math.abs(s.pos.y - p.y) * 2;
      if (d >= bd) continue;
      const ok = !crossesWall(p, s.pos) && (s.built ? flat(s.pos, p) < 8 && Math.abs(s.pos.y - p.y) < 2 : this.walkable(p, s.pos, layer, 0, 1.5));
      if (ok) { best = s; bd = d; }
    }
    return best;
  }

  /**
   * The cheapest open route from `here` to `target` (legs in order), [] when a plain walk gets there,
   * null when nothing open joins them. From the water the first leg swims (or, aboard, sails) to a shore.
   */
  route(here: Vector3, target: Vector3, o: RouteOpts): Leg[] | null {
    const layer = here.y < CEIL ? 'deep' : 'surface', tLayer = target.y < CEIL ? 'deep' : 'surface';
    // on a built deck (the lookout, a gallery) the land under it says nothing of the way up: by the spots
    const decked = (p: Vector3, l: 'surface' | 'deep') => p.y - this.landAt(p.x, p.z, l) > 2.5;
    if (!o.sailing && layer === tLayer && flat(here, target) < WALK_REACH && !decked(here, layer) && !decked(target, tLayer) && !crossesWall(here, target) && this.walkable(here, target, layer)) {
      if (layer !== 'deep' || this.deepClear(here, target)) return [];
      // a plain walk on the Deep's floor with a rock in the way: one walk, round it
      const from: Spot = { id: 'here', name: 'here', pos: here.clone(), layer: 'deep', built: false, landing: null };
      const to: Spot = { id: 'there', name: 'there', pos: target.clone(), layer: 'deep', built: false, landing: null };
      const path = this.deepPath(here, target);
      const way: Way = { id: 'walk:here', kind: 'walk', from, to, path, oneWay: true, gate: null, name: null, verb: null, speed: SPEED.walk, width: WIDTH.walk };
      return [{ way, kind: 'walk', from, to, reversed: false, cost: pathLength(path) / SPEED.walk, path }];
    }
    const goal = this.spotFor(target, tLayer);
    if (!goal) return null;
    const seeds = new Map<Spot, Leg | null>();
    const wet = layer === 'surface' && TIDE_HIGH - this.T.upperRawAt(here.x, here.z) > WADE_MAX;
    const start = o.sailing || wet ? null : this.spotFor(here, layer);
    if (start) seeds.set(start, null);
    else if (layer === 'surface') {
      const from: Spot = { id: 'here', name: 'the water', pos: here.clone(), layer: 'surface', built: false, landing: here.clone() };
      for (const s of this.spots) {
        if (!s.landing) continue;
        const d = flat(s.pos, here), kind = o.sailing ? 'sail' : 'swim';
        if (kind === 'swim' && d > SWIM_REACH) continue;
        const path = [from.pos, s.landing, s.pos];
        const way: Way = { id: `${kind}:${s.id}`, kind, from, to: s, path, oneWay: true, gate: null, name: null, verb: null, speed: SPEED[kind], width: WIDTH[kind] };
        seeds.set(s, { way, kind, from, to: s, reversed: false, cost: pathLength(path) / SPEED[kind], path });
      }
    }
    const legs = seeds.size ? this.search(seeds, goal, o) : null;
    // the sea lanes found go round the shoals, and the walks on the Deep's floor round what stands on it
    // (the search costs both straight); the first walk in the Deep starts where the hero stands
    return legs && legs.map((l, i) => {
      if (l.kind === 'sail' && l.path.length >= 3) return { ...l, path: this.seaLane(l.path) };
      if (l.kind === 'walk' && l.from.layer === 'deep' && l.to.layer === 'deep') return { ...l, path: this.deepPath(i === 0 && layer === 'deep' ? here : l.path[0], l.path[l.path.length - 1]) };
      return l;
    });
  }

  // ---- walks on the Deep's floor round what stands on it --------------------------------

  private block: Uint8Array | null = null;
  private blockN = 0;
  private readonly deepCache = new Map<string, Vector3[]>();

  /**
   * The Deep's floor on a DEEP_CELL grid: 1 where something stands at body height (from a stride over the
   * floor to over the head; a post's round widened by the body's). Built once, when first asked. (The
   * floor's own climb is judged between cells: floorOf, pitch.)
   */
  private blockGrid(): Uint8Array {
    if (this.block) return this.block;
    const n = (this.blockN = Math.floor((2 * HALF) / DEEP_CELL) + 1), raw = new Uint8Array(n * n), T = this.T;
    const mark = (x: number, y: number, z: number) => {
      if (y >= CEIL) return;
      const f = T.lowerAt(x, z), up = y - f;
      if (!(up > BODY_BAND[0] && up < BODY_BAND[1])) return;
      const i = Math.round((x + HALF) / DEEP_CELL), j = Math.round((z + HALF) / DEEP_CELL);
      if (i >= 0 && j >= 0 && i < n && j < n) raw[j * n + i] = 1;
    };
    for (const m of this.obstacles.meshes ?? []) {
      for (let t = 0; t + 8 < m.length; t += 9) {
        const ax = m[t], ay = m[t + 1], az = m[t + 2], bx = m[t + 3], by = m[t + 4], bz = m[t + 5], cx = m[t + 6], cy = m[t + 7], cz = m[t + 8];
        if (ay >= CEIL && by >= CEIL && cy >= CEIL) continue;
        const e = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz));
        const s = Math.max(1, Math.ceil(e / (DEEP_CELL * 0.5)));
        for (let u = 0; u <= s; u++) for (let v = 0; u + v <= s; v++) {
          const a = u / s, b = v / s;
          mark(ax + (bx - ax) * a + (cx - ax) * b, ay + (by - ay) * a + (cy - ay) * b, az + (bz - az) * a + (cz - az) * b);
        }
      }
    }
    for (const p of this.obstacles.posts ?? []) {
      if (p.y >= CEIL || p.y + p.h - T.lowerAt(p.x, p.z) < BODY_BAND[0]) continue;
      const i0 = Math.round((p.x + HALF) / DEEP_CELL), j0 = Math.round((p.z + HALF) / DEEP_CELL), r = Math.ceil(p.r / DEEP_CELL);
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        if (Math.hypot(-HALF + i * DEEP_CELL - p.x, -HALF + j * DEEP_CELL - p.z) <= p.r + BODY_R) raw[j * n + i] = 1;
      }
    }
    const g = raw;
    return (this.block = g);
  }

  private floorH: Float32Array | null = null;

  /**
   * A cell's floor: the lowest of 9 points across it, found the first time it is asked. The rise between
   * two cells' floors is the climb a walk between them makes: along the bottom of a V (the canyon's floor,
   * which the feet walk in) it is gentle, up its side it is not.
   */
  private floorOf(i: number, j: number): number {
    const n = (this.blockGrid(), this.blockN), k = j * n + i;
    if (!this.floorH) this.floorH = new Float32Array(n * n).fill(NaN);
    let v = this.floorH[k];
    if (v !== v) {
      const x = -HALF + i * DEEP_CELL, z = -HALF + j * DEEP_CELL, r = DEEP_CELL * 0.4;
      v = Infinity;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) v = Math.min(v, this.T.lowerAt(x + dx * r, z + dz * r));
      this.floorH[k] = v;
    }
    return v;
  }

  /** the cell (i, j) under a point, or null off the grid */
  private cellIJ(x: number, z: number): [number, number] | null {
    const n = (this.blockGrid(), this.blockN);
    const i = Math.round((x + HALF) / DEEP_CELL), j = Math.round((z + HALF) / DEEP_CELL);
    return i >= 0 && j >= 0 && i < n && j < n ? [i, j] : null;
  }

  /** the climb from one cell's floor to a neighbour's, per metre across */
  private pitch(i: number, j: number, ii: number, jj: number): number {
    return Math.abs(this.floorOf(ii, jj) - this.floorOf(i, j)) / (Math.hypot(ii - i, jj - j) * DEEP_CELL);
  }

  /**
   * The line from a to b on the Deep's floor meets nothing standing on it, and climbs from no cell's floor
   * to the next steeper than STEEP_DEG. What stands is let off DEEP_FREE m at the ends (a spot may stand on
   * a deck); the floor's climb is not (a hero in a pit must not be sent up its wall).
   */
  deepClear(a: Vector3, b: Vector3): boolean {
    if (!this.obstacles.meshes?.length && !this.obstacles.posts?.length) return true;
    const g = this.blockGrid(), N = this.blockN;
    const L = flat(a, b), n = Math.max(1, Math.ceil(L / (DEEP_CELL * 0.5))), pa = this.deepPatch(a);
    let prev: [number, number] | null = null;
    for (let i = 0; i <= n; i++) {
      const d = (L * i) / n, end = Math.min(d, L - d);
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n, c = this.cellIJ(x, z);
      if (!c) return false;
      if (g[c[1] * N + c[0]] && end >= DEEP_FREE) return false;
      if (end >= DEEP_CELL && this.deepPatch(v3(x, 0, z)) !== pa) return false;
      if (prev && (prev[0] !== c[0] || prev[1] !== c[1]) && this.pitch(prev[0], prev[1], c[0], c[1]) > STEEP_TAN) return false;
      // and the line keeps to the floor, not up the side of a V whose bottom runs through the cell
      if (end >= DEEP_CELL && this.T.lowerAt(x, z) - this.floorOf(c[0], c[1]) > ON_FLOOR) return false;
      prev = c;
    }
    return true;
  }

  /** A walk on the Deep's floor from a to b: a, the turns round what stands in the way, b (straight when nothing does). */
  deepPath(a: Vector3, b: Vector3): Vector3[] {
    if (this.deepClear(a, b)) return [a, b];
    const key = `${a.x.toFixed(1)},${a.z.toFixed(1)}>${b.x.toFixed(1)},${b.z.toFixed(1)}`;
    const hit = this.deepCache.get(key);
    if (hit) return hit;
    const out = this.findDeepPath(a, b);
    if (this.deepCache.size > 256) this.deepCache.clear();
    this.deepCache.set(key, out);
    return out;
  }

  private findDeepPath(a: Vector3, b: Vector3): Vector3[] {
    const g = this.blockGrid(), n = this.blockN, pa = this.deepPatch(a);
    if (pa < 0) return [a, b];
    // the search keeps to a box round the two, on the floor's own stretch, off the blocked cells (the
    // cells round either end are let off: a spot may stand on a deck)
    const x0 = Math.min(a.x, b.x) - DEEP_BOX, x1 = Math.max(a.x, b.x) + DEEP_BOX, z0 = Math.min(a.z, b.z) - DEEP_BOX, z1 = Math.max(a.z, b.z) + DEEP_BOX;
    const i0 = Math.max(0, Math.floor((x0 + HALF) / DEEP_CELL)), i1 = Math.min(n - 1, Math.ceil((x1 + HALF) / DEEP_CELL));
    const j0 = Math.max(0, Math.floor((z0 + HALF) / DEEP_CELL)), j1 = Math.min(n - 1, Math.ceil((z1 + HALF) / DEEP_CELL));
    const w = i1 - i0 + 1, h = j1 - j0 + 1, N = w * h;
    const open = new Int8Array(N).fill(-1);
    const px = (k: number) => -HALF + (i0 + (k % w)) * DEEP_CELL, pz = (k: number) => -HALF + (j0 + Math.floor(k / w)) * DEEP_CELL;
    const isOpen = (k: number): boolean => {
      if (open[k] < 0) {
        const x = px(k), z = pz(k), free = Math.hypot(x - a.x, z - a.z) < DEEP_FREE || Math.hypot(x - b.x, z - b.z) < DEEP_FREE, end = k === s0 || k === s1;
        // what stands is let off near the ends (the floor's own climb is judged between cells, below)
        open[k] = (free || end || !g[(j0 + Math.floor(k / w)) * n + i0 + (k % w)]) && (end || this.deepPatch(v3(x, 0, z)) === pa) ? 1 : 0;
      }
      return open[k] > 0;
    };
    const cellOf = (p: Vector3) => {
      const i = Math.round((p.x + HALF) / DEEP_CELL) - i0, j = Math.round((p.z + HALF) / DEEP_CELL) - j0;
      return i >= 0 && j >= 0 && i < w && j < h ? j * w + i : -1;
    };
    const s0 = cellOf(a), s1 = cellOf(b);
    if (s0 < 0 || s1 < 0) return [a, b];
    const cost = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), f = new Float32Array(N);
    const ti = s1 % w, tj = (s1 - ti) / w, hh = (k: number) => Math.hypot((k % w) - ti, (k - (k % w)) / w - tj);
    const heap: number[] = [];
    const push = (k: number) => { heap.push(k); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (f[heap[q]] <= f[heap[i]]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l; if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    cost[s0] = 0; f[s0] = hh(s0); push(s0);
    while (heap.length) {
      const k = pop();
      if (done[k]) continue;
      done[k] = 1;
      if (k === s1) break;
      const i = k % w, j = (k - i) / w;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if ((!di && !dj) || ii < 0 || jj < 0 || ii >= w || jj >= h) continue;
        const q = jj * w + ii;
        if (done[q] || !isOpen(q) || (di && dj && (!isOpen(j * w + ii) || !isOpen(jj * w + i)))) continue;
        // the climb between the two floors: past a cliff's never; past STEEP_DEG only at STEEP_COST
        const up = this.pitch(i0 + i, j0 + j, i0 + ii, j0 + jj);
        if (up > CLIFF_TAN && k !== s0 && q !== s1) continue;
        const c = cost[k] + Math.hypot(di, dj) * (up > STEEP_TAN ? STEEP_COST : 1);
        if (c < cost[q]) { cost[q] = c; from[q] = k; f[q] = c + hh(q); push(q); }
      }
    }
    if (!done[s1]) return [a, b];
    const cells: Vector3[] = [];
    for (let k = s1; k >= 0; k = from[k]) { const x = px(k), z = pz(k); cells.unshift(v3(x, this.T.lowerAt(x, z), z)); }
    // pull the string: from each turn, on to the farthest cell the line reaches clear
    const pts = [a, ...cells.slice(1, -1), b], out = [a];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.deepClear(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }

  // ---- sea lanes round the shoals --------------------------------------------------------

  private seaOpen: Uint8Array | null = null;
  private readonly laneCache = new Map<string, Vector3[]>();
  private seaN = 0;

  /** A boat's line [start, landing, ..., landing, end] with the open water between the landings kept deep. */
  private seaLane(path: readonly Vector3[]): Vector3[] {
    const a = path[path.length - 3 >= 1 ? 1 : 0], b = path[path.length - 2];
    const head = path.slice(0, path.indexOf(a)), tail = path.slice(path.length - 1);
    return [...head, ...this.seaPath(a, b), ...tail];
  }

  /** The open water from a to b at low tide: a, the turns round the shoals, b (straight when none is in the way). */
  seaPath(a: Vector3, b: Vector3): Vector3[] {
    const key = `${a.x.toFixed(1)},${a.z.toFixed(1)}>${b.x.toFixed(1)},${b.z.toFixed(1)}`;
    const hit = this.laneCache.get(key);
    if (hit) return hit;
    const out = this.findSeaPath(a, b);
    this.laneCache.set(key, out);
    return out;
  }

  private seaGrid(): Uint8Array {
    if (this.seaOpen) return this.seaOpen;
    const n = (this.seaN = Math.floor((2 * HALF) / SEA_CELL) + 1), g = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -HALF + i * SEA_CELL, z = -HALF + j * SEA_CELL;
      let deep = true;
      // the whole cell and a margin round it (the hull is 2.5 m wide)
      for (const [dx, dz] of [[0, 0], [-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) if (TIDE_LOW - this.T.upperRawAt(x + dx, z + dz) < SEA_DEPTH) { deep = false; break; }
      g[j * n + i] = deep ? 1 : 0;
    }
    return (this.seaOpen = g);
  }

  private clearLine(a: Vector3, b: Vector3): boolean {
    const L = flat(a, b), n = Math.max(1, Math.ceil(L / 2));
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      if (TIDE_LOW - this.T.upperRawAt(x, z) < SEA_DEPTH) return false;
    }
    return true;
  }

  private findSeaPath(a: Vector3, b: Vector3): Vector3[] {
    const y = TIDE_HIGH;
    if (this.clearLine(a, b)) return [a, b];
    const g = this.seaGrid(), n = this.seaN;
    const cellOf = (p: Vector3): number => {
      const ci = Math.round((p.x + HALF) / SEA_CELL), cj = Math.round((p.z + HALF) / SEA_CELL);
      let best = -1, bd = Infinity;
      for (let r = 0; r <= 8 && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n || !g[j * n + i]) continue;
        const d = di * di + dj * dj;
        if (d < bd) { bd = d; best = j * n + i; }
      }
      return best;
    };
    const s0 = cellOf(a), s1 = cellOf(b);
    if (s0 < 0 || s1 < 0) return [a, b];
    // A* over the open cells, 8 ways
    const cost = new Float32Array(n * n).fill(Infinity), from = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n);
    const ti = s1 % n, tj = (s1 - ti) / n, h = (k: number) => Math.hypot((k % n) - ti, ((k - (k % n)) / n) - tj);
    const heap: number[] = [], f = new Float32Array(n * n);
    const push = (k: number) => { heap.push(k); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (f[heap[q]] <= f[heap[i]]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l; if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    cost[s0] = 0; f[s0] = h(s0); push(s0);
    while (heap.length) {
      const k = pop();
      if (done[k]) continue;
      done[k] = 1;
      if (k === s1) break;
      const i = k % n, j = (k - i) / n;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if ((!di && !dj) || ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
        const q = jj * n + ii;
        if (!g[q] || done[q] || (di && dj && (!g[j * n + ii] || !g[jj * n + i]))) continue;
        const c = cost[k] + Math.hypot(di, dj);
        if (c < cost[q]) { cost[q] = c; from[q] = k; f[q] = c + h(q); push(q); }
      }
    }
    if (!done[s1]) return [a, b];
    const cells: Vector3[] = [];
    for (let k = s1; k >= 0; k = from[k]) cells.unshift(v3(-HALF + (k % n) * SEA_CELL, y, -HALF + ((k - (k % n)) / n) * SEA_CELL));
    // pull the string: from each turn, on to the farthest cell in clear water
    const pts = [a, ...cells, b], out = [a];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.clearLine(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }

  private search(seeds: Map<Spot, Leg | null>, goal: Spot, o: RouteOpts): Leg[] | null {
    const dist = new Map<Spot, number>(), via = new Map<Spot, Leg>(), done = new Set<Spot>();
    for (const [s, l] of seeds) { dist.set(s, l ? l.cost : 0); if (l) via.set(s, l); }
    for (;;) {
      let u: Spot | null = null, ud = Infinity;
      for (const [k, d] of dist) if (!done.has(k) && d < ud) { ud = d; u = k; }
      if (!u) return null;
      if (u === goal) {
        const legs: Leg[] = [];
        for (let l = via.get(u); l; l = via.get(l.from)) legs.unshift(l);
        return legs;
      }
      done.add(u);
      for (const l of this.legsFrom(u, o)) {
        if (done.has(l.to)) continue;
        const nd = ud + l.cost;
        if (nd < (dist.get(l.to) ?? Infinity)) { dist.set(l.to, nd); via.set(l.to, l); }
      }
    }
  }

  /** The hero is out on the leg (on its line, within its width; not yet at its far end). */
  onLeg(leg: Leg, p: Vector3): boolean {
    const pts = leg.path;
    let best = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
      const y = a.y + (b.y - a.y) * t;
      const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
      // fallen: well below the line of a way that climbs (a trail, a stair, a lift)
      if (leg.kind !== 'sail' && leg.kind !== 'swim' && leg.kind !== 'walk' && leg.kind !== 'glide' && p.y < y - 3) continue;
      best = Math.min(best, d);
    }
    return best <= leg.way.width;
  }

  /** "Climb the meadow stair", "Sail to Lighthouse Rock", "Ride the Lookout Zipline to Twin Palms". */
  label(l: Leg): string {
    const to = l.to.name, w = l.way, up = l.to.pos.y > l.from.pos.y + 1;
    switch (l.kind) {
      case 'walk': return `Walk to ${to}`;
      case 'swim': return `Swim to ${to}`;
      case 'sail': return `Sail to ${to}`;
      case 'trail': return up ? `${w.verb ?? 'Climb'} ${w.name}` : `Take ${w.name} down`;
      case 'stair': return up ? `Climb the stairs to ${to}` : `Take the stairs down to ${to}`;
      case 'zip': return `Ride the ${w.name} to ${to}`;
      case 'lift': return `Ride the ${w.name} ${up ? 'up' : 'down'} to ${to}`;
      case 'riser': return `Ride the ${w.name} up`;
      case 'vent': return `Ride the vent up to ${to}`;
      case 'glide': return `Glide down to ${to}`;
    }
  }
}

/** The nearest place's name for a point (spots made from way ends are named after where they are). */
function placeName(x: number, z: number, layer: 'surface' | 'deep'): string {
  let best = '', bd = Infinity;
  for (const p of PLACES) {
    if ((p.layer === 'deep') !== (layer === 'deep') || p.layer === 'sea') continue;
    const d = Math.hypot(p.x - x, p.z - z) / p.r;
    if (d < bd) { bd = d; best = p.name; }
  }
  return best;
}

/**
 * Every way in the zone. `flights` are the stairs the sites build (BuiltSite.flights); the land
 * stairs among them join the land above and below.
 */
export function buildWays(T: Terrain, flights: readonly FlightLike[] = [], obstacles: Obstacles = {}): Ways {
  const W = new Ways(T, obstacles);
  const at = (x: number, z: number, layer: 'surface' | 'deep' = 'surface') => v3(x, W.landAt(x, z, layer), z);
  // places, at their marks (where there is land to stand on)
  for (const p of PLACES) {
    if (p.layer === 'sea') continue;
    const layer = p.layer === 'deep' ? 'deep' : 'surface';
    const [x, z] = 'mark' in p && p.mark ? p.mark : [p.x, p.z];
    const y = W.landAt(x, z, layer);
    if (y === -Infinity || (layer === 'surface' && y < TIDE_HIGH - WADE_MAX)) continue;
    W.addSpot(p.id, p.name, v3(x, y, z));
  }
  // the graded trails
  for (const t of TRAILS) {
    const line = T.trailLine(t).map(([x, z, y]) => v3(x, y, z));
    const a = line[0], b = line[line.length - 1];
    const lo = W.addSpot(`${t.id}:foot`, `the foot of ${t.name}`, a), hi = W.addSpot(`${t.id}:top`, `the top of ${t.name}`, b);
    W.addWay({ id: t.id, kind: 'trail', from: lo, to: hi, path: line, name: t.name, verb: t.verb });
  }
  // the land stairs the sites build (decks and ships' own stairs stay out: walks reach their tops)
  flights.forEach((f, i) => {
    if (f.top.y - f.foot.y < 1.2) return;
    const g = W.landAt(f.foot.x, f.foot.z, f.foot.y < CEIL ? 'deep' : 'surface');
    if (Math.abs(g - f.foot.y) > 0.6) return; // a deck stair: not from the land
    const lo = W.addSpot(`stair${i}:foot`, `the foot of the stairs at ${placeName(f.foot.x, f.foot.z, 'surface')}`, f.foot.clone());
    const name = f.top.y > 15 && Math.hypot(f.top.x + 93, f.top.z - 83) < 6 ? 'the lookout' : `the top of the stairs at ${placeName(f.top.x, f.top.z, 'surface')}`;
    const hi = W.addSpot(`stair${i}:top`, name, f.top.clone(), true);
    W.addWay({ id: `stair${i}`, kind: 'stair', from: lo, to: hi, path: [f.foot.clone(), f.top.clone()] });
  });
  // ziplines: one way, from the spot you take them to where they set you down
  for (const z of ZIP_SPOTS) {
    const c0 = z.cable[0], c1 = z.cable[z.cable.length - 1];
    const startY = z.climb ? W.landAt(z.at[0], z.at[1], 'surface') : c0[1] - 3.2;
    const a = W.addSpot(`${z.id}:on`, `the ${z.name}`, v3(z.at[0], startY, z.at[1]), !z.climb);
    // a line that ends over no land (Stormwatch's, on the pier) sets you down on what is built there
    const land = W.landAt(c1[0], c1[2], 'surface'), endP = v3(c1[0], land > -Infinity ? land : c1[1] - 1.9, c1[2]);
    const b = W.addSpot(`${z.id}:off`, placeName(c1[0], c1[2], 'surface'), endP, land === -Infinity);
    W.addWay({ id: z.id, kind: 'zip', from: a, to: b, oneWay: true, name: z.name, path: [a.pos, ...z.cable.map(([x, y, zz]) => v3(x, y - 1.9, zz)), endP] });
  }
  // root lifts: the Dry Deep to the land above, both ways once their flag is set
  for (const l of LIFT_SPOTS) {
    const p0 = l.path[0], p1 = l.path[l.path.length - 1];
    const a = W.addSpot(`${l.id}:bottom`, l.bottomName, at(p0[0], p0[2], 'deep')), b = W.addSpot(`${l.id}:top`, l.topName, at(p1[0], p1[2]));
    W.addWay({ id: `lift_${l.id}`, kind: 'lift', from: a, to: b, gate: l.flag, name: l.name, path: [a.pos, ...l.path.slice(1, -1).map(([x, y, z]) => v3(x, y, z)), b.pos] });
  }
  // risers: up from the Dry Deep floor through the held-up sea; you come up beside the nearest land
  for (const r of RISER_SPOTS) {
    if (r.water) continue;
    const a = W.addSpot(`${r.id}:foot`, r.name, at(r.x, r.z, 'deep'), false, true);
    let isle = ISLE_LIST[0], bd = Infinity;
    for (const i of ISLE_LIST) { const d = Math.hypot(i.x - r.x, i.z - r.z) - i.r; if (d < bd) { bd = d; isle = i; } }
    const dx = r.x - isle.x, dz = r.z - isle.z, l = Math.hypot(dx, dz) || 1;
    let ex = isle.x, ez = isle.z;
    for (let s = 0; s < isle.r * 1.6; s += 1) { const x = isle.x + (dx / l) * s, z = isle.z + (dz / l) * s; if (T.upperAt(x, z) > TIDE_HIGH) { ex = x; ez = z; } }
    const b = W.addSpot(`${r.id}:out`, isle.name, at(ex, ez), false, true);
    W.addWay({ id: r.id, kind: 'riser', from: a, to: b, oneWay: true, name: r.name, path: [a.pos, v3(r.x, TIDE_HIGH, r.z), b.pos] });
  }
  // Emberpeak: each vent lifts you from its ledge to the next; from any ledge you can glide down to the landing
  const ledges = EMBER_LEDGES.map(([x, y, z], i) => W.addSpot(`ember_ledge${i}`, i === 0 ? 'the Emberpeak landing' : i === EMBER_LEDGES.length - 1 ? 'the caldera' : `Emberpeak's ledge ${i}`, v3(x, y, z)));
  VENT_SPOTS.forEach((v, i) => {
    if (!ledges[i + 1]) return;
    W.addWay({ id: v.id, kind: 'vent', from: ledges[i], to: ledges[i + 1], oneWay: true, path: [ledges[i].pos, v3(v.x, v.y1, v.z), ledges[i + 1].pos] });
  });
  for (let i = 1; i < ledges.length; i++) W.addWay({ id: `glide_ember${i}`, kind: 'glide', from: ledges[i], to: ledges[0], oneWay: true, path: [ledges[i].pos, ledges[0].pos] });
  // walls: a spot either side of each gate, joined through it, and a ring outside to walk round by
  for (const w of WALLS) {
    const y = (x: number, z: number) => W.landAt(x, z, 'deep');
    w.gates.forEach((g, i) => {
      const sx = Math.sin(g.a), sz = Math.cos(g.a);
      const pin = v3(w.x + sx * (w.r - 3), 0, w.z + sz * (w.r - 3)), pout = v3(w.x + sx * (w.r + 3.5), 0, w.z + sz * (w.r + 3.5));
      pin.y = y(pin.x, pin.z); pout.y = y(pout.x, pout.z);
      const a = W.addSpot(`${w.id}:gate${i}:in`, g.name, pin, false, true), b = W.addSpot(`${w.id}:gate${i}:out`, g.name, pout, false, true);
      W.addWay({ id: `walk:${w.id}:gate${i}`, kind: 'walk', from: a, to: b, path: [a.pos, b.pos] });
    });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI, x = w.x + Math.sin(a) * (w.r + 4.5), z = w.z + Math.cos(a) * (w.r + 4.5);
      W.addSpot(`${w.id}:round${k}`, w.name, v3(x, y(x, z), z), false, true);
    }
  }
  W.derive();
  // a riser that comes up by a shore no walk leaves (a reef, a cliff foot): swim on to the nearest shore
  // that does, so a hero without the boat still has a way on
  const walked = new Set<Spot>();
  for (const w of W.ways) if (w.kind === 'walk') { walked.add(w.from); walked.add(w.to); }
  for (const r of W.ways.filter((w) => w.kind === 'riser')) {
    const out = r.to;
    if (walked.has(out)) continue;
    let best: Spot | null = null, bd = Infinity;
    for (const s of W.spots) {
      if (s.layer !== 'surface' || s === out || s.built || !s.landing || !walked.has(s) || flat(s.pos, out.pos) >= SWIM_REACH) continue;
      // the shortest way by water and up the shore, not the nearest spot (whose landing may lie round a headland)
      const d = flat(out.pos, s.landing) + flat(s.landing, s.pos);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) W.addWay({ id: `swim:${out.id}`, kind: 'swim', from: out, to: best, oneWay: true, path: [out.pos, best.landing!, best.pos] });
  }
  return W;
}

/**
 * The hook for the HUD: one per player. Each frame, `update()` with the hero and the waypoint; it keeps
 * the route, reads out the current leg (`label`) and where to head now (`aim`: the leg's far end, or the
 * waypoint itself on the last stretch). It routes again when the waypoint moves, when a leg is done,
 * and when the hero comes off the leg he was on (falls off the keeper's path, misses a zipline).
 */
export class WayTracker {
  legs: Leg[] | null = null;
  /** what the tracker line says ("Climb the meadow stair"); null when the waypoint is a plain walk */
  label: string | null = null;
  /** where the arrow points now */
  readonly aim = new Vector3();
  /** routes taken (a test counts the reroute after a fall) */
  routes = 0;
  private readonly target = new Vector3(NaN, 0, NaN);
  private wasOn = false;
  private recheck = 0;

  constructor(readonly ways: Ways) {}

  /**
   * `goal`: who or what waits at the target ("Nana Koa"); the last walk is to them, not to the place
   * the route's graph ends at (playtest 2, #4: "Walk to Driftwood Isle" while Nana stood 14 m off).
   */
  update(hero: Vector3, target: Vector3 | null, o: RouteOpts, dt: number, goal?: string | null): void {
    if (!target) { this.legs = null; this.label = null; return; }
    this.recheck -= dt;
    const moved = this.target.x !== this.target.x || this.target.distanceTo(target) > 2;
    let leg = this.legs?.[0];
    // done with the leg: at its far end
    if (leg && hero.distanceTo(leg.to.pos) < 3) { this.legs!.shift(); leg = this.legs![0]; this.wasOn = false; }
    let off = false;
    if (leg) {
      const on = this.ways.onLeg(leg, hero);
      // was on it and came off (not at either end): fell, or turned back
      if (this.wasOn && !on && hero.distanceTo(leg.from.pos) > 3) off = true;
      this.wasOn = on;
    }
    if (moved || off || !this.legs || this.recheck <= 0) {
      this.legs = this.ways.route(hero, target, o);
      this.target.copy(target);
      this.wasOn = false;
      this.recheck = 3;
      this.routes++;
    }
    leg = this.legs?.[0];
    const last = !!leg && this.legs!.length === 1 && leg.kind === 'walk';
    this.label = leg ? (last && goal ? `Walk to ${goal}` : leg.from.id === 'here' ? null : this.ways.label(leg)) : null;
    const turns = !!leg && leg.path.length > 2 && (leg.kind === 'sail' || leg.kind === 'walk');
    if (leg && last && turns) this.aim.copy(nextTurn(leg.path, hero, WALK_TURN));
    else this.aim.copy(leg && !last ? (this.ways.onLeg(leg, hero) || hero.distanceTo(leg.from.pos) < 3 ? (turns ? nextTurn(leg.path, hero, leg.kind === 'walk' ? WALK_TURN : SAIL_TURN) : leg.to.pos) : leg.from.pos) : target);
  }
}

/** how near (m) a turn of a sea lane, or of a walk round the Deep's rocks, the hero comes before heading for the next */
const SAIL_TURN = 12, WALK_TURN = 2;

/** On a sea lane or a walk with turns, the turn to make for next: the end of the stretch the hero is on (the one after, once within `ahead` m of it). */
function nextTurn(path: readonly Vector3[], p: Vector3, ahead = SAIL_TURN): Vector3 {
  let best = Infinity, at = path.length - 1;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
    const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
    if (d < best) { best = d; at = i + 1; }
  }
  if (at < path.length - 1 && flat(path[at], p) < ahead) at++;
  return path[at];
}

/** The line from a to b goes through a wall (WALLS) and not through one of its gates. */
function crossesWall(a: Vector3, b: Vector3): boolean {
  for (const w of WALLS) {
    const ra = Math.hypot(a.x - w.x, a.z - w.z), rb = Math.hypot(b.x - w.x, b.z - w.z);
    const inA = ra < w.r, inB = rb < w.r;
    // nearest the line comes to the wall's centre
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((w.x - a.x) * dx + (w.z - a.z) * dz) / l2)) : 0;
    const near = Math.hypot(a.x + dx * t - w.x, a.z + dz * t - w.z);
    if (inA && inB) continue;
    if (!inA && !inB && near > w.r + 1.5) continue;
    // one side to the other (or skimming it): only straight through a gate
    if (inA !== inB) {
      // where it meets the wall
      let lo = 0, hi = 1;
      for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2, r = Math.hypot(a.x + dx * m - w.x, a.z + dz * m - w.z); if ((r < w.r) === inA) lo = m; else hi = m; }
      const cx = a.x + dx * lo - w.x, cz = a.z + dz * lo - w.z, ang = Math.atan2(cx, cz);
      if (w.gates.some((g) => Math.abs(Math.atan2(Math.sin(ang - g.a), Math.cos(ang - g.a))) * w.r < 1.6)) continue;
    }
    return true;
  }
  return false;
}
