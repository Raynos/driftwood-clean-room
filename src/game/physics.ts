// Rapier-backed static collision world: terrain trimeshes that match the render
// mesh exactly, registered structures, kinematic moving platforms, scene
// queries, and a capsule character mover. Headless: no DOM, no WebGL.
//
// There are no dynamic bodies. Rapier 0.21 only refreshes its query BVH inside
// World.step(), so every mutation marks the world dirty and the next query (or
// update()) runs one step first. Nothing moved -> no step -> near-zero cost.

import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { RayHit } from '../sim/api';
import { within } from '../render/fetchPacked';
import type { SolidQuery } from '../world/world';
import { CEIL, CELL, EXTENT } from '../world/layout';
import type { Terrain } from '../world/terrain';
import { insideMesh, lineClear, overlapsInto, type P3 } from './unstuck';
import type { WalkProbe } from '../world/walkmap';

let ready: Promise<void> | null = null;
/** Load the Rapier WASM once. Safe to call repeatedly. */
export function initPhysics(): Promise<void> {
  return (ready ??= (async () => {
    // (the built page fetches it as a file of its own, vite.config.ts: a line that drops is tried again)
    for (let i = 0; ; i++) {
      try { await within(RAPIER.init(), 45_000); return; } catch (e) { if (i >= 3) throw e; await new Promise((f) => setTimeout(f, 800 * 2 ** i)); }
    }
  })());
}

// ---- collision groups ------------------------------------------------------------
export const G_TERRAIN = 0x0001;
export const G_STRUCT = 0x0002;
export const G_PLATFORM = 0x0004;
export const G_CHAR = 0x0008;
/** standing water that stops a body and the boom, and lets a look through (raycast): the ring round the Throne */
export const G_WATER = 0x0010;
const groups = (member: number, filter: number) => ((member & 0xffff) << 16) | (filter & 0xffff);
/** query group that sees everything solid */
const Q_SOLID = groups(0xffff, G_TERRAIN | G_STRUCT | G_PLATFORM | G_WATER);
/** a round solid this thin or thinner (m) is one the camera's boom passes in the air (Physics.sphereCast) */
const THIN_R = 0.6;
const Q_STRUCT = groups(0xffff, G_STRUCT | G_PLATFORM);

export type ColliderHandle = number;

/** tallest step the feet climb without a jump: 0.5 m, with a little over for a capsule's offset */
export const STEP_UP = 0.52;
/** the gap (m) the controller keeps to everything */
const SKIN = 0.02;
/** cos of the steepest face (58 deg) that is a kink in a walkable hill (inHill) */
const KINK = 0.53;
/** and the most such a hill climbs over 2 m (55 deg, the snag audit's ledge) */
const KINK_TAN = 1.43;
/** two steep faces whose outward directions oppose by more than this cosine make a crease the feet stand in (CharacterMover.move) */
export const CREASE_FACING = 0.3;
/** the steepest a crease's own line may climb and still be stood in (degrees; the route graph's WALK_MAX) */
export const CREASE_SLOPE_DEG = 38;
const CREASE_TAN = Math.tan((CREASE_SLOPE_DEG * Math.PI) / 180);
/** the walk map's body: a round this wide (the hero's own is 0.4) from the top of a step to over the head, on floors no steeper than 46 degrees */
const WALK_BODY_R = 0.42, WALK_BODY = [0.53, 1.75] as const, WALK_FLAT = 0.69;
/** the rounding of a scatter collider's rims on the Dry Deep's floor (m; Physics.addScatter) */
export const SCATTER_ROUND = 0.15;

export interface PlatformBox { hx: number; hy: number; hz: number; x?: number; y?: number; z?: number; yaw?: number }
/** Shape of a kinematic platform, in its local frame (origin = the pose you pass to setPose). */
export interface PlatformSpec {
  boxes?: PlatformBox[];
  /** convex hulls (xyz triples in the local frame): one seamless solid each, e.g. a deck plate */
  hulls?: Float32Array[];
  mesh?: { positions: Float32Array; indices?: Uint32Array | null };
}

export interface RayHitEx extends RayHit {
  /** collider handle that was hit */
  handle: ColliderHandle;
  /** the platform hit, if the collider belongs to one */
  platform: Platform | null;
}

const _q = new Quaternion();
const _v = new Vector3();
const _v2 = new Vector3();
const UP = new Vector3(0, 1, 0);

/** A kinematic moving platform (a ship deck). Set its pose every frame; anything standing on it is carried. */
export class Platform {
  readonly pos = new Vector3();
  readonly quat = new Quaternion();
  /** velocity over the last physics.update() */
  readonly linVel = new Vector3();
  readonly angVel = new Vector3();
  /** yaw change over the last update (radians) */
  dYaw = 0;
  readonly handles: ColliderHandle[] = [];
  /** pose as of the previous update */
  private readonly refPos = new Vector3();
  private readonly refQuat = new Quaternion();
  /** carry() maps points from (fromPos, rotation dq) to the current pose */
  private readonly fromPos = new Vector3();
  private readonly dq = new Quaternion();
  private moved = false;
  private poseSet = false;

  /** the box round all of it, in its own frame */
  readonly lo = new Vector3(Infinity, Infinity, Infinity);
  readonly hi = new Vector3(-Infinity, -Infinity, -Infinity);

  constructor(readonly body: RAPIER.RigidBody) {}

  /** The point is over it, among what stands on it, or within `m` of that. */
  within(p: { x: number; y: number; z: number }, m: number): boolean {
    const v = _v.set(p.x - this.pos.x, p.y - this.pos.y, p.z - this.pos.z).applyQuaternion(_q.copy(this.quat).invert());
    return v.x > this.lo.x - m && v.y > this.lo.y - m && v.z > this.lo.z - m && v.x < this.hi.x + m && v.y < this.hi.y + m && v.z < this.hi.z + m;
  }

  setPose(pos: { x: number; y: number; z: number }, quat: { x: number; y: number; z: number; w: number }): void {
    this.pos.set(pos.x, pos.y, pos.z);
    this.quat.set(quat.x, quat.y, quat.z, quat.w).normalize();
    if (!this.poseSet) { this.refPos.copy(this.pos); this.refQuat.copy(this.quat); this.fromPos.copy(this.pos); this.poseSet = true; }
    this.moved = true;
  }

  /** world velocity of a point riding the platform */
  velocityAt(point: { x: number; y: number; z: number }, out: Vector3): Vector3 {
    _v.set(point.x - this.pos.x, point.y - this.pos.y, point.z - this.pos.z);
    return out.copy(this.angVel).cross(_v).add(this.linVel);
  }

  /** displacement that a point riding the platform (given in the previous pose) underwent during the last update */
  carry(point: { x: number; y: number; z: number }, out: Vector3): Vector3 {
    out.set(point.x - this.fromPos.x, point.y - this.fromPos.y, point.z - this.fromPos.z).applyQuaternion(this.dq).add(this.pos);
    return out.set(out.x - point.x, out.y - point.y, out.z - point.z);
  }

  /** @internal called by Physics.update; returns true if the body moved */
  _update(dt: number): boolean {
    if (!this.moved) {
      this.linVel.set(0, 0, 0); this.angVel.set(0, 0, 0); this.dYaw = 0;
      this.dq.identity(); this.fromPos.copy(this.pos);
      return false;
    }
    this.moved = false;
    const inv = dt > 1e-6 ? 1 / dt : 0;
    const q = this.dq.copy(this.quat).multiply(_q.copy(this.refQuat).invert());
    if (q.w < 0) { q.x = -q.x; q.y = -q.y; q.z = -q.z; q.w = -q.w; }
    this.fromPos.copy(this.refPos);
    this.linVel.copy(this.pos).sub(this.refPos).multiplyScalar(inv);
    const s = Math.sqrt(Math.max(0, 1 - q.w * q.w));
    const ang = 2 * Math.acos(Math.min(1, q.w));
    if (s > 1e-6) this.angVel.set(q.x / s, q.y / s, q.z / s).multiplyScalar(ang * inv);
    else this.angVel.set(0, 0, 0);
    _v2.set(0, 0, 1).applyQuaternion(q);
    this.dYaw = Math.atan2(_v2.x, _v2.z);
    this.refPos.copy(this.pos); this.refQuat.copy(this.quat);
    // position-based kinematic: set both the current and the target pose so the query step lands exactly here
    const t = { x: this.pos.x, y: this.pos.y, z: this.pos.z }, r = { x: this.quat.x, y: this.quat.y, z: this.quat.z, w: this.quat.w };
    this.body.setTranslation(t, false);
    this.body.setRotation(r, false);
    this.body.setNextKinematicTranslation(t);
    this.body.setNextKinematicRotation(r);
    return true;
  }
}

export interface MoveResult {
  /** translation actually applied */
  dx: number; dy: number; dz: number;
  grounded: boolean;
  /** hit something above while moving up */
  ceiling: boolean;
  /** hit a wall (steep surface) */
  wall: boolean;
  /** walkable ground normal (0,1,0 when unknown) */
  nx: number; ny: number; nz: number;
  /** platform under the feet, if any */
  platform: Platform | null;
  /** grounded only on the crease of two faces each too steep to stand on (CREASE_FACING) */
  crease: boolean;
}
export const newMoveResult = (): MoveResult => ({ dx: 0, dy: 0, dz: 0, grounded: false, ceiling: false, wall: false, nx: 0, ny: 1, nz: 0, platform: null, crease: false });

/** Capsule character mover wrapping Rapier's KinematicCharacterController. `feet` positions throughout. */
export class CharacterMover {
  readonly collider: RAPIER.Collider;
  readonly kcc: RAPIER.KinematicCharacterController;
  private readonly half: number;
  private snap = true;
  private readonly desired = { x: 0, y: 0, z: 0 };
  private readonly moved = { x: 0, y: 0, z: 0 };
  private col: RAPIER.CharacterCollision | null = null;
  private readonly ray: RAPIER.Ray;
  /** cos of the steepest walkable slope */
  readonly walkCos: number;
  /** tan of the steepest walkable slope */
  private readonly walkTan: number;
  private readonly probe: RAPIER.Ball;
  /** the body with the controller's skin on */
  private readonly fat: RAPIER.Capsule;
  private readonly probePos = { x: 0, y: 0, z: 0 };
  private readonly down = { x: 0, y: -1, z: 0 };
  private readonly ident = { x: 0, y: 0, z: 0, w: 1 };
  /** tallest step climbed without a jump */
  private readonly stepH: number;
  private readonly tryRes = newMoveResult();
  private readonly tryFeet = new Vector3();

  constructor(private readonly phys: Physics, readonly radius: number, readonly height: number, opts: { step?: number; maxSlopeDeg?: number; snap?: number } = {}) {
    const w = phys.world;
    this.half = height / 2;
    const segHalf = Math.max(0.01, height / 2 - radius);
    this.collider = w.createCollider(RAPIER.ColliderDesc.capsule(segHalf, radius).setCollisionGroups(groups(G_CHAR, 0)).setSolverGroups(groups(G_CHAR, 0)));
    const k = (this.kcc = w.createCharacterController(SKIN));
    k.setUp({ x: 0, y: 1, z: 0 });
    k.setSlideEnabled(true);
    const slope = ((opts.maxSlopeDeg ?? 50) * Math.PI) / 180;
    k.setMaxSlopeClimbAngle(slope);
    k.setMinSlopeSlideAngle(slope);
    // Rapier 0.21's own autostep is unreliable (a 0.4 m kerb stops it while a 0.5 m one passes, and it
    // changes with the minimum width): CharacterMover.stepUp does it by hand, the same every time
    k.disableAutostep();
    this.stepH = opts.step ?? STEP_UP;
    k.enableSnapToGround(opts.snap ?? 0.4);
    k.setApplyImpulsesToDynamicBodies(false);
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    this.walkCos = Math.cos(slope) - 0.02;
    this.walkTan = Math.tan(slope);
    this.probe = new RAPIER.Ball(radius * 0.9);
    this.fat = new RAPIER.Capsule(segHalf, radius + SKIN);
  }

  setFeet(p: { x: number; y: number; z: number }): void {
    this.collider.setTranslation({ x: p.x, y: p.y + this.half, z: p.z });
  }

  setSnap(on: boolean): void {
    if (on === this.snap) return;
    this.snap = on;
    if (on) this.kcc.enableSnapToGround(0.4); else this.kcc.disableSnapToGround();
  }

  private supported = false;
  private sNx = 0; private sNy = 0; private sNz = 0;
  /** ground normal from the last move (0,1,0 when unsupported) */
  private gNx = 0; private gNy = 1; private gNz = 0;
  /** the last move ended standing on a platform */
  private onPlatform = false;
  /** steepest walkable contact of the last sweep (iNy 2: none) */
  private iNx = 0; private iNy = 2; private iNz = 0;
  /** the faces too steep to stand on that the last move touched from above (nx,ny,nz triples; crease) */
  private readonly steep = new Float32Array(3 * 6);
  private nSteep = 0;

  /** keep a steep face, once: one wall met over and over filled the list, and the wall across the gully was never seen */
  private addSteep(x: number, y: number, z: number): void {
    const S = this.steep;
    if (this.nSteep >= 6) return;
    for (let i = 0; i < 3 * this.nSteep; i += 3) if (S[i] * x + S[i + 1] * y + S[i + 2] * z > 0.999) return;
    const k = 3 * this.nSteep++;
    S[k] = x; S[k + 1] = y; S[k + 2] = z;
  }

  /** one controller sweep; accumulates into out and the support fields; returns the controller's grounded flag */
  private sweep(feet: Vector3, dx: number, dy: number, dz: number, out: MoveResult): boolean {
    const d = this.desired; d.x = dx; d.y = dy; d.z = dz;
    this.kcc.computeColliderMovement(this.collider, d, undefined, Q_SOLID);
    const m = this.kcc.computedMovement(this.moved as RAPIER.Vector);
    out.dx += m.x; out.dy += m.y; out.dz += m.z;
    feet.x += m.x; feet.y += m.y; feet.z += m.z;
    this.setFeet(feet);
    const walk = this.walkCos;
    const n = this.kcc.numComputedCollisions();
    for (let i = 0; i < n; i++) {
      const c = this.kcc.computedCollision(i, this.col ?? undefined);
      if (!c) continue;
      this.col = c;
      const cy = c.normal1.y;
      if (cy < -0.5 && dy > 0) out.ceiling = true;
      else if (cy < walk && cy > -0.5 && (dx !== 0 || dz !== 0)) out.wall = true;
      if (cy >= walk && cy < this.iNy) { this.iNx = c.normal1.x; this.iNy = cy; this.iNz = c.normal1.z; }
      if (cy < walk && cy > 0.15) this.addSteep(c.normal1.x, cy, c.normal1.z);
      if (cy >= walk && cy > this.sNy) {
        this.supported = true; this.sNx = c.normal1.x; this.sNy = cy; this.sNz = c.normal1.z;
        if (c.collider) out.platform = this.phys.platformOf(c.collider.handle);
      }
    }
    return this.kcc.computedGrounded();
  }

  /**
   * A grounded walk the horizontal sweep fell short on: lift the feet a step, sweep the rest of the way,
   * and set down again. Kept only when it lands on walkable ground and gets further than the plain
   * sweep did, so a kerb, a log seat or a stair's first tread up to `stepH` never needs a jump.
   */
  private stepUp(feet: Vector3, dx: number, dz: number, out: MoveResult): void {
    const want = Math.hypot(dx, dz), got = Math.hypot(out.dx, out.dz);
    if (want < 1e-4 || got > want * 0.7) return;
    const rx = dx - out.dx, rz = dz - out.dz;
    const t = this.tryRes, f = this.tryFeet.copy(feet);
    t.dx = 0; t.dy = 0; t.dz = 0; t.ceiling = false; t.wall = false; t.platform = null;
    const s0 = this.supported, sx = this.sNx, sy = this.sNy, sz = this.sNz, n0 = this.nSteep;
    this.sweep(f, 0, this.stepH, 0, t);
    const up = t.dy;
    if (up < 0.05) { this.nSteep = n0; this.restore(feet, s0, sx, sy, sz); return; }
    this.sweep(f, rx, 0, rz, t);
    // set down with a straight cast, not a sweep: a sweep slides the round of the capsule back off a
    // kerb's edge, where a cast leaves it resting on the edge for the next step to roll it on
    const c = this.probePos; c.x = f.x; c.y = f.y + this.half; c.z = f.z;
    const hit = this.phys.world.castShape(c, this.ident, this.down, this.collider.shape, 0, up + 0.04, true, undefined, Q_SOLID);
    const drop = hit ? hit.time_of_impact : up + 0.04;
    f.y -= drop; t.dy -= drop;
    this.setFeet(f);
    // the step is as tall as what it set down on (an edge's top when the capsule rests on its round)
    const rise = hit ? hit.witness1.y - feet.y : 0;
    const prog = (t.dx * rx + t.dz * rz) / Math.hypot(rx, rz);
    if (hit && prog > Math.hypot(rx, rz) * 0.3 && f.y - feet.y > -0.05 && rise <= this.stepH + 0.01) {
      out.dx += t.dx; out.dy += t.dy; out.dz += t.dz; out.wall = false;
      feet.copy(f);
      this.setFeet(feet);
      return;
    }
    this.nSteep = n0; this.restore(feet, s0, sx, sy, sz);
  }

  /** Push the feet out of whatever is nearer than the controller's skin; true when there was something. */
  private easeOff(feet: Vector3, out: MoveResult): boolean {
    let eased = false;
    const c = this.probePos, shape = this.collider.shape;
    for (let k = 0; k < 3; k++) {
      c.x = feet.x; c.y = feet.y + this.half; c.z = feet.z;
      let gap = SKIN - 0.004, nx = 0, ny = 0, nz = 0;
      this.phys.world.intersectionsWithShape(c, this.ident, this.fat, (q) => {
        const t = q.contactShape(shape, c, this.ident, SKIN);
        // (the normal on the body's own side points into what it touches)
        if (t && t.distance < gap) { gap = t.distance; nx = -t.normal2.x; ny = -t.normal2.y; nz = -t.normal2.z; }
        return true;
      }, undefined, Q_SOLID);
      if (!nx && !ny && !nz) break;
      const d = Math.min(0.05, SKIN + 0.002 - gap);
      feet.x += nx * d; feet.y += ny * d; feet.z += nz * d;
      out.dx += nx * d; out.dy += ny * d; out.dz += nz * d;
      eased = true;
    }
    if (eased) this.setFeet(feet);
    return eased;
  }

  /**
   * A face too steep to stand on, in a hill that is not: 45 degrees over 4 m, and hardly more than the feet
   * climb over 2. (The height map's squares are 2 m, and one of them kinks past the limit here and there.)
   */
  private inHill(feet: Vector3): boolean {
    const T = this.phys.terrain, S = this.steep;
    let on = false;
    for (let i = 0; i < 3 * this.nSteep; i += 3) {
      const h = Math.hypot(S[i], S[i + 2]) || 1, ux = -S[i] / h, uz = -S[i + 2] / h;
      if (S[i + 1] < KINK) continue; // a wall beside the feet, not what is under them
      const rise = (d: number) => T.groundAt(feet.x + ux * d, feet.z + uz * d, feet.y + 2 * d) - T.groundAt(feet.x - ux * d, feet.z - uz * d, feet.y + 0.5);
      if (!(rise(1) <= 2 * KINK_TAN) || !(rise(2) <= 4) || Math.abs(T.groundAt(feet.x, feet.z, feet.y + 0.5) - feet.y) > 0.42) return false;
      on = true;
    }
    return on;
  }

  private restore(feet: Vector3, s0: boolean, sx: number, sy: number, sz: number): void {
    this.setFeet(feet);
    this.supported = s0; this.sNx = sx; this.sNy = sy; this.sNz = sz;
  }

  /**
   * Move `feet` by (dx,dy,dz) with collide-and-slide. Mutates feet; fills out.
   * Horizontal and vertical motion run as two sweeps: Rapier 0.21's controller intermittently
   * refuses to slide when a single sweep combines horizontal motion with a downward push into flat ground.
   */
  move(feet: Vector3, dx: number, dy: number, dz: number, out: MoveResult): MoveResult {
    const P = this.phys;
    P.sync();
    this.setFeet(feet);
    out.ceiling = false; out.wall = false; out.platform = null;
    out.dx = 0; out.dy = 0; out.dz = 0;
    this.sNy = 0; this.sNx = 0; this.sNz = 0; this.supported = false; this.nSteep = 0;
    const split = (dx !== 0 || dz !== 0) && dy !== 0;
    let kccGrounded: boolean;
    if (split) {
      // Standing on a moving platform, the horizontal sweep follows the deck's plane plus a hair of lift: a
      // sweep with exactly zero vertical motion along a gently tilted floor (a rolling deck) at contact
      // distance gets pinned by Rapier (toi 0 against the floor, every iteration). The vertical sweep snaps
      // back down. (Terrain keeps the plain horizontal sweep.)
      let hy = 0;
      const lift = this.snap && this.onPlatform;
      if (lift) {
        const h = Math.hypot(dx, dz);
        const rise = this.gNy > 0.5 ? -(this.gNx * dx + this.gNz * dz) / this.gNy : 0;
        hy = Math.max(0, rise) + 0.01 * h;
      }
      this.iNy = 2;
      this.sweep(feet, dx, hy, dz, out);
      if (this.snap) {
        this.stepUp(feet, dx, dz, out);
        // held fast: touching something closer than the controller's skin, it sweeps nowhere at all, whichever
        // way it is asked. Eased off by a hair, it goes on.
        const want = Math.hypot(dx, dz);
        if (Math.hypot(out.dx, out.dz) < want * 0.3) {
          const x0 = feet.x, y0 = feet.y, z0 = feet.z, ox = out.dx, oy = out.dy, oz = out.dz, wall = out.wall, n0 = this.nSteep;
          const s0 = this.supported, sx = this.sNx, sy = this.sNy, sz = this.sNz;
          if (this.easeOff(feet, out)) {
            this.sweep(feet, dx - out.dx, 0, dz - out.dz, out);
            this.stepUp(feet, dx, dz, out);
            // (not when it lost ground: the walls of a gully hold the feet too)
            if (out.dx * dx + out.dz * dz < ox * dx + oz * dz) {
              feet.set(x0, y0, z0); out.dx = ox; out.dy = oy; out.dz = oz; out.wall = wall; this.nSteep = n0;
              this.restore(feet, s0, sx, sy, sz);
            }
          }
        }
      }
      // The same pin hits a walkable incline met mid-sweep that is not the floor underfoot (the foot of a
      // ramp, a box edge the autostep left the capsule perched on): Rapier slides nowhere, toi 0 every
      // iteration. Redo the rest of the step along that incline's plane.
      const rx = dx - out.dx, rz = dz - out.dz, want = Math.hypot(dx, dz);
      if (lift && this.iNy < 0.999 && Math.hypot(rx, rz) > want * 0.5) {
        const rise = -(this.iNx * rx + this.iNz * rz) / this.iNy;
        if (rise > 0) this.sweep(feet, rx, rise + 0.01 * Math.hypot(rx, rz), rz, out);
      }
      // The vertical sweep takes the lift back down, and reaches as far as the steepest walkable slope
      // drops over this step: Rapier snaps only a sweep that starts grounded, so over a crest, or running
      // down a ramp, the rider would be left hovering and hop.
      const reach = lift && dy < 0 ? Math.max(0, out.dy) + Math.hypot(out.dx, out.dz) * this.walkTan : 0;
      const x0 = feet.x, y0 = feet.y, z0 = feet.z;
      kccGrounded = this.sweep(feet, 0, dy - reach, 0, out);
      // set down on a kink in a hill, the sweep slides the feet back off it: they come down where they were
      if (this.snap && dy <= 0 && !this.supported && Math.hypot(feet.x - x0, feet.z - z0) > 1e-4 && this.inHill(feet)) {
        out.dx += x0 - feet.x; out.dy += y0 - feet.y; out.dz += z0 - feet.z;
        feet.set(x0, y0, z0);
        const c = this.probePos; c.x = x0; c.y = y0 + this.half; c.z = z0;
        const hit = P.world.castShape(c, this.ident, this.down, this.collider.shape, SKIN, reach - dy, true, undefined, Q_SOLID);
        const drop = hit ? hit.time_of_impact : reach - dy;
        feet.y -= drop; out.dy -= drop;
        this.setFeet(feet);
      }
    } else kccGrounded = this.sweep(feet, dx, dy, dz, out);
    const walk = this.walkCos;
    let supported = this.supported, nx = this.sNx, ny = this.sNy, nz = this.sNz;
    if (kccGrounded) {
      // confirm a walkable support right under the feet (the KCC also reports "grounded" against steep walls)
      const r = this.ray;
      r.origin.x = feet.x; r.origin.y = feet.y + 0.3; r.origin.z = feet.z;
      r.dir.x = 0; r.dir.y = -1; r.dir.z = 0;
      const h = P.world.castRayAndGetNormal(r, 0.6, true, undefined, Q_SOLID);
      if (h && h.normal.y >= walk) {
        supported = true; nx = h.normal.x; ny = h.normal.y; nz = h.normal.z;
        const pl = P.platformOf(h.collider.handle);
        if (pl) out.platform = pl;
      } else if (!supported) {
        // standing on an edge: sweep a sphere a little narrower than the capsule down
        const c = this.probePos; c.x = feet.x; c.y = feet.y + this.radius + 0.02; c.z = feet.z;
        const sh = P.world.castShape(c, this.ident, this.down, this.probe, 0, 0.3, false, undefined, Q_SOLID);
        if (sh && sh.normal1.y >= walk) {
          supported = true; nx = sh.normal1.x; ny = sh.normal1.y; nz = sh.normal1.z;
          const pl = P.platformOf(sh.collider.handle);
          if (pl) out.platform = pl;
        }
      }
    }
    // the crease of two faces each too steep to stand on (a V a body's width across, the floor of a
    // narrow canyon) holds the feet as a floor would: stand on it, with the two faces' mean as the normal
    let crease = false;
    if (!supported) {
      const S = this.steep;
      for (let i = 0; i < this.nSteep && !crease; i++) for (let j = i + 1; j < this.nSteep; j++) {
        const a = 3 * i, b = 3 * j;
        const ha = Math.hypot(S[a], S[a + 2]), hb = Math.hypot(S[b], S[b + 2]);
        if ((S[a] * S[b] + S[a + 2] * S[b + 2]) > -CREASE_FACING * ha * hb) continue;
        const sx = S[a] + S[b], sy = S[a + 1] + S[b + 1], sz = S[a + 2] + S[b + 2];
        if (sy / Math.hypot(sx, sy, sz) < walk) continue;
        // and only while the crease's own line (where the faces meet) is gentle enough to stand on: a
        // steep gully or the inside corner of a cliff stays a wall, never a stair
        const lx = S[a + 1] * S[b + 2] - S[a + 2] * S[b + 1], ly = S[a + 2] * S[b] - S[a] * S[b + 2], lz = S[a] * S[b + 1] - S[a + 1] * S[b];
        if (Math.abs(ly) > CREASE_TAN * Math.hypot(lx, lz)) continue;
        crease = supported = true; nx = sx; ny = sy; nz = sz;
        break;
      }
    }
    let hill = false;
    if (!supported && this.snap && dy <= 0 && this.inHill(feet)) { hill = supported = true; nx = this.steep[0]; ny = this.steep[1]; nz = this.steep[2]; }
    out.grounded = (kccGrounded || crease || hill) && supported;
    out.crease = crease && out.grounded;
    if (!supported) { nx = 0; ny = 1; nz = 0; out.platform = null; }
    const l = Math.hypot(nx, ny, nz) || 1;
    out.nx = nx / l; out.ny = ny / l; out.nz = nz / l;
    this.gNx = out.nx; this.gNy = out.ny; this.gNz = out.nz;
    this.onPlatform = out.grounded && out.platform !== null;
    return out;
  }

  dispose(): void {
    this.phys.world.removeCharacterController(this.kcc);
    this.phys.world.removeCollider(this.collider, false);
  }
}

/**
 * Build trimesh buffers for a grid layer over the given cells, split along each cell's flatter
 * diagonal exactly like Terrain.sample and the render mesh. `height(k)` gives the vertex height;
 * triangles for which `skip(a, b, c)` is true are left out.
 */
function gridMesh(T: Terrain, height: (k: number) => number, down: boolean, include: (k: number) => boolean, skip: (a: number, b: number, c: number) => boolean): { pos: Float32Array; idx: Uint32Array } | null {
  const n = T.n;
  const remap = new Int32Array(n * n).fill(-1);
  const verts: number[] = [];
  const idx: number[] = [];
  const v = (k: number) => {
    let r = remap[k];
    if (r < 0) {
      r = remap[k] = verts.length / 3;
      verts.push(T.origin + (k % n) * CELL, height(k), T.origin + Math.floor(k / n) * CELL);
    }
    return r;
  };
  const tri = (a: number, b: number, c: number) => { if (!skip(a, b, c)) idx.push(v(a), v(b), v(c)); };
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const k = j * n + i;
      if (!include(k)) continue;
      const a = k, b = k + 1, d = k + n, e = k + n + 1;
      const ha = height(a), hb = height(b), hd = height(d), he = height(e);
      if (Math.abs(ha - he) <= Math.abs(hb - hd)) {
        if (!down) { tri(a, e, b); tri(a, d, e); } else { tri(a, b, e); tri(a, e, d); }
      } else {
        if (!down) { tri(a, d, b); tri(b, d, e); } else { tri(a, b, d); tri(b, e, d); }
      }
    }
  }
  if (!idx.length) return null;
  return { pos: new Float32Array(verts), idx: new Uint32Array(idx) };
}

export class Physics implements SolidQuery {
  readonly world: RAPIER.World;
  readonly terrain: Terrain;
  /** terrain collider handles: upper top, root underside, lower floor */
  readonly terrainHandles: ColliderHandle[] = [];
  /** colliders came or went; or platforms moved and nothing else did */
  private dirty = true; private shifted = false;
  private readonly platforms: Platform[] = [];
  private readonly platformByCollider = new Map<ColliderHandle, Platform>();
  /** the static trimeshes that are closed (every edge has an even count of faces): the only ones insideMesh counts */
  private readonly closedMeshes = new Set<ColliderHandle>();
  private readonly ray: RAPIER.Ray;
  private readonly ball = new RAPIER.Ball(0.5);
  private readonly ident = { x: 0, y: 0, z: 0, w: 1 };
  private readonly tmpV = { x: 0, y: 0, z: 0 };
  private readonly tmpV2 = { x: 0, y: 0, z: 0 };
  /** number of query-BVH refresh steps taken (for perf tests) */
  steps = 0;

  /** Requires `await initPhysics()` first. */
  constructor(terrain: Terrain) {
    this.terrain = terrain;
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    const T = terrain, n = T.n, U = T.upper, R = T.root, L = T.lower;
    const hasRock = (k: number) => U[k] > CEIL || U[k + 1] > CEIL || U[k + n] > CEIL || U[k + n + 1] > CEIL;
    const top = (k: number) => Math.max(U[k], CEIL);
    // the root never rises above the top surface (it can near the trench massif, where the floor is high)
    const under = (k: number) => Math.min(R[k], top(k));
    // triangles lying flat on the ceiling with no rock at any corner are zero-thickness sheets where
    // upperAt() says there is only sea: leave them out so nothing stands on the water ceiling
    const noRockTri = (a: number, b: number, c: number) => U[a] <= CEIL && U[b] <= CEIL && U[c] <= CEIL;
    const layers: [(k: number) => number, boolean, (k: number) => boolean, (a: number, b: number, c: number) => boolean][] = [
      [top, false, hasRock, noRockTri],
      [under, true, hasRock, noRockTri],
      [(k) => L[k], false, () => true, () => false],
    ];
    // (in this order: the feet settle a touch of two of them by which came first. The biggest first would take 14 MB less, and a walk at Stiltwick stops)
    for (const [height, down, inc, skip] of layers) {
      const m = gridMesh(T, height, down, inc, skip);
      if (!m) continue;
      const desc = RAPIER.ColliderDesc.trimesh(m.pos, m.idx, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setCollisionGroups(groups(G_TERRAIN, 0xffff));
      this.terrainHandles.push(this.world.createCollider(desc).handle);
    }
  }

  /** Per fixed step, before anything moves against platforms: applies platform poses and refreshes queries. */
  update(dt: number): void {
    for (const p of this.platforms) if (p._update(dt)) this.shifted = true;
    this.sync();
  }

  /** Refresh the query BVH if anything changed. Called automatically by every query. */
  sync(): void {
    if (!this.dirty && !this.shifted) return;
    if (this.dirty) this.world.step();
    else {
      // Only platforms moved (the Gull under sail, every tick). World.step() is this same pipeline step and then a
      // walk over every collider on the island to list the new and drop the removed: there are none, and the walk
      // was nineteen twentieths of the cost.
      const w = this.world;
      w.physicsPipeline.step(w.gravity, w.integrationParameters, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
    }
    this.dirty = this.shifted = false;
    this.steps++;
  }

  /** The page's own copies of the solids' corners go: the physics has them, and gives a new one to whoever asks for a `shape`. */
  dropCopies(): void { this.world.colliders.forEach((c) => { (c as unknown as { _shape: unknown })._shape = undefined; }); }

  // ---- static colliders ------------------------------------------------------------

  private add(desc: RAPIER.ColliderDesc, member = G_STRUCT): ColliderHandle {
    desc.setCollisionGroups(groups(member, 0xffff));
    this.dirty = true;
    return this.world.createCollider(desc).handle;
  }

  addBox(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, yaw = 0, member = G_STRUCT): ColliderHandle {
    _q.setFromAxisAngle(UP, yaw);
    return this.add(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }), member);
  }

  /**
   * Upright cylinder (a trunk, a rock) standing on the land at yBase. Its foot is sunk a radius deeper:
   * on a slope a flat foot stands proud of the downhill side as a sharp rim the feet wedge on.
   */
  addCylinder(x: number, yBase: number, z: number, r: number, h: number): ColliderHandle {
    const sink = Math.min(r, 1.5);
    return this.add(RAPIER.ColliderDesc.cylinder((h + sink) / 2, r).setTranslation(x, yBase - sink + (h + sink) / 2, z));
  }

  /**
   * A scatter piece's collider (render/scatter.ts ScatterCollider: base y sunk into the land, height h,
   * radius r): an upright cylinder, as addCylinder. On the Dry Deep's floor its rims are rounded
   * (SCATTER_ROUND m): there a rock or a stalagmite stands every few metres (three times as many since
   * 475cad9), and a capsule that met a square rim, or started a step touching a side, stuck there (the
   * snag audit's stops at 89.7,-231.9, -145.3,-215.8 and 80,-192). The islands keep square rims: rounded,
   * two trunks there caught the walker instead.
   */
  addScatter(c: { x: number; y: number; z: number; r: number; h: number }): ColliderHandle {
    if (c.y >= CEIL) return this.addCylinder(c.x, c.y - 0.3, c.z, c.r, c.h + 0.3);
    const yBase = c.y - 0.3, h = c.h + 0.3, sink = Math.min(c.r, 1.5), b = Math.min(SCATTER_ROUND, c.r * 0.3);
    return this.add(RAPIER.ColliderDesc.roundCylinder((h + sink) / 2 - b, c.r - b, b).setTranslation(c.x, yBase - sink + (h + sink) / 2, c.z));
  }

  /** A convex hull of the points (xyz triples): solid all through (a site's box or column, models/kit.ts Site.solids). */
  addHull(points: Float32Array): ColliderHandle | null {
    const d = RAPIER.ColliderDesc.convexHull(points);
    return d ? this.add(d) : null;
  }

  addBall(x: number, y: number, z: number, r: number): ColliderHandle {
    return this.add(RAPIER.ColliderDesc.ball(r).setTranslation(x, y, z));
  }

  /** Static trimesh. positions are xyz triples; indices default to sequential triangles; matrix transforms to world. */
  addMesh(positions: Float32Array, indices?: Uint32Array | null, matrix?: Matrix4): ColliderHandle {
    let pos = positions;
    if (matrix) {
      pos = new Float32Array(positions.length);
      const e = matrix.elements;
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i], y = positions[i + 1], z = positions[i + 2];
        pos[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
        pos[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        pos[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
    }
    let idx = indices ?? null;
    if (!idx) { idx = new Uint32Array(pos.length / 3); for (let i = 0; i < idx.length; i++) idx[i] = i; }
    const h = this.add(RAPIER.ColliderDesc.trimesh(pos, idx));
    if (closedMesh(pos, idx)) this.closedMeshes.add(h);
    return h;
  }

  remove(handle: ColliderHandle): void {
    const c = this.world.getCollider(handle);
    if (!c) return;
    this.platformByCollider.delete(handle);
    this.closedMeshes.delete(handle);
    this.world.removeCollider(c, false);
    this.dirty = true;
  }

  setEnabled(handle: ColliderHandle, on: boolean): void {
    const c = this.world.getCollider(handle);
    if (!c || c.isEnabled() === on) return;
    c.setEnabled(on);
    this.dirty = true;
  }

  // ---- platforms ---------------------------------------------------------------------

  addPlatform(spec: PlatformSpec): Platform {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const p = new Platform(body);
    const g = groups(G_PLATFORM, 0xffff);
    const round = (x: number, y: number, z: number): void => { p.lo.min(_v.set(x, y, z)); p.hi.max(_v); };
    for (const pts of [...(spec.hulls ?? []), ...(spec.mesh ? [spec.mesh.positions] : [])]) for (let i = 0; i < pts.length; i += 3) round(pts[i], pts[i + 1], pts[i + 2]);
    for (const b of spec.boxes ?? []) {
      const c = Math.abs(Math.cos(b.yaw ?? 0)), n = Math.abs(Math.sin(b.yaw ?? 0)), ex = b.hx * c + b.hz * n, ez = b.hx * n + b.hz * c;
      round((b.x ?? 0) - ex, (b.y ?? 0) - b.hy, (b.z ?? 0) - ez); round((b.x ?? 0) + ex, (b.y ?? 0) + b.hy, (b.z ?? 0) + ez);
      _q.setFromAxisAngle(UP, b.yaw ?? 0);
      const d = RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x ?? 0, b.y ?? 0, b.z ?? 0)
        .setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }).setCollisionGroups(g);
      p.handles.push(this.world.createCollider(d, body).handle);
    }
    for (const pts of spec.hulls ?? []) {
      const d = RAPIER.ColliderDesc.convexHull(pts);
      if (d) p.handles.push(this.world.createCollider(d.setCollisionGroups(g), body).handle);
    }
    if (spec.mesh) {
      const pos = spec.mesh.positions;
      let idx = spec.mesh.indices ?? null;
      if (!idx) { idx = new Uint32Array(pos.length / 3); for (let i = 0; i < idx.length; i++) idx[i] = i; }
      p.handles.push(this.world.createCollider(RAPIER.ColliderDesc.trimesh(pos, idx).setCollisionGroups(g), body).handle);
    }
    for (const h of p.handles) this.platformByCollider.set(h, p);
    this.platforms.push(p);
    this.dirty = true;
    return p;
  }

  removePlatform(p: Platform): void {
    const i = this.platforms.indexOf(p);
    if (i < 0) return;
    this.platforms.splice(i, 1);
    for (const h of p.handles) this.platformByCollider.delete(h);
    this.world.removeRigidBody(p.body);
    this.dirty = true;
  }

  platformOf(handle: ColliderHandle): Platform | null {
    return this.platformByCollider.get(handle) ?? null;
  }

  // ---- queries -------------------------------------------------------------------------

  /** Highest solid surface at or below y + 1.5 (terrain exact from the heightfields, plus structures and platforms). */
  groundAt(x: number, z: number, y: number): number | null {
    if (!(Math.abs(x) <= EXTENT && Math.abs(z) <= EXTENT)) return null;
    const T = this.terrain;
    let g = T.groundAt(x, z, y);
    const s = this.structureGround(x, z, y + 1.5, Math.max(4, y + 1.5 - g + 0.1));
    if (s !== null && s > g) g = s;
    return g;
  }

  /** Top of the highest structure/platform surface under (x, top, z) within maxDist, ignoring faces seen from inside. */
  structureGround(x: number, z: number, top: number, maxDist: number): number | null {
    this.sync();
    const r = this.ray;
    let oy = top, left = maxDist;
    for (let it = 0; it < 4 && left > 0; it++) {
      r.origin.x = x; r.origin.y = oy; r.origin.z = z;
      r.dir.x = 0; r.dir.y = -1; r.dir.z = 0;
      const h = this.world.castRayAndGetNormal(r, left, false, undefined, Q_STRUCT);
      if (!h) return null;
      const hy = oy - h.timeOfImpact;
      if (h.normal.y > 0.05) return hy;
      // hit an inside face: continue just below it
      const step = h.timeOfImpact + 0.01;
      oy -= step; left -= step;
    }
    return null;
  }

  /** Ray against all static solids and platforms. dir must be normalised. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number): RayHit | null {
    return this.raycastEx(ox, oy, oz, dx, dy, dz, maxDist);
  }

  raycastEx(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number, mask = G_TERRAIN | G_STRUCT | G_PLATFORM): RayHitEx | null {
    this.sync();
    const r = this.ray;
    r.origin.x = ox; r.origin.y = oy; r.origin.z = oz;
    r.dir.x = dx; r.dir.y = dy; r.dir.z = dz;
    const h = this.world.castRayAndGetNormal(r, maxDist, true, undefined, groups(0xffff, mask));
    if (!h) return null;
    const t = h.timeOfImpact;
    let nx = h.normal.x, ny = h.normal.y, nz = h.normal.z;
    // report the normal facing the ray (trimeshes are two-sided)
    if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; }
    return { dist: t, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t, nx, ny, nz, handle: h.collider.handle, platform: this.platformOf(h.collider.handle) };
  }

  /**
   * Sweep a sphere. Returns the first contact (point on the obstacle, its normal, travel distance) or null.
   * With stopAtPenetration = false a sphere that starts overlapping can still move out of the overlap.
   * With skipThin, a thin round solid (a palm trunk, a post: THIN_R) is passed through (the camera in the air).
   */
  sphereCast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, radius: number, maxDist: number, stopAtPenetration = true, skipThin = false): RayHit | null {
    this.sync();
    this.ball.radius = radius;
    const p = this.tmpV; p.x = ox; p.y = oy; p.z = oz;
    const v = this.tmpV2; v.x = dx; v.y = dy; v.z = dz;
    const h = this.world.castShape(p, this.ident, v, this.ball, 0, maxDist, stopAtPenetration, undefined, Q_SOLID, undefined, undefined, skipThin ? this.notThin : undefined);
    if (!h) return null;
    const st = h.collider.shapeType();
    // (a site's walls are hulls now: still a mesh to the camera, not a primitive)
    return { dist: h.time_of_impact, x: h.witness1.x, y: h.witness1.y, z: h.witness1.z, nx: h.normal1.x, ny: h.normal1.y, nz: h.normal1.z, land: this.terrainHandles.includes(h.collider.handle), prim: st !== RAPIER.ShapeType.TriMesh && st !== RAPIER.ShapeType.HeightField && st !== RAPIER.ShapeType.ConvexPolyhedron };
  }

  private readonly isThin = (c: RAPIER.Collider): boolean => !this.notThin(c);
  /** false for a thin round solid (a trunk, a post, a pebble: THIN_R round at most) */
  private readonly notThin = (c: RAPIER.Collider): boolean => {
    const st = c.shapeType();
    return !((st === RAPIER.ShapeType.Cylinder || st === RAPIER.ShapeType.RoundCylinder || st === RAPIER.ShapeType.Capsule || st === RAPIER.ShapeType.Ball) && c.radius() <= THIN_R);
  };

  /** True if a sphere overlaps any solid (with skipThin, any but the thin round ones the camera passes). */
  overlapSphere(x: number, y: number, z: number, r: number, skipThin = false): boolean {
    this.sync();
    this.ball.radius = r;
    const p = this.tmpV; p.x = x; p.y = y; p.z = z;
    return this.world.intersectionWithShape(p, this.ident, this.ball, undefined, Q_SOLID, undefined, undefined, skipThin ? this.notThin : undefined) !== null;
  }

  /** The shortest level way out of an upright trunk or post (THIN_R) a ball overlaps, or null when it is in none. */
  outOfThin(x: number, y: number, z: number, r: number): { x: number; z: number } | null {
    this.sync();
    this.ball.radius = r;
    const p = this.tmpV; p.x = x; p.y = y; p.z = z;
    const c = this.world.intersectionWithShape(p, this.ident, this.ball, undefined, Q_SOLID, undefined, undefined, this.isThin);
    if (!c) return null;
    const t = c.translation(), dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz), need = c.radius() + r + 0.03 - d;
    if (need <= 0) return null;
    return d > 1e-3 ? { x: (dx / d) * need, z: (dz / d) * need } : { x: need, z: 0 };
  }

  /**
   * The structure trimesh (x, y, z) stands inside, or null (unstuck.ts insideMesh: ray-crossing parity; Rapier's
   * overlap tests see only a trimesh's surface). The terrain's sheets are left out: the land has its own test.
   * So are the sites' open sheets (roofs, treads, the Throne arena's ring walls): a ring of single walls round a
   * floor is crossed once by every level ray and read as "inside" (the break-it pass's D1, 1,883 site floors).
   * Only a closed mesh has an inside.
   */
  insideMesh(x: number, y: number, z: number): ColliderHandle | null {
    this.sync();
    if (!this.closedMeshes.size) return null;
    return insideMesh(RAPIER, this.world, x, y, z, groups(0xffff, G_STRUCT), (c) => this.closedMeshes.has(c.handle))?.handle ?? null;
  }

  /** What the walk map asks of the static solids (world/walkmap.ts); the ways' own moving platforms are no ground. */
  walkProbe(): WalkProbe {
    const Q = groups(0xffff, G_STRUCT), ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), body = new RAPIER.Cylinder((WALK_BODY[1] - WALK_BODY[0]) / 2, WALK_BODY_R), at = { x: 0, y: 0, z: 0 };
    return {
      footprints: (box) => {
        this.sync();
        this.world.forEachCollider((c) => {
          if (c.collisionGroups() >>> 16 !== G_STRUCT) return;
          const t = c.translation(), st = c.shapeType(), v = st === RAPIER.ShapeType.TriMesh || st === RAPIER.ShapeType.ConvexPolyhedron ? c.vertices() : null;
          if (!v) {
            // upright rounds; a turned box by the ball round it
            const cub = st === RAPIER.ShapeType.Cuboid, he = cub ? c.halfExtents() : null;
            const r = he ? Math.hypot(he.x, he.y, he.z) : c.radius() + (st === RAPIER.ShapeType.RoundCylinder ? c.roundRadius() : 0), h = he ? r : st === RAPIER.ShapeType.Ball ? r : c.halfHeight() + 0.2;
            box(t.x - r, t.z - r, t.x + r, t.z + r, t.y - h, t.y + h);
            return;
          }
          const q = c.rotation(), rot = new Quaternion(q.x, q.y, q.z, q.w), p = new Vector3(), idx = st === RAPIER.ShapeType.TriMesh ? c.indices() : null;
          // a hull whole; a sheet triangle by triangle
          const step = idx ? 3 : v.length / 3, n = idx ? idx.length : v.length / 3;
          for (let k = 0; k < n; k += step) {
            let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
            for (let e = 0; e < step; e++) {
              const w = (idx ? idx[k + e] : k + e) * 3;
              p.set(v[w], v[w + 1], v[w + 2]).applyQuaternion(rot).add(t as Vector3);
              x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); z1 = Math.max(z1, p.z);
            }
            box(x0, z0, x1, z1, y0, y1);
          }
        });
      },
      floors: (x, z, y0, y1, out) => {
        out.length = 0;
        ray.origin.x = x; ray.origin.z = z;
        let y = y1;
        for (let k = 0; k < 12 && y > y0; k++) {
          ray.origin.y = y;
          const h = this.world.castRayAndGetNormal(ray, y - y0, false, undefined, Q);
          if (!h) break;
          y -= h.timeOfImpact;
          // (a sheet has two faces: its normal may come back pointing down)
          const ny = h.collider.shapeType() === RAPIER.ShapeType.TriMesh ? Math.abs(h.normal.y) : h.normal.y;
          if (ny > WALK_FLAT && (!out.length || out[out.length - 1] - y > 0.1)) out.push(y);
          y -= 0.02;
        }
        return out;
      },
      stands: (x, y, z) => {
        at.x = x; at.y = y + (WALK_BODY[0] + WALK_BODY[1]) / 2; at.z = z;
        return !this.world.intersectionWithShape(at, this.ident, body, undefined, Q);
      },
    };
  }

  /** Add to `out` every solid a ball at (x, y, z) overlaps. */
  overlapsInto(x: number, y: number, z: number, r: number, out: Set<ColliderHandle>): Set<ColliderHandle> {
    this.sync();
    return overlapsInto(RAPIER, this.world, x, y, z, r, Q_SOLID, out);
  }

  /** No structure or platform on the line from a to b but the ones in `skip` (the land is left out: unstuck's reach test is about walls and gates). */
  lineClear(a: P3, b: P3, skip: ReadonlySet<ColliderHandle>): boolean {
    this.sync();
    return lineClear(RAPIER, this.world, a, b, Q_STRUCT, skip);
  }

  createMover(radius: number, height: number, opts?: { step?: number; maxSlopeDeg?: number; snap?: number }): CharacterMover {
    return new CharacterMover(this, radius, height, opts);
  }

  dispose(): void { this.world.free(); }
}

/**
 * A closed trimesh: welded at 1 mm, with the twin faces of a two-sided sheet cancelled in pairs, every edge is
 * shared by an even number of faces (two, for a simple solid). An open sheet has border edges with one face; a
 * two-sided one (a wall drawn from both sides, the Throne's ring) would pass the edge count, and has no inside.
 */
export function closedMesh(pos: Float32Array, idx: Uint32Array): boolean {
  const weld = new Map<string, number>(), id = new Int32Array(pos.length / 3);
  for (let i = 0; i < id.length; i++) {
    const k = `${Math.round(pos[i * 3] * 1000)},${Math.round(pos[i * 3 + 1] * 1000)},${Math.round(pos[i * 3 + 2] * 1000)}`;
    let v = weld.get(k);
    if (v === undefined) weld.set(k, v = weld.size);
    id[i] = v;
  }
  // the faces left once twins cancel (same three corners, either way round)
  const twins = new Map<string, number[]>();
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const a = id[idx[t]], b = id[idx[t + 1]], c = id[idx[t + 2]];
    if (a === b || b === c || c === a) continue;
    const k = [a, b, c].sort((p, q) => p - q).join(',');
    const f = twins.get(k);
    if (f) f.push(a, b, c); else twins.set(k, [a, b, c]);
  }
  const edges = new Map<number, number>(), n = weld.size;
  let faces = 0;
  for (const f of twins.values()) {
    if ((f.length / 3) % 2 === 0) continue;
    const [a, b, c] = f;
    faces++;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = Math.min(u, v) * n + Math.max(u, v);
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  }
  if (faces < 4) return false;
  for (const e of edges.values()) if (e % 2) return false;
  return true;
}
