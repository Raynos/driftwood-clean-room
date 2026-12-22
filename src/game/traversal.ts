// Traversal: the ways between the layers and across the zone that are not plain walking.
//   - bubble risers (Dry Deep floor -> up through the water ceiling), always on
//   - root lifts (Dry Deep floor <-> island surface), scripted rides along the island roots
//   - ziplines (with an optional scripted climb to the launch point), multi-segment capable
//   - Emberpeak's volcanic vents (updrafts you steer out of into a glide)
//   - Skimmer the manta: a fast underwater mount, called with the whistle while in water
//   - the Sandpiper's diving bell: straight down through the sea and the ceiling, and back up
//   - the way out of a pit in the Deep's floor: a riser that breaks through beside the hero (wayOut.ts)
//   - a modest hint line for players stuck in the Dry Deep
// Headless (no DOM, no three.js scene). Fixed 60 Hz.
//
// Order per fixed step (game.ts):
//   env.step -> physics.update -> systems.preStep -> traversal.preStep(dt, intent) -> player.step
//   -> progress.step -> combat.step -> quests.step -> systems.step -> traversal.step
// preStep must run after systems.preStep (which floats the boat) and before player.step (which
// copies a mount's seat), so the manta and the bell move before the rider is glued to them.
//
// Yaw convention: forward = (sin yaw, 0, cos yaw). Pitch > 0 = nose up.

import { Vector3 } from 'three';
import type { Bus, ProgressApi, QuestApi } from '../sim/api';
import { CEIL } from '../world/layout';
import { getTerrain, type Terrain } from '../world/terrain';
import type { GameWorld } from '../world/world';
import {
  EMBER_LEDGES, LIFT_SPOTS, RISER_SPOTS, VENT_SPOTS, ZIP_SPOTS,
  type LiftSpot, type P3, type RiserSpot, type VentSpot, type ZipSpot,
} from '../sim/quests/content/traversal';
import type { Physics } from './physics';
import { PLAYER_TUNING, type Mount, type PlayerController, type PlayerIntent, type Updraft } from './player';
import type { Systems, SystemsDeps } from './systems';
import type { WayOut } from './wayOut';

export { EMBER_LEDGES };

export const TRAVERSAL_TUNING = {
  /** risers stop pushing this far above the water ceiling (you swim the rest) */
  riserTop: CEIL + 10,
  /** the palace riser (in the Trench's water) stops this far under the sea level */
  waterRiserTop: -6,
  /** root lift ride seconds (scaled by path length, clamped) */
  liftMin: 6,
  liftMax: 8,
  liftSpeed: 28,
  /** climbing to a zipline launch, m/s */
  climbSpeed: 7,
  /** a lift whose bottom is found from below wakes within this distance */
  liftFindR: 30,
  /** a riser counts as known within this distance */
  riserSeeR: 45,
  manta: {
    cruise: 15,
    boost: 24,
    accel: 16,
    boostAccel: 28,
    decel: 8,
    turn: 2.6,
    pitchRate: 2.2,
    /** rad/s round, going straight up or down */
    spiral: 1,
    /** keep this far under the surface and above the floor */
    surfaceGap: 0.6,
    floorGap: 1.2,
    /** water shallower than this throws you off (beached) */
    minDepth: 1.8,
    /** the headings (off her own) tried along a face or the edge of the hole */
    /** s pressed down on the floor of the open sea before she lets the hero through */
    through: 0.7,
    slide: [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57, -1.57, 2, -2],
    breachMin: 8,
    gravity: 24,
    /** seat height above the manta's centre */
    seat: 0.3,
  },
  bell: {
    seconds: 10,
    /** the boat waterline sits this far above the Dry Deep floor when parked */
    floorGap: 0.15,
  },
} as const;
const K = TRAVERSAL_TUNING;
const M = K.manta;
const HANG = PLAYER_TUNING.zipHang;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const approach = (v: number, t: number, d: number) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));

// ===============================================================================================
// static data with terrain heights filled in
// ===============================================================================================

export interface Riser extends RiserSpot { floorY: number; topY: number; updraft: Updraft }
export interface Lift extends Omit<LiftSpot, 'path'> {
  /** feet path bottom -> top, ends on the ground */
  path: Vector3[];
  /** cumulative arc length per point */
  arc: number[];
  length: number;
  seconds: number;
}
export interface Zipline extends Omit<ZipSpot, 'climb' | 'cable'> {
  /** interact spot on the ground (terrain height; a deck in the game may be higher) */
  start: Vector3;
  climb: Vector3[] | null;
  cable: Vector3[];
  /** last cable point (where the rider lets go) */
  to: Vector3;
}
export interface Vent extends VentSpot { updraft: Updraft }

/** Solid rock (upper island rock between its root and top, or below the Dry Deep floor). */
export function solidAt(T: Terrain, x: number, y: number, z: number): boolean {
  const u = T.upperAt(x, z);
  if (u > -Infinity && y < u && y > T.rootAt(x, z)) return true;
  return y < T.lowerAt(x, z);
}

/** A standing body (feet at y) overlaps no rock: centre line at three heights plus a ring at the waist and head. */
export function bodyClear(T: Terrain, x: number, y: number, z: number, r = 0.45): boolean {
  if (solidAt(T, x, y + 0.15, z) || solidAt(T, x, y + 0.9, z) || solidAt(T, x, y + 1.7, z)) return false;
  for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]] as const) {
    if (solidAt(T, x + dx, y + 0.9, z + dz) || solidAt(T, x + dx, y + 1.7, z + dz)) return false;
  }
  return true;
}

const v3 = (p: P3) => new Vector3(p[0], p[1], p[2]);

/** (a riser holds you to its middle all the way: run into, it used to throw you out of its far side at 15 m) */
export function buildRisers(T: Terrain): Riser[] {
  return RISER_SPOTS.map((s) => {
    const floorY = T.lowerAt(s.x, s.z);
    const topY = s.water ? K.waterRiserTop : K.riserTop;
    return { ...s, floorY, topY, updraft: { x: s.x, z: s.z, r: s.r, y0: floorY - 2, y1: topY, speed: s.speed, hold: topY - 4 } };
  });
}

export function buildLifts(T: Terrain): Lift[] {
  return LIFT_SPOTS.map((s) => {
    const path = s.path.map(v3);
    const a = path[0], b = path[path.length - 1];
    a.y = T.lowerAt(a.x, a.z) + 0.05;
    b.y = T.upperAt(b.x, b.z) + 0.05;
    const arc = [0];
    for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + path[i].distanceTo(path[i - 1]));
    const length = arc[arc.length - 1];
    return { ...s, path, arc, length, seconds: clamp(length / K.liftSpeed, K.liftMin, K.liftMax) };
  });
}

export function buildZiplines(T: Terrain): Zipline[] {
  return ZIP_SPOTS.map((s) => {
    const g = T.upperAt(s.at[0], s.at[1]);
    const start = new Vector3(s.at[0], g, s.at[1]);
    const climb = s.climb ? s.climb.map(v3) : null;
    if (climb) climb[0].y = g + 0.05;
    const cable = s.cable.map(v3);
    return { ...s, start, climb, cable, to: cable[cable.length - 1] };
  });
}

/** the last metres of a vent, where a glide out of it reaches the next ledge (VENT_SPOTS leaves 10 m to spare) */
const VENT_OUT = 9;
export function buildVents(): Vent[] {
  return VENT_SPOTS.map((s) => ({ ...s, updraft: { x: s.x, z: s.z, r: s.r, y0: s.y0, y1: s.y1, speed: s.speed, glide: true, hold: s.y1 - VENT_OUT } }));
}

// lazily built against the shared baked terrain (deterministic), for the renderer
let cache: { T: Terrain; risers: Riser[]; lifts: Lift[]; zips: Zipline[]; vents: Vent[] } | null = null;
function data(T: Terrain) {
  if (!cache || cache.T !== T) cache = { T, risers: buildRisers(T), lifts: buildLifts(T), zips: buildZiplines(T), vents: buildVents() };
  return cache;
}

// ===============================================================================================
// the manta
// ===============================================================================================

export interface MantaState { active: boolean; pos: Vector3; yaw: number; pitch: number; roll: number; speed: number; boosting: boolean; airborne: boolean }

class Manta implements Mount {
  readonly kind = 'ride' as const;
  readonly pos = new Vector3();
  yaw = 0;
  pitch = 0;
  seat(out: Vector3): Vector3 { return out.set(this.pos.x, this.pos.y + M.seat, this.pos.z); }
}

// ===============================================================================================
// public state shapes
// ===============================================================================================

export interface LiftRide { active: boolean; id: string | null; /** +1 riding up, -1 riding down */ dir: 1 | -1; /** 0..1 along the path, bottom -> top */ s: number; t: number; seconds: number; pos: Vector3 }
export interface ZipRide { active: boolean; id: string | null; climbing: boolean; /** current cable segment */ seg: number; t: number }
export type BellPhase = 'idle' | 'down' | 'parked' | 'up';
export interface BellState { active: boolean; phase: BellPhase; /** boat waterline height */ y: number; /** 0..1 progress of the current dive or ascent */ t: number; x: number; z: number }

export interface TraversalDeps extends SystemsDeps { systems: Systems }

// ===============================================================================================
// Traversal
// ===============================================================================================

export class Traversal {
  // ---- static data (terrain heights filled in) for the renderer
  readonly risers: readonly Riser[];
  readonly lifts: readonly Lift[];
  readonly zips: readonly Zipline[];
  readonly vents: readonly Vent[];
  readonly ledges = EMBER_LEDGES;

  // ---- live state the renderer and HUD read
  readonly lift: LiftRide = { active: false, id: null, dir: 1, s: 0, t: 0, seconds: 0, pos: new Vector3() };
  readonly zip: ZipRide = { active: false, id: null, climbing: false, seg: 0, t: 0 };
  readonly manta: MantaState;
  readonly bell: BellState = { active: false, phase: 'idle', y: 0, t: 0, x: 0, z: 0 };
  /** the riser whose column the player is in right now (for a whoosh / camera) */
  inRiser: string | null = null;
  /** the vent whose column the player is in right now */
  inVent: string | null = null;

  private readonly world: GameWorld;
  private readonly physics: Physics;
  private readonly bus: Bus;
  private readonly player: PlayerController;
  private readonly progress: ProgressApi;
  private readonly quests: QuestApi;
  private readonly systems: Systems;
  private readonly offs: (() => void)[] = [];
  private readonly drafts: Updraft[] = [];
  private readonly mantaMount = new Manta();
  private readonly mantaVel = new Vector3();
  private mantaBeachT = 0;
  private pendingUse: string | null = null;
  private liftRef: Lift | null = null;
  private zipRef: Zipline | null = null;
  private climbPath: Vector3[] = [];
  private climbArc: number[] = [];
  private bellFrom = 0;
  private bellTo = 0;
  private bellParkY = 0;
  private readonly combat: { readonly inCombat: boolean };
  private deepT = 0;
  private backUp: { t: number; text: string } | null = null;
  /** the riser that breaks through beside a hero no way leads out from (game.ts gives the walk map) */
  wayOut: WayOut | null = null;
  private outDraft: Updraft | null = null;
  private riserUses = 0;
  private hintText: string | null = null;
  private hintTick = 0;
  private mantaEver = false;
  private summitSeen = false;
  private readonly tmp = new Vector3();
  private readonly tmp2 = new Vector3();

  constructor(deps: TraversalDeps) {
    this.world = deps.world;
    this.physics = deps.physics;
    this.bus = deps.bus;
    this.player = deps.player;
    this.progress = deps.progress;
    this.quests = deps.quests;
    this.systems = deps.systems;
    this.combat = deps.combat;
    const d = data(this.world.terrain);
    this.risers = d.risers; this.lifts = d.lifts; this.zips = d.zips; this.vents = d.vents;
    this.manta = { active: false, pos: this.mantaMount.pos, yaw: 0, pitch: 0, roll: 0, speed: 0, boosting: false, airborne: false };
    for (const r of this.risers) this.drafts.push(this.player.addUpdraft(r.updraft));
    for (const v of this.vents) this.drafts.push(this.player.addUpdraft(v.updraft));
    this.offs.push(
      this.bus.on('interact', (e) => { if (e.id.startsWith('lift_') || e.id.startsWith('zip_')) this.pendingUse = e.id; }),
      this.bus.on('trigger', (e) => { if (e.id === 'deep:arrived') this.unlockArrival(); else if (e.id === 'summit:reached') this.summitSeen = true; }),
      this.bus.on('player:death', () => this.onDeath()),
    );
  }

  dispose(): void {
    if (this.outDraft) this.player.removeUpdraft(this.outDraft);
    for (const f of this.offs) f();
    this.offs.length = 0;
    for (const d of this.drafts) this.player.removeUpdraft(d);
    this.drafts.length = 0;
  }

  // ===========================================================================================
  // input entry points (game.ts)
  // ===========================================================================================

  /** Interact press. Returns true if traversal used it (then don't pass it on to systems.interact). */
  interact(): boolean {
    const P = this.player;
    if (this.manta.active && P.mounted === this.mantaMount) { this.dismountManta(); return true; }
    const b = this.systems.boat;
    if (this.bell.phase === 'parked' && b && P.mounted === b) { this.stepOutOfBell(); return true; }
    if (this.bell.phase === 'down' || this.bell.phase === 'up') return true; // seated in the bell: swallow
    if (this.lift.active || (this.zip.active && this.zip.climbing)) return true;
    return false;
  }

  /** Whistle press: Skimmer in the water (with the whistle), otherwise the boat. */
  whistle(): boolean {
    const P = this.player;
    if (P.alive && P.mode === 'swim' && this.progress.has('mantaWhistle') && !this.manta.active) return this.callManta();
    if (this.manta.active) return false;
    return this.systems.whistle();
  }

  /** The diving bell can go down (or back up) right now. */
  get canBell(): boolean {
    const b = this.systems.boat;
    if (!b || this.player.mounted !== b) return false;
    if (this.bell.phase === 'idle') return this.systems.canDive;
    return this.bell.phase === 'parked';
  }

  /** Dive action: take the Sandpiper down as a bell, or back up from the Dry Deep floor. */
  dive(): boolean {
    const b = this.systems.boat;
    if (!this.canBell || !b) return false;
    const B = this.bell;
    B.active = true; B.t = 0; B.x = b.pos.x; B.z = b.pos.z;
    b.held = true;
    this.systems.dry = true;
    this.bellFrom = b.pos.y;
    if (B.phase === 'idle') {
      B.phase = 'down';
      this.bellTo = this.world.terrain.lowerAt(b.pos.x, b.pos.z) + K.bell.floorGap;
      this.bus.emit('sfx', { name: 'bell', pos: b.pos.clone() });
      this.bus.emit('toast', { text: 'The bell seals shut. Down we go.', kind: 'info' });
    } else {
      B.phase = 'up';
      this.bellTo = this.world.sea.level;
      this.bus.emit('sfx', { name: 'bell', pos: b.pos.clone() });
    }
    return true;
  }

  // ===========================================================================================
  // stepping
  // ===========================================================================================

  /** After systems.preStep, before player.step. `intent` drives the manta. */
  preStep(dt: number, intent?: PlayerIntent): void {
    if (!(dt > 0)) return;
    if (this.pendingUse) { const id = this.pendingUse; this.pendingUse = null; this.use(id); }
    if (this.lift.active) this.stepLift(dt);
    if (this.zip.active && this.zip.climbing) this.stepClimb(dt);
    const A = this.auto;
    if (this.manta.active) this.stepManta(dt, A && intent ? { ...intent, moveX: Math.sin(A.yaw), moveZ: Math.cos(A.yaw), camYaw: A.yaw, camPitch: A.pitch, sprint: A.boost, vertical: 0, jumpPressed: false } : intent);
    if (this.bell.phase !== 'idle') this.stepBell(dt);
  }

  /** After systems.step. */
  step(dt: number): void {
    if (!(dt > 0)) return;
    const P = this.player;
    if (this.zip.active && !this.zip.climbing) this.followZip();
    if (this.manta.active && P.mounted !== this.mantaMount) this.manta.active = false;
    // a bell boat that someone moved (whistle, respawn summon) is a boat again
    const b = this.systems.boat;
    if (b && this.bell.phase === 'parked' && Math.abs(b.pos.y - this.bellParkY) > 1) this.endBell();
    this.watch(dt);
  }

  // ===========================================================================================
  // interactables
  // ===========================================================================================

  private use(id: string): void {
    const P = this.player;
    if (!P.alive || P.mounted || this.lift.active || this.zip.active) return;
    if (id.startsWith('lift_')) {
      const m = /^lift_(.+)_(bottom|top)$/.exec(id);
      const l = m && this.lifts.find((x) => x.id === m[1]);
      if (l) this.startLift(l.id, m![2] === 'bottom' ? 1 : -1);
    } else {
      const z = this.zips.find((x) => x.id === id);
      if (z) this.startZipline(z.id);
    }
  }

  // ===========================================================================================
  // root lifts
  // ===========================================================================================

  /** Ride a root lift (also callable directly: tests, debug). dir +1 = up from the bottom. */
  startLift(id: string, dir: 1 | -1): boolean {
    const l = this.lifts.find((x) => x.id === id);
    const P = this.player;
    if (!l || !P.alive || this.lift.active) return false;
    this.liftRef = l;
    const L = this.lift;
    L.active = true; L.id = id; L.dir = dir; L.t = 0; L.seconds = l.seconds; L.s = dir > 0 ? 0 : 1;
    P.setScripted(true);
    this.liftPoint(l, L.s, L.pos);
    P.teleport(L.pos.x, L.pos.y, L.pos.z);
    this.bus.emit('sfx', { name: 'geyser', pos: L.pos.clone() });
    return true;
  }

  private liftPoint(l: Lift, s: number, out: Vector3): Vector3 {
    const d = clamp(s, 0, 1) * l.length, a = l.arc;
    let i = 1;
    while (i < a.length - 1 && a[i] < d) i++;
    const k = (d - a[i - 1]) / Math.max(a[i] - a[i - 1], 1e-6);
    return out.copy(l.path[i - 1]).lerp(l.path[i], clamp(k, 0, 1));
  }

  private stepLift(dt: number): void {
    const L = this.lift, l = this.liftRef!, P = this.player;
    L.t += dt;
    const u = smooth(L.t / L.seconds);
    L.s = L.dir > 0 ? u : 1 - u;
    const prev = this.tmp2.copy(L.pos);
    this.liftPoint(l, L.s, L.pos);
    const dx = L.pos.x - prev.x, dz = L.pos.z - prev.z;
    const yaw = Math.abs(dx) + Math.abs(dz) > 1e-4 ? Math.atan2(dx, dz) : P.yaw;
    P.teleport(L.pos.x, L.pos.y, L.pos.z, yaw);
    P.vel.set(dx / dt, (L.pos.y - prev.y) / dt, dz / dt);
    if (L.t >= L.seconds) {
      L.active = false;
      P.vel.set(0, 0, 0);
      P.setScripted(false);
      this.liftRef = null;
      this.bus.emit('sfx', { name: 'land', pos: L.pos.clone() });
    }
  }

  // ===========================================================================================
  // ziplines
  // ===========================================================================================

  /** Ride a zipline (climbing to its launch first if it has a climb). */
  startZipline(id: string): boolean {
    const z = this.zips.find((x) => x.id === id);
    const P = this.player;
    if (!z || !P.alive || this.zip.active || this.lift.active) return false;
    this.zipRef = z;
    const Z = this.zip;
    Z.active = true; Z.id = id; Z.seg = 0; Z.t = 0;
    if (z.climb) {
      Z.climbing = true;
      this.climbPath = [P.pos.clone(), ...z.climb];
      this.climbArc = [0];
      for (let i = 1; i < this.climbPath.length; i++) this.climbArc.push(this.climbArc[i - 1] + this.climbPath[i].distanceTo(this.climbPath[i - 1]));
      P.setScripted(true);
    } else {
      Z.climbing = false;
      this.launchSegment(0, z.speed);
    }
    return true;
  }

  private stepClimb(dt: number): void {
    const Z = this.zip, P = this.player, path = this.climbPath, arc = this.climbArc;
    Z.t += dt;
    const d = Z.t * K.climbSpeed, total = arc[arc.length - 1];
    let i = 1;
    while (i < arc.length - 1 && arc[i] < d) i++;
    const k = clamp((d - arc[i - 1]) / Math.max(arc[i] - arc[i - 1], 1e-6), 0, 1);
    const p = this.tmp.copy(path[i - 1]).lerp(path[i], k);
    const z = this.zipRef!;
    // face the mast on the way up (render/traversalFx.ts stands it on the climber's -x side), else the cable
    const c0 = z.cable[0], c1 = z.cable[1], up = path[i].y - path[i - 1].y > 0.8 * (arc[i] - arc[i - 1]);
    P.teleport(p.x, p.y, p.z, up ? -Math.PI / 2 : Math.atan2(c1.x - c0.x, c1.z - c0.z));
    if (d >= total) {
      Z.climbing = false;
      P.setScripted(false);
      this.launchSegment(0, z.speed);
    }
  }

  private launchSegment(seg: number, speed: number): void {
    const z = this.zipRef!;
    this.zip.seg = seg;
    this.player.startZip(z.cable[seg], z.cable[seg + 1], speed, z.maxSpeed);
    if (seg === 0) this.bus.emit('sfx', { name: 'zipline', pos: z.cable[0].clone() });
  }

  /** after player.step: chain to the next segment at a cable joint, or finish */
  private followZip(): void {
    const P = this.player, Z = this.zip, z = this.zipRef;
    if (!z) { Z.active = false; return; }
    if (P.mode === 'zip') return;
    const end = z.cable[Z.seg + 1];
    const atEnd = Math.hypot(P.pos.x - end.x, P.pos.y - (end.y - HANG), P.pos.z - end.z) < 0.8;
    if (atEnd && Z.seg + 2 < z.cable.length && P.alive) {
      this.launchSegment(Z.seg + 1, Math.max(4, P.vel.length()));
      return;
    }
    Z.active = false; Z.id = null; this.zipRef = null;
  }

  // ===========================================================================================
  // Skimmer the manta
  // ===========================================================================================

  /** A scene's hands on her, in place of the player's (null: the player rides). */
  auto: { yaw: number; pitch: number; boost: boolean } | null = null;
  /** The last net goes and she is off, with the hero holding on. */
  breakFree(at: Vector3, yaw: number): boolean {
    const P = this.player;
    // (a whistle in the same breath has her under the hero already)
    if (P.mounted === this.mantaMount && this.manta.active) this.dismountManta();
    if (!P.alive || P.mounted) return false;
    P.teleport(at.x, at.y, at.z, yaw);
    return this.callManta();
  }

  /** After a scene that carried her off: she swims here, this way, with the hero on her back. */
  settleManta(x: number, y: number, z: number, yaw: number): void {
    const st = this.manta, m = this.mantaMount;
    if (!st.active || this.player.mounted !== m) return;
    m.pos.set(x, y, z); m.yaw = st.yaw = yaw; m.pitch = st.pitch = st.roll = 0;
    st.airborne = false; st.speed = 6; this.mantaBeachT = this.mantaFloorT = 0;
    this.mantaVel.set(Math.sin(yaw) * 6, 0, Math.cos(yaw) * 6);
    m.seat(this.player.pos);
  }

  /** is the water here deep enough for her to come to a whistle? */
  mantaCanCome(x: number, z: number): boolean {
    const S = this.world.sea;
    return S.surfaceAt(x, z) - S.floorAt(x, z) >= M.minDepth + 0.6;
  }

  private callManta(): boolean {
    const P = this.player, S = this.world.sea, m = this.mantaMount;
    const x = P.pos.x, z = P.pos.z;
    const surf = S.surfaceAt(x, z), floor = S.floorAt(x, z);
    if (!this.mantaCanCome(x, z)) {
      this.bus.emit('sfx', { name: 'manta_call', pos: P.pos.clone() });
      this.bus.emit('toast', { text: 'Skimmer needs deeper water.', kind: 'warn' });
      return false;
    }
    m.pos.set(x, clamp(P.pos.y + 0.2, floor + M.floorGap, surf - M.surfaceGap - 0.2), z);
    m.yaw = P.yaw; m.pitch = 0;
    this.mantaVel.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)).multiplyScalar(2);
    const st = this.manta;
    st.active = true; st.speed = 2; st.pitch = 0; st.roll = 0; st.yaw = m.yaw; st.airborne = false; st.boosting = false;
    this.mantaBeachT = this.mantaFloorT = 0;
    this.mantaEver = true;
    P.mount(m);
    this.bus.emit('sfx', { name: 'manta_call', pos: P.pos.clone() });
    return true;
  }

  private dismountManta(): void {
    const P = this.player, st = this.manta;
    st.active = false; st.airborne = false;
    if (P.mounted === this.mantaMount) {
      const at = this.mantaMount.seat(this.tmp);
      P.dismount(at);
      // keep a little of the manta's momentum
      P.push(this.mantaVel.x * 0.3, Math.max(0, this.mantaVel.y) * 0.3, this.mantaVel.z * 0.3);
    }
  }

  private stepManta(dt: number, I?: PlayerIntent): void {
    const P = this.player, st = this.manta, m = this.mantaMount, S = this.world.sea, v = this.mantaVel;
    if (P.mounted !== m || !P.alive) { st.active = false; return; }
    const mx = I?.moveX ?? 0, mz = I?.moveZ ?? 0, vert = I?.vertical ?? 0;
    const mag = Math.min(1, Math.hypot(mx, mz));
    st.boosting = !!I?.sprint && mag > 0.3;

    if (st.airborne) {
      // breach: a ballistic arc, a little steering
      v.y -= M.gravity * dt;
      if (mag > 0.1) m.yaw = wrapPi(m.yaw + clamp(wrapPi(Math.atan2(mx, mz) - m.yaw), -M.turn * 0.4 * dt, M.turn * 0.4 * dt));
      const hs = Math.hypot(v.x, v.z);
      v.x = Math.sin(m.yaw) * hs; v.z = Math.cos(m.yaw) * hs;
      m.pos.addScaledVector(v, dt);
      m.pitch = Math.atan2(v.y, Math.max(hs, 1));
      const surf = S.surfaceAt(m.pos.x, m.pos.z), floor = S.floorAt(m.pos.x, m.pos.z);
      if (v.y < 0 && m.pos.y < surf - 0.3) {
        if (!(surf - floor >= M.minDepth) || m.pos.y < floor) { this.beach(); return; }
        st.airborne = false;
        v.y *= 0.4;
        this.bus.emit('sfx', { name: 'splash_big', pos: m.pos.clone() });
      } else if (m.pos.y < floor + 0.3) { this.beach(); return; }
    } else {
      // heading and pitch toward the stick (camera relative) and the camera's pitch
      // (up or down with no heading held: steeply, near the spot)
      let wantPitch = vert * 1.2, wantSpeed = Math.abs(vert) * 12;
      if (mag > 0.1) {
        const want = Math.atan2(mx, mz);
        m.yaw = wrapPi(m.yaw + clamp(wrapPi(want - m.yaw), -M.turn * dt, M.turn * dt));
        const cy = I?.camYaw ?? m.yaw, fwd = (mx * Math.sin(cy) + mz * Math.cos(cy)) / mag;
        wantPitch = clamp((I?.camPitch ?? 0) * Math.max(0, fwd) + vert * 0.8, -1.2, 1.2);
        wantSpeed = mag * (st.boosting ? M.boost : M.cruise);
      }
      // (straight down or up is a spiral: she is a swimmer, not a lift, and would leave the spot behind)
      else if (vert) m.yaw = wrapPi(m.yaw + M.spiral * Math.abs(Math.sin(m.pitch)) * dt);
      const prevYaw = st.yaw;
      m.pitch = approach(m.pitch, wantPitch, M.pitchRate * dt);
      const acc = wantSpeed > st.speed ? (st.boosting ? M.boostAccel : M.accel) : M.decel;
      st.speed = approach(st.speed, wantSpeed, acc * dt);
      const cp = Math.cos(m.pitch);
      v.set(Math.sin(m.yaw) * cp, Math.sin(m.pitch), Math.cos(m.yaw) * cp).multiplyScalar(st.speed);
      st.roll += (clamp(-wrapPi(m.yaw - prevYaw) / Math.max(dt, 1e-4) * 0.35, -0.8, 0.8) - st.roll) * Math.min(1, 6 * dt);

      // move with the water's shape: no rock, no air (except a breach), no shallows
      let nx = m.pos.x + v.x * dt, nz = m.pos.z + v.z * dt, ny = m.pos.y + v.y * dt;
      const wet = (x: number, z: number): boolean => S.surfaceAt(x, z) - S.floorAt(x, z) >= M.minDepth;
      // a rock face or the edge of the hole ahead: she turns along it, not into it
      // (a beach is another matter: straight up it, and off)
      if (!wet(nx, nz) && (S.inHole(nx, nz) || S.floorAt(nx + Math.sin(m.yaw) * 3, nz + Math.cos(m.yaw) * 3) > S.surfaceAt(nx, nz) + 3)) for (const off of M.slide) {
        const s = Math.max(4, Math.hypot(v.x, v.z)) * dt * Math.cos(off * 0.8), x = m.pos.x + Math.sin(m.yaw + off) * s, z = m.pos.z + Math.cos(m.yaw + off) * s;
        if (!wet(x, z) || !wet(x + Math.sin(m.yaw + off) * 2, z + Math.cos(m.yaw + off) * 2)) continue;
        nx = x; nz = z; m.yaw = wrapPi(m.yaw + clamp(off, -M.turn * dt, M.turn * dt));
        break;
      }
      const surfN = S.surfaceAt(nx, nz), floorN = S.floorAt(nx, nz);
      const depthN = surfN - floorN;
      if (!(depthN >= M.minDepth)) {
        // shallows, rock or a hole ahead: slide along, and get thrown off if we keep at it
        this.mantaBeachT += dt;
        if (this.mantaBeachT > 0.5 && depthN < M.minDepth && depthN > -Infinity && surfN > floorN - 0.01 && !S.inHole(nx, nz)) { this.beach(); return; }
        st.speed *= Math.max(0, 1 - 4 * dt);
      } else {
        this.mantaBeachT = Math.max(0, this.mantaBeachT - dt);
        const top = surfN - M.surfaceGap, bottom = floorN + M.floorGap;
        if (ny > top) {
          const breach = st.speed > M.breachMin && (m.pitch > 0.25 || !!I?.jumpPressed);
          if (breach) {
            st.airborne = true;
            v.y = Math.min(13, Math.max(7, st.speed * Math.sin(Math.max(m.pitch, 0.35)) + 4));
            ny = surfN + 0.05;
            this.bus.emit('sfx', { name: 'splash_big', pos: m.pos.clone() });
          } else { ny = top; if (m.pitch > 0) m.pitch = approach(m.pitch, 0, 3 * dt); }
        }
        // down at the floor of the open sea, which is only water's end: she lets the hero through it, to glide on into the Dry Deep
        // (once held there: a dive that only touches it swims on. She levels off at the bottom and noses down again, so near it counts)
        if (ny < bottom + 2.5 && floorN === CEIL && this.world.terrain.lowerAt(nx, nz) < CEIL - 8 && (vert < -0.3 || wantPitch < -0.3)) { if ((this.mantaFloorT += dt) > M.through) { this.through(nx, nz); return; } }
        else this.mantaFloorT = Math.max(0, this.mantaFloorT - dt);
        if (ny < bottom) { ny = bottom; if (m.pitch < 0) m.pitch = approach(m.pitch, 0, 3 * dt); }
        m.pos.set(nx, ny, nz);
      }
    }
    st.yaw = m.yaw; st.pitch = m.pitch;
    if (!st.airborne) st.speed = Math.max(0, st.speed);
  }

  private mantaFloorT = 0;
  private through(x: number, z: number): void {
    const P = this.player, st = this.manta;
    st.active = false; st.airborne = false;
    if (P.mounted !== this.mantaMount) return;
    P.dismount(this.tmp.set(x, CEIL - 2.2, z));
    P.push(this.mantaVel.x * 0.5, -4, this.mantaVel.z * 0.5);
    P.glide();
    this.bus.emit('sfx', { name: 'splash_small', pos: P.pos.clone() });
  }

  /** thrown off on the shallows / land */
  private beach(): void {
    const P = this.player, m = this.mantaMount, st = this.manta;
    st.active = false; st.airborne = false;
    if (P.mounted !== m) return;
    const S = this.world.sea, x = m.pos.x, z = m.pos.z;
    const g = this.physics.groundAt(x, z, m.pos.y + 1) ?? S.floorAt(x, z);
    this.tmp.set(x, Math.max(m.pos.y, g + 0.05), z);
    P.dismount(this.tmp);
    this.bus.emit('sfx', { name: 'splash_small', pos: this.tmp.clone() });
  }

  // ===========================================================================================
  // the diving bell
  // ===========================================================================================

  private stepBell(dt: number): void {
    const B = this.bell, b = this.systems.boat, P = this.player;
    if (!b) { this.endBell(); return; }
    if (B.phase === 'parked') {
      // whistled for, or brought to a waking hero: a boat again at once, not hauled back down to where she was parked
      if (Math.abs(b.pos.y - this.bellParkY) > 1 || Math.hypot(b.pos.x - B.x, b.pos.z - B.z) > 1) this.endBell();
      else b.pos.y = this.bellParkY;
      return;
    }
    B.t = Math.min(1, B.t + dt / K.bell.seconds);
    B.y = this.bellFrom + (this.bellTo - this.bellFrom) * smooth(B.t);
    b.pos.x = B.x; b.pos.z = B.z;
    b.pos.y = B.y;
    if (B.t < 1) return;
    if (B.phase === 'down') {
      B.phase = 'parked';
      this.bellParkY = B.y;
      this.systems.dry = false;
      if (P.mounted === b) this.stepOutOfBell();
      this.bus.emit('sfx', { name: 'land', pos: b.pos.clone() });
    } else {
      this.endBell();
      b.place(B.x, B.z, b.yaw);
      this.bus.emit('sfx', { name: 'splash_big', pos: b.pos.clone() });
    }
  }

  /** leave the parked bell onto the Dry Deep floor beside it */
  private stepOutOfBell(): void {
    const b = this.systems.boat, P = this.player;
    if (!b || P.mounted !== b) return;
    const T = this.world.terrain;
    const out = this.tmp;
    let best = Infinity;
    for (let r = 2.6; r <= 6 && best === Infinity; r += 0.7) {
      for (let i = 0; i < 12; i++) {
        const a = b.yaw + Math.PI / 2 + (i / 12) * Math.PI * 2;
        const x = b.pos.x + Math.sin(a) * r, z = b.pos.z + Math.cos(a) * r;
        const g = this.physics.groundAt(x, z, b.pos.y + 2) ?? T.lowerAt(x, z);
        if (Math.abs(g - (b.pos.y - K.bell.floorGap)) > 1.5 || !bodyClear(T, x, g + 0.05, z)) continue;
        out.set(x, g + 0.05, z); best = r; break;
      }
    }
    if (best === Infinity) out.set(b.pos.x, T.lowerAt(b.pos.x, b.pos.z) + 0.6, b.pos.z);
    P.dismount(out);
    this.systems.dry = false;
  }

  private endBell(): void {
    const B = this.bell, b = this.systems.boat;
    B.active = false; B.phase = 'idle'; B.t = 0;
    if (b) b.held = false;
    this.systems.dry = false;
  }

  // ===========================================================================================
  // unlocks, risers seen, hints
  // ===========================================================================================

  private unlockArrival(): void {
    for (const l of this.lifts) {
      if (l.unlock !== 'arrival' || this.quests.flag(l.flag)) continue;
      this.quests.setFlag(l.flag);
      this.bus.emit('toast', { text: `The ${l.name} stirs. It can carry you up to ${l.topName}.`, kind: 'good' });
    }
  }

  private onDeath(): void {
    if (this.lift.active) { this.lift.active = false; this.liftRef = null; this.player.setScripted(false); }
    if (this.zip.active) { if (this.zip.climbing) this.player.setScripted(false); this.zip.active = false; this.zip.climbing = false; this.zipRef = null; }
    this.manta.active = false;
  }

  private watch(dt: number): void {
    const P = this.player, p = P.pos, Q = this.quests;
    const deep = p.y < CEIL - 2 && this.systems.layer === 'deep';
    this.deepT = deep && !this.lift.active ? this.deepT + dt : 0;
    if (!deep) this.backUp = null;
    // which column are we in
    let riser: string | null = null, vent: string | null = null;
    if (P.inUpdraft) {
      for (const r of this.risers) if (Math.hypot(p.x - r.x, p.z - r.z) < r.r && p.y < r.topY) { riser = r.id; break; }
      if (!riser) for (const v of this.vents) if (Math.hypot(p.x - v.x, p.z - v.z) < v.r && p.y < v.y1) { vent = v.id; break; }
    }
    if (riser && riser !== this.inRiser) {
      this.riserUses++;
      if (!Q.flag(riser)) Q.setFlag(riser);
    }
    this.inRiser = riser; this.inVent = vent;
    if (++this.hintTick >= 15) { this.hintTick = 0; this.scan(deep); }
  }

  /** every quarter second: lifts found from below, risers seen, the hint line */
  private scan(deep: boolean): void {
    const P = this.player, p = P.pos, Q = this.quests;
    const W = this.wayOut, was = this.outDraft;
    if (W && (deep || was) && W.step(0.25, p, P.alive && P.mode === 'ground' && !this.combat.inCombat)) this.bus.emit('sfx', { name: 'geyser', pos: new Vector3(W.spring!.x, p.y, W.spring!.z) });
    if (was !== (W?.spring?.updraft ?? null)) {
      if (was) this.player.removeUpdraft(was);
      this.outDraft = W?.spring?.updraft ?? null;
      if (this.outDraft) W!.spring!.updraft = this.outDraft = this.player.addUpdraft(this.outDraft);
    }
    if (deep) {
      for (const l of this.lifts) {
        if (l.unlock !== 'found' || Q.flag(l.flag)) continue;
        const b = l.path[0];
        if (Math.hypot(p.x - b.x, p.z - b.z) < K.liftFindR) {
          Q.setFlag(l.flag);
          this.bus.emit('toast', { text: `A root lift! It climbs to ${l.topName}.`, kind: 'good' });
          this.bus.emit('sfx', { name: 'discover' });
        }
      }
      for (const r of this.risers) if (!Q.flag(r.id) && Math.hypot(p.x - r.x, p.z - r.z) < K.riserSeeR) Q.setFlag(r.id);
    }
    this.hintText = this.computeHint(deep);
  }

  /** One short line when the player is plainly stuck, else null. */
  hint(): string | null { return this.hintText; }

  private computeHint(deep: boolean): string | null {
    const P = this.player, p = P.pos;
    if (!P.alive || this.lift.active || this.zip.active || this.manta.active || this.bell.active) return null;
    if (this.wayOut?.spring) return null; // (the tracker says it)
    if (deep && this.deepT > 25 && P.mode !== 'scripted') {
      // the nearest dry-floor riser (or an awake lift bottom)
      let best = Infinity, bx = 0, bz = 0, what = 'bubble riser';
      for (const r of this.risers) {
        if (r.water) continue;
        const d = Math.hypot(r.x - p.x, r.z - p.z);
        if (d < best) { best = d; bx = r.x; bz = r.z; what = 'bubble riser'; }
      }
      for (const l of this.lifts) {
        if (!this.quests.flag(l.flag)) continue;
        const b = l.path[0], d = Math.hypot(b.x - p.x, b.z - p.z);
        if (d < best) { best = d; bx = b.x; bz = b.z; what = 'root lift'; }
      }
      const known = this.riserUses > 0 || this.risers.some((r) => this.quests.flag(r.id) && Math.hypot(r.x - p.x, r.z - p.z) < 120);
      if (!(best > 30 && (!known || this.deepT > 90))) return null;
      // said once, and not again for four minutes: the same words with every ten metres walked was a new toast each time
      if (!this.backUp || this.deepT > this.backUp.t + 240) this.backUp = { t: this.deepT, text: `To get back up, find a ${what}: about ${Math.round(best / 10) * 10} m ${compass(bx - p.x, bz - p.z)}.` };
      return this.backUp.text;
    }
    // at the foot of Emberpeak with no idea how to climb it
    const v0 = this.vents[0];
    if (P.mode === 'ground' && Math.hypot(p.x - v0.x, p.z - v0.z) < 14 && p.y < 12 && !this.summitDone()) return 'Hot vents climb Emberpeak: ride one up, then steer out and glide to the next ledge.';
    // swimming with the whistle and never called Skimmer
    if (!this.mantaEver && P.mode === 'swim' && P.underwater && this.progress.has('mantaWhistle') && P.underwaterTime > 8) return 'Whistle under water to call Skimmer.';
    return null;
  }

  /** the vent hint only matters while the climb is the job at hand */
  private summitDone(): boolean {
    if (this.summitSeen) return true;
    const q = this.quests.quests().find((x) => x.id === 'mq11_ember');
    return !q || q.state !== 'active';
  }
}

function compass(dx: number, dz: number): string {
  const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const a = Math.atan2(dx, -dz); // 0 = north (-z), clockwise toward east (+x)
  return names[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

// ---- static data for the renderer, against the shared baked terrain (the game's GameWorld uses it too)
const shared = data(getTerrain());
/** bubble risers: column (x, z, r) from floorY - 2 up to topY */
export const RISERS: readonly Riser[] = shared.risers;
/** root lifts: feet path bottom -> top (draw a root / vine along it) */
export const LIFTS: readonly Lift[] = shared.lifts;
/** ziplines: cable points (draw the cable), optional climb (draw a ladder), start = interact spot */
export const ZIPLINES: readonly Zipline[] = shared.zips;
/** Emberpeak vents: column (x, z, r) from y0 to y1 */
export const VENTS: readonly Vent[] = shared.vents;
