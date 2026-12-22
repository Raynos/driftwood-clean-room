// Set pieces, headless: the Grinning Gull (a roaming pirate ship you can board), the Maelstrom
// descent, storms (fronts, waterspouts, lightning), the Marigold flood and the finale arena.
// No rendering here: every set piece exposes plain state for the renderer / camera / audio, plus
// callback lists for one-shot effects.
//
// Order per fixed step (game.ts):
//   env.step -> physics.update -> systems.preStep -> setPieces.preStep -> player.step -> progress.step
//   -> combat.step -> quests.step -> systems.step -> setPieces.step
// preStep must run after systems.preStep (the boat has moved) and before player.step (the rider copies
// the seat, the deck carries whoever stands on it).
//
// The Gull's platform pose: physics applies a Platform pose on the NEXT physics.update, so `gull.*`
// always describes the pose the colliders hold right now (the one the player stands on); the next pose
// is queued at the end of step() (not in preStep: Platform.carry() reads platform.pos, so a pose set
// between physics.update and player.step would carry riders twice).
//
// Yaw convention everywhere: forward = (sin yaw, 0, cos yaw). Ship frame: +Z bow, +X port, +Y up,
// origin at the waterline amidships (same as src/render/models/ship.ts).

import { Euler, Quaternion, Vector3 } from 'three';
import type { Bus, CombatApi, EnemyState, ProgressApi, QuestApi } from '../sim/api';
import type { EnemyId } from '../data/roster';
import type { ShipOpts } from '../render/models/ship';
import { CEIL, HALF, MAELSTROM, onIsle, THRONE } from '../world/layout';
import type { GameWorld } from '../world/world';
import type { Boat } from './boat';
import type { Physics, Platform, PlatformBox } from './physics';
import type { PlayerController } from './player';
import type { Prompt, Systems, SystemsDeps } from './systems';
import { pushOutOfSafe, safeZoneAt } from '../sim/combat/safe';

// =============================================================================================
// small helpers
// =============================================================================================

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sstep = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const smoothstep = (a: number, b: number, x: number) => sstep((x - a) / (b - a));
const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
type V3 = readonly [number, number, number];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =============================================================================================
// tuning
// =============================================================================================

export const SETPIECE_TUNING = {
  gull: {
    speed: 6,
    /** the fastest she comes round (rad/s), and how hard she slows for a corner (m/s2) */
    turn: 0.25,
    brake: 0.8,
    /** crew appear when the player comes this close to the ship, and go when farther than despawnR (if calm) */
    spawnR: 150,
    despawnR: 240,
    crewLevel: 11,
    captainLevel: 12,
    /** board prompt: Sandpiper hull within this many metres of the Gull's side, amidships +- boardAlong */
    boardGap: 6.5,
    boardAlong: 9,
    /** swimming: within this of the boarding nets */
    netGap: 3.2,
    /** off the deck this long before another boarding counts */
    unboardT: 3,
    /** gone over the side in the captain's fight, this near she heaves to for them (m) */
    waitR: 130,
    broadside: { range: 45, minRange: 7, along: 15, volleyEvery: 5.5, gap: 0.45, warn: 0.7, flight: 1.2, hitR: 3.4, damage: 0.14, shove: 7, hop: 4 },
  },
  maelstrom: {
    /** current reaches this far from the centre (the dish is 74 m) */
    pullR: 68,
    captureR: 38,
    /** the boat rides the inside of the water wall at this radius */
    wallR: 26.5,
    /** dock radius on the mesa */
    dockR: 24.8,
    /** nominal turns on the way down (actual 1..2, so the boat always ends at the dock) */
    turns: 1.5,
    /** seconds for the whole ride (scaled by sqrt(turns / nominal), clamped 12..14) */
    time: 13,
    /** fractions of the ride: captured ends, landing begins */
    uCaptured: 0.1,
    uLanding: 0.83,
    /** height of the boat at the end of the spiral, before the landing glide */
    spiralBottom: -104,
    /** outward current without the chart, m/s at the rim (scaled down outward) */
    repel: 26,
    /** seconds after the riser fling during which sailing in does not capture */
    exitCooldown: 10,
  },
  storm: {
    frontEvery: [300, 480] as const,
    frontFirst: [200, 360] as const,
    frontDuration: 150,
    frontR: 85,
    frontSpeed: 3,
    spoutMin: 0.45,
    spoutR: 5,
    spoutPull: 22,
    spoutLaunch: 15,
    lightningMin: 0.5,
    strikeWarn: 0.9,
    /** a swimmer is slower than a runner, and the way out is down: this long to see it and go under */
    strikeWarnSea: 2,
    /** metres of water over the hero's head that a bolt does not reach through */
    strikeDeep: 0.8,
    /** a bolt that found the hero is the last aimed at them for this long, s */
    strikeRest: 9,
    /** lightning alone never takes the hero below this share of full health */
    strikeSpare: 0.15,
    /** in a fight the storm stands back: no bolt is aimed at the hero, and none falls nearer than this, m */
    strikeFight: 12,
    strikeR: 3,
    strikeDamage: 0.2,
  },
  flood: {
    /** seconds after the chest is looted before the sea starts pouring back (the pour itself is ~14.7 s, env) */
    delay: 1.5,
    /** within this of the wreck centre (and below y = 3) counts as inside */
    insideR: 14,
    sweepTime: 3,
  },
  finale: { endingBeat: 4 },
} as const;
const GT = SETPIECE_TUNING.gull;
const MT = SETPIECE_TUNING.maelstrom;
const ST_ = SETPIECE_TUNING.storm;
const FT = SETPIECE_TUNING.flood;

// =============================================================================================
// the Grinning Gull: dimensions (mirrors render/models/ship.ts for len 24, beam 7)
// =============================================================================================

/** Render the Gull with exactly these options: ship(site, M, GULL_SHIP_OPTS). len/beam drive the collision boxes. */
export const GULL_SHIP_OPTS: ShipOpts = {
  len: 24, beam: 7,
  // dark, but never so dark that the shaded side goes to a black hole on screen
  hull: 0x55393c, strake: 0x6e4a36, trim: 0xe2a83a,
  sail: 0x56506e, emblem: 0xf4efe0,
  cannons: true, seed: 19,
};

const SL = 24, SB = 7, SH2 = SL / 2, SHB = SB / 2;
const DECK_Y = 2.1, QUARTER_Y = 3.7, FORE_Y = 3.1;
const ZQ = -SH2 * 0.36, ZF = SH2 * 0.5;

/** hull stations [z, half-beam, gunwale y] exactly as ship.ts builds them */
const STATIONS: [number, number, number][] = (() => {
  const N = 10, out: [number, number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, z = -SH2 + t * SL;
    const wide = Math.pow(Math.sin(Math.min(1, t * 1.25 + 0.2) * Math.PI * 0.5), 0.8) * (t > 0.72 ? Math.pow(Math.max(0, (1 - t) / 0.28), 0.62) : 1);
    const gun = t < 0.32 ? QUARTER_Y + 0.9 : t > 0.76 ? FORE_Y + 0.9 + (t - 0.76) * 3.2 : DECK_Y + 0.95;
    out.push([z + (t === 1 ? 0.9 : 0), Math.max(0.05, SHB * wide * (t < 0.1 ? 0.78 + t * 2.2 : 1)), gun]);
  }
  return out;
})();

/** usable deck width at ship z (ship.ts deckW) */
export function gullDeckW(z: number): number {
  const N = 10, t = (z + SH2) / SL;
  const i = Math.min(N - 1, Math.max(0, Math.floor(t * N))), f = t * N - i;
  return (STATIONS[i][1] + (STATIONS[i + 1][1] - STATIONS[i][1]) * f) * 2 - 0.3;
}

/** The Gull's rail: how far inside it a foe's middle is kept, and how long (s) a knocked hero is held in by it. */
const RAIL = { foe: 0.55, hero: 0.5, stern: -SH2 + 0.9, bow: SH2 - 3, knock: 1.2, dodge: 0.8, hop: 0.1, back: 1.5 } as const;
/** the deck's height at ship z (stairs left out) */
export const gullDeckTop = (z: number): number => (z < ZQ ? QUARTER_Y : z > ZF ? FORE_Y : DECK_Y);

/** outer hull half-beam at ship z (0 beyond the bow / stern) */
export function gullHalfBeam(z: number): number {
  if (z < STATIONS[0][0] || z > STATIONS[10][0]) return 0;
  for (let i = 0; i < 10; i++) {
    const a = STATIONS[i], b = STATIONS[i + 1];
    if (z <= b[0]) return a[1] + (b[1] - a[1]) * ((z - a[0]) / (b[0] - a[0]));
  }
  return 0;
}

const CANNON_Z = [-1.8, 1.6, 4.4] as const;
const MASTS: { z: number; h: number; base: number }[] = [
  { z: -0.6, h: 17, base: DECK_Y }, { z: SH2 * 0.42, h: 13.5, base: DECK_Y }, { z: -SH2 * 0.62, h: 10.5, base: QUARTER_Y },
];

export interface GullCannon { id: string; side: 1 | -1; gun: number; pos: V3; muzzle: V3 }

/** Key points of the Gull in ship space (x port, y up, z bow; origin at the waterline amidships). */
export const GULL = {
  len: SL, beam: SB, deckY: DECK_Y, quarterY: QUARTER_Y, foreY: FORE_Y,
  /** quarterdeck runs from the stern to zQ; the forecastle from zF to the bow */
  zQ: ZQ, zF: ZF,
  bowZ: STATIONS[10][0], sternZ: STATIONS[0][0],
  helm: [0, QUARTER_Y, ZQ - 2.4] as V3,
  mastTop: [0, DECK_Y + 17, -0.6] as V3,
  nest: [0, DECK_Y + 17 * 0.72, -0.6] as V3,
  /** where a harpoon grabs the main mast (the pop at the end of the pull lands you on the main deck) */
  mastGrab: [0, DECK_Y + 3.2, -0.6] as V3,
  masts: MASTS,
  /** side 1 = port (+x), -1 = starboard; gun 0..2 aft to fore. pos = carriage, muzzle = ship.ts 'cannon' anchor */
  cannons: CANNON_Z.flatMap((z, gun) => ([1, -1] as const).map((side): GullCannon => {
    const x = side * (gullDeckW(z) / 2 - 0.55);
    return { id: `cannon${side > 0 ? 'L' : 'R'}${z}`, side, gun, pos: [x, DECK_Y + 0.2, z], muzzle: [x + side * 1.2, DECK_Y + 0.55, z] };
  })),
  /** boarding nets hang over both sides amidships, z -0.8..1.6 */
  nets: { z0: -0.8, z1: 1.6 },
  /** where boarding puts you (x is mirrored to the side you came from) */
  boardSpot: [gullDeckW(0.4) / 2 - 1.0, DECK_Y + 0.15, 0.4] as V3,
  captain: [0, QUARTER_Y, -9.2] as V3,
  crew: [
    { id: 'gullCorsair' as EnemyId, at: [1.7, DECK_Y, -2.6] as V3 },
    { id: 'gullCorsair' as EnemyId, at: [-1.6, DECK_Y, 1.2] as V3 },
    { id: 'gullCorsair' as EnemyId, at: [1.5, DECK_Y, 3.6] as V3 },
    { id: 'gullCorsair' as EnemyId, at: [-1.4, QUARTER_Y, -5.6] as V3 },
    { id: 'powderMonkey' as EnemyId, at: [0.6, FORE_Y, 8.2] as V3 },
  ],
} as const;

/** the three deck plates [z0, z1, top y, fill down to y (null: none)]: quarterdeck, main deck, fo'c'sle */
const DECKS: [number, number, number, number | null][] = [[-SH2 + 0.3, ZQ, QUARTER_Y, 0.3], [ZQ, ZF, DECK_Y, null], [ZF, SH2 - 1.2, FORE_Y, 0.3]];

/**
 * The Gull's deck plates as convex hulls in ship space (0.22 thick, following the deck width), one per deck.
 * Seamless on purpose: plates built from several boxes leave internal edges at the seams that pin a walking
 * character controller on the rolling deck.
 */
export function gullDeckHulls(): Float32Array[] {
  return DECKS.map(([z0, z1, y]) => {
    const pts: number[] = [];
    const n = Math.max(2, Math.ceil((z1 - z0) / 0.6));
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n, hw = gullDeckW(z) / 2;
      for (const x of [-hw, hw]) pts.push(x, y, z, x, y - 0.22, z);
    }
    return new Float32Array(pts);
  });
}

/** the four stair flights [x, width, top y, foot z, top z] (ship.ts draws them with kit.stairs) */
const STAIRS: [number, number, number, number, number][] = [1, -1].flatMap((sx) => [
  [sx * (gullDeckW(ZQ) / 2 - 0.8), 1.2, QUARTER_Y, ZQ + 2.0, ZQ] as [number, number, number, number, number],
  [sx * (gullDeckW(ZF) / 2 - 0.75), 1.1, FORE_Y, ZF - 1.4, ZF] as [number, number, number, number, number],
]);

/**
 * The Gull's stairs as solid wedges in ship space: a ramp from the foot on the main deck up to the raised
 * deck's edge, the plane through the back corners of the drawn treads (like kit.stairs' hidden solid).
 * Not blocky steps: the autostep (0.45 up, 0.2 forward) lifts the 0.4 m capsule only until its round bottom
 * meets the next step's nosing, and the controller stalls on those edges.
 */
export function gullStairHulls(): Float32Array[] {
  return STAIRS.map(([x, w, y, z0, z1]) => {
    const pts: number[] = [];
    for (const px of [x - w / 2, x + w / 2]) pts.push(px, DECK_Y, z0, px, DECK_Y, z1, px, y, z1);
    return new Float32Array(pts);
  });
}

/** Collision boxes of the Gull in ship space: fill under the raised decks, bulwarks, transom, cabin faces, masts, nest. The deck plates are gullDeckHulls(), the stairs gullStairHulls(). */
export function gullBoxes(): PlatformBox[] {
  const out: PlatformBox[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, yaw = 0) => { out.push({ hx: w / 2, hy: h / 2, hz: d / 2, x, y, z, yaw }); };
  // solid fill under the raised decks (the cabin and the fo'c'sle are not walkable)
  for (const [z0, z1, y, fillFrom] of DECKS) {
    if (fillFrom === null) continue;
    const n = Math.max(1, Math.round((z1 - z0) / 2.4));
    for (let i = 0; i < n; i++) {
      const a = z0 + ((z1 - z0) * i) / n, c = z0 + ((z1 - z0) * (i + 1)) / n, w = Math.min(gullDeckW(a), gullDeckW(c));
      box(w, y - 0.22 - fillFrom, c - a + 0.02, 0, (y - 0.22 + fillFrom) / 2, (a + c) / 2);
    }
  }
  // bulwarks: waterline - 2.2 up to the gunwale, along every hull segment
  for (let i = 0; i < 10; i++) {
    const [z0, b0, g0] = STATIONS[i], [z1, b1, g1] = STATIONS[i + 1];
    const gy = Math.max(g0, g1);
    for (const sx of [1, -1]) {
      const mx = (sx * (b0 + b1)) / 2, mz = (z0 + z1) / 2, yaw = Math.atan2(sx * (b1 - b0), z1 - z0), len = Math.hypot(b1 - b0, z1 - z0);
      box(0.3, gy + 2.2, len + 0.2, mx, (gy - 2.2) / 2, mz, yaw);
    }
  }
  // transom, cabin face under the quarterdeck, fo'c'sle face
  box(STATIONS[0][1] * 2, QUARTER_Y + 3, 0.3, 0, (QUARTER_Y - 1) / 2, STATIONS[0][0]);
  box(gullDeckW(ZQ), QUARTER_Y - DECK_Y, 0.3, 0, DECK_Y + (QUARTER_Y - DECK_Y) / 2, ZQ - 0.15);
  box(gullDeckW(ZF), FORE_Y - DECK_Y, 0.3, 0, DECK_Y + (FORE_Y - DECK_Y) / 2, ZF + 0.15);
  // (the stairs are ramps: gullStairHulls)
  // masts (full height: the harpoon can grab them anywhere) and the crow's nest
  for (const m of MASTS) box(0.56, m.h, 0.56, 0, m.base + m.h / 2, m.z);
  box(1.5, 0.15, 1.5, 0, GULL.nest[1] - 0.075, MASTS[0].z);
  return out;
}

// =============================================================================================
// the Gull's route
// =============================================================================================

/**
 * Closed Catmull-Rom loop (428 m, ~89 s a lap, slowing for the corners) through the deep water around the Crown Stones: north-west
 * out to (-42,-100), east across the north to (37,-78), south down the east side to (80,5), back west
 * and in through the ring between the 40 and 80 degree stones, out again through the north gap.
 * Checked (tests/setpieces.test.ts): >= 25 m from terrain that is dry at LOW tide, >= 18 m of water under
 * the hull (+-6 m) at low tide, >= 12 m from every Crown Stone, >= 45 m outside the Maelstrom's dish.
 */
export const GULL_ROUTE: readonly (readonly [number, number])[] = [
  [0, -56], [-20, -78], [-42, -100], [-30, -124], [-7, -109], [13, -88], [37, -78], [48, -52],
  [59, -27], [80, 5], [76, 32], [54, 30], [30, 16], [10, -6], [1, -32],
];
/** route waypoint where the Gull waits out the finale (outside the Throne column) */
const PARK_WP = 9;

interface Route { x: Float64Array; z: Float64Array; yaw: Float64Array; s: Float64Array; len: number; parkS: number }
function buildRoute(w: readonly (readonly [number, number])[]): Route {
  const n = w.length, SUB = 40;
  const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  const N = n * SUB;
  // tangent (derivative of the Catmull-Rom segment)
  const dcr = (p0: number, p1: number, p2: number, p3: number, t: number) => 0.5 * ((-p0 + p2) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t * t);
  const x = new Float64Array(N + 1), z = new Float64Array(N + 1), yaw = new Float64Array(N + 1), s = new Float64Array(N + 1);
  for (let i = 0; i < n; i++) for (let k = 0; k < SUB; k++) {
    const a = w[(i - 1 + n) % n], b = w[i], c = w[(i + 1) % n], d = w[(i + 2) % n], t = k / SUB;
    x[i * SUB + k] = cr(a[0], b[0], c[0], d[0], t); z[i * SUB + k] = cr(a[1], b[1], c[1], d[1], t);
    yaw[i * SUB + k] = Math.atan2(dcr(a[0], b[0], c[0], d[0], t), dcr(a[1], b[1], c[1], d[1], t));
  }
  x[N] = x[0]; z[N] = z[0]; yaw[N] = yaw[0];
  for (let i = 1; i <= N; i++) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
  return { x, z, yaw, s, len: s[N], parkS: s[PARK_WP * SUB] };
}
const ROUTE = buildRoute(GULL_ROUTE);
/** length of one lap (m) */
export const GULL_ROUTE_LENGTH = ROUTE.len;

/** Point and heading on the route at arc length s. */
export function gullRouteAt(s: number, out: { x: number; z: number; yaw: number }): { x: number; z: number; yaw: number } {
  const R = ROUTE, L = R.len;
  s = ((s % L) + L) % L;
  let lo = 0, hi = R.s.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.s[m] <= s) lo = m; else hi = m; }
  const f = (s - R.s[lo]) / Math.max(1e-6, R.s[hi] - R.s[lo]);
  out.x = R.x[lo] + (R.x[hi] - R.x[lo]) * f;
  out.z = R.z[lo] + (R.z[hi] - R.z[lo]) * f;
  // heading interpolated between the analytic tangents (a stepped heading would jerk riders sideways)
  out.yaw = wrapPi(R.yaw[lo] + wrapPi(R.yaw[hi] - R.yaw[lo]) * f);
  return out;
}

/**
 * How fast she may sail at each metre of the route: full speed, but never swinging her deck round faster than
 * GT.turn, and slowing for a corner in good time (GT.brake). At full speed three corners spun her at 1.3 rad/s,
 * and the quarterdeck went sideways at 10 m/s under whoever fought there.
 */
const ROUTE_SPEED: Float64Array = (() => {
  const n = Math.ceil(ROUTE.len), v = new Float64Array(n), a = { x: 0, z: 0, yaw: 0 }, b = { x: 0, z: 0, yaw: 0 };
  for (let i = 0; i < n; i++) {
    gullRouteAt(i - 0.5, a); gullRouteAt(i + 0.5, b);
    v[i] = Math.min(GT.speed, GT.turn / Math.max(1e-6, Math.abs(wrapPi(b.yaw - a.yaw))));
  }
  // twice round, so the end of the lap knows about its start; then the same the other way for picking up speed
  for (let k = 2 * n - 1; k >= 0; k--) v[k % n] = Math.min(v[k % n], Math.sqrt(v[(k + 1) % n] ** 2 + 2 * GT.brake));
  for (let k = 1; k < 2 * n; k++) v[k % n] = Math.min(v[k % n], Math.sqrt(v[(k - 1) % n] ** 2 + 2 * GT.brake));
  return v;
})();
/** m/s on the route at arc length s */
export function gullSpeedAt(s: number): number {
  const n = ROUTE_SPEED.length, i = ((Math.floor(s) % n) + n) % n, f = s - Math.floor(s);
  return ROUTE_SPEED[i] + (ROUTE_SPEED[(i + 1) % n] - ROUTE_SPEED[i]) * f;
}

// =============================================================================================
// the Maelstrom and Maelstrom Keep
// =============================================================================================

/** angle convention for the Maelstrom: theta = atan2(x - M.x, z - M.z); the water spins with theta increasing */
const thetaAt = (x: number, z: number) => Math.atan2(x - MAELSTROM.x, z - MAELSTROM.z);
/** the quay outside the Keep's main gate (render/sitesDeep.ts keep(): anchors.quay, gate between wall corners 7 and 8) */
const DOCK_THETA = Math.PI * 1.25;
/**
 * Where the descent sets the Sandpiper down: the stone quay outside the Keep's main gate, on the mesa
 * (flat at y = -120 out to r ~ 26; the curtain wall stands at r 20.5). The boat lies along the wall with
 * its bow pointing with the spin.
 */
export const KEEP_DOCK = {
  x: MAELSTROM.x + Math.sin(DOCK_THETA) * MT.dockR, y: MAELSTROM.floorY, z: MAELSTROM.z + Math.cos(DOCK_THETA) * MT.dockR,
  yaw: Math.atan2(Math.cos(DOCK_THETA), -Math.sin(DOCK_THETA)),
} as const;
/** where the player steps out (between the quay and the gate, facing the gate) */
export const KEEP_LANDING = {
  x: MAELSTROM.x + Math.sin(DOCK_THETA) * (MT.dockR - 2.5), y: MAELSTROM.floorY, z: MAELSTROM.z + Math.cos(DOCK_THETA) * (MT.dockR - 2.5),
  yaw: DOCK_THETA - Math.PI,
} as const;
/**
 * The way out: a strong bubble riser in the Keep's courtyard (west side, clear of the braziers and the
 * great keep), from the floor up through the hole to above the sea (y1). The traversal agent builds the
 * riser itself; SetPieces flings anyone rising out of the top of the hole outward (`fling`, radially from
 * the Maelstrom's axis, ~38 m) into the funnel water, and brings the Sandpiper to BOAT_RESCUE.
 */
export const KEEP_RISER = {
  x: MAELSTROM.x - 11, z: MAELSTROM.z, r: 2.5, y0: MAELSTROM.floorY, y1: 4, speed: 22,
  fling: { dx: -1, dz: 0, speed: 18, up: 9 },
} as const;
/** where the Sandpiper waits after the riser fling (funnel water west of the hole) */
export const BOAT_RESCUE = { x: MAELSTROM.x - 52, z: MAELSTROM.z, yaw: -Math.PI / 2 };

// spiral speed profile: w(u) rises, tapers to 0 at the dock
const DESCENT_N = 256;
const DESCENT_G = new Float64Array(DESCENT_N + 1);
const descentW = (u: number) => (0.45 + 1.1 * Math.pow(u, 1.4)) * (1 - smoothstep(MT.uLanding, 1, u));
const DESCENT_W = (() => {
  let acc = 0;
  for (let i = 1; i <= DESCENT_N; i++) { const u0 = (i - 1) / DESCENT_N, u1 = i / DESCENT_N; acc += 0.5 * (descentW(u0) + descentW(u1)) / DESCENT_N; DESCENT_G[i] = acc; }
  for (let i = 1; i <= DESCENT_N; i++) DESCENT_G[i] /= acc;
  return acc;
})();
const descentG = (u: number) => { const f = clamp(u, 0, 1) * DESCENT_N, i = Math.min(DESCENT_N - 1, Math.floor(f)); return DESCENT_G[i] + (DESCENT_G[i + 1] - DESCENT_G[i]) * (f - i); };

// =============================================================================================
// the Marigold flood
// =============================================================================================

export const WRECK = onIsle('wreck', { x: -172, z: 52, yaw: 0.9 });

/** standing low-intensity weather cells (used when no front or happening is running) */
export const LOCAL_STORMWATCH = onIsle('stormwatch', { x: -212, z: -212, r: 75, i: 0.35 });
export const LOCAL_MAELSTROM = { x: MAELSTROM.x, z: MAELSTROM.z, r: 95, i: 0.3 } as const;
/** the Stepping Sands beach the flood sweeps you onto (72 m from the wreck: counts as escaped) */
export const FLOOD_SWEEP_TO = onIsle('sands', { x: -108, z: 86 });

// =============================================================================================
// public state types
// =============================================================================================

export interface CannonShot {
  side: 1 | -1; gun: number;
  phase: 'warn' | 'fly';
  /** seconds into the current phase */
  t: number;
  warn: number; flight: number;
  /** muzzle at fire time (updated with the ship during the warning) */
  readonly from: Vector3;
  /** where it lands (the telegraph ring goes here) */
  readonly to: Vector3;
  /** current ball position while flying */
  readonly pos: Vector3;
}
export interface CannonFlash { side: 1 | -1; gun: number; age: number }
export interface Spout { x: number; z: number; r: number; h: number; vx: number; vz: number; cool: number }
export interface Strike { x: number; y: number; z: number; t: number; warn: number }

export type MaelstromPhase = 'idle' | 'captured' | 'spiral' | 'landing';
export type MaelstromEvent = 'repelled' | 'captured' | 'spiral' | 'landing' | 'landed' | 'fling';

export interface SetPiecesDeps extends SystemsDeps { systems: Systems; rand?: () => number }

const QUARTER_TURN = Math.PI / 2;
const _e = new Euler(0, 0, 0, 'YXZ');
const _v = new Vector3(), _v2 = new Vector3(), _v3 = new Vector3();
const _q = new Quaternion();
const _rt = { x: 0, z: 0, yaw: 0 };

// =============================================================================================
// SetPieces
// =============================================================================================

export class SetPieces {
  /** The Grinning Gull. pos/yaw/pitch/roll/quat = the pose the deck colliders hold now (pitch > 0 bow up, roll > 0 starboard down, quat = Euler YXZ(-pitch, yaw, roll)). */
  readonly gull = {
    pos: new Vector3(), yaw: 0, pitch: 0, roll: 0, quat: new Quaternion(),
    /** m/s along the route (0 while parked) */
    speed: 0 as number,
    /** fires broadsides at the player's boat */
    hostile: false,
    /** Captain Scuttle beaten: no crew, no broadsides, still sails and can be visited */
    friendly: false,
    /** the player is standing on the Gull */
    aboard: false,
    /** waiting out the finale at a safe spot */
    parked: false,
    /** arc length along GULL_ROUTE */
    s: 0,
    /** world points updated every step: harpoon grab point on the main mast, crow's nest, helm */
    mast: new Vector3(), nest: new Vector3(), helm: new Vector3(),
    /** muzzle flashes younger than 0.5 s */
    cannonFlash: [] as CannonFlash[],
    /** cannon shots being telegraphed or in flight */
    shots: [] as CannonShot[],
    /** live crew enemy ids, and the captain's id once spawned */
    crew: [] as number[],
    captainId: null as number | null,
  };
  /** The physics platform of the Gull's deck. */
  readonly platform: Platform;

  /** The Maelstrom descent, for the camera and effects. angle = atan2(x - M.x, z - M.z), increasing with the spin. */
  readonly maelstrom = {
    phase: 'idle' as MaelstromPhase,
    /** seconds since capture */
    t: 0,
    /** 0..1 through the ride */
    u: 0,
    angle: 0, radius: 0, y: 0,
    /** boat speed along the wall (m/s) and bank (rad, + = toward the axis) */
    speed: 0, bank: 0,
    /** total ride length (s) for this descent */
    duration: 0,
    /** the Sandpiper is parked at the Keep's dock */
    docked: false,
    /** +1: the water (and the boat) go round with the angle increasing */
    spin: 1 as const,
  };

  /** Weather. intensity/x/z/r = the storm cell driving env.storm; local = how stormy it is at the player. */
  readonly storm = {
    active: false,
    source: 'none' as 'none' | 'front' | 'happening' | 'local',
    intensity: 0, x: 0, z: 0, r: 0,
    /** drift of the cell (m/s) */
    vx: 0, vz: 0,
    local: 0,
    spouts: [] as Spout[],
    /** lightning marks being telegraphed (t counts up to warn, then it strikes) */
    strikes: [] as Strike[],
    /** seconds until the next ambient storm front */
    nextFront: 0,
  };

  /** The Marigold flood (mq04): level = sea height, fill 0..1 = how far the sea is back in. */
  readonly flood = {
    active: false, t: 0, level: 0, fill: 0,
    /** the player is being swept out through the hull breach */
    sweep: null as null | { t: number; dur: number; from: Vector3; via: Vector3; to: Vector3 },
  };

  /** The finale (mq13). phase 0 The Sea Opens, 1 The Flood, 2 Stranded; columnR mirrors sea.throneR. */
  readonly finale = {
    active: false,
    phase: 0,
    /** seconds in the current phase (or since victory) */
    t: 0,
    columnR: 0,
    mode: 'none' as 'none' | 'hole' | 'flood',
    victory: false,
    /** seconds until the ending beat is over (0 when not counting) */
    endingIn: 0,
    bossId: null as number | null,
  };

  /** Interaction offered by a set piece (board the Gull). Show it instead of systems.prompt when set; route the button to interact(). */
  prompt: Prompt | null = null;

  // ---- callbacks for one-shot effects
  readonly onCannonWarn: ((shot: CannonShot) => void)[] = [];
  readonly onCannonFire: ((shot: CannonShot) => void)[] = [];
  readonly onSplash: ((e: { pos: Vector3; hit: boolean; kind: 'cannon' | 'spout' }) => void)[] = [];
  readonly onStrikeWarn: ((pos: Vector3, secs: number) => void)[] = [];
  readonly onStrike: ((pos: Vector3, hit: boolean) => void)[] = [];
  readonly onSpoutLaunch: ((e: { pos: Vector3; boat: boolean }) => void)[] = [];
  readonly onMaelstrom: ((e: MaelstromEvent) => void)[] = [];
  readonly onFloodSweep: ((e: 'start' | 'end') => void)[] = [];
  readonly onEnding: (() => void)[] = [];

  private readonly world: GameWorld;
  private readonly physics: Physics;
  private readonly bus: Bus;
  private readonly player: PlayerController;
  private readonly progress: ProgressApi;
  private readonly combat: CombatApi;
  private readonly quests: QuestApi;
  private readonly systems: Systems;
  private readonly rand: () => number;
  private readonly offs: (() => void)[] = [];

  // gull internals
  private readonly pend = { pos: new Vector3(), yaw: 0, pitch: 0, roll: 0, quat: new Quaternion() };
  private sInit = false;
  private bobY = 0; private bobV = 0; private bobInit = false;
  private prevYaw = 0;
  private boarded = false;
  private offDeckT = 0;
  private captainBeaten = false;
  private crewSeq = 0;
  private volleyT = 2;
  private readonly shotPool: CannonShot[] = [];
  private readonly flashPool: CannonFlash[] = [];
  private readonly promptObj: Prompt = { kind: 'board', id: 'gull', verb: 'Board', label: 'The Grinning Gull', pos: { x: 0, y: 0, z: 0 } };
  private boardSide: 1 | -1 = 1;

  // maelstrom internals
  private dTheta0 = 0; private dDelta = 0; private dR0 = 0; private dY0 = 0; private dYTop = 0;
  private repelToastT = 0;
  private exitCool = 0;
  /** the hero came up from under the whirl (the Keep's riser, drifted into the wall of water): it lets go of them until they are clear of it once */
  private risen = false;
  private flungT = 0;
  private readonly curVel = new Vector3();

  // storm internals
  private front: null | { x: number; z: number; vx: number; vz: number; t: number; dur: number; peak: number } = null;
  private ownsEnv = false;
  private strikeT = 3;
  private readonly spoutPool: Spout[] = [];
  private readonly strikePool: Strike[] = [];
  private readonly spoutVel = new Vector3();

  // shove (cannon / lightning) on the boat
  private readonly shoveVel = new Vector3();

  // flood internals
  private floodPoured = false;

  // finale internals
  private endingSeen = false;
  private emitting = false;

  constructor(deps: SetPiecesDeps) {
    this.world = deps.world;
    this.physics = deps.physics;
    this.bus = deps.bus;
    this.player = deps.player;
    this.progress = deps.progress;
    this.combat = deps.combat;
    this.quests = deps.quests;
    this.systems = deps.systems;
    this.rand = deps.rand ?? mulberry32(0x5e7915);
    this.platform = this.physics.addPlatform({ boxes: gullBoxes(), hulls: [...gullDeckHulls(), ...gullStairHulls()] });
    this.computeGullPose(0, 0);
    this.platform.setPose(this.pend.pos, this.pend.quat);
    this.applyPending();
    const f = ST_.frontFirst;
    this.storm.nextFront = f[0] + this.rand() * (f[1] - f[0]);
    const bus = this.bus;
    this.offs.push(
      bus.on('enemy:death', (e) => {
        if (e.defId === 'captainScuttle') this.captainBeaten = true;
      }),
      bus.on('player:damaged', () => { if (this.gull.aboard) this.knockT = RAIL.knock; }),
      bus.on('interact', (e) => { if (e.id === 'chest_marigold') this.startFlood(); }),
      bus.on('boss:start', (e) => { if (e.defId === 'oldHunger') this.finaleStart(e.id); }),
      bus.on('boss:phase', (e) => { if (e.defId === 'oldHunger' && this.finale.active) { this.finale.phase = e.phase; this.finale.t = 0; } }),
      bus.on('boss:end', (e) => { if (e.defId === 'oldHunger') this.finaleEnd(e.won); }),
      bus.on('trigger', (e) => { if (e.id === 'ending' && !this.emitting) this.endingSeen = true; }),
    );
  }

  dispose(): void {
    for (const f of this.offs) f();
    this.offs.length = 0;
    this.physics.removePlatform(this.platform);
  }

  // ===========================================================================================
  // stepping
  // ===========================================================================================

  /** After physics.update and systems.preStep, before player.step. */
  preStep(dt: number): void {
    if (!(dt > 0)) return;
    // 1. the pose physics just applied becomes current; carry the crew with it (PlayerController carries the
    // player itself, as a direct translation with the deck)
    this.applyPending();
    this.carryCrew();
    this.holdHero(dt);
    // 2. the Maelstrom (may drive the boat directly)
    this.stepMaelstrom(dt);
    // 3. waterspouts pull the boat and the player
    this.stepSpoutForces(dt);
    // 4. currents + spout pull + shoves -> boat.externalVel
    const b = this.systems.boat;
    if (b) {
      if (this.maelstrom.phase === 'idle' && !this.maelstrom.docked) b.externalVel.copy(this.curVel).add(this.spoutVel).add(this.shoveVel);
      else b.externalVel.set(0, 0, 0);
    }
    // 5. keep the Sandpiper and swimmers out of the Gull's hull
    this.fender();
    // 6. the flood sweep carries the player
    this.stepSweep(dt);
  }

  /** After systems.step. */
  step(dt: number): void {
    if (!(dt > 0)) return;
    this.stepGullLogic(dt);
    this.keepCrew();
    this.stepStorm(dt);
    this.stepFlood(dt);
    this.stepFinale(dt);
    this.stepMaelstromLate(dt);
    // shoves decay
    const k = Math.exp(-2.2 * dt);
    this.shoveVel.multiplyScalar(k);
    if (this.shoveVel.lengthSq() < 1e-4) this.shoveVel.set(0, 0, 0);
    // queue the Gull's next pose last: Platform.carry() measures from platform.pos, so a pose set between
    // physics.update and player.step would carry riders twice
    this.advanceGull(dt);
  }

  /**
   * Do what the prompt offers. Returns true if the button was used up (also while the Maelstrom has the
   * boat or the flood is sweeping the player: the button does nothing then, and systems must not see it).
   */
  interact(): boolean {
    // no getting out halfway down the whirlpool, or mid-sweep
    if (this.maelstrom.phase !== 'idle' || this.flood.sweep) return true;
    const pr = this.prompt;
    if (!pr) return false;
    if (pr.id === 'gull') return this.boardGull(this.boardSide);
    return false;
  }

  // ===========================================================================================
  // the Grinning Gull
  // ===========================================================================================

  /** ship space -> world, with the current (collider) pose */
  gullToWorld(local: V3 | Vector3, out: Vector3): Vector3 {
    const G = this.gull;
    if (local instanceof Vector3) out.copy(local); else out.set(local[0], local[1], local[2]);
    return out.applyQuaternion(G.quat).add(G.pos);
  }

  /** world -> ship space, with the current (collider) pose */
  gullToLocal(world: { x: number; y: number; z: number }, out: Vector3): Vector3 {
    const G = this.gull;
    _q.copy(G.quat).invert();
    return out.set(world.x - G.pos.x, world.y - G.pos.y, world.z - G.pos.z).applyQuaternion(_q);
  }

  /** Is a world point on (or right beside) the Gull's hull, decks or rigging? For redirecting harpoon hits. */
  onGull(p: { x: number; y: number; z: number }): boolean {
    const l = this.gullToLocal(p, _v3);
    if (l.z < GULL.sternZ - 1 || l.z > GULL.bowZ + 5 || l.y < -2.5 || l.y > GULL.mastTop[1] + 1.5) return false;
    return Math.abs(l.x) < Math.max(gullHalfBeam(clamp(l.z, GULL.sternZ, GULL.bowZ)), 0.6) + 1.2;
  }

  /**
   * Where to aim a harpoon pull at the main mast so the player meets it: the grab point predicted at the
   * arrival time for a pull of `speed` m/s from `from` (player.grappleTo ramps up from 40% speed).
   */
  gullGrapplePoint(from: { x: number; y: number; z: number }, speed: number, out: Vector3): Vector3 {
    this.gullToWorld(GULL.mastGrab, out);
    const G = this.gull;
    let t = 0;
    for (let i = 0; i < 3; i++) {
      const d = Math.hypot(out.x - from.x, out.y - from.y, out.z - from.z);
      t = d / Math.max(1, speed) + 0.18;
      this.gullToWorld(GULL.mastGrab, out);
      out.x += Math.sin(G.yaw) * G.speed * t; out.z += Math.cos(G.yaw) * G.speed * t;
    }
    return out;
  }

  /** Where the HUD should point for mq09 (the Gull itself), or null when the quest does not need her. */
  questMarker(): { x: number; y: number; z: number; label: string } | null {
    const q = this.questState('mq09_gull');
    if (!q || q.state !== 'active' || this.gull.friendly) return null;
    const p = this.gull.pos;
    return { x: p.x, y: p.y + GULL.deckY, z: p.z, label: 'The Grinning Gull' };
  }

  private applyPending(): void {
    const G = this.gull, P = this.pend;
    G.pos.copy(P.pos); G.yaw = P.yaw; G.pitch = P.pitch; G.roll = P.roll; G.quat.copy(P.quat);
    this.gullToWorld(GULL.mastGrab, G.mast);
    this.gullToWorld(GULL.nest, G.nest);
    this.gullToWorld(GULL.helm, G.helm);
  }

  /** Pose at arc length s: route point, heading, sea-following heave/pitch/roll (smoothed over dt). */
  private computeGullPose(s: number, dt: number): void {
    const P = this.pend, S = this.world.sea;
    gullRouteAt(s, _rt);
    const yaw = _rt.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), lx = Math.cos(yaw), lz = -Math.sin(yaw);
    const surf = (f: number, l: number) => {
      const x = _rt.x + fx * f + lx * l, z = _rt.z + fz * f + lz * l;
      const h = S.surfaceAt(x, z);
      return Number.isFinite(h) ? h : S.level;
    };
    const hb = surf(9, 0), hs = surf(-9, 0), hp = surf(0, 3), hr = surf(0, -3), hc = surf(0, 0);
    const ty = (hb + hs + hp + hr + 2 * hc) / 6;
    const pitchT = Math.atan2(hb - hs, 18) * 0.8;
    const yawRate = dt > 0 ? wrapPi(yaw - this.prevYaw) / dt : 0;
    this.prevYaw = yaw;
    // heel away from the turn (yaw rising = turning left -> starboard down)
    const heel = clamp(yawRate * this.gull.speed * 0.08, -0.1, 0.1);
    const rollT = Math.atan2(hp - hr, 6) * 0.8 + heel;
    if (!this.bobInit || dt <= 0) {
      this.bobY = ty; this.bobV = 0; this.bobInit = true;
      P.pitch = pitchT; P.roll = rollT;
    } else {
      this.bobV += (14 * (ty - this.bobY) - 5 * this.bobV) * dt;
      this.bobY += this.bobV * dt;
      const k = Math.min(1, 2.5 * dt);
      P.pitch += (pitchT - P.pitch) * k;
      P.roll += (rollT - P.roll) * k;
    }
    P.pos.set(_rt.x, this.bobY, _rt.z);
    P.yaw = yaw;
    _e.set(-P.pitch, yaw, P.roll, 'YXZ');
    P.quat.setFromEuler(_e);
  }

  private wayOn = 1; private fell = false;
  /** the captain is the story's step in hand, and not yet a friend */
  private captainOn(): boolean { const q = this.questState('mq09_gull'); return q?.state === 'active' && q.step === 1 && !this.gull.friendly; }
  /**
   * The hero has gone over the side in the captain's fight: Scuttle heaves to and waits (he is enjoying it), and the net
   * is there to climb. She sailed on at six metres a second, and the fight with her (second review #7).
   */
  private heaveTo(): boolean {
    const P = this.player, G = this.gull;
    if (!P.alive || !this.captainOn()) return (this.fell = false);
    if (G.aboard) this.fell = true;
    else if (Math.hypot(P.pos.x - G.pos.x, P.pos.z - G.pos.z) > GT.waitR) this.fell = false;
    return this.fell && !G.aboard;
  }

  private advanceGull(dt: number): void {
    const G = this.gull;
    if (!this.sInit) { this.sInit = true; G.s = (this.world.env.time * GT.speed) % ROUTE.len; this.bobInit = false; this.prevYaw = gullRouteAt(G.s, _rt).yaw; }
    // the finale opens a hole at the Throne: wait it out away from the column
    const finale = this.finale.active || this.world.sea.throneMode !== 'none';
    if (finale && !G.parked) {
      G.parked = true;
      const p = this.pend.pos;
      if (Math.hypot(p.x - THRONE.x, p.z - THRONE.z) < THRONE.rArena + 18) { G.s = ROUTE.parkS; this.bobInit = false; this.prevYaw = gullRouteAt(G.s, _rt).yaw; }
    } else if (!finale && G.parked) G.parked = false;
    this.wayOn = clamp(this.wayOn + (this.heaveTo() ? -dt / 2 : dt / 3), 0, 1);
    G.speed = G.parked ? 0 : Math.min(GT.speed, gullSpeedAt(G.s)) * this.wayOn;
    G.s = (G.s + G.speed * dt) % ROUTE.len;
    this.computeGullPose(G.s, dt);
    this.platform.setPose(this.pend.pos, this.pend.quat);
  }

  /** Move everything tagged 'gull...' with the deck (combat.carry moves homes and boss arenas too). */
  private carryCrew(): void {
    const list = this.combat.enemies, pl = this.platform;
    const carry = (this.combat as { carry?(tag: string, dx: number, dy: number, dz: number): void }).carry;
    let done = '';
    for (let i = 0; i < list.length; i++) {
      const tag = tagOf(list[i]);
      if (!tag || !tag.startsWith('gull') || tag === done) continue;
      // first member of this tag: carry the whole group by its displacement, then fix the others
      const first = list[i];
      pl.carry(first.pos, _v);
      const dx = _v.x, dy = _v.y, dz = _v.z;
      // remember the others' own displacements before moving anyone
      let fix: [EnemyState, number, number, number][] | null = null;
      for (let j = i + 1; j < list.length; j++) {
        if (tagOf(list[j]) !== tag) continue;
        pl.carry(list[j].pos, _v2);
        (fix ??= []).push([list[j], _v2.x - dx, _v2.y - dy, _v2.z - dz]);
      }
      if (carry) carry.call(this.combat, tag, dx, dy, dz);
      else { first.pos.x += dx; first.pos.y += dy; first.pos.z += dz; if (fix) for (const f of fix) { f[0].pos.x += dx; f[0].pos.y += dy; f[0].pos.z += dz; } }
      first.yaw = wrapPi(first.yaw + pl.dYaw);
      if (fix) for (const [e, rx, ry, rz] of fix) { e.pos.x += rx; e.pos.y += ry; e.pos.z += rz; e.yaw = wrapPi(e.yaw + pl.dYaw); }
      done = tag;
    }
    // the spots they marked, their shots, their fires: all of it is on the deck, not on the sea she leaves behind
    if (done) (this.combat as { carryMarks?(prefix: string, move: (p: Vector3) => void): void }).carryMarks?.('gull', this.onDeckToo);
  }
  private readonly onDeckToo = (p: Vector3): void => { this.platform.carry(p, _v2); p.add(_v2); };

  private knockT = 0;
  /**
   * A blow never throws the hero over the side: while a knock lasts, the rail stops them at any height. In the captain's
   * fight nor does a dodge, a leaping blow or a hop over a ring of fire: each cleared the rail from every edge, and two
   * playthroughs went into the sea for it. (A second jump is a leap that was meant, and still goes over.)
   */
  private holdHero(dt: number): void {
    const P = this.player, G = this.gull;
    if (G.aboard && this.captainOn()) {
      if (P.dodging || P.lunging) this.knockT = Math.max(this.knockT, RAIL.dodge);
      else if (P.mode === 'air' && !P.leaping) this.knockT = Math.max(this.knockT, RAIL.hop);
    }
    if (this.knockT <= 0) return;
    this.knockT -= dt;
    // (standing up on the rail counts: that is where a knock in mid-jump sets them down)
    if (!P.alive || (P.mode !== 'air' && P.mode !== 'ground') || !G.aboard) return;
    const l = this.gullToLocal(P.pos, _v), hw = gullDeckW(clamp(l.z, RAIL.stern, RAIL.bow)) / 2 - RAIL.hero;
    _q.copy(G.quat).invert();
    const v = _v2.copy(P.vel).applyQuaternion(_q);
    let hit = false;
    // (and nudged back in, or a stick held outward would creep over it)
    if (Math.abs(l.x) > hw && v.x * l.x > -RAIL.back) { v.x = -RAIL.back * Math.sign(l.x); hit = true; }
    if (l.z < RAIL.stern && v.z < RAIL.back) { v.z = RAIL.back; hit = true; }
    if (l.z > RAIL.bow && v.z > -RAIL.back) { v.z = -RAIL.back; hit = true; }
    // (a dodge or a lunge drives the body itself: it ends at the rail)
    if (hit && P.dodging) P.endDodge();
    if (hit && P.lunging) P.endLunge();
    if (hit) { const y = P.vel.y; v.applyQuaternion(G.quat); P.vel.set(v.x, y, v.z); }
  }

  /** Her crew and her captain stand on the deck, never on the rail or the transom, whatever a dash or a shove did. */
  private keepCrew(): void {
    for (const e of this.combat.enemies) {
      if (!e.alive || !tagOf(e)?.startsWith('gull')) continue;
      const l = this.gullToLocal(e.pos, _v), z = clamp(l.z, RAIL.stern, RAIL.bow), hw = gullDeckW(z) / 2 - RAIL.foe, x = clamp(l.x, -hw, hw);
      if (x === l.x && z === l.z) continue;
      this.gullToWorld(_v.set(x, gullDeckTop(z), z), _v);
      e.pos.set(_v.x, _v.y, _v.z);
    }
  }

  private questState(id: string): { state: string; step: number } | null {
    const f = (this.quests as { questState?(id: string): { state: string; step: number } }).questState;
    return f ? f.call(this.quests, id) : null;
  }

  private stepGullLogic(dt: number): void {
    const G = this.gull, P = this.player;
    const q = this.questState('mq09_gull');
    G.friendly = this.captainBeaten || q?.state === 'done' || this.progress.has('maelstromChart');
    G.hostile = !G.friendly && ((!!q && q.state !== 'locked') || this.progress.sheet.level >= 10);

    const dist = Math.hypot(P.pos.x - G.pos.x, P.pos.z - G.pos.z);
    // ---- aboard / ship:boarded
    const onDeck = P.alive && P.grounded && P.platform === this.platform;
    G.aboard = onDeck || (P.alive && (P.mode === 'air' || P.mode === 'ground') && this.onGull(P.pos) && P.pos.y > G.pos.y + 1);
    if (onDeck) {
      this.offDeckT = 0;
      if (!this.boarded) {
        this.boarded = true;
        this.bus.emit('trigger', { id: 'ship:boarded' });
      }
    } else if (this.boarded && !G.aboard) {
      this.offDeckT += dt;
      if (this.offDeckT >= GT.unboardT) this.boarded = false;
    }

    // ---- crew
    let n = 0;
    for (let i = 0; i < G.crew.length; i++) { const e = this.combat.get(G.crew[i]); if (e && e.alive) G.crew[n++] = G.crew[i]; }
    G.crew.length = n;
    if (G.friendly) {
      if (G.crew.length) { for (const id of G.crew) this.despawnTag(this.tagFor(id)); G.crew.length = 0; }
    } else if (G.hostile && dist < GT.spawnR && G.crew.length === 0 && !this.crewSpawned) {
      this.spawnCrew();
    } else if (dist > GT.despawnR) {
      let calm = true;
      for (const id of G.crew) if (this.combat.get(id)?.aggro) calm = false;
      if (calm) { for (const id of G.crew) this.despawnTag(this.tagFor(id)); G.crew.length = 0; this.crewSpawned = false; }
    }

    // ---- the captain, at the boss step
    let cap = G.captainId !== null ? this.combat.get(G.captainId) : undefined;
    if (cap && !cap.alive) { G.captainId = null; cap = undefined; }
    if (!cap && G.captainId !== null) G.captainId = null;
    const bossStep = !!q && q.state === 'active' && q.step === 1;
    if (!cap && bossStep && !G.friendly && dist < GT.spawnR) {
      this.gullToWorld(GULL.captain, _v);
      const e = this.combat.spawn('captainScuttle', _v.x, _v.y, _v.z, { level: GT.captainLevel, tag: 'gull:captain' });
      e.yaw = wrapPi(G.yaw);
      G.captainId = e.id;
    } else if (cap && (!bossStep || dist > GT.despawnR) && this.combat.activeBoss !== cap) {
      this.despawnTag('gull:captain');
      G.captainId = null;
    }

    // ---- broadsides
    this.stepBroadside(dt);

    // ---- board prompt
    this.prompt = this.computeBoardPrompt();
  }

  private crewSpawned = false;
  private crewTags = new Map<number, string>();
  private tagFor(id: number): string { return this.crewTags.get(id) ?? 'gull:crew'; }

  private spawnCrew(): void {
    const G = this.gull;
    this.crewSpawned = true;
    for (const c of GULL.crew) {
      this.gullToWorld(c.at, _v);
      const tag = `gull:crew:${++this.crewSeq}`;
      const e = this.combat.spawn(c.id, _v.x, _v.y + 0.3, _v.z, { level: GT.crewLevel, tag, leash: 14 });
      e.yaw = wrapPi(G.yaw + (this.rand() - 0.5) * 2);
      this.crewTags.set(e.id, tag);
      G.crew.push(e.id);
    }
  }

  private despawnTag(tag: string): void { this.combat.clearTag(tag); }

  private computeBoardPrompt(): Prompt | null {
    const P = this.player, G = this.gull, b = this.systems.boat;
    if (!P.alive || this.systems.dead || this.quests.dialog || G.aboard) return null;
    const sailing = !!b && P.mounted === b;
    let ref: { x: number; y: number; z: number } | null = null, gap = 0;
    if (sailing && b) { ref = b.pos; gap = GT.boardGap; }
    else if (P.mode === 'swim' && !P.underwater) { ref = P.pos; gap = GT.netGap; }
    if (!ref) return null;
    const dx = ref.x - G.pos.x, dz = ref.z - G.pos.z;
    const yaw = G.yaw, lx = dx * Math.cos(yaw) - dz * Math.sin(yaw), lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    if (sailing ? Math.abs(lz) > GT.boardAlong : (lz < GULL.nets.z0 - 3 || lz > GULL.nets.z1 + 3)) return null;
    const side = Math.abs(lx) - gullHalfBeam(clamp(lz, GULL.sternZ, GULL.bowZ));
    if (side < -1 || side > gap) return null;
    if (Math.abs(ref.y - G.pos.y) > 4) return null;
    this.boardSide = lx >= 0 ? 1 : -1;
    const o = this.promptObj;
    this.gullToWorld(_v.set(this.boardSide * GULL.boardSpot[0], GULL.boardSpot[1], GULL.boardSpot[2]), _v);
    o.pos.x = _v.x; o.pos.y = _v.y; o.pos.z = _v.z;
    return o;
  }

  /** Climb the boarding net onto the main deck. */
  private boardGull(side: 1 | -1): boolean {
    const P = this.player, b = this.systems.boat, G = this.gull;
    if (!P.alive) return false;
    this.gullToWorld([side * GULL.boardSpot[0], GULL.boardSpot[1], GULL.boardSpot[2]], _v);
    // face inboard
    const yaw = wrapPi(G.yaw + (side > 0 ? -QUARTER_TURN : QUARTER_TURN));
    if (b && P.mounted === b) {
      P.dismount(_v);
      this.systems.boatInput.throttle = 0; this.systems.boatInput.steer = 0; this.systems.boatInput.boost = false;
    } else P.teleport(_v.x, _v.y, _v.z);
    P.yaw = yaw;
    this.prompt = null;
    this.bus.emit('sfx', { name: 'step_wood', pos: _v.clone() });
    return true;
  }

  private stepBroadside(dt: number): void {
    const G = this.gull, P = this.player, B = GT.broadside, b = this.systems.boat;
    // flashes age
    for (let i = G.cannonFlash.length - 1; i >= 0; i--) {
      const f = G.cannonFlash[i];
      f.age += dt;
      if (f.age > 0.5) { G.cannonFlash.splice(i, 1); this.flashPool.push(f); }
    }
    // shots
    for (let i = G.shots.length - 1; i >= 0; i--) {
      const s = G.shots[i];
      s.t += dt;
      if (s.phase === 'warn') {
        this.gullToWorld(this.cannon(s.side, s.gun).muzzle, s.from);
        s.pos.copy(s.from);
        if (s.t >= s.warn) {
          s.phase = 'fly'; s.t = 0;
          const f = this.flashPool.pop() ?? { side: 1, gun: 0, age: 0 };
          f.side = s.side; f.gun = s.gun; f.age = 0;
          G.cannonFlash.push(f);
          this.bus.emit('sfx', { name: 'cannon', pos: s.from.clone() });
          for (const fn of this.onCannonFire) fn(s);
        }
      } else {
        const u = clamp(s.t / s.flight, 0, 1);
        s.pos.lerpVectors(s.from, s.to, u);
        s.pos.y += Math.sin(u * Math.PI) * (4 + s.from.distanceTo(s.to) * 0.08);
        if (u >= 1) {
          this.cannonImpact(s.to);
          G.shots.splice(i, 1);
          this.shotPool.push(s);
        }
      }
    }
    if (!G.hostile || !P.alive || G.aboard) { this.volleyT = Math.max(this.volleyT, 1.5); return; }
    // target: the player sailing the Sandpiper, or swimming
    const sailing = !!b && P.mounted === b;
    if (!sailing && P.mode !== 'swim') return;
    const tp = sailing && b ? b.pos : P.pos;
    const dx = tp.x - G.pos.x, dz = tp.z - G.pos.z;
    const yaw = G.yaw, lx = dx * Math.cos(yaw) - dz * Math.sin(yaw), lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const abeam = Math.abs(lz) < B.along && Math.abs(lx) > B.minRange && Math.abs(lx) < B.range;
    this.volleyT -= dt;
    if (!abeam || this.volleyT > 0 || G.shots.length) return;
    this.volleyT = B.volleyEvery;
    const side: 1 | -1 = lx >= 0 ? 1 : -1;
    // target velocity for the lead
    const vx = sailing && b ? b.vel.x : P.vel.x, vz = sailing && b ? b.vel.z : P.vel.z;
    const sp = Math.hypot(vx, vz), hx = sp > 0.5 ? vx / sp : 0, hz = sp > 0.5 ? vz / sp : 0;
    for (let gun = 0; gun < 3; gun++) {
      const s = this.shotPool.pop() ?? { side: 1, gun: 0, phase: 'warn', t: 0, warn: 0, flight: 0, from: new Vector3(), to: new Vector3(), pos: new Vector3() } as CannonShot;
      s.side = side; s.gun = gun; s.phase = 'warn';
      s.warn = B.warn + gun * B.gap; s.flight = B.flight;
      s.t = 0;
      const lead = s.warn + s.flight;
      // one shot on the predicted spot, one short, one long; plus a little scatter
      const along = (gun - 1) * 4 + (this.rand() - 0.5) * 2;
      const tx = tp.x + vx * lead + hx * along + (this.rand() - 0.5) * 2.5;
      const tz = tp.z + vz * lead + hz * along + (this.rand() - 0.5) * 2.5;
      const sy = this.world.sea.surfaceAt(tx, tz);
      s.to.set(tx, Number.isFinite(sy) ? sy : this.world.sea.level, tz);
      this.gullToWorld(this.cannon(side, gun).muzzle, s.from);
      s.pos.copy(s.from);
      G.shots.push(s);
      for (const fn of this.onCannonWarn) fn(s);
    }
  }

  private cannon(side: 1 | -1, gun: number): GullCannon {
    return GULL.cannons[gun * 2 + (side > 0 ? 0 : 1)];
  }

  private cannonImpact(p: Vector3): void {
    const B = GT.broadside, P = this.player, b = this.systems.boat;
    let hit = false;
    const sailing = !!b && P.mounted === b;
    const tp = sailing && b ? b.pos : P.pos;
    const d = Math.hypot(tp.x - p.x, tp.z - p.z);
    if (d < B.hitR && Math.abs(tp.y - p.y) < 4 && P.alive) {
      hit = true;
      P.takeDamage(this.progress.sheet.maxHp * B.damage, 'shot', { pos: p.clone(), knockback: 8 });
      const nx = d > 0.1 ? (tp.x - p.x) / d : Math.sin(this.gull.yaw + QUARTER_TURN), nz = d > 0.1 ? (tp.z - p.z) / d : Math.cos(this.gull.yaw + QUARTER_TURN);
      if (sailing && b) { this.shoveVel.x += nx * B.shove; this.shoveVel.z += nz * B.shove; b.launch(B.hop); }
    }
    this.bus.emit('sfx', { name: 'splash_big', pos: p.clone() });
    for (const fn of this.onSplash) fn({ pos: p, hit, kind: 'cannon' });
  }

  /** Push the Sandpiper and swimmers out of the hull (the kinematic ship cannot push them). */
  private fender(): void {
    const G = this.gull, b = this.systems.boat, P = this.player;
    const push = (p: Vector3, pad: number): boolean => {
      const dx = p.x - G.pos.x, dz = p.z - G.pos.z;
      const c = Math.cos(G.yaw), s = Math.sin(G.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (lz < GULL.sternZ - pad || lz > GULL.bowZ + pad) return false;
      const hb = gullHalfBeam(clamp(lz, GULL.sternZ, GULL.bowZ)) + pad;
      if (Math.abs(lx) >= hb) return false;
      const nlx = (lx >= 0 ? 1 : -1) * hb;
      // back to world: x = lx c + lz s, z = -lx s + lz c
      p.x = G.pos.x + nlx * c + lz * s;
      p.z = G.pos.z - nlx * s + lz * c;
      return true;
    };
    if (b && this.maelstrom.phase === 'idle' && !this.maelstrom.docked && b.pos.y < G.pos.y + 2) push(b.pos, 1.3);
    if (P.alive && P.mode === 'swim' && P.pos.y < G.pos.y + GULL.deckY - 0.5) push(P.pos, P.radius + 0.25);
  }

  // ===========================================================================================
  // the Maelstrom
  // ===========================================================================================

  private hasChart(): boolean { return this.progress.has('maelstromChart'); }

  private emitM(e: MaelstromEvent): void { for (const fn of this.onMaelstrom) fn(e); }

  private stepMaelstrom(dt: number): void {
    const b = this.systems.boat, P = this.player, M = MAELSTROM, D = this.maelstrom;
    this.curVel.set(0, 0, 0);
    this.repelToastT = Math.max(0, this.repelToastT - dt);
    this.exitCool = Math.max(0, this.exitCool - dt);
    if (D.phase !== 'idle') { this.advanceDescent(dt); return; }
    const out = Math.hypot(P.pos.x - M.x, P.pos.z - M.z);
    if (P.pos.y < CEIL) this.risen = true;
    else if (out > MT.captureR + 10) this.risen = false;
    if (D.docked && b) {
      if (P.mounted === b) {
        // boarding the beached boat: the Keep's updraft throws her, and you, back up onto the sea
        D.docked = false;
        b.allowHoles = false;
        this.holdBoat(b, false);
        b.place(BOAT_RESCUE.x, BOAT_RESCUE.z, BOAT_RESCUE.yaw);
        b.launch(7);
        this.exitCool = MT.exitCooldown;
        this.bus.emit('sfx', { name: 'geyser', pos: b.pos.clone() });
        this.emitM('fling');
        return;
      }
      this.pinDocked(b);
    }
    // swimmers without the chart, and whoever has just come up from the Keep, are shoved out of the funnel
    if (P.alive && P.mode === 'swim' && (!this.hasChart() || this.risen) && P.pos.y > CEIL) {
      const dx = P.pos.x - M.x, dz = P.pos.z - M.z, r = Math.hypot(dx, dz);
      if (r < 52 && r > 0.1) P.push((dx / r) * 26 * dt, 0, (dz / r) * 26 * dt);
    }
    if (!b || !P.alive || D.docked) return;
    // swimming, or on Skimmer, with the chart: she will not go down it; the Sandpiper comes up under the hero, and does
    if ((P.mode === 'swim' || P.mode === 'ride') && this.hasChart() && this.exitCool <= 0 && !this.risen && P.pos.y > CEIL && !b.held && Math.hypot(P.pos.x - M.x, P.pos.z - M.z) < MT.captureR) {
      const at = _v.copy(P.pos), yaw = P.yaw;
      if (P.mounted) P.dismount(at);
      b.place(at.x, at.z, yaw);
      P.mount(b);
      this.startDescent(b);
      return;
    }
    if (P.mounted !== b) return;
    const dx = b.pos.x - M.x, dz = b.pos.z - M.z, r = Math.hypot(dx, dz);
    if (r > MT.pullR || r < 0.1) return;
    const nx = dx / r, nz = dz / r;
    // tangent with the spin (theta increasing): d/dtheta of (sin, cos) = (cos, -sin) -> (nz, -nx)
    const tx = nz, tz = -nx;
    if (!this.hasChart()) {
      const k = clamp((MT.pullR - 2 - r) / 26, 0, 1.4);
      const v = MT.repel * k;
      this.curVel.set(nx * v + tx * 2 * k, 0, nz * v + tz * 2 * k);
      if (k > 0.05 && this.repelToastT <= 0) {
        this.repelToastT = 12;
        this.bus.emit('toast', { text: 'The whirlpool hurls the Sandpiper back out. You would need a chart to ride it down.', kind: 'warn' });
        this.bus.emit('sfx', { name: 'splash_big', pos: b.pos.clone() });
        this.emitM('repelled');
      }
      return;
    }
    if (this.exitCool > 0 || this.risen) {
      // just thrown out: the water is still running outward, so she cannot slide straight back down the dish
      const k = clamp((MT.captureR + 10 - r) / 10, 0, 1.6);
      this.curVel.set(nx * 9 * k + tx * 3, 0, nz * 9 * k + tz * 3);
      return;
    }
    if (r < MT.captureR) { this.startDescent(b); return; }
    // with the chart: the current draws you round and in
    const k = clamp((MT.pullR - r) / (MT.pullR - MT.captureR), 0, 1);
    this.curVel.set(tx * 4 * k - nx * 2 * k, 0, tz * 4 * k - nz * 2 * k);
  }

  private startDescent(b: Boat): void {
    const D = this.maelstrom, M = MAELSTROM;
    const th = thetaAt(b.pos.x, b.pos.z);
    const r = Math.hypot(b.pos.x - M.x, b.pos.z - M.z);
    // total turn: as close to nominal as possible while ending exactly at the dock
    const nominal = MT.turns * Math.PI * 2;
    const base = DOCK_THETA - th;
    let delta = base + Math.round((nominal - base) / (Math.PI * 2)) * Math.PI * 2;
    if (delta < nominal - Math.PI) delta += Math.PI * 2;
    if (delta > nominal + Math.PI) delta -= Math.PI * 2;
    this.dTheta0 = th; this.dDelta = delta; this.dR0 = r; this.dY0 = b.pos.y;
    this.dYTop = this.world.sea.level - M.dishDepth;
    D.duration = clamp(MT.time * Math.sqrt(delta / nominal), 12, 14);
    D.phase = 'captured'; D.t = 0; D.u = 0;
    b.allowHoles = true;
    this.holdBoat(b, true);
    b.externalVel.set(0, 0, 0);
    this.bus.emit('toast', { text: 'The Maelstrom has you! Hold on!', kind: 'title' });
    this.bus.emit('sfx', { name: 'tide_rush', pos: b.pos.clone() });
    this.emitM('captured');
    this.advanceDescent(0);
  }

  private advanceDescent(dt: number): void {
    const D = this.maelstrom, M = MAELSTROM, b = this.systems.boat, P = this.player;
    if (!b) { D.phase = 'idle'; return; }
    D.t += dt;
    const T = D.duration, u = clamp(D.t / T, 0, 1);
    D.u = u;
    const prev = D.phase;
    const phase: MaelstromPhase = u < MT.uCaptured ? 'captured' : u < MT.uLanding ? 'spiral' : 'landing';
    // steering only nudges: a little in from the wall
    const steer = P.mounted === b ? this.systems.boatInput.steer : 0;
    const nudge = clamp(-steer, -1, 1) * 1.2 - 1.2;  // -2.4..0
    let r: number;
    if (u < MT.uCaptured) r = lerp(this.dR0, MT.wallR, sstep(u / MT.uCaptured));
    else if (u < MT.uLanding) r = MT.wallR + nudge * sstep((u - MT.uCaptured) / 0.1) * (1 - sstep((u - MT.uLanding + 0.08) / 0.08));
    else r = lerp(MT.wallR, MT.dockR, sstep((u - MT.uLanding) / (1 - MT.uLanding)));
    let y: number;
    if (u < MT.uCaptured) y = lerp(this.dY0, this.dYTop, sstep(u / MT.uCaptured));
    else if (u < MT.uLanding) y = lerp(this.dYTop, MT.spiralBottom, Math.pow((u - MT.uCaptured) / (MT.uLanding - MT.uCaptured), 1.8));
    else y = lerp(MT.spiralBottom, M.floorY, sstep((u - MT.uLanding) / (1 - MT.uLanding)));
    const th = this.dTheta0 + this.dDelta * descentG(u);
    const w = descentW(u);
    const v = (r * this.dDelta * w) / (DESCENT_W * T);
    // vertical speed for the nose-down pitch
    const vy = dt > 0 ? (y - D.y) / dt : 0;
    D.angle = th; D.radius = r; D.y = y; D.speed = v;
    const bankT = u < MT.uLanding ? Math.min(1.05, Math.atan((v * v) / (9.81 * Math.max(r, 5))) * 0.8) : 0;
    D.bank += (bankT - D.bank) * Math.min(1, (u < MT.uLanding ? 3 : 5) * Math.max(dt, 1 / 60));
    // pose the boat
    const x = M.x + Math.sin(th) * r, z = M.z + Math.cos(th) * r;
    b.pos.set(x, y, z);
    b.yaw = Math.atan2(Math.cos(th), -Math.sin(th));
    b.roll = D.bank;
    b.pitch = u < MT.uLanding ? clamp(Math.atan2(vy, Math.max(v, 1)), -0.5, 0.2) : b.pitch * 0.9;
    b.speed = v;
    b.vel.set(Math.cos(th) * v, 0, -Math.sin(th) * v);
    b.externalVel.set(0, 0, 0);
    _e.set(-b.pitch, b.yaw, b.roll, 'YXZ');
    b.quat.setFromEuler(_e);
    b.wake = u < MT.uLanding ? 1 : 1 - (u - MT.uLanding) / (1 - MT.uLanding);
    b.sailAmount = 0.6;
    D.phase = phase;
    if (phase !== prev) { this.emitM(phase); if (phase === 'landing') this.bus.emit('sfx', { name: 'splash_big', pos: b.pos.clone() }); }
    if (u >= 1) this.land(b);
  }

  private land(b: Boat): void {
    const D = this.maelstrom, P = this.player;
    D.phase = 'idle'; D.u = 1; D.bank = 0; D.speed = 0;
    D.docked = true;
    b.allowHoles = false;
    this.pinDocked(b);
    this.bus.emit('sfx', { name: 'boat_beach', pos: b.pos.clone() });
    this.bus.emit('trigger', { id: 'maelstrom:descended' });
    this.bus.emit('toast', { text: 'Maelstrom Keep.', kind: 'title' });
    this.emitM('landed');
    if (P.mounted === b) {
      const g = this.world.groundAt(KEEP_LANDING.x, KEEP_LANDING.z, KEEP_LANDING.y + 3);
      _v.set(KEEP_LANDING.x, (Number.isFinite(g) ? g : KEEP_LANDING.y) + 0.05, KEEP_LANDING.z);
      P.dismount(_v);
      P.yaw = KEEP_LANDING.yaw; // facing the gate
      const I = this.systems.boatInput; I.throttle = 0; I.steer = 0; I.boost = false;
    }
  }

  /** hold the Sandpiper at the Keep's dock (the boat sim cannot float in the dry hole) */
  /**
   * Boat.held stops boat.step from fighting the scripted pose (and zeroes its heave); without it the boat
   * sim would treat the dry hole as a fall. Only released here if SetPieces set it; every release is
   * followed by a Boat.place, which resets the hull's motion.
   */
  private holdBoat(b: Boat, on: boolean): void {
    if (on) { if (!b.held) { b.held = true; this.heldByMe = true; } }
    else if (this.heldByMe) { b.held = false; this.heldByMe = false; }
    b.airborne = false;
  }
  private heldByMe = false;

  private pinDocked(b: Boat): void {
    this.holdBoat(b, true);
    const g = this.world.groundAt(KEEP_DOCK.x, KEEP_DOCK.z, KEEP_DOCK.y + 3);
    b.pos.set(KEEP_DOCK.x, (Number.isFinite(g) ? g : KEEP_DOCK.y) + 0.35, KEEP_DOCK.z);
    b.yaw = KEEP_DOCK.yaw; b.pitch = 0; b.roll = 0.06; b.speed = 0;
    b.vel.set(0, 0, 0); b.externalVel.set(0, 0, 0);
    b.wake = 0; b.sailAmount = 0;
    _e.set(0, b.yaw, b.roll, 'YXZ');
    b.quat.setFromEuler(_e);
  }

  private stepMaelstromLate(dt: number): void {
    const P = this.player, M = MAELSTROM, D = this.maelstrom, b = this.systems.boat;
    this.flungT = Math.max(0, this.flungT - dt);
    const dx = P.pos.x - M.x, dz = P.pos.z - M.z, r = Math.hypot(dx, dz);
    // rising out of the top of the hole (KEEP_RISER): fling outward over the wall into the sea
    if (P.alive && this.flungT <= 0 && r < M.rHole && P.pos.y > this.world.sea.level - 4 && P.vel.y > 3 && (P.mode === 'air' || P.mode === 'ground')) {
      const F = KEEP_RISER.fling;
      let fx = F.dx, fz = F.dz;
      if (r > 3) { fx = dx / r; fz = dz / r; }
      P.push(fx * F.speed - P.vel.x, Math.max(0, F.up - P.vel.y), fz * F.speed - P.vel.z);
      this.flungT = 3;
      this.exitCool = MT.exitCooldown;
      if (b && (D.docked || b.inHole)) {
        D.docked = false;
        const bx = M.x + fx * 52, bz = M.z + fz * 52;
        b.allowHoles = false;
        this.holdBoat(b, false);
        b.place(bx, bz, Math.atan2(-fx, -fz) + Math.PI);
      }
      this.bus.emit('sfx', { name: 'geyser', pos: P.pos.clone() });
      this.emitM('fling');
    }
    // safety: a boat left in the hole outside a descent (a load mid-way, a swim down) goes to the dock or the rescue spot
    if (b && D.phase === 'idle' && !D.docked && b.inHole && P.mounted === b) {
      // riding a boat in the hole outside a descent (a save loaded mid-ride): finish it at the dock
      this.land(b);
    } else if (b && D.phase === 'idle' && !D.docked && b.inHole && P.mounted !== b) {
      if (P.pos.y < CEIL && Math.hypot(P.pos.x - M.x, P.pos.z - M.z) < 70) { D.docked = true; this.pinDocked(b); }
      else { b.allowHoles = false; this.holdBoat(b, false); b.place(BOAT_RESCUE.x, BOAT_RESCUE.z, BOAT_RESCUE.yaw); }
    }
    // the docked boat is released once the player has gone up and away
    if (b && D.docked && P.mounted !== b && P.pos.y > CEIL && Math.hypot(P.pos.x - M.x, P.pos.z - M.z) > M.rHole + 4) {
      D.docked = false;
      b.allowHoles = false;
      this.holdBoat(b, false);
      b.place(BOAT_RESCUE.x, BOAT_RESCUE.z, BOAT_RESCUE.yaw);
    }
  }

  // ===========================================================================================
  // storms
  // ===========================================================================================

  /** the hero swims: the bolt's warning is longer, and going under is an answer to it */
  private get atSea(): boolean { return this.player.mode === 'swim'; }
  private strikeRest = 0;

  /** Force a lightning strike at a point (telegraphed, then it hits). Debug / scripted use. */
  strikeAt(x: number, z: number): Strike {
    const s = this.strikePool.pop() ?? { x: 0, y: 0, z: 0, t: 0, warn: 0 };
    s.x = x; s.z = z;
    const y = this.surfaceY(x, z);
    s.y = Number.isFinite(y) ? y : 0;
    s.t = 0; s.warn = this.atSea ? ST_.strikeWarnSea : ST_.strikeWarn;
    this.storm.strikes.push(s);
    for (const fn of this.onStrikeWarn) fn(_v.set(s.x, s.y, s.z), s.warn);
    return s;
  }

  /** Start an ambient storm front now (debug / scripted), centred at (x, z), drifting with (vx, vz). `at` = seconds already elapsed (>= 25 starts at full strength). */
  startFront(x: number, z: number, vx: number = ST_.frontSpeed, vz = 0, peak = 0.9, dur: number = ST_.frontDuration, at = 0): void {
    this.front = { x, z, vx, vz, t: at, dur, peak };
  }

  /** Put a waterspout at (x, z) now (debug / tests). */
  spawnSpout(x: number, z: number): Spout {
    const s = this.spoutPool.pop() ?? { x: 0, z: 0, r: ST_.spoutR, h: 0, vx: 0, vz: 0, cool: 0 };
    s.x = x; s.z = z; s.r = ST_.spoutR; s.h = 30; s.vx = 0; s.vz = 0; s.cool = 0;
    this.storm.spouts.push(s);
    return s;
  }

  private surfaceY(x: number, z: number): number {
    const S = this.world.sea;
    const g = this.world.groundAt(x, z, 400);
    const s = S.surfaceAt(x, z);
    return Math.max(Number.isFinite(g) ? g : -Infinity, Number.isFinite(s) ? s : -Infinity, CEIL);
  }

  /** the story is closing (the climb, the supper, the end card): the sea holds, and no storm rolls over the table */
  calm = false;

  private stepStorm(dt: number): void {
    if (this.calm) { this.front = null; this.storm.nextFront = Math.max(this.storm.nextFront, ST_.frontEvery[0]); }
    const W = this.storm, env = this.world.env, es = env.storm, P = this.player;
    const hap = this.quests.happening;
    const happening = !!hap && hap.id === 'storm_front';
    // ---- ambient fronts
    if (!happening) {
      W.nextFront -= dt;
      if (!this.front && W.nextFront <= 0) {
        const a = this.rand() * Math.PI * 2, off = (this.rand() - 0.5) * 80;
        const sx = clamp(P.pos.x + Math.cos(a) * 170, -HALF + 20, HALF - 20), sz = clamp(P.pos.z + Math.sin(a) * 170, -HALF + 20, HALF - 20);
        let dx = P.pos.x - sx - Math.sin(a) * off, dz = P.pos.z - sz + Math.cos(a) * off;
        const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
        this.startFront(sx, sz, dx * ST_.frontSpeed, dz * ST_.frontSpeed, 0.75 + this.rand() * 0.25);
      }
    } else if (this.front) this.front = null;
    if (this.front) {
      const f = this.front;
      f.t += dt;
      f.x = clamp(f.x + f.vx * dt, -HALF, HALF); f.z = clamp(f.z + f.vz * dt, -HALF, HALF);
      if (f.t >= f.dur) {
        this.front = null;
        const e = ST_.frontEvery;
        W.nextFront = e[0] + this.rand() * (e[1] - e[0]);
      }
    }
    // ---- who drives env.storm
    let I = 0;
    if (happening || (es.active && !this.ownsEnv)) {
      this.ownsEnv = false;
      W.source = 'happening';
      W.active = es.active; W.x = es.x; W.z = es.z; W.r = es.r; I = es.active ? es.intensity : 0;
    } else if (this.front) {
      const f = this.front;
      I = f.peak * Math.min(1, f.t / 25, Math.max(0, (f.dur - f.t) / 25));
      W.source = 'front'; W.active = true; W.x = f.x; W.z = f.z; W.r = ST_.frontR; W.vx = f.vx; W.vz = f.vz;
      this.writeEnv(true, f.x, f.z, ST_.frontR, I);
    } else {
      // the Stormwatch spire and the Maelstrom are always a little stormy
      const base = this.localBase(P.pos.x, P.pos.z);
      if (base) {
        W.source = 'local'; W.active = true; W.x = base.x; W.z = base.z; W.r = base.r; W.vx = 0; W.vz = 0; I = base.i;
        this.writeEnv(true, base.x, base.z, base.r, I);
      } else {
        W.source = 'none'; W.active = false; I = 0;
        if (this.ownsEnv) this.writeEnv(false, es.x, es.z, es.r, 0);
        this.ownsEnv = false;
      }
    }
    W.intensity = I;
    // felt at the player
    const dc = Math.hypot(P.pos.x - W.x, P.pos.z - W.z);
    let local = W.active ? I * (1 - smoothstep(W.r * 0.5, W.r, dc)) : 0;
    const lb = this.localBase(P.pos.x, P.pos.z);
    if (lb) local = Math.max(local, lb.i * (1 - smoothstep(lb.r * 0.6, lb.r, Math.hypot(P.pos.x - lb.x, P.pos.z - lb.z))));
    W.local = P.pos.y < CEIL - 2 ? 0 : local;
    // ---- waterspouts: only in real storm cells
    const strong = !this.calm && W.active && W.source !== 'local' && I >= ST_.spoutMin;
    const want = strong ? Math.min(4, 2 + Math.floor((I - ST_.spoutMin) / (1 - ST_.spoutMin) * 2.99)) : 0;
    while (W.spouts.length > want && W.spouts.length) this.spoutPool.push(W.spouts.pop()!);
    while (W.spouts.length < want) {
      const a = this.rand() * Math.PI * 2, rr = Math.sqrt(this.rand()) * W.r * 0.6;
      const s = this.spawnSpout(W.x + Math.cos(a) * rr, W.z + Math.sin(a) * rr);
      s.h = 0;
    }
    for (const s of W.spouts) {
      s.cool = Math.max(0, s.cool - dt);
      // wander: random walk plus a pull back toward the cell centre
      s.vx += (this.rand() - 0.5) * 6 * dt; s.vz += (this.rand() - 0.5) * 6 * dt;
      const dx = W.x - s.x, dz = W.z - s.z, d = Math.hypot(dx, dz);
      if (d > W.r * 0.7) { s.vx += (dx / d) * 3 * dt; s.vz += (dz / d) * 3 * dt; }
      const sp = Math.hypot(s.vx, s.vz);
      if (sp > 4) { s.vx *= 4 / sp; s.vz *= 4 / sp; }
      let nx = s.x + (s.vx + W.vx) * dt, nz = s.z + (s.vz + W.vz) * dt;
      // spouts stay over water
      if (this.world.terrain.upperAt(nx, nz) > this.world.sea.level - 2 || this.world.sea.inHole(nx, nz)) { s.vx = -s.vx; s.vz = -s.vz; nx = s.x; nz = s.z; }
      s.x = nx; s.z = nz;
      s.h += ((strong ? 18 + 32 * I : 0) - s.h) * Math.min(1, dt * 0.8);
    }
    // ---- lightning
    for (let i = W.strikes.length - 1; i >= 0; i--) {
      const s = W.strikes[i];
      s.t += dt;
      if (s.t >= s.warn) { this.resolveStrike(s); W.strikes.splice(i, 1); this.strikePool.push(s); }
    }
    this.strikeRest = Math.max(0, this.strikeRest - dt);
    if (W.active && W.source !== 'local' && I >= ST_.lightningMin) {
      this.strikeT -= dt;
      if (this.strikeT <= 0) {
        this.strikeT = lerp(5, 1.8, (I - ST_.lightningMin) / (1 - ST_.lightningMin)) * (0.7 + this.rand() * 0.6);
        let x: number, z: number;
        // the storm never hunts a hero inside a settlement, and its bolts land outside the town
        const inside = Math.hypot(P.pos.x - W.x, P.pos.z - W.z) < W.r * 0.85 && P.pos.y > CEIL && P.alive && !safeZoneAt(P.pos.x, P.pos.y, P.pos.z, ST_.strikeR);
        if (inside && this.strikeRest <= 0 && !this.combat.inCombat && !this.combat.activeBoss && this.rand() < 0.45) {
          const a = this.rand() * Math.PI * 2, rr = this.rand() * 2.5, lead = this.atSea ? ST_.strikeWarnSea : ST_.strikeWarn;
          x = P.pos.x + P.vel.x * lead + Math.cos(a) * rr; z = P.pos.z + P.vel.z * lead + Math.sin(a) * rr;
        } else {
          const a = this.rand() * Math.PI * 2, rr = Math.sqrt(this.rand()) * W.r * 0.8;
          x = W.x + Math.cos(a) * rr; z = W.z + Math.sin(a) * rr;
        }
        _v.set(x, 0, z);
        if (pushOutOfSafe(_v, ST_.strikeR + 1)) { x = _v.x; z = _v.z; }
        // (two foes may strike at once; the sky is not a third)
        const spared = (this.combat.inCombat || !!this.combat.activeBoss) && Math.hypot(x - P.pos.x, z - P.pos.z) < ST_.strikeFight;
        if (!spared && Number.isFinite(this.surfaceY(x, z))) this.strikeAt(x, z); // (the Maelstrom's throat has no surface to strike)
      }
    } else this.strikeT = Math.max(this.strikeT, 2);
  }

  private localBase(x: number, z: number): { x: number; z: number; r: number; i: number } | null {
    const SW = LOCAL_STORMWATCH, ML = LOCAL_MAELSTROM;
    const dS = Math.hypot(x - SW.x, z - SW.z), dM = Math.hypot(x - ML.x, z - ML.z);
    if (dS < SW.r + 60 && dS - SW.r <= dM - ML.r) return SW;
    if (dM < ML.r + 60) return ML;
    return null;
  }

  private writeEnv(active: boolean, x: number, z: number, r: number, i: number): void {
    const es = this.world.env.storm;
    es.active = active; es.x = x; es.z = z; es.r = r; es.intensity = i;
    this.ownsEnv = active;
  }

  private resolveStrike(s: Strike): void {
    const P = this.player, b = this.systems.boat;
    _v.set(s.x, s.y, s.z);
    let hit = false;
    const dh = Math.hypot(P.pos.x - s.x, P.pos.z - s.z);
    // (under water the bolt spends itself on the surface: the hero's head is 1.8 m over their feet)
    const under = this.atSea && s.y - (P.pos.y + 1.8) > ST_.strikeDeep;
    if (P.alive && !under && dh < ST_.strikeR && Math.abs(P.pos.y - s.y) < 4 && !safeZoneAt(P.pos.x, P.pos.y, P.pos.z)) {
      const S = this.progress.sheet, amount = Math.min(S.maxHp * ST_.strikeDamage, S.hp - S.maxHp * ST_.strikeSpare);
      if (amount > 0) P.takeDamage(amount, 'shock', { pos: _v.clone(), knockback: 7 });
      this.strikeRest = ST_.strikeRest;
      hit = true;
    }
    if (b && Math.hypot(b.pos.x - s.x, b.pos.z - s.z) < ST_.strikeR + 0.6 && Math.abs(b.pos.y - s.y) < 3) {
      const d = Math.max(0.3, Math.hypot(b.pos.x - s.x, b.pos.z - s.z));
      this.shoveVel.x += ((b.pos.x - s.x) / d) * 5; this.shoveVel.z += ((b.pos.z - s.z) / d) * 5;
      b.launch(3);
    }
    this.bus.emit('sfx', { name: 'lightning', pos: _v.clone() });
    this.bus.emit('sfx', { name: 'thunder', pos: _v.clone(), vol: 0.8 });
    for (const fn of this.onStrike) fn(_v, hit);
  }

  private stepSpoutForces(dt: number): void {
    this.spoutVel.set(0, 0, 0);
    const W = this.storm, b = this.systems.boat, P = this.player;
    if (!W.spouts.length) return;
    const sailing = !!b && P.mounted === b;
    for (const s of W.spouts) {
      // the boat
      if (b && this.maelstrom.phase === 'idle' && !this.maelstrom.docked && b.pos.y > CEIL) {
        const dx = s.x - b.pos.x, dz = s.z - b.pos.z, d = Math.hypot(dx, dz);
        if (d < ST_.spoutPull && d > 0.01) {
          const k = 1 - d / ST_.spoutPull;
          // pull in and swirl round
          this.spoutVel.x += (dx / d) * 6 * k + (-dz / d) * 5 * k;
          this.spoutVel.z += (dz / d) * 6 * k + (dx / d) * 5 * k;
        }
        if (d < s.r && s.cool <= 0 && !b.airborne) {
          s.cool = 2.5;
          b.launch(ST_.spoutLaunch);
          this.shoveVel.x += (-dz / Math.max(d, 0.5)) * 6; this.shoveVel.z += (dx / Math.max(d, 0.5)) * 6;
          this.bus.emit('sfx', { name: 'geyser', pos: b.pos.clone() });
          for (const fn of this.onSpoutLaunch) fn({ pos: b.pos, boat: true });
          for (const fn of this.onSplash) fn({ pos: b.pos, hit: true, kind: 'spout' });
        }
      }
      // the player on foot / swimming
      if (!sailing && P.alive && P.pos.y > CEIL && (P.mode === 'swim' || P.mode === 'ground' || P.mode === 'air')) {
        const dx = s.x - P.pos.x, dz = s.z - P.pos.z, d = Math.hypot(dx, dz);
        if (d < ST_.spoutPull * 0.6 && d > 0.01 && P.mode !== 'air') {
          const k = 1 - d / (ST_.spoutPull * 0.6);
          P.push(((dx / d) * 8 * k + (-dz / d) * 6 * k) * dt, 0, ((dz / d) * 8 * k + (dx / d) * 6 * k) * dt);
        }
        if (d < s.r && s.cool <= 0) {
          s.cool = 2.5;
          P.push((-dz / Math.max(d, 0.5)) * 6, ST_.spoutLaunch + 2, (dx / Math.max(d, 0.5)) * 6);
          this.bus.emit('sfx', { name: 'geyser', pos: P.pos.clone() });
          for (const fn of this.onSpoutLaunch) fn({ pos: P.pos, boat: false });
        }
      }
    }
  }

  // ===========================================================================================
  // the Marigold flood
  // ===========================================================================================

  private startFlood(): void {
    const env = this.world.env;
    if (this.flood.active || env.lowness < 0.3) return;
    const F = this.flood;
    F.active = true; F.t = 0; F.sweep = null;
    this.floodPoured = false;
    this.bus.emit('toast', { text: 'The planet is rising. The sea is coming back. RUN!', kind: 'warn' });
    this.bus.emit('sfx', { name: 'tide_rush' });
  }

  private wreckInside(p: Vector3): boolean {
    return Math.hypot(p.x - WRECK.x, p.z - WRECK.z) < FT.insideR && p.y < 3;
  }

  private stepFlood(dt: number): void {
    const F = this.flood, env = this.world.env, P = this.player;
    F.level = this.world.sea.level;
    if (!F.active) { F.fill = 1 - env.lowness; return; }
    F.t += dt;
    if (!this.floodPoured && F.t >= FT.delay) {
      this.floodPoured = true;
      // the planet swings back up now: the 15-second pour (env: tidePhase 0.6 -> 0.635)
      if (env.tidePhase >= 0.2 && env.tidePhase < 0.6) env.tidePhase = 0.6;
    }
    F.fill = this.floodPoured ? 1 - env.lowness : 0;
    if (F.sweep) return;
    const inside = P.alive && P.mode !== 'scripted' && this.wreckInside(P.pos);
    if (this.floodPoured && F.fill >= 0.97) {
      if (inside) this.startSweep();
      else F.active = false;
    }
    if (F.t > 40) F.active = false;
  }

  private startSweep(): void {
    const F = this.flood, P = this.player, S = this.world.sea;
    const from = P.pos.clone();
    // out through the broken back on the beach side, then over the shallows to the Stepping Sands
    const bx = Math.sin(WRECK.yaw), bz = Math.cos(WRECK.yaw), lx = Math.cos(WRECK.yaw), lz = -Math.sin(WRECK.yaw);
    const side = (FLOOD_SWEEP_TO.x - WRECK.x) * lx + (FLOOD_SWEEP_TO.z - WRECK.z) * lz >= 0 ? 1 : -1;
    const via = new Vector3(WRECK.x + lx * side * 9 + bx * 2, S.level + 2.5, WRECK.z + lz * side * 9 + bz * 2);
    const tx = FLOOD_SWEEP_TO.x, tz = FLOOD_SWEEP_TO.z;
    const g = this.world.groundAt(tx, tz, 20);
    const s = S.surfaceAt(tx, tz);
    const to = new Vector3(tx, Math.max(Number.isFinite(g) ? g + 0.05 : -Infinity, Number.isFinite(s) ? s - 1.3 : -Infinity), tz);
    F.sweep = { t: 0, dur: FT.sweepTime, from, via, to };
    P.setScripted(true);
    this.bus.emit('toast', { text: 'The sea sweeps you out through the hull breach!', kind: 'warn' });
    this.bus.emit('sfx', { name: 'splash_big', pos: from.clone() });
    for (const fn of this.onFloodSweep) fn('start');
  }

  private stepSweep(dt: number): void {
    const sw = this.flood.sweep, P = this.player;
    if (!sw) return;
    sw.t += dt;
    const u = clamp(sw.t / sw.dur, 0, 1), e = sstep(u);
    const a = 1 - e;
    const x = a * a * sw.from.x + 2 * a * e * sw.via.x + e * e * sw.to.x;
    const y = a * a * sw.from.y + 2 * a * e * sw.via.y + e * e * sw.to.y;
    const z = a * a * sw.from.z + 2 * a * e * sw.via.z + e * e * sw.to.z;
    const dx = x - P.pos.x, dz = z - P.pos.z;
    if (dx * dx + dz * dz > 1e-6) P.yaw = Math.atan2(dx, dz);
    P.pos.set(x, y, z);
    if (u >= 1) {
      this.flood.sweep = null;
      this.flood.active = false;
      P.setScripted(false);
      P.teleport(sw.to.x, sw.to.y, sw.to.z, P.yaw);
      this.bus.emit('sfx', { name: 'splash_big', pos: sw.to.clone() });
      for (const fn of this.onFloodSweep) fn('end');
    }
  }

  // ===========================================================================================
  // the finale
  // ===========================================================================================

  private finaleStart(id: number): void {
    const F = this.finale;
    F.active = true; F.phase = 0; F.t = 0; F.victory = false; F.endingIn = 0; F.bossId = id;
    this.endingSeen = false;
  }

  private finaleEnd(won: boolean): void {
    const F = this.finale;
    if (won) {
      F.victory = true; F.t = 0; F.endingIn = SETPIECE_TUNING.finale.endingBeat;
      this.endingSeen = false;
    } else {
      // wiped: the beast resets and the sea closes; the throne waits
      F.active = false; F.phase = 0; F.t = 0; F.bossId = null;
    }
  }

  private stepFinale(dt: number): void {
    const F = this.finale, S = this.world.sea;
    F.columnR = S.throneMode === 'none' ? 0 : S.throneR;
    F.mode = S.throneMode;
    if (!F.active) return;
    F.t += dt;
    if (F.victory && F.endingIn > 0) {
      F.endingIn = Math.max(0, F.endingIn - dt);
      if (F.endingIn <= 0) {
        // combat's OldHunger.onDeath already fires 'ending' at the kill; only fire it here if it did not
        if (!this.endingSeen) { this.emitting = true; this.bus.emit('trigger', { id: 'ending' }); this.emitting = false; }
        for (const fn of this.onEnding) fn();
        F.active = false; F.bossId = null;
      }
    }
  }
}

/** an enemy's tag (Enemy.tag is not on the EnemyState contract) */
function tagOf(e: EnemyState): string | null {
  return (e as unknown as { tag?: string | null }).tag ?? null;
}
