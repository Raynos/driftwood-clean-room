/**
 * The ways around the zone, ported from sky-reach's: every graded trail, stair, zipline, root lift,
 * riser, Emberpeak vent and sea lane, recorded as data, plus the spots they join and the route search
 * the quest tracker uses. Headless: points and rules only, nothing is drawn.
 *
 *   const ways = buildWays(getTerrain(), sites.flatMap((s) => s.flights), walkMap);
 *   const legs = ways.route(player.pos, marker, { boat: true, flag: (f) => quests.flag(f) });
 *   legs?.[0] && ways.label(legs[0]); // "Climb the meadow stair"
 *
 * Spots are the places (world/layout.ts PLACES, at their marks) and the ends of every way. Walks are
 * asked of the walk map (walkmap.ts), which is baked from the real colliders: two spots join on foot when
 * they stand on one piece of ground, and the walk's line goes round what stands in the way. The graded
 * trails and stairs are marked dear on the map, so a route takes them by name rather than walk over them.
 * Costs are guessed low (the straight line) and asked of the map only for the walks a route would use.
 * Out at sea the lanes keep to deep water; places in the sea are sailed to, and the Trench is dived.
 *
 * WayTracker is the hook for the HUD: feed it the hero and the waypoint each frame; it keeps the current
 * leg, says what to do on it, and routes again when the hero leaves it (a fall off the keeper's path).
 */
import { Vector3 } from 'three';
import { CEIL, HALF, ISLE_LIST, MAELSTROM, PLACES, TIDE_HIGH, TIDE_LOW, TRAILS } from './layout';
import { inTrenchMassif, type Terrain } from './terrain';
import type { P3, WalkMap, WalkPath } from './walkmap';
import { LIFT_SPOTS, RISER_SPOTS, VENT_SPOTS, EMBER_LEDGES, ZIP_SPOTS } from '../sim/quests/content/traversal';

export type WayKind = 'walk' | 'trail' | 'stair' | 'zip' | 'lift' | 'riser' | 'vent' | 'glide' | 'sail' | 'swim' | 'dive' | 'bell';

export interface Spot {
  readonly id: string;
  /** what a label calls it ("Castaway Camp", "the top of the meadow stair") */
  readonly name: string;
  readonly pos: Vector3;
  readonly layer: 'surface' | 'deep';
  /** stands on something built (a deck), not the land: walks join it only to spots close by */
  readonly built: boolean;
  /** in the sea: sailed or swum to, never walked */
  readonly water: boolean;
  /** a point in the water a boat can lie off (shore spots) */
  readonly landing: Vector3 | null;
  /** the way on foot from the water by the landing up to the spot (its last point is the spot) */
  readonly shore: readonly Vector3[];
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
  /** riding Skimmer now: at sea, however high she leaps */
  manta?: boolean;
  /** the Sandpiper has her diving bell */
  bell?: boolean;
  /** Skimmer comes when called: the open sea can be dived right through, into the Dry Deep */
  skimmer?: boolean;
}

/** A stair as the sites build it (render/models/kit.ts Flight). */
export interface FlightLike { foot: Vector3; top: Vector3; w: number }

/** deepest water (at high tide) a walk may wade */
const WADE_MAX = 1.1;
/** walks join spots this far apart at most, and a point to its goal this far */
const WALK_REACH = 140, WALK_FAR = 260;
/** over the Deep's wide floor, two spots with none between them are joined this far apart (the quarry's nearest neighbour is 170 m off) */
const DEEP_REACH = 230;
/** a last walk shorter than this needs no leg of its own: the arrow is on the goal */
const LAST_WALK = 10;
/** a point feet do not get to, or away from, goes by the spots this near (m) */
const NEAR_SPOT = 60;
/** the floors of the map the tracker's route looks at in one frame, about (a walk takes a few thousand) */
const ASK_FRAME = 3_000;
/** and what one look over the graph counts for */
const ASK_GRAPH = 400;
/** seconds added to a leg (finding it, lining up); a sail adds fetching the boat */
const LEG_OVERHEAD = 3;
const SAIL_OVERHEAD = 25;
/** a shore spot a boat can land at stands at most this far over high water, with water this close */
const LANDING_RISE = 7;
const LANDING_REACH = 30;
/** the sea lanes keep to water this deep at low tide (the Sandpiper grounds in less), on a grid this fine */
const SEA_DEPTH = 1.2;
const SEA_CELL = 4;
/** a lane keeps this far (m) from the middle of the Maelstrom, whose current takes hold at 68, unless it starts or ends in there; and never crosses the hole */
const WHIRL = 72, WHIRL_HOLE = 42;
const whirlAt = (x: number, z: number): number => Math.hypot(x - MAELSTROM.x, z - MAELSTROM.z);
/** a swimmer makes for a shore this far away at most */
const SWIM_REACH = 160;
/** (a trail and a stair count faster than the feet are: a route goes by them where there is one) */
const SPEED: Record<WayKind, number> = { walk: 5, trail: 8, stair: 6, zip: 14, lift: 10, riser: 15, vent: 12, glide: 9, sail: 14, swim: 2.5, dive: 3, bell: 12 };
const WIDTH: Record<WayKind, number> = { walk: 6, trail: 3, stair: 2, zip: 3, lift: 4, riser: 4, vent: 4, glide: 12, sail: 20, swim: 10, dive: 25, bell: 8 };

const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
const flat = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
function pathLength(p: readonly Vector3[]): number { let l = 0; for (let i = 1; i < p.length; i++) l += p[i].distanceTo(p[i - 1]); return l; }

interface WalkLine { pts: readonly Vector3[]; cost: number }
interface Step { w: Way; back: boolean; cost: number }

/** the sea between two landings, and how long it takes (s) */
interface SeaLeg { w: Way; secs: number }

export class Ways {
  readonly spots: Spot[] = [];
  readonly ways: Way[] = [];
  private readonly byId = new Map<string, Spot>();

  /** the ways at each spot */
  private readonly at = new Map<Spot, Way[]>();

  /** without a walk map there are the built ways and the sea, and nobody walks (tools that only want the spots) */
  constructor(private readonly T: Terrain, readonly map: WalkMap | null = null) {}

  spot(id: string): Spot | undefined { return this.byId.get(id); }

  /**
   * Add a spot, or return the one already standing within 4 m (and 2.5 m of height) of it (its id then
   * names that spot too). `own`: a spot of its own even so (a riser's foot by a place's mark: the riser
   * is found by its own ids, and the walk derived between the two joins them).
   */
  addSpot(id: string, name: string, pos: Vector3, built = false, own = false): Spot {
    const layer = layerOf(pos);
    if (!own) for (const s of this.spots) if (s.layer === layer && s.water === this.wetAt(pos) && flat(s.pos, pos) < 4 && Math.abs(s.pos.y - pos.y) < 2.5) { if (!this.byId.has(id)) this.byId.set(id, s); return s; }
    const s = makeSpot(id, name, pos, built, this.wetAt(pos));
    this.spots.push(s);
    this.byId.set(id, s);
    return s;
  }

  addWay(w: Omit<Way, 'speed' | 'width' | 'gate' | 'name' | 'verb' | 'oneWay'> & Partial<Way>): Way {
    const way: Way = { oneWay: false, gate: null, name: null, verb: null, speed: SPEED[w.kind], width: WIDTH[w.kind], ...w };
    this.ways.push(way);
    for (const s of [way.from, way.to]) { const l = this.at.get(s); if (l) l.push(way); else this.at.set(s, [way]); }
    return way;
  }

  /** Height of the land at (x, z) on a layer; -Infinity where there is none. */
  landAt(x: number, z: number, layer: 'surface' | 'deep'): number {
    return layer === 'deep' ? this.T.lowerAt(x, z) : this.T.upperAt(x, z);
  }

  /** p is in the sea: over the shelf where there is nothing to stand on, or down in the Trench */
  private wetAt(p: P3): boolean {
    if (p.y < CEIL) return inTrenchMassif(p.x, p.z);
    return p.y < TIDE_HIGH + 1.6 && TIDE_HIGH - this.T.upperRawAt(p.x, p.z) > WADE_MAX && !(this.map?.done && this.map.stand(p, 1) !== null);
  }

  // ---- walks ---------------------------------------------------------------------------------

  private readonly walks = new Map<string, WalkLine | null>();
  /** what the map said of a way (undefined: not asked yet; null: no walk) */
  private lines = new WeakMap<Way, WalkLine | null>();
  /** the map's epoch the walks kept here are of */
  private epoch = 0;
  private readonly pieces = new Map<Spot, number>();
  /** floors of the map looked at for the last route */
  asked = 0;
  private budget = Infinity;
  /** the last route ran out of its budget: the walks in it are guesses */
  thinking = false;

  /** the walk the map was still working out when the budget ran out: gone on with before anything else is asked */
  private half: Way | null = null;

  /** The walk from a to b on the map (kept, to the half metre); null: none; undefined: the budget ran out on the way, ask again. */
  walk(a: Vector3, b: Vector3): WalkLine | null | undefined {
    if (!this.map) return null;
    const k = (p: Vector3) => `${Math.round(p.x * 2)},${Math.round(p.y)},${Math.round(p.z * 2)}`, key = `${k(a)}>${k(b)}`;
    let w = this.walks.get(key);
    if (w === undefined) {
      const max = Math.min(WALK_FAR * 3, flat(a, b) * 4 + 120), M = this.map;
      if (this.budget === Infinity) { const r = M.path(a, b, max, true); this.asked += M.looked; w = this.lineOf(r); } else {
        const r = M.pathIn(Math.max(256, this.budget - this.asked), a, b, max, true);
        this.asked += r === undefined ? Math.max(256, this.budget - this.asked) : Math.min(M.looked, this.budget);
        if (r === undefined) return undefined;
        w = this.lineOf(r);
      }
      if (this.walks.size > 2000) this.walks.clear();
      this.walks.set(key, w);
    }
    return w;
  }
  private lineOf(r: WalkPath | null): WalkLine | null {
    // (a metre climbed counts two)
    return r ? { pts: r.pts.map((q) => v3(q.x, q.y, q.z)), cost: r.cost + r.pts.reduce((n, q, i) => n + Math.max(0, i ? q.y - r.pts[i - 1].y : 0), 0) } : null;
  }
  private askWalk(w: Way): void {
    const l = this.walk(w.from.pos, w.to.pos);
    this.half = l === undefined ? w : null;
    if (l === undefined) { this.thinking = true; return; }
    this.lines.set(w, l);
    if (l) (w as { path: readonly Vector3[] }).path = l.pts;
  }
  /** the piece of ground a spot stands on (-1: none, or the sea) */
  private pieceOf(s: Spot): number {
    let p = this.pieces.get(s);
    if (p === undefined) { p = this.map && !s.water ? this.map.pieceOf(s.pos).id : -1; if (this.byId.get(s.id) === s) this.pieces.set(s, p); }
    return p;
  }

  private joins(a: number, b: number): boolean { return !!this.map?.reaches(a, b); }

  /** Join the spots that stand on one piece of ground, and find where a boat lies off each. Call once every spot and built way is in. */
  derive(): void {
    // a mark inside something built, or on a scrap of ground: beside it
    for (const s of this.spots) if (this.map && !s.water && this.map.pieceOf(s.pos).area < 10) { const g = this.map.ground(s.pos); if (g && !s.built) s.pos.set(g.x, g.y, g.z); }
    // (the named ways are dear to walk over: a route takes them as themselves)
    for (const w of this.ways) if (w.kind === 'trail' || w.kind === 'stair') this.map?.mark(w.path, w.kind === 'trail' ? 1.5 : 1);
    for (let i = 0; i < this.spots.length; i++) for (let j = i + 1; j < this.spots.length; j++) {
      const a = this.spots[i], b = this.spots[j], p = this.pieceOf(a), q = this.pieceOf(b), on = this.joins(p, q), back = this.joins(q, p);
      const d = flat(a.pos, b.pos);
      if ((!on && !back) || d > (a.layer === 'deep' ? DEEP_REACH : WALK_REACH)) continue;
      if (d > WALK_REACH && this.spots.some((c) => c !== a && c !== b && c.layer === 'deep' && !c.water && flat(a.pos, c.pos) < d * 0.8 && flat(b.pos, c.pos) < d * 0.8 && this.joins(p, this.pieceOf(c)) && this.joins(this.pieceOf(c), q))) continue;
      // two ends of a trail or a stair: the way between them is that
      if (this.at.get(a)?.some((w) => w.kind !== 'walk' && (w.from === b || w.to === b))) continue;
      // (a drop on the way leads one way only: the way back, if there is one, is another walk)
      if (p === q) this.addWay({ id: `walk:${a.id}>${b.id}`, kind: 'walk', from: a, to: b, path: [a.pos, b.pos] });
      else for (const [f, t, open] of [[a, b, on], [b, a, back]] as const) if (open) this.addWay({ id: `walk:${f.id}>${t.id}`, kind: 'walk', from: f, to: t, path: [f.pos, t.pos], oneWay: true });
    }
    // a boat can lie off every surface spot down by the water (a clifftop is no landing), and any place out at sea
    for (const s of this.spots) {
      if (s.layer !== 'surface') continue;
      if (s.water) afloat(s);
      // (nor is the top of a stair or a trail: they are what is climbed)
      else if (!s.built && !s.id.endsWith(':top') && s.pos.y < TIDE_HIGH + LANDING_RISE * 2) this.findLanding(s, this.pieceOf(s));
    }
  }

  /** The nearest deep water from which a swimmer comes ashore on ground that walks to the spot; failing that, the nearest deep water. */
  private findLanding(s: Spot, piece: number): void {
    const out = s as Mutable<Spot>, p = s.pos;
    // a beach that is one at low tide too; what else will do is as good as one so many metres farther off
    let best = Infinity;
    for (const [jump, low, worse] of [[false, true, 0], [true, true, 8], [false, false, 10], [true, false, 16]] as const) search: for (let r = 0; r <= LANDING_REACH && r + worse < best; r += 3) {
      const n = Math.max(1, Math.round(r));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
        if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4) continue; // (no boat goes past the edge of the world)
        if (TIDE_HIGH - this.T.upperRawAt(x, z) <= 2) continue;
        const c = v3(x, TIDE_HIGH, z), up = piece >= 0 ? this.ashore(c, s, piece, jump, low) : null;
        if (up) { out.landing = c; out.shore = up; best = r + worse; break search; }
        if (!out.landing && p.y < TIDE_HIGH + LANDING_RISE) { out.landing = c; out.shore = [s.pos]; }
      }
    }
  }

  /** Out from the shore at q the bottom falls away no steeper than feet climb, down to the water of low tide. */
  private beachAt(q: Vector3, ux: number, uz: number): boolean {
    let y = q.y;
    for (let d = 1; d <= 40 && y > TIDE_LOW - 0.6; d++) {
      const h = this.T.upperAt(q.x + ux * d, q.z + uz * d);
      if (y - h > 1) return false;
      y = h;
    }
    return true;
  }

  /** From the water at c straight for the spot: where the feet first touch, is it the spot's own ground? The walk on from there. */
  private ashore(c: Vector3, s: Spot, piece: number, jump: boolean, low: boolean): readonly Vector3[] | null {
    const M = this.map!, L = flat(c, s.pos) || 1;
    for (let d = 0, tried = 0; d <= L && tried < 5; d += 0.5) {
      const x = c.x + ((s.pos.x - c.x) * d) / L, z = c.z + ((s.pos.z - c.z) * d) / L, h = this.T.upperAt(x, z);
      if (TIDE_HIGH - h > WADE_MAX) continue;
      tried++;
      const q = v3(x, h, z);
      const on = M.pieceOf(q, 0.5).id;
      if (jump ? !this.joins(on, piece) : on !== piece) continue;
      if (low && !this.beachAt(q, (c.x - s.pos.x) / L, (c.z - s.pos.z) / L)) return null;
      const w = M.path(q, s.pos, LANDING_REACH * 4, jump);
      // (no landing under a bank feet can only just climb, while there is another)
      if (w && (low || !jump) && w.cost > w.len * 2.2 + 8) return null;
      return w && w.pts.map((e) => v3(e.x, e.y, e.z));
    }
    return null;
  }

  // ---- the route -------------------------------------------------------------------------------

  /** The point as a spot of its own: in the water, or set on the floor it stands on (or over). */
  private pin(id: string, p: Vector3, aboard = false): Spot {
    // (aboard: at sea, whatever pier or sand lies beside her)
    const water = (aboard && layerOf(p) === 'surface' && this.T.upperRawAt(p.x, p.z) < TIDE_HIGH) || this.wetAt(p), g = water ? null : this.map?.ground(p);
    const s = makeSpot(id, '', g ? v3(g.x, g.y, g.z) : p.clone(), false, water) as Mutable<Spot>;
    let bd = 8;
    for (const o of this.spots) { const d = o.pos.distanceTo(s.pos); if (o.layer === s.layer && o.water === water && d <= bd) { bd = d; s.name = o.name; } }
    s.name ||= placeName(p.x, p.z, s.layer, water);
    return water ? afloat(s) : s;
  }

  /**
   * The cheapest open route from `here` to `target` (legs in order), [] when a straight walk (or swim) gets
   * there, null when nothing open joins them. To a point feet do not get to (a rail, a ledge half way up a
   * cliff) it goes to the nearest spot they do. `budget`: floors of the map to look at, about; out of it,
   * `thinking` is set and the answer is a guess: ask again and it goes on from there.
   */
  route(here: Vector3, target: Vector3, o: RouteOpts, budget = Infinity): Leg[] | null {
    this.asked = 0; this.budget = budget; this.thinking = false;
    if (this.map && this.map.epoch !== this.epoch) { this.epoch = this.map.epoch; this.walks.clear(); this.lines = new WeakMap(); this.half = null; }
    if (this.half) { if (budget < Infinity) this.askWalk(this.half); else this.half = null; if (this.thinking) return null; }
    const legs = this.find(here, target, o) ?? (o.sailing || this.thinking ? null : this.find(here, target, o, true));
    if (legs || this.thinking) return legs;
    // out on a hull, a stack, a pier no walk leaves: over the side, and by water
    if (!o.sailing && !o.manta) { const l = this.overside(here, target, o); if (l || this.thinking) return l; }
    const layer = layerOf(target), by = this.spots.filter((s) => s.layer === layer && !s.water && flat(s.pos, target) < NEAR_SPOT).sort((a, b) => a.pos.distanceTo(target) - b.pos.distanceTo(target));
    for (const s of by.slice(0, 3)) { const l = this.find(here, s.pos, o); if (l || this.thinking) return l; }
    return null;
  }

  /** From somewhere with water all round it: down into the water at its near side, and on from there. */
  private overside(here: Vector3, target: Vector3, o: RouteOpts): Leg[] | null {
    if (layerOf(here) !== 'surface' || this.wetAt(here)) return null;
    const bear = Math.atan2(target.x - here.x, target.z - here.z);
    // (where a body walks off, or a jump clears the rail, with open water on from there; failing that, with the hull still to swim round)
    for (const [up, on] of [[0, 14], [1.3, 14], [0, 0], [1.3, 0]]) for (let r = 2; r <= 24; r += 2) for (let k = 0; k < 16; k++) {
      // (toward the target first, then either side of that)
      const a = bear + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8), x = here.x + Math.sin(a) * r, z = here.z + Math.cos(a) * r;
      if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 4 || TIDE_HIGH - this.T.upperRawAt(x, z) <= 2) continue;
      if (this.map && this.map.stand({ x, y: here.y, z }, 1) !== null) continue; // (still on the deck)
      if (this.map && !this.map.open({ x: here.x, y: here.y + up, z: here.z }, { x, y: here.y + up, z })) continue;
      const far = Math.hypot(target.x - x, target.z - z) || 1, d = Math.min(on, far) / far;
      if (on && this.map && ![0, -0.7, -1.4].every((y) => this.map!.open({ x, y, z }, { x: x + (target.x - x) * d, y, z: z + (target.z - z) * d }))) continue;
      const w = v3(x, 0, z), legs = this.find(w, target, o);
      if (!legs) return null;
      if (legs.length) { const l = legs[0]; legs[0] = { ...l, path: [here.clone(), ...l.path] }; return legs; }
      const to = this.pin('there', target);
      return [this.swimLeg(makeSpot('here', '', here.clone(), false, false), to, [here.clone(), ...this.swimPath(w, to.pos)])];
    }
    return null;
  }

  private swimLeg(from: Spot, to: Spot, path: readonly Vector3[]): Leg {
    const way: Way = { id: 'swim:here>there', kind: 'swim', from, to, path, oneWay: true, gate: null, name: null, verb: null, speed: SPEED.swim, width: WIDTH.swim };
    return { way, kind: 'swim', from, to, reversed: false, cost: pathLength(path) / SPEED.swim, path };
  }

  /** Nothing between two points for a swimmer at the surface. */
  swimClear(a: Vector3, b: Vector3): boolean {
    const M = this.map;
    return !M || [0, -1].every((y) => M.open({ x: a.x, y, z: a.z }, { x: b.x, y, z: b.z }));
  }

  /** The surface from a to b round the hulls, piers and stacks a swimmer meets: a, the turns, b (straight when nothing is in the way, or no way round is found). */
  private swimPath(a: Vector3, b: Vector3): Vector3[] {
    const M = this.map, L = flat(a, b);
    if (!M || L > SWIM_REACH) return [a, b];
    const at = (p: Vector3, y: number): P3 => ({ x: p.x, y, z: p.z }), clear = (p: Vector3, q: Vector3): boolean => this.swimClear(p, q);
    if (clear(a, b)) return [a, b];
    const key = `${Math.round(a.x / 3)},${Math.round(a.z / 3)}>${Math.round(b.x / 3)},${Math.round(b.z / 3)}`, hit = this.swims.get(key);
    if (hit) return [a, ...hit, b];
    // A* on a 2 m grid laid from a, the cells asked of the solids as they come up
    const C = 2, id = (i: number, j: number) => (i + 512) * 1024 + (j + 512), pt = (k: number) => v3(a.x + (Math.floor(k / 1024) - 512) * C, a.y, a.z + ((k % 1024) - 512) * C);
    const free = new Map<number, boolean>(), ok = (k: number): boolean => {
      let f = free.get(k);
      if (f === undefined) { const p = pt(k); free.set(k, (f = Math.max(Math.abs(p.x), Math.abs(p.z)) < HALF - 4 && this.T.upperAt(p.x, p.z) < 0 && M.open(at(p, 0), at(p, 0)) && M.open(at(p, -1), at(p, -1)))); }
      return f;
    };
    const s0 = id(0, 0), cost = new Map([[s0, 0]]), from = new Map<number, number>(), open = new Set([s0]), done = new Set<number>();
    let end = -1;
    while (open.size && done.size < 1500) {
      let u = -1, uf = Infinity;
      for (const k of open) { const f = cost.get(k)! + flat(pt(k), b); if (f < uf) { uf = f; u = k; } }
      open.delete(u); done.add(u);
      if (flat(pt(u), b) < C * 1.5) { end = u; break; }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const q = u + di * 1024 + dj, c = cost.get(u)! + Math.hypot(di, dj) * C;
        if (q === u || done.has(q) || c >= (cost.get(q) ?? Infinity) || !ok(q) || !clear(pt(u), pt(q))) continue;
        cost.set(q, c); from.set(q, u); open.add(q);
      }
    }
    if (end < 0) return [a, b];
    const cells: Vector3[] = [];
    for (let k = end; k !== s0; k = from.get(k)!) cells.unshift(pt(k));
    const pts = [a, ...cells, b], out: Vector3[] = [];
    for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; if (j < pts.length - 1) out.push(pts[j]); i = j; }
    if (this.swims.size > 200) this.swims.clear();
    this.swims.set(key, out);
    return [a, ...out, b];
  }
  private readonly swims = new Map<string, Vector3[]>();

  /** `scramble`: from where the hero stands no walk leads on, so straight for the nearest spots, by jumping (not up a cliff) */
  private find(here: Vector3, target: Vector3, o: RouteOpts, scramble = false): Leg[] | null {
    const H = this.pin('here', here, !!(o.sailing || o.manta)), G = this.pin('there', target), near = flat(here, target);
    if (H.water && G.water && H.layer === G.layer && (H.layer === 'deep' || near < 40)) {
      const path = H.layer === 'deep' ? [] : this.swimPath(H.pos, G.pos);
      if (path.length < 3) return [];
      // (a hull in between: round it)
      return [this.swimLeg(H, G, path)];
    }
    const extra = new Map<Spot, Way[]>();
    const join = (kind: WayKind, a: Spot, b: Spot, path: readonly Vector3[], more: Partial<Way> = {}): void => {
      const w: Way = { id: `${kind}:${a.id}>${b.id}`, kind, from: a, to: b, path, oneWay: true, gate: null, name: null, verb: null, speed: SPEED[kind], width: WIDTH[kind], ...more };
      const l = extra.get(a);
      if (l) l.push(w); else extra.set(a, [w]);
    };
    const ph = o.sailing || o.manta ? -1 : this.pieceOf(H), pg = this.pieceOf(G);
    if (this.joins(ph, pg) && near < WALK_FAR) {
      const w = this.walk(H.pos, G.pos);
      // nothing in the way: no route at all
      if (w && near < WALK_REACH && this.map!.clear(H.pos, G.pos, w.cost * 1.2)) return [];
      join('walk', H, G, [H.pos, G.pos]);
    }
    for (const s of this.spots) {
      if (s.water) {
        // down in the Trench: the floor of it is one water
        if (s.layer !== 'deep') continue;
        if (H.water && H.layer === 'deep') join('swim', H, s, [H.pos, s.pos]);
        if (G.water && G.layer === 'deep') join('swim', s, G, [s.pos, G.pos]);
        continue;
      }
      const p = this.pieceOf(s);
      if (p < 0) continue;
      if (this.joins(ph, p) && flat(s.pos, H.pos) < WALK_REACH) join('walk', H, s, [H.pos, s.pos]);
      if (this.joins(p, pg) && flat(s.pos, G.pos) < WALK_REACH) join('walk', s, G, [s.pos, G.pos]);
    }
    if (scramble) {
      const by = this.spots.filter((s) => s.layer === H.layer && !s.water && !this.joins(ph, this.pieceOf(s)) && flat(s.pos, H.pos) < NEAR_SPOT && s.pos.y - H.pos.y < Math.max(6, flat(s.pos, H.pos) * 0.8)).sort((a, b) => a.pos.distanceTo(H.pos) - b.pos.distanceTo(H.pos));
      for (const s of by.slice(0, 3)) { join('walk', H, s, [H.pos, s.pos], { id: SCRAMBLE }); this.lines.set(extra.get(H)!.at(-1)!, { pts: [H.pos, s.pos], cost: flat(s.pos, H.pos) * 5 }); }
    }
    // out on a trail or a stair already: on up it, or back down
    if (ph >= 0) for (const w of this.ways) if (w.kind === 'trail' || w.kind === 'stair') {
      const k = segment(w.path, H.pos), same = { name: w.name, verb: w.verb, id: w.id, width: w.width };
      if (k.d > w.width * 0.7 || Math.abs(k.y - H.pos.y) > 1.5) continue;
      join(w.kind, H, w.to, [H.pos, ...w.path.slice(k.i + 1)], same);
      join(w.kind, H, w.from, [H.pos, ...w.path.slice(0, k.i + 1).reverse()], same);
    }
    // the bell goes down over open water, by the goal; with Skimmer the hero dives there
    let over: Spot | null = null;
    const down = (o.bell || o.skimmer) && o.boat && H.layer === 'surface' && G.layer === 'deep' && pg >= 0 ? this.bellOver(G, pg) : null;
    if (down) {
      over = afloat(makeSpot('over', `the water over ${G.name}`, v3(down[0].x, TIDE_HIGH, down[0].z), false, true));
      join(o.bell ? 'bell' : 'dive', over, G, [over.pos, ...down]);
    }
    const legs = this.search(H, G, extra, over, o);
    if (!legs) return null;
    // a stride to the first way, or from the last: no leg of its own
    if (legs.length > 1 && legs[0].kind === 'walk' && legs[0].to.pos.distanceTo(H.pos) < 2.5) legs.shift();
    const last = legs[legs.length - 1];
    if (legs.length > 1 && (last.kind === 'walk' || last.kind === 'swim') && pathLength(last.path) < LAST_WALK) legs.pop();
    return legs;
  }

  /** Where the Sandpiper's bell can go down for a walk to G (game/systems.ts canDive): the floor under her, then the walk. */
  private bellOver(G: Spot, piece: number): readonly Vector3[] | null {
    const T = this.T, M = this.map!;
    for (let r = 0; r <= 60; r += 4) {
      const n = Math.max(1, Math.round(r / 2));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, x = G.pos.x + Math.sin(a) * r, z = G.pos.z + Math.cos(a) * r;
        if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 12 || T.upperAt(x, z) > -Infinity || inTrenchMassif(x, z) || whirlAt(x, z) < WHIRL) continue;
        const f = v3(x, T.lowerAt(x, z), z);
        if (!(f.y < CEIL - 20) || !this.joins(M.pieceOf(f, 0.6).id, piece)) continue;
        const w = this.walk(f, G.pos);
        if (w) return w.pts;
      }
    }
    return null;
  }

  /** by the landings themselves: the search asks for every pair of them, thousands of times (a text for a key was 2 MB a frame) */
  private readonly seaCache = { sail: new Map<Spot, Map<Spot, SeaLeg>>(), swim: new Map<Spot, Map<Spot, SeaLeg>>() };
  /** the sea between two landings, with the walk down to the one and up from the other */
  private seaLeg(kind: 'sail' | 'swim', a: Spot, b: Spot): SeaLeg {
    const from = this.seaCache[kind].get(a);
    let leg = from?.get(b);
    if (!leg) {
      const path = [...[...a.shore].reverse(), a.landing!, b.landing!, ...b.shore];
      const w: Way = { id: `${kind}:${a.id}>${b.id}`, kind, from: a, to: b, path, oneWay: true, gate: null, name: null, verb: null, speed: SPEED[kind], width: WIDTH[kind] };
      leg = { w, secs: pathLength(path) / w.speed };
      // (the hero's own spot and his goal's are new each time)
      if (this.byId.get(a.id) === a && this.byId.get(b.id) === b) { if (from) from.set(b, leg); else this.seaCache[kind].set(a, new Map([[b, leg]])); }
    }
    return leg;
  }

  /** Every way open from a spot. */
  private edges(s: Spot, G: Spot, extra: Map<Spot, Way[]>, over: Spot | null, o: RouteOpts, visit: (w: Way, back: boolean, cost: number) => void): void {
    const go = (w: Way): void => {
      if (w.gate && !o.flag?.(w.gate)) return;
      const back = w.from !== s, line = w.kind === 'walk' ? this.lines.get(w) : undefined;
      if ((back && w.oneWay) || line === null) return;
      const secs = (line ? line.cost : pathLength(w.path)) / w.speed;
      visit(w, back, secs + (w.kind === 'trail' || w.kind === 'stair' ? 0 : Math.min(LEG_OVERHEAD, secs)));
    };
    this.at.get(s)?.forEach(go);
    extra.get(s)?.forEach(go);
    // by sea: from any shore to any other with the boat; without her a short swim, from the water or to a place in it
    if (!s.landing || s.layer !== 'surface') return;
    const wet = s.id === 'here', to = (d: Spot): void => {
      if (d === s || !d.landing || d.layer !== 'surface') return;
      const L = flat(s.landing!, d.landing);
      if (o.boat && (wet || L > 20)) { const g = this.seaLeg('sail', s, d); visit(g.w, false, (o.sailing && wet ? 0 : SAIL_OVERHEAD) + g.secs); }
      if (!o.sailing && L < SWIM_REACH && (wet || d.water)) { const g = this.seaLeg('swim', s, d); visit(g.w, false, LEG_OVERHEAD + g.secs); }
    };
    for (const d of this.spots) to(d);
    if (G.water) to(G);
    if (over) to(over);
  }

  /** Dijkstra over the spots, walks guessed at the straight line; the walks of the way found are then asked of the map, and it looks again until none is a guess. */
  private search(H: Spot, G: Spot, extra: Map<Spot, Way[]>, over: Spot | null, o: RouteOpts): Leg[] | null {
    for (;;) {
      // (plain rows, not a map walked entry by entry: that was a megabyte of garbage a search; Infinity: done with)
      const met: Spot[] = [H], dist = [0], row = new Map<Spot, number>([[H, 0]]), via = new Map<Spot, Step>();
      for (;;) {
        let at = -1, ud = Infinity;
        for (let i = 0; i < dist.length; i++) if (dist[i] < ud) { ud = dist[i]; at = i; }
        if (at < 0) return null;
        const u = met[at];
        if (u === G) break;
        dist[at] = Infinity;
        this.edges(u, G, extra, over, o, (w, back, cost) => {
          const to = back ? w.from : w.to, nd = ud + cost;
          let i = row.get(to);
          if (i === undefined) { i = met.length; met.push(to); dist.push(nd); row.set(to, i); } else if (dist[i] === Infinity || nd >= dist[i]) return;
          dist[i] = nd; via.set(to, { w, back, cost });
        });
      }
      const steps: Step[] = [];
      for (let s = G; s !== H;) { const v = via.get(s)!; steps.unshift(v); s = v.back ? v.w.to : v.w.from; }
      const guess = steps.filter((v) => v.w.kind === 'walk' && this.lines.get(v.w) === undefined);
      if (guess.length) {
        for (const v of guess) if (this.asked < this.budget && !this.thinking) this.askWalk(v.w); else this.thinking = true;
        if (this.budget < Infinity) this.asked += ASK_GRAPH;
        if (!this.thinking) continue;
        return null;
      }
      return steps.map(({ w, back, cost }) => {
        const path = w.kind === 'sail' || (w.kind === 'swim' && w.from.landing && w.to.landing && w.path.includes(w.to.landing) && w.path.includes(w.from.landing)) ? this.seaLane(w) : back ? [...w.path].reverse() : w.path;
        return { way: w, kind: w.kind, from: back ? w.to : w.from, to: back ? w.from : w.to, reversed: back, cost, path };
      });
    }
  }

  // ---- sea lanes round the shoals --------------------------------------------------------

  private seaOpen: Uint8Array | null = null;
  private readonly laneCache = new Map<string, Vector3[]>();
  private seaN = 0;

  /** A boat's line with the open water between the landings kept deep. */
  private seaLane(w: Way): Vector3[] {
    const a = w.from.landing!, b = w.to.landing!;
    return [...w.path.slice(0, w.path.indexOf(a)), ...(w.kind === 'swim' ? this.swimPath(a, b) : this.seaPath(a, b)), ...w.path.slice(w.path.lastIndexOf(b) + 1)];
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
      const w = whirlAt(x, z);
      g[j * n + i] = !deep || w < WHIRL_HOLE ? 0 : w < WHIRL ? 2 : 1;
    }
    return (this.seaOpen = g);
  }

  private clearLine(a: Vector3, b: Vector3, whirl: number): boolean {
    const L = flat(a, b), n = Math.max(1, Math.ceil(L / 2));
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      if (TIDE_LOW - this.T.upperRawAt(x, z) < SEA_DEPTH || whirlAt(x, z) < whirl) return false;
    }
    return true;
  }

  private findSeaPath(a: Vector3, b: Vector3): Vector3[] {
    const y = TIDE_HIGH;
    // (into the whirl itself, straight; out of it, round the hole)
    const wa = whirlAt(a.x, a.z), wb = whirlAt(b.x, b.z), whirl = wb < WHIRL_HOLE ? 0 : Math.min(wa, wb) < WHIRL ? WHIRL_HOLE : WHIRL;
    if (this.clearLine(a, b, whirl)) return [a, b];
    const g = this.seaGrid(), n = this.seaN, most = whirl === WHIRL ? 1 : 2, open = (k: number) => g[k] > 0 && g[k] <= most;
    const cellOf = (p: Vector3): number => {
      const ci = Math.round((p.x + HALF) / SEA_CELL), cj = Math.round((p.z + HALF) / SEA_CELL);
      let best = -1, bd = Infinity;
      for (let r = 0; r <= 12 && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n || !open(j * n + i)) continue;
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
        if (!open(q) || done[q] || (di && dj && (!open(j * n + ii) || !open(jj * n + i)))) continue;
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
      while (j > i + 1 && !this.clearLine(pts[i], pts[j], whirl)) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }

  /** The hero is out on the leg (on its line, within its width; not yet at its far end). */
  onLeg(leg: Leg, p: Vector3): boolean {
    const pts = leg.path;
    let best = Infinity;
    // higher than this vent blows: up the next one already
    if (leg.kind === 'vent' && p.y > pts[1].y + 4) return false;
    // in the column of a vent or a riser, at any height: rising, not fallen
    if ((leg.kind === 'vent' || leg.kind === 'riser') && p.y > leg.from.pos.y - 3 && p.y < pts[1].y + 4 && Math.hypot(pts[1].x - p.x, pts[1].z - p.z) < 4) return true;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
      const y = a.y + (b.y - a.y) * t;
      const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
      // fallen: well below the line of a way that climbs (a trail, a stair, a lift)
      if (leg.kind !== 'sail' && leg.kind !== 'swim' && leg.kind !== 'walk' && leg.kind !== 'glide' && leg.kind !== 'dive' && leg.kind !== 'bell' && p.y < y - 3) continue;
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
      case 'dive': return up ? 'Swim up to the surface' : `Dive to ${to}`;
      case 'bell': return `Take the bell down to ${to}`;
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

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
const layerOf = (p: P3): 'surface' | 'deep' => (p.y < CEIL ? 'deep' : 'surface');
const makeSpot = (id: string, name: string, pos: Vector3, built: boolean, water: boolean): Spot => ({ id, name, pos, layer: layerOf(pos), built, water, landing: null, shore: [] });
/** a spot in the water is its own landing */
function afloat(s: Spot): Spot { const m = s as Mutable<Spot>; m.landing = v3(s.pos.x, TIDE_HIGH, s.pos.z); m.shore = [s.pos]; return s; }

/** Where on a line p is nearest: the stretch (i to i + 1), how far off across, and the line's height there. */
function segment(pts: readonly Vector3[], p: Vector3): { i: number; d: number; y: number } {
  const out = { i: 0, d: Infinity, y: 0 };
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
    const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
    if (d < out.d) { out.i = i; out.d = d; out.y = a.y + (b.y - a.y) * t; }
  }
  return out;
}

/** The nearest place's name for a point (spots made from way ends are named after where they are). */
function placeName(x: number, z: number, layer: 'surface' | 'deep', water = false): string {
  let best = '', bd = Infinity;
  for (const p of PLACES) {
    if ((p.layer === 'deep') !== (layer === 'deep') || (p.layer === 'sea' && !water)) continue;
    const d = Math.hypot(p.x - x, p.z - z) / p.r;
    if (d < bd) { bd = d; best = p.name; }
  }
  return best;
}

/**
 * Every way in the zone. `flights` are the stairs the sites build (BuiltSite.flights); the land
 * stairs among them join the land above and below.
 */
export function buildWays(T: Terrain, flights: readonly FlightLike[] = [], map: WalkMap | null = null): Ways {
  const W = new Ways(T, map);
  const at = (x: number, z: number, layer: 'surface' | 'deep' = 'surface') => v3(x, W.landAt(x, z, layer), z);
  // places, at their marks (where there is land to stand on)
  for (const p of PLACES) {
    // (a place in the sea is the water over it)
    if (p.layer === 'sea') { W.addSpot(p.id, p.name, v3(p.x, TIDE_HIGH, p.z), false, true); continue; }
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
    W.addWay({ id: z.id, kind: 'zip', from: a, to: b, oneWay: true, name: z.name, path: [v3(z.at[0], startY, z.at[1]), ...z.cable.map(([x, y, zz]) => v3(x, y - 1.9, zz)), endP] });
  }
  // root lifts: the Dry Deep to the land above, both ways once their flag is set
  for (const l of LIFT_SPOTS) {
    const p0 = l.path[0], p1 = l.path[l.path.length - 1];
    const a = W.addSpot(`${l.id}:bottom`, l.bottomName, at(p0[0], p0[2], 'deep')), b = W.addSpot(`${l.id}:top`, l.topName, at(p1[0], p1[2]));
    W.addWay({ id: `lift_${l.id}`, kind: 'lift', from: a, to: b, gate: l.flag, name: l.name, path: [at(p0[0], p0[2], 'deep'), ...l.path.slice(1, -1).map(([x, y, z]) => v3(x, y, z)), at(p1[0], p1[2])] });
  }
  // risers: up from the Dry Deep floor through the held-up sea; you come up beside the nearest land
  for (const r of RISER_SPOTS) {
    // the Trench's own stands under the sea, and lifts you to the top of it
    if (r.water) {
      const a = W.addSpot(`${r.id}:foot`, `the ${r.name}`, at(r.x, r.z, 'deep'), false, true), b = W.spot('trench')!;
      W.addWay({ id: r.id, kind: 'riser', from: a, to: b, oneWay: true, name: r.name, path: [a.pos, v3(r.x, TIDE_HIGH, r.z), b.pos] });
      continue;
    }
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
  // (not from the caldera: no feet climb its rim, and the slide goes down from inside it)
  for (let i = 1; i < ledges.length - 1; i++) W.addWay({ id: `glide_ember${i}`, kind: 'glide', from: ledges[i], to: ledges[0], oneWay: true, path: [ledges[i].pos, ledges[0].pos] });
  // the Trench: dived from the top of it to what stands on its floor, and swum up again
  const top = W.spot('trench')!;
  for (const s of W.spots) if (s.water && s.layer === 'deep' && !s.id.startsWith('riser')) W.addWay({ id: `dive:${s.id}`, kind: 'dive', from: top, to: s, path: [top.pos, s.pos] });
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
      if (s.layer !== 'surface' || s === out || s.built || s.water || !s.landing || !walked.has(s) || flat(s.pos, out.pos) >= SWIM_REACH) continue;
      // the shortest way by water and up the shore, not the nearest spot (whose landing may lie round a headland)
      const d = flat(out.pos, s.landing) + flat(s.landing, s.pos);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) W.addWay({ id: `swim:${out.id}`, kind: 'swim', from: out, to: best, oneWay: true, path: [out.pos, best.landing!, ...best.shore] });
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
  /** metres still to go on the leg in hand, by its turns (to the waypoint, on a plain walk) */
  left = 0;
  /** routes taken (a test counts the reroute after a fall) */
  routes = 0;
  private readonly target = new Vector3(NaN, 0, NaN);
  private wasOn = false;
  private recheck = 0;
  private had = '';
  /** where the hero stood when the route being worked out was asked for */
  private from: Vector3 | null = null;

  constructor(readonly ways: Ways) {}

  /**
   * `goal`: who or what waits at the target ("Nana Koa"); the last walk is to them, not to the place
   * the route's graph ends at (playtest 2, #4: "Walk to Driftwood Isle" while Nana stood 14 m off).
   */
  update(hero: Vector3, target: Vector3 | null, o: RouteOpts, dt: number, goal?: string | null): void {
    if (!target) { this.legs = this.from = null; this.label = null; this.target.x = NaN; return; }
    this.recheck -= dt;
    const moved = this.target.x !== this.target.x || this.target.distanceTo(target) > 2;
    let leg = this.legs?.[0];
    // done with the leg: at its far end
    // (or already under water over a dive: not sent back up to where it starts)
    if (leg && (hero.distanceTo(leg.to.pos) < 3 || (this.legs![1]?.kind === 'dive' && hero.y < 0 && flat(leg.to.pos, hero) < 6))) { this.legs!.shift(); leg = this.legs![0]; this.wasOn = false; }
    // up a riser and out of the top of it, wherever the sea has carried the hero since
    else if (leg?.kind === 'riser' && hero.y > CEIL && hero.y > leg.path[1].y - 3) { this.legs!.shift(); leg = this.legs![0]; this.wasOn = false; }
    // down on the Deep's floor, wherever the glide set the hero down: the walk is from there
    if (leg && (leg.kind === 'dive' || leg.kind === 'bell') && leg.path.length > 2 && hero.y < CEIL - 20 && this.ways.map?.stand(hero, 0.8) != null) { this.legs = null; this.recheck = 0; leg = undefined; }
    // out of the Trench by their own arms, past the riser the way began with: not sent back down two hundred metres to it
    if (leg?.kind === 'swim' && this.legs![1]?.kind === 'riser' && hero.y > CEIL && leg.to.pos.y < CEIL) { this.legs = null; this.recheck = 0; leg = undefined; }
    // aboard, or off the boat again: another way on
    const has = `${o.boat}${!!o.sailing}`;
    let off = has !== this.had;
    this.had = has;
    if (leg) {
      // (on a walk's line, and far under it: off the cliff it runs along)
      const sunk = leg.kind === 'walk' && hero.y < Math.min(...leg.path.map((q) => q.y)) - 8;
      const on = !sunk && this.ways.onLeg(leg, hero);
      // was on it and came off (not at either end): fell, or turned back
      if (this.wasOn && !on && hero.distanceTo(leg.from.pos) > 3) off = true;
      this.wasOn = on;
      // on the way it says: nothing to ask again
      // (a scramble is a guess, from a ledge or from mid-fall: asked again till a walk leads on)
      if (on && this.recheck <= 0 && leg.way.id !== SCRAMBLE) this.recheck = 1;
    }
    if (moved) { this.target.copy(target); this.legs = null; }
    if (moved || off || this.recheck <= 0 || this.from) {
      if (moved || !this.from || this.from.distanceTo(hero) > 8) this.from = hero.clone();
      // a long way is worked out over a few frames; what was said stands until then
      const legs = this.ways.route(this.from, target, o, ASK_FRAME);
      if (!this.ways.thinking) { this.legs = legs; this.from = null; this.wasOn = false; this.recheck = 3; this.routes++; }
    }
    leg = this.legs?.[0];
    this.label = leg ? (goal && leg.to.id === 'there' ? this.ways.label(leg).replace(/ to .*/, ` to ${goal}`) : this.ways.label(leg)) : null;
    // out of a riser and still far under: the sail begins at the top of the water
    // (and a riser lets go just inside the sea, five metres over its floor: "Ride it up" was said to somebody hanging there. The Trench's own carries on)
    if ((leg?.kind === 'sail' && !o.sailing || leg?.kind === 'riser' && leg.to.id !== 'trench') && hero.y < -6 && hero.y > CEIL) this.label = 'Swim up to the surface';
    if (!leg) {
      this.aim.copy(target); this.left = hero.distanceTo(target);
      // right under it, or on the deck over it: the way said nothing here, and the ladder went unlooked for
      const dy = target.y - hero.y;
      // (not from the water, where the swell would say it and unsay it)
      if (goal && (hero.y > 0.5 || hero.y < CEIL) && Math.abs(dy) > 2.5 && Math.abs(dy) < 12 && flat(target, hero) < 8) this.label = dy > 0 ? `Climb up to ${goal}` : `Climb down to ${goal}`;
      return;
    }
    const { i } = segment(leg.path, hero);
    this.left = hero.distanceTo(leg.path[i + 1]) + pathLength(leg.path.slice(i + 1));
    if (leg.from.id !== 'here' && !this.ways.onLeg(leg, hero) && hero.distanceTo(leg.from.pos) >= 3) this.aim.copy(leg.from.pos);
    // down to the boat as on any walk, turn by turn; from there by the lane
    else if (leg.kind === 'sail') this.aim.copy(!o.sailing && leg.from.landing && i + 1 < leg.path.indexOf(leg.from.landing) ? this.ahead(leg.path, hero) : nextTurn(leg.path, hero, SAIL_TURN));
    else if (leg.kind === 'walk' || leg.kind === 'swim') this.aim.copy(this.ahead(leg.path, hero, leg.kind === 'swim'));
    else if ((leg.kind === 'trail' || leg.kind === 'stair') && this.ways.onLeg(leg, hero)) this.aim.copy(along(leg.path, hero, CLIMB_AHEAD));
    // in a vent: up it, till it is high enough to glide on; on a dive: down right here, not toward a place under an island
    else if (leg.kind === 'vent' && flat(leg.path[1], hero) < 9 && hero.y < leg.path[1].y - 9 && hero.y > leg.from.pos.y - 3) this.aim.copy(leg.path[1]);
    else if (leg.kind === 'dive' && leg.path.length > 2) this.aim.copy(hero.y > leg.path[1].y + 10 ? leg.path[1] : this.ahead(leg.path, hero));
    // a zipline, a lift, a vent: where it is boarded until the hero is on it, or the arrow leads off the platform
    // (a spot may be shared: the top of the keeper's path stands for the zipline 3 m off; a vent blows a stride from its ledge)
    else if (RIDES.has(leg.kind) && flat(leg.from.pos, hero) < 6 && Math.abs(leg.from.pos.y - hero.y) < 3) { const b = leg.path[leg.kind === 'vent' ? 1 : 0]; this.aim.set(b.x, leg.from.pos.y, b.z); }
    else this.aim.copy(leg.to.pos);
  }

  /** On a walk (or a swim): the farthest of the next few turns the hero can go straight to, so the arrow stands still. */
  private ahead(path: readonly Vector3[], p: Vector3, swim = false): Vector3 {
    const M = this.ways.map, { i } = segment(path, p);
    if (M) for (let k = Math.min(path.length - 1, i + 6); k > i + 1; k--) if (swim ? this.ways.swimClear(p, path[k]) : M.clear(p, path[k])) return path[k];
    return nextTurn(path, p, WALK_TURN);
  }
}

/** the id of a walk that is only a guess (Ways.find) */
const SCRAMBLE = 'scramble';

const RIDES: ReadonlySet<WayKind> = new Set(['zip', 'lift', 'riser', 'vent', 'bell']);

/** how near (m) a turn of a sea lane, or of a walk round the Deep's rocks, the hero comes before heading for the next */
const SAIL_TURN = 12, WALK_TURN = 2;

/** how far up a trail or a stair (m) the arrow stands: near enough that heading for it keeps to a path two strides wide */
const CLIMB_AHEAD = 5;

/** The point `ahead` m further along a path than the spot of it nearest `p` (a path that doubles back is told apart by its height). */
function along(path: readonly Vector3[], p: Vector3, ahead: number): Vector3 {
  let best = Infinity, seg = 0, at = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
    const d = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y, a.z + dz * t - p.z);
    if (d < best) { best = d; seg = i; at = t; }
  }
  let left = ahead;
  for (; seg + 1 < path.length; seg++, at = 0) {
    const a = path[seg], b = path[seg + 1], l = flat(a, b), rest = l * (1 - at);
    if (rest >= left && l > 0) return a.clone().lerp(b, at + left / l);
    left -= rest;
  }
  return path[path.length - 1];
}

/** On a sea lane or a walk with turns, the turn to make for next: the end of the stretch the hero is on (the one after, once within `ahead` m of it). */
function nextTurn(path: readonly Vector3[], p: Vector3, ahead = SAIL_TURN): Vector3 {
  let at = segment(path, p).i + 1;
  while (at < path.length - 1 && flat(path[at], p) < ahead) at++;
  return path[at];
}
