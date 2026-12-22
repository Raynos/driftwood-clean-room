// The snag walker: the whole zone's land and every static collider built the way the game builds
// them (src/game/game.ts: terrain trimeshes, every site's collision mesh, the scatter's trunks and
// rocks) in a real Rapier world, and the game's own PlayerController walking with the stick held.
// It lists every place where a walker stops dead, slides back or drops off where the world says
// it can walk: steps up to 0.5 m and slopes up to 45 degrees need no jump.
//
// Pattern: mossgate's src/game/snagwalk.ts. Used by tests/snags.test.ts and tools/bots/snags.sh.
//
//   const w = await buildSnagWorld();
//   walkLine(w, 'camp to meadow', [[-68, 101], [-84, 90]]);   // a route, end to end
//   gridAudit(w, { region: 'upper' });                           // every fair leg on the land

import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import { initPhysics, Physics, G_STRUCT, G_PLATFORM } from '../../src/game/physics';
import { emptyIntent, PlayerController, type PlayerIntent } from '../../src/game/player';
import { EventBus } from '../../src/sim/bus';
import type { SimContext } from '../../src/sim/api';
import { createProgress } from '../../src/sim/progress';
import { Env } from '../../src/world/env';
import { CEIL, PLACES } from '../../src/world/layout';
import { getTerrain, type Terrain } from '../../src/world/terrain';
import { GameWorld } from '../../src/world/world';
import { buildSites } from '../../src/render/sites';
import { Scatter } from '../../src/render/scatter';
import { markShippedKit } from '../../tests/world-solids';

export const DT = 1 / 60;
/** the rule the audit holds the world to */
export const FAIR = { step: 0.5, slopeDeg: 45 } as const;

/** tan 55 degrees: steeper than this over 2 m is a ledge, not a facet of a walkable hill */
const LEDGE = Math.tan((55 * Math.PI) / 180);

export type XZ = readonly [number, number];

export interface SnagWorld {
  T: Terrain;
  world: GameWorld;
  env: Env;
  physics: Physics;
  player: PlayerController;
  /** what a collider is, by Rapier handle */
  label: Map<number, string>;
}

/** Build the land and every static collider as Game.create does, and a hero to walk it. */
export async function buildSnagWorld(): Promise<SnagWorld> {
  await initPhysics();
  const T = getTerrain();
  const env = new Env();
  env.tidePhase = 0; // high tide, fair weather: the sea as a player first meets it
  const world = new GameWorld(env, T);
  const physics = new Physics(T);
  const label = new Map<number, string>();
  for (const h of physics.terrainHandles) label.set(h, 'terrain');
  // the solids the browser builds, kit and all (src/game/solids.ts, in its order, each with a name)
  markShippedKit();
  for (const s of buildSites(T)) {
    for (const h of s.solids.hulls) { const id = physics.addHull(h); if (id !== null) label.set(id, `site ${s.name}`); }
    if (s.solids.sheets) { const id = physics.addMesh(s.solids.sheets, null); label.set(id, `site ${s.name} (sheet)`); };
  }
  for (const c of new Scatter(T).colliders) label.set(physics.addScatter(c), `scatter r${c.r.toFixed(2)} at ${c.x.toFixed(1)},${c.z.toFixed(1)}`);
  physics.sync();
  world.solids = physics;
  const bus = new EventBus();
  const ctx = { bus, combat: { inCombat: false }, player: { submerged: false }, world, quests: {}, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx);
  ctx.progress = progress;
  const player = new PlayerController({ world, physics, bus, progress });
  return { T, world, env, physics, player, label };
}

// ------------------------------------------------------------------ a polyline
export class Line {
  readonly len: number;
  private cum: number[] = [0];
  constructor(readonly pts: readonly XZ[]) {
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.len = this.cum[this.cum.length - 1];
  }
  at(s: number): [number, number] {
    s = Math.max(0, Math.min(this.len, s));
    let i = 0;
    while (i < this.pts.length - 2 && this.cum[i + 1] < s) i++;
    const seg = this.cum[i + 1] - this.cum[i], t = seg > 0 ? (s - this.cum[i]) / seg : 0;
    const a = this.pts[i], b = this.pts[i + 1];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  /** how far along the line (x, z) is, looking within `win` metres of `near` */
  project(x: number, z: number, near: number, win = 12): number {
    let best = near, bd = 1e9;
    for (let i = 0; i < this.pts.length - 1; i++) {
      if (this.cum[i] > near + win || this.cum[i + 1] < near - win) continue;
      const a = this.pts[i], b = this.pts[i + 1];
      const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2)) : 0;
      const d = Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
      if (d < bd) { bd = d; best = this.cum[i] + t * (this.cum[i + 1] - this.cum[i]); }
    }
    return best;
  }
}

// ------------------------------------------------------------------ the walker
export interface Snag {
  kind: 'stop' | 'slide' | 'drop' | 'swim';
  line: string;
  x: number; y: number; z: number;
  /** what is in the way */
  cause: string;
}

export interface Walk { snags: Snag[]; arrived: boolean; seconds: number; path: [number, number, number][] }

/** Standing height at (x, z): the highest solid within `above` metres over the land. */
export function standAt(w: SnagWorld, x: number, z: number, hint = 400): number {
  return w.physics.groundAt(x, z, hint) ?? w.T.groundAt(x, z, hint);
}

/**
 * Walk `pts` with the game's own movement (stick held toward a point 2 m ahead on the line, never
 * a jump) and say where the world fights back. `skip`: after a snag, put the walker this far on and
 * carry on (0: stop at the first). `lead`: how far ahead on the line the stick points (m; 2). `startY` picks the layer to start on (default: the highest).
 */
export function walkLine(w: SnagWorld, name: string, pts: readonly XZ[], o: { skip?: number; startY?: number; maxSeconds?: number; record?: boolean; arrive?: number; lead?: number; sprint?: boolean; swimOk?: boolean } = {}): Walk {
  const line = new Line(pts);
  const P = w.player;
  const skip = o.skip ?? 3;
  const snags: Snag[] = [];
  const path: [number, number, number][] = [];
  const intent: PlayerIntent = emptyIntent();
  intent.sprint = !!o.sprint;
  let s = 0;
  type F = { x: number; z: number; s: number; ok: boolean };
  const hist: F[] = [];
  const WIN = 30;
  const place = (at: number, y?: number) => {
    const [x, z] = line.at(at);
    const gy = y ?? standAt(w, x, z, o.startY ?? 400);
    P.teleport(x, gy + 0.05, z, 0);
    for (let i = 0; i < 6; i++) tick(w, intent, true);
    s = at;
    hist.length = 0;
  };
  place(0, o.startY !== undefined ? standAt(w, line.at(0)[0], line.at(0)[1], o.startY) : undefined);
  let t = 0, lastSnag = -1e9;
  const maxT = o.maxSeconds ?? (line.len / 5) * 3 + 6;
  while (t < maxT) {
    const p = P.pos;
    s = line.project(p.x, p.z, s);
    if (s >= line.len - (o.arrive ?? 1.2)) return { snags, arrived: true, seconds: t, path };
    const [cx, cz] = line.at(s + (o.lead ?? 2));
    let mx = cx - p.x, mz = cz - p.z;
    const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    intent.moveX = mx; intent.moveZ = mz;
    tick(w, intent, false);
    t += DT;
    if (o.record && Math.round(t / DT) % 15 === 0) path.push([p.x, p.y, p.z]);
    const ok = P.grounded || P.mode === 'air';
    hist.push({ x: p.x, z: p.z, s: line.project(p.x, p.z, s), ok: P.grounded });
    if (hist.length > WIN) hist.shift();
    let kind: Snag['kind'] | null = null;
    if (P.mode === 'swim' && !o.swimOk) kind = 'swim';
    else if (hist.length >= WIN) {
      const a = hist[0], b = hist[WIN - 1];
      const allGround = hist.every((f) => f.ok);
      if (Math.hypot(b.x - a.x, b.z - a.z) < 0.5) kind = 'stop';
      else if (allGround && b.s < a.s - 0.25) kind = 'slide';
      else if (P.grounded) {
        const [lx, lz] = line.at(s);
        if (p.y < standAt(w, lx, lz, p.y + 0.6) - 2.5 && Math.hypot(p.x - lx, p.z - lz) < 3) kind = 'drop';
      }
    }
    void ok;
    if (!kind) continue;
    if (s - lastSnag > 3) snags.push({ kind, line: name, x: p.x, y: p.y, z: p.z, cause: cause(w, p.x, p.y, p.z, mx, mz) });
    lastSnag = s;
    if (!skip) return { snags, arrived: false, seconds: t, path };
    place(s + skip);
  }
  return { snags, arrived: false, seconds: t, path };
}

function tick(w: SnagWorld, intent: PlayerIntent, still: boolean): void {
  const mx = intent.moveX, mz = intent.moveZ;
  if (still) { intent.moveX = 0; intent.moveZ = 0; }
  w.env.step(DT);
  w.physics.update(DT);
  w.player.step(DT, intent);
  intent.moveX = mx; intent.moveZ = mz;
}

/** What a walker at (x, y, z) heading (dx, dz) has run into. */
export function cause(w: SnagWorld, x: number, y: number, z: number, dx: number, dz: number): string {
  const ph = w.physics;
  for (const h of [0.15, 0.35, 0.55, 0.8, 1.2]) for (const turn of [0, 0.5, -0.5]) {
    const c = Math.cos(turn), sn = Math.sin(turn);
    const hit = ph.raycastEx(x, y + h, z, dx * c - dz * sn, 0, dx * sn + dz * c, 0.9, G_STRUCT | G_PLATFORM);
    if (!hit) continue;
    const top = standAt(w, hit.x + (dx * c - dz * sn) * 0.15, hit.z + (dx * sn + dz * c) * 0.15, y + 2.5);
    return `${w.label.get(hit.handle) ?? '?'} (hit ${h.toFixed(2)} m up, top ${(top - y).toFixed(2)} m over the feet)`;
  }
  const T = w.T;
  let rise = 0, steep = 0, prev = T.groundAt(x, z, y + 1);
  for (let d = 0.25; d <= 1.5; d += 0.25) {
    const g = T.groundAt(x + dx * d, z + dz * d, y + 1);
    rise = Math.max(rise, g - y);
    steep = Math.max(steep, Math.atan2(g - prev, 0.25));
    prev = g;
  }
  return `land: ${((steep * 180) / Math.PI).toFixed(0)} deg facet, rises ${rise.toFixed(2)} m in 1.5 m`;
}

// ------------------------------------------------------------------ is a leg fair?
/**
 * The land along a straight leg is fair when, over every 2 m of it, it rises no more than 45 degrees
 * (the hill a player sees, not one facet), the sea leaves it dry, and no structure or trunk stands
 * in it at body height (a wall is a wall, not a snag). Returns the reason it is not, or null.
 */
export function unfair(w: SnagWorld, layer: 'upper' | 'lower', x0: number, z0: number, dx: number, dz: number, len: number): string | null {
  const T = w.T, tan = Math.tan((FAIR.slopeDeg * Math.PI) / 180);
  const h = (x: number, z: number) => (layer === 'upper' ? T.upperAt(x, z) : T.lowerAt(x, z));
  if (!(h(x0, z0) > -Infinity)) return 'no land';
  for (let d = 0; d <= len + 1; d += 0.5) {
    const x = x0 + dx * d, z = z0 + dz * d, g = h(x, z);
    if (!(g > -Infinity)) return 'no land';
    if (layer === 'upper' && g < w.world.sea.surfaceAt(x, z) + 0.3) return 'wet';
    if (layer === 'lower' && (w.world.sea.inWater(x, g + 0.5, z) || T.upperAt(x, z) > -Infinity && T.rootAt(x, z) - g < 2.6)) return 'wet or low';
    // the hill's slope over 4 m (the hill a player sees, not one 2 m facet), any way it falls: a walk
    // along a contour slides down a steep side
    const gx = h(x + 2, z) - h(x - 2, z), gz = h(x, z + 2) - h(x, z - 2);
    if (Math.hypot(gx, gz) > tan * 4) return 'steep';
    // and no ledge: over 2 m no rise past 55 degrees (a terrace, a scarp; a 45 degree hill's facets stay under it)
    const lx = h(x + 1, z) - h(x - 1, z), lz = h(x, z + 1) - h(x, z - 1);
    if (Math.hypot(lx, lz) > LEDGE * 2) return 'ledge';
  }
  // a structure, a trunk or a rock at body height is a wall; one low enough to step on is a step
  const ph = w.physics;
  const y0 = h(x0, z0);
  // (nor does a hero start inside a trunk)
  if (ph.overlapSphere(x0, y0 + 0.9, z0, 0.42)) return 'built';
  for (const up of [0.6, 1.0, 1.5]) {
    for (const side of [-0.44, -0.22, 0, 0.22, 0.44]) { // (the body is 0.4 m either side, and its skin)
      const ox = x0 - dz * side, oz = z0 + dx * side;
      const gy = Math.max(y0, h(ox, oz));
      if (ph.raycastEx(ox, gy + up, oz, dx, 0, dz, len + 0.6, G_STRUCT | G_PLATFORM)) return 'built';
    }
  }
  // a structure overhead or underfoot (a deck, a hut) changes the floor: not plain land; nor where the body does not fit
  for (let d = 0; d <= len + 0.5; d += 0.25) {
    const x = x0 + dx * d, z = z0 + dz * d, g = h(x, z);
    if (d % 1 === 0 && ph.raycastEx(x, g + 2.4, z, 0, -1, 0, 2.6, G_STRUCT | G_PLATFORM)) return 'built';
    if (ph.overlapSphere(x, g + 1.0, z, 0.44) || ph.overlapSphere(x, g + 1.4, z, 0.44)) return 'built';
  }
  return null;
}

// ------------------------------------------------------------------ the whole grid
export interface GridAudit {
  legs: number;
  judged: number;
  snags: Snag[];
  /** snags merged within 3 m: the count the ceiling holds */
  spots: Snag[];
  seconds: number;
}

const DIRS: XZ[] = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [-0.7071, -0.7071], [0.7071, -0.7071]];

/**
 * Every fair leg on the walkable grid: from each point of a `step`-metre grid on dry land (the
 * islands above the sea, or the floor of the Dry Deep), a `len`-metre walk in `dirs` directions.
 * A leg the walker cannot finish on fair land is a snag.
 */
export function gridAudit(w: SnagWorld, o: { layer?: 'upper' | 'lower'; step?: number; len?: number; dirs?: number; box?: [number, number, number, number]; limit?: number } = {}): GridAudit {
  const layer = o.layer ?? 'upper', step = o.step ?? 4, len = o.len ?? 4, nd = o.dirs ?? 4;
  const [x0, z0, x1, z1] = o.box ?? [-246, -246, 246, 246];
  const t0 = performance.now();
  const snags: Snag[] = [];
  let legs = 0, judged = 0;
  for (let z = Math.ceil(z0 / step) * step; z <= z1; z += step) {
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) {
      const g = layer === 'upper' ? w.T.upperAt(x, z) : w.T.lowerAt(x, z);
      if (!(g > -Infinity)) continue;
      if (layer === 'upper' && g < 0.6) continue;
      if (layer === 'lower' && (g > CEIL - 3 || w.world.sea.inWater(x, g + 0.5, z))) continue;
      for (let k = 0; k < nd; k++) {
        const [dx, dz] = DIRS[k];
        legs++;
        if (unfair(w, layer, x, z, dx, dz, len)) continue;
        judged++;
        const r = walkLine(w, `${layer} ${x},${z} ${k}`, [[x, z], [x + dx * len, z + dz * len]], { skip: 0, startY: g + 1, maxSeconds: len / 2 + 1.5, arrive: 0.6 });
        if (!r.arrived && !r.snags.length) snags.push({ kind: 'stop', line: `${layer} ${x},${z} ${k}`, x: w.player.pos.x, y: w.player.pos.y, z: w.player.pos.z, cause: `slow: ${cause(w, w.player.pos.x, w.player.pos.y, w.player.pos.z, dx, dz)}` });
        snags.push(...r.snags);
        if (o.limit && snags.length >= o.limit) return finish();
      }
    }
  }
  return finish();
  function finish(): GridAudit {
    const spots: Snag[] = [];
    for (const s of snags) if (!spots.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 3 && Math.abs(q.y - s.y) < 3)) spots.push(s);
    return { legs, judged, snags, spots, seconds: (performance.now() - t0) / 1000 };
  }
}

/** The nearest named place, for reading a list. */
export function nearestPlace(x: number, y: number, z: number): string {
  let best = '', bd = 1e9;
  for (const p of PLACES) {
    if ((p.layer === 'deep') !== (y < CEIL - 2)) continue;
    const d = Math.hypot(x - p.x, z - p.z) - p.r;
    if (d < bd) { bd = d; best = p.name; }
  }
  return best;
}

export function fmt(s: Snag): string {
  return `${s.kind.padEnd(5)} ${s.x.toFixed(1)},${s.y.toFixed(1)},${s.z.toFixed(1)}  ${nearestPlace(s.x, s.y, s.z)}  [${s.line}]  ${s.cause}`;
}

/** Every collider a ball of radius r at (x, y, z) touches, by label (for reading a snag). */
export function touching(w: SnagWorld, x: number, y: number, z: number, r = 0.6): string[] {
  const out: string[] = [];
  w.physics.world.intersectionsWithShape({ x, y, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Ball(r), (c) => { out.push(w.label.get(c.handle) ?? `#${c.handle}`); return true; });
  return out;
}

export const V3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
