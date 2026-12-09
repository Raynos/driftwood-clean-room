// Player movement: ground, air, water, the Dry Deep glide, updrafts, mounts,
// zip lines, grapple, attack lunges, damage. Fixed 60 Hz. Headless.
//
// Yaw convention (shared with combat): forward = (sin yaw, 0, cos yaw), yaw = atan2(dx, dz).
// Pitch: positive = looking up.

import { Vector3 } from 'three';
import type { Bus, DamageKind, PlayerApi, PlayerMode, ProgressApi, SfxName } from '../sim/api';
import type { GameWorld } from '../world/world';
import { CEIL, EXTENT } from '../world/layout';
import { newMoveResult, type CharacterMover, type Physics, type Platform } from './physics';
import { NO_PROGRESS, NoProgressWatch } from './unstuck';

// ---- tuning ------------------------------------------------------------------------------
export const PLAYER_TUNING = {
  radius: 0.4,
  height: 1.8,
  run: 6.5,
  sprint: 9.5,
  accel: 60,
  decel: 50,
  airAccel: 22,
  airDrag: 1.5,
  turnRate: 14,
  jumpApex: 1.6,
  gravityUp: 28,
  gravityDown: 42,
  /** gravity multiplier while rising with jump released (variable height) */
  jumpCut: 2.4,
  coyote: 0.1,
  jumpBuffer: 0.12,
  doubleJumpApex: 1.2,
  terminal: 40,
  dodgeDist: 5.5,
  dodgeTime: 0.42,
  dodgeIframes: 0.3,
  dodgeCooldown: 0.7,
  /** a roll pressed a moment early (mid-cooldown, mid-air) still comes out */
  dodgeBuffer: 0.15,
  swimDashDist: 4.2,
  /** water depth at the feet beyond which you swim (with hysteresis on the way out) */
  swimDepth: 1.25,
  swimExitDepth: 1.05,
  /** feet sit this far under the surface when floating (head rides the waves) */
  floatDepth: 1.35,
  swimSurf: 4.2,
  swimSurfSprint: 6,
  swimUnder: 5,
  swimUnderSprint: 7.5,
  swimAccel: 16,
  swimDecel: 9,
  /** camPitch below this while swimming forward dives */
  diveLookPitch: -0.6,
  breachSpeed: 12.5,
  glideFall: 9,
  glideSpeed: 10,
  glideAccel: 26,
  glideDive: 30,
  updraftSpeed: 14,
  eye: 1.6,
  zipHang: 1.9,
  ledgeDrop: 1.2,
  respawnGrace: 1.5,
} as const;
const K = PLAYER_TUNING;
const JUMP_V = Math.sqrt(2 * K.gravityUp * K.jumpApex);
const DJUMP_V = Math.sqrt(2 * K.gravityUp * K.doubleJumpApex);
/** dodge speed profile v(t) = vmax (1 - 0.6 (t/T)^2), distance = 0.8 vmax T */
/**
 * A roll down a slope (playtest 2, fair-fight bot): it keeps its full speed only while the ground ahead
 * falls less than `slope` m per metre; steeper, it slows so the drop per step stays at that, and where
 * the ground falls away more than `edge` m past a step's own length (a bank, a cliff) the roll stops at
 * the edge, i-frames and all, as a player rolls to their feet. So a roll on a hillside no longer
 * carries the hero away from the follow-up.
 */
export const ROLL_SLOPE = { slope: 0.35, edge: 0.15, minK: 0.3 } as const;
/**
 * Wedged in the air: a body held off the ground by steep faces alone (a crevice narrower than the capsule,
 * the wall of a pit too steep to climb) falls no further and can't jump. After `wait` seconds in the air
 * (or touching down for less than `foot` seconds at a time) with the feet wanting down and the body moving
 * less than `still` metres up or down (twice that across), it is set on the
 * nearest open ground found in rings `ring` metres apart out to `reach`: walkable under the feet and
 * round them (normal y at least `flatNy`), room for the body, no lower than `below` under the feet and
 * no more than `climb` over them. Nothing found: back to the last safe spot.
 * Buried: a body standing (or swimming) inside a solid, no room at the feet nor the chest (a teleport, or a
 * save from before the world stamp, into what the world has since grown: a rock, a slab); held there
 * `buried` seconds, stick or no stick, it is set free the same way.
 * Buried also counts a body inside a closed mesh (unstuck.ts insideMesh) and one more than `underLand` m under
 * the land. Feet sunk: a ball of `feetR` m `feetUp` m over the feet (well inside the capsule) in a solid, the
 * chest clear (a stair or a step grown round the feet): held there `buried` seconds, set free the same way.
 * No progress (unstuck.ts NoProgressWatch): pushed `NO_PROGRESS.hold` seconds going nowhere, and either pushed
 * two ways far apart or jumped (a wall lets you go back or along it; a trap does not), or the feet in a solid,
 * or solid within `boxReach` every way round (boxed): set free the same way. One push into a wall never is.
 * Set free means the nearest open ground the body can reach (no wall or gate between: `reachLow`, `reachHigh`),
 * else the last safe spot, else the quest's respawn (`home`). The last safe spot is open ground only, never
 * taken while going nowhere; a teleport resets it.
 * The player's own escape is Unstuck in the menu (PlayerController.unstuckNow): the nearest open ground,
 * or the quest's respawn when pressed again within `again` seconds or when none is in reach.
 * docs/SAVES.md has the whole list, and the load-time rule that keeps a save off a solid.
 */
export const UNSTICK = { wait: 0.5, crease: 2, buried: 0.5, boxed: 1.5, boxReach: 0.5, again: 20, still: 0.15, foot: 0.2, ring: 0.8, reach: 10, flatNy: 0.8, below: 0.25, climb: 6, feetR: 0.2, feetUp: 0.25, underLand: 0.3, reachLow: 0.6, reachHigh: 1.4, safeEvery: 0.25, safeLeave: 0.5, near: 0.9 } as const;
const dodgeV = (dist: number, t: number) => (dist / (0.8 * K.dodgeTime)) * (1 - 0.6 * (t / K.dodgeTime) ** 2);

export interface PlayerIntent {
  /** desired WORLD-space move direction, magnitude 0..1 */
  moveX: number;
  moveZ: number;
  sprint: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dodgePressed: boolean;
  /** -1..1 swim down / up */
  vertical: number;
  camYaw: number;
  camPitch: number;
}
export const emptyIntent = (): PlayerIntent => ({ moveX: 0, moveZ: 0, sprint: false, jumpPressed: false, jumpHeld: false, dodgePressed: false, vertical: 0, camYaw: 0, camPitch: 0 });

export interface Mount {
  kind: 'sail' | 'ride';
  /** where the player's feet go */
  seat(out: Vector3): Vector3;
  yaw: number;
}

export interface Updraft {
  x: number; z: number; r: number; y0: number; y1: number; speed?: number;
  /** leaving the column sideways in the air starts a glide (volcanic vents) */
  glide?: boolean;
}

export type AnimState =
  | 'idle' | 'run' | 'sprint' | 'jump' | 'doubleJump' | 'fall' | 'land' | 'roll' | 'wade' | 'swim' | 'swimIdle'
  | 'dive' | 'diveIdle' | 'glide' | 'updraft' | 'sail' | 'ride' | 'zip' | 'grapple' | 'hurt' | 'dead';

export interface PlayerAnim {
  state: AnimState;
  stateTime: number;
  /** horizontal speed m/s */
  speed: number;
  vy: number;
  grounded: boolean;
  /** m/s of the last landing; decays */
  landImpact: number;
  moveYaw: number;
  /** body pitch while diving / swimming (radians, + = nose up) */
  pitch: number;
  /** how far the feet are under the surface (<= 0 when dry) */
  waterDepth: number;
  surfaceY: number;
}

export type PlayerEventType =
  | 'jump' | 'doubleJump' | 'land' | 'dodge' | 'airDash' | 'swimDash' | 'splash' | 'dive' | 'surface' | 'breach'
  | 'enterWater' | 'exitWater' | 'glideStart' | 'glideDive' | 'glideEnd' | 'updraftEnter' | 'updraftExit'
  | 'step' | 'stroke' | 'zipEnd' | 'grappleEnd' | 'mount' | 'dismount' | 'fallReset';
export interface PlayerEvent { type: PlayerEventType; x: number; y: number; z: number; /** m/s or 0..1, per event */ strength: number }

export interface PlayerDeps { world: GameWorld; physics: Physics; bus: Bus; progress: ProgressApi }

type AirKind = 'jump' | 'double' | 'fall' | 'breach';

const _v = new Vector3();
const _u = new Vector3();
const _v2 = new Vector3();
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const approach = (v: number, t: number, d: number) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));

export class PlayerController implements PlayerApi {
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  yaw = 0;
  readonly radius = K.radius;
  readonly height = K.height;
  /** game sets this while aiming/attacking: facing is then driven by the game */
  lockYaw = false;
  aiming = false;
  /** emit 'sfx' bus events for movement sounds (turn off if the game voices onEvent itself) */
  emitSfx = true;
  /** callbacks for movement events not (yet) in SimEvents */
  readonly onEvent: ((e: PlayerEvent) => void)[] = [];
  readonly anim: PlayerAnim = { state: 'idle', stateTime: 0, speed: 0, vy: 0, grounded: false, landImpact: 0, moveYaw: 0, pitch: 0, waterDepth: 0, surfaceY: -Infinity };

  // read-only flags for the game
  grounded = false;
  gliding = false;
  /** fast dive out of a glide */
  glideDiving = false;
  inUpdraft = false;
  /** under water (diving) vs floating on the surface, while mode === 'swim' */
  underwater = false;
  /** seconds the head has been under water */
  underwaterTime = 0;
  /** platform currently stood on */
  platform: Platform | null = null;
  /** last solid, dry ground position (respawn fallback) */
  readonly lastSafe = new Vector3();
  /** the quest's respawn, for a body with no open ground in reach and no safe spot (Systems sets it) */
  home: (() => { x: number; y: number; z: number }) | null = null;

  private _mode: PlayerMode = 'air';
  private _alive = true;
  private _submerged = false;
  /** the surface under a floating swimmer at the last step (NaN when not floating) */
  private floatPrev = NaN;
  private scripted = false;
  private readonly world: GameWorld;
  private readonly physics: Physics;
  private readonly bus: Bus;
  private readonly progress: ProgressApi;
  private readonly mover: CharacterMover;
  private readonly mres = newMoveResult();

  private coyoteT = 0;
  private jumpBufT = 0;
  /** jump velocity was applied this tick (a jump, a double jump, a breach hop): the only jumps the watch is fed */
  private jumpedNow = false;
  private doubleUsed = false;
  private cutEnabled = false;
  private airKind: AirKind = 'fall';
  private airT = 0;
  private dodgeT = -1;
  private dodgeCd = 0;
  private dodgeKind: 'roll' | 'air' | 'swim' = 'roll';
  private readonly dodgeDir = new Vector3();
  /** the roll met a steep edge: it stays where it is for the rest of the roll (ROLL_SLOPE) */
  private rollHalt = false;
  /** UNSTICK: seconds held still in the air, the height it is held at, and when it last set the body free */
  private stuckT = 0;
  private readonly stuckAt = new Vector3();
  private unstuckT = Infinity;
  /** UNSTICK buried: seconds inside a solid; boxed: seconds pushed without moving, from where */
  private buriedT = 0;
  /** seconds with the feet in a solid (UNSTICK feet sunk) */
  private sunkT = 0;
  /** going nowhere while pushed (unstuck.ts) */
  private readonly watch = new NoProgressWatch();
  /** lastSafe is open ground this body stood on, and walked off, since its last teleport */
  private safeOk = false;
  private safeT = 0;
  /** open ground stood on: the last safe spot once the body walks UNSTICK.safeLeave m off it (a trap no test sees is never left) */
  private readonly pending = new Vector3();
  private pendingOk = false;
  /** seconds since the player last pressed Unstuck */
  private escapeT = Infinity;
  /** seconds on the ground without a break */
  private footT = 0;
  private airDashUsed = false;
  private rootT = 0;
  /** feet planted by the hero's own swing: no walking, but a roll or a jump still gets out of it */
  private plantT = 0;
  private dodgeBufT = 0;
  private hurtT = 0;
  private graceT = 0;
  private landT = 1;
  private autoSurface = false;
  private stepDist = 0;
  private strokeT = 0;
  private lng = { t: 0, dx: 0, dz: 0, speed: 0 };
  private readonly updrafts: Required<Updraft>[] = [];
  private lastDraft: Required<Updraft> | null = null;
  private mountRef: Mount | null = null;
  private zip = { from: new Vector3(), to: new Vector3(), dir: new Vector3(), len: 0, s: 0, speed: 0, maxSpeed: Infinity };
  private grapple = { target: new Vector3(), speed: 0, t: 0, maxT: 0, stuck: 0 };
  private readonly carry = new Vector3();
  private readonly desired3 = new Vector3();
  private waterDepth = -1;
  private surfaceY = -Infinity;
  private prevState: AnimState = 'idle';

  constructor(deps: PlayerDeps) {
    this.world = deps.world;
    this.physics = deps.physics;
    this.bus = deps.bus;
    this.progress = deps.progress;
    this.mover = deps.physics.createMover(K.radius, K.height);
  }

  // ---- PlayerApi ---------------------------------------------------------------------
  get mode(): PlayerMode { return this._mode; }
  get alive(): boolean { return this._alive; }
  get submerged(): boolean { return this._submerged; }
  get invulnerable(): boolean {
    return !this._alive || this.scripted || this.graceT > 0 || (this.dodgeT >= 0 && this.dodgeT < K.dodgeIframes);
  }
  get dodging(): boolean { return this.dodgeT >= 0; }
  get rooted(): boolean { return this.rootT > 0; }
  get mounted(): Mount | null { return this.mountRef; }

  aimPoint(out: Vector3): Vector3 { return out.set(this.pos.x, this.pos.y + 1.2, this.pos.z); }

  takeDamage(amount: number, kind: DamageKind, src?: { id?: number; pos?: Vector3; knockback?: number }): number {
    if (this.invulnerable || !(amount > 0)) return 0;
    const dealt = this.progress.mitigate(amount, kind);
    if (!(dealt > 0)) return 0;
    let dir: Vector3 | null = null;
    if (src?.pos) {
      dir = new Vector3(this.pos.x - src.pos.x, 0, this.pos.z - src.pos.z);
      if (dir.lengthSq() < 1e-6) dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      dir.normalize();
      const kb = src.knockback ?? 4;
      if (kb > 0 && this.freeMode()) {
        this.vel.x += dir.x * kb; this.vel.z += dir.z * kb;
        if (this._mode === 'ground') { this.vel.y = Math.max(this.vel.y, kb * 0.35); this.leaveGround(); }
        this.dodgeT = -1; this.lng.t = 0;
      }
    }
    const hp = this.progress.sheet.hp;
    this.bus.emit('player:damaged', { amount: dealt, kind, fromId: src?.id ?? null, dir, hp });
    if (hp <= 0) {
      this._alive = false;
      this.mountRef = null;
      this._mode = 'dead';
      this.gliding = this.glideDiving = false;
      this.sfx('death');
      this.bus.emit('player:death', { kind });
    } else {
      this.hurtT = 0.35;
      this.sfx('hurt');
    }
    return dealt;
  }

  push(vx: number, vy: number, vz: number): void {
    if (!this.freeMode()) return;
    this.vel.x += vx; this.vel.y += vy; this.vel.z += vz;
    if (vy > 0.5 && this._mode === 'ground') this.leaveGround();
  }

  root(seconds: number): void { this.rootT = Math.max(this.rootT, seconds); }
  /** Plant the feet for a swing. Unlike a root (webs, a slam's landing), a dodge or a jump cancels it. */
  plant(seconds: number): void { this.plantT = Math.max(this.plantT, seconds); }

  teleport(x: number, y: number, z: number, yaw?: number): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    if (yaw !== undefined) this.yaw = yaw;
    this.mountRef = null;
    this.dodgeT = -1; this.lng.t = 0; this.platform = null;
    this.gliding = this.glideDiving = false;
    this.mover.setFeet(this.pos);
    if (this._alive && !this.scripted) { this.settle(); this.resolveMode(); }
  }

  /**
   * Put the body here as it is, with no open-ground check: what a solid growing round the hero, a platform
   * carrying it into rock or an old build's save does. For tests and tools; the game teleports.
   */
  placeUnchecked(x: number, y: number, z: number): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.mountRef = null; this.platform = null;
    this.mover.setFeet(this.pos);
    this.pendingOk = false;
    if (this._alive && !this.scripted) this.resolveMode();
  }

  /** going nowhere, buried or with the feet in a solid: this spot is neither kept as safe nor saved */
  get suspect(): boolean { return this.watch.suspect || this.buriedT > 0 || this.sunkT > 0; }

  /**
   * Every spot the hero is put on goes through open ground (docs/SAVES.md): a teleport, a respawn, a dismount,
   * the end of a scripted move. Put in a solid (buried, the feet in one, under the land), the body goes to the
   * nearest open ground it can reach. The last safe spot is this spot when it is open ground, else none.
   */
  private settle(): void {
    const p = this.pos;
    this.stuckT = 0; this.buriedT = 0; this.sunkT = 0;
    if (this.embeddedAt(p.x, p.y, p.z)) {
      const o = this.openGround(1, p) ?? this.openGround(2, p);
      if (o) { p.copy(o); this.mover.setFeet(p); }
    }
    this.watch.reset(p);
    this.safeOk = false; this.pendingOk = false;
    this.markSafe();
  }

  /** the last safe spot (open ground walked off since the last teleport), or null */
  get safeSpot(): Vector3 | null { return this.safeOk ? this.lastSafe : null; }

  /**
   * The last safe spot, kept 4 times a second on foot: the open ground stood on last time becomes it once the
   * body has walked UNSTICK.safeLeave m off it (so a trap that no test sees, which is never left, never does);
   * the feet's spot now, if it is open ground on dry land, waits its turn.
   */
  private markSafe(): void {
    const p = this.pos, q = this.pending;
    if (this.pendingOk && Math.hypot(p.x - q.x, p.z - q.z) > UNSTICK.safeLeave) { this.lastSafe.copy(q); this.safeOk = true; this.pendingOk = false; }
    const g = this.physics.groundAt(p.x, p.z, p.y + 0.3);
    if (g === null || p.y - g > 0.3 || this.world.inWater(p.x, g + 0.3, p.z) || !this.isOpenAt(p.x, p.z, g)) return;
    q.set(p.x, g + 0.05, p.z); this.pendingOk = true;
  }

  // ---- game-facing controls -----------------------------------------------------------
  respawn(x: number, y: number, z: number, yaw = 0): void {
    this._alive = true;
    this.scripted = false;
    this.progress.restore();
    this.hurtT = 0; this.rootT = 0; this.plantT = 0; this.dodgeBufT = 0;
    this.teleport(x, y, z, yaw);
    this.graceT = K.respawnGrace;
    this.bus.emit('player:respawn', { pos: this.pos.clone() });
  }

  setScripted(on: boolean): void {
    if (on === this.scripted) return;
    this.scripted = on;
    if (on) { this._mode = 'scripted'; this.vel.set(0, 0, 0); this.dodgeT = -1; this.lng.t = 0; }
    else if (this._alive) { this.mover.setFeet(this.pos); this.settle(); this.resolveMode(); }
  }

  addUpdraft(u: Updraft): Required<Updraft> {
    const d = { speed: K.updraftSpeed, glide: false, ...u };
    this.updrafts.push(d);
    return d;
  }
  removeUpdraft(u: Updraft): void {
    const i = this.updrafts.indexOf(u as Required<Updraft>);
    if (i >= 0) this.updrafts.splice(i, 1);
  }

  mount(m: Mount): void {
    if (!this._alive) return;
    this.mountRef = m;
    this._mode = m.kind;
    this.vel.set(0, 0, 0);
    this.dodgeT = -1; this.lng.t = 0;
    this.gliding = this.glideDiving = false;
    this.underwater = false;
    m.seat(this.pos);
    this.yaw = m.yaw;
    this.mover.setFeet(this.pos);
    this.event('mount', 0);
  }

  dismount(exitPos?: Vector3): void {
    if (!this.mountRef) return;
    this.mountRef = null;
    if (exitPos) this.pos.copy(exitPos); else this.pos.y += 0.5;
    this.vel.set(0, 0, 0);
    this.mover.setFeet(this.pos);
    if (this._alive && !this.scripted) this.settle();
    this.event('dismount', 0);
    this.resolveMode();
  }

  /** Start a glide now (airborne only). Vents and scripted drops use it; false if not possible. */
  glide(): boolean {
    if (!this._alive || this.scripted || this._mode !== 'air' || this.grounded) return false;
    if (!this.gliding) this.startGlide();
    return true;
  }

  /** speed along the current zip line (m/s; 0 when not zipping) */
  get zipSpeed(): number { return this._mode === 'zip' ? this.zip.speed : 0; }

  /** Ride a zip line from cable point `from` to `to` (feet hang zipHang below the cable). `maxSpeed` brakes steep lines. */
  startZip(from: Vector3, to: Vector3, speed: number, maxSpeed = Infinity): void {
    if (!this._alive) return;
    const z = this.zip;
    z.from.copy(from); z.to.copy(to);
    z.dir.copy(to).sub(from);
    z.len = z.dir.length();
    if (z.len < 0.01) return;
    z.dir.divideScalar(z.len);
    z.s = 0; z.maxSpeed = maxSpeed; z.speed = Math.min(speed, maxSpeed);
    this.mountRef = null;
    this._mode = 'zip';
    this.gliding = this.glideDiving = false;
    this.dodgeT = -1; this.lng.t = 0;
    this.pos.set(from.x, from.y - K.zipHang, from.z);
    this.mover.setFeet(this.pos);
    if (Math.abs(z.dir.x) + Math.abs(z.dir.z) > 1e-3) this.yaw = Math.atan2(z.dir.x, z.dir.z);
  }

  /** Harpoon pull: fly to a point (the chest arrives there), then pop up. Jump cancels. */
  grappleTo(point: Vector3, speed: number): void {
    if (!this._alive) return;
    const g = this.grapple;
    g.target.copy(point);
    g.speed = speed;
    g.t = 0; g.stuck = 0;
    g.maxT = point.distanceTo(this.pos) / Math.max(speed, 1) + 0.6;
    this.mountRef = null;
    this._mode = 'grapple';
    this.gliding = this.glideDiving = false;
    this.dodgeT = -1; this.lng.t = 0;
  }

  /** Attack root motion: slide `dist` metres over `time` seconds. Respects walls; never walks off a ledge > 1.2 m unless airborne. */
  lunge(dirX: number, dirZ: number, dist: number, time: number): void { this.lungeMove(dirX, dirZ, dist, time); }
  private lungeMove(dirX: number, dirZ: number, dist: number, time: number): void {
    const l = Math.hypot(dirX, dirZ);
    if (l < 1e-6 || time <= 0 || !this.freeMode()) return;
    this.lng.dx = dirX / l; this.lng.dz = dirZ / l;
    this.lng.speed = dist / time;
    this.lng.t = time;
  }

  // ---- stepping ------------------------------------------------------------------------
  step(dt: number, intent: PlayerIntent): void {
    dt = Math.min(Math.max(dt, 0), 0.1);
    if (dt <= 0) return;
    const n = Math.max(1, Math.ceil(dt / (1 / 60) - 1e-4));
    const h = dt / n;
    const a = this.anim;
    a.landImpact = Math.max(0, a.landImpact - a.landImpact * 4 * dt - 2 * dt);
    for (let i = 0; i < n; i++) this.tick(h, intent, i === 0);
    this.updateAnim(dt, intent);
  }

  private tick(dt: number, I: PlayerIntent, edges: boolean): void {
    // timers
    this.dodgeCd -= dt; this.rootT = Math.max(0, this.rootT - dt); this.plantT = Math.max(0, this.plantT - dt); this.hurtT -= dt; this.graceT -= dt;
    this.dodgeBufT -= dt;
    this.coyoteT -= dt; this.jumpBufT -= dt; this.landT += dt; this.airT += dt;
    this.unstuckT += dt; this.escapeT += dt;
    this.jumpedNow = false;
    if (edges && I.jumpPressed) this.jumpBufT = K.jumpBuffer;
    if (edges && I.dodgePressed) this.dodgeBufT = K.dodgeBuffer;

    switch (this._mode) {
      case 'scripted': return;
      case 'dead': this.tickDead(dt); return;
      case 'sail': case 'ride': this.tickMounted(dt); return;
      case 'zip': this.tickZip(dt); return;
      case 'grapple': this.tickGrapple(dt); return;
    }
    const dodgeReq = this.dodgeBufT > 0 && this.rootT <= 0;
    this.sampleWater();
    const du = this.updraftAt();
    const draft = du !== null;
    if (draft !== this.inUpdraft) {
      this.event(draft ? 'updraftEnter' : 'updraftExit', 0);
      // dropped out of a riser below the water ceiling: back to the bubble glide
      if (!draft && this._mode === 'air' && this.pos.y < CEIL - 2) this.startGlide();
      // steered out of the side of a vent: glide on the hot air
      else if (!draft && this._mode === 'air' && !this.grounded && this.lastDraft?.glide) {
        const u = this.lastDraft, cy = this.pos.y + 0.9;
        if (cy <= u.y1 && Math.hypot(this.pos.x - u.x, this.pos.z - u.z) >= u.r * 0.95) this.startGlide();
      }
    }
    this.inUpdraft = draft;
    if (du) this.lastDraft = du;
    if (this._mode === 'swim') this.tickSwim(dt, I, dodgeReq);
    else this.tickLand(dt, I, dodgeReq);
    // (fed only a jump that really started: never one pressed and refused while dodging, swinging, rooted or swimming)
    this.trapCheck(dt, I, draft, this.jumpedNow);
    this.safety();
  }

  // ---- water sampling ---------------------------------------------------------------------
  private sampleWater(): void {
    const S = this.world.sea;
    this.surfaceY = S.surfaceAt(this.pos.x, this.pos.z);
    this.waterDepth = this.surfaceY === -Infinity ? -1e6 : this.surfaceY - this.pos.y;
    // under the held-up sea (the Dry Deep) the surface far overhead is not water round the feet: no
    // wading at half speed across the whole floor, and the last safe spot keeps up
    if (this.waterDepth > 0 && this.pos.y < S.floorAt(this.pos.x, this.pos.z) - 0.5) this.waterDepth = -1e6;
    const head = this.pos.y + K.eye;
    this._submerged = this.world.inWater(this.pos.x, head, this.pos.z);
  }

  private updraftAt(): Required<Updraft> | null {
    const cy = this.pos.y + 0.9;
    for (const u of this.updrafts) {
      if (cy < u.y0 || cy > u.y1) continue;
      const dx = this.pos.x - u.x, dz = this.pos.z - u.z;
      if (dx * dx + dz * dz < u.r * u.r) return u;
    }
    return null;
  }

  // ---- ground / air ---------------------------------------------------------------------
  private tickLand(dt: number, I: PlayerIntent, dodgeReq: boolean): void {
    const v = this.vel;
    const wasGrounded = this.grounded;
    const sheet = this.progress.sheet;
    // water depth under a grounded player slows them (wading)
    const wade = this.grounded && this.waterDepth > 0 ? clamp(this.waterDepth / K.swimDepth, 0, 1) : 0;
    const rooted = this.rootT > 0;
    let mx = rooted ? 0 : I.moveX, mz = rooted ? 0 : I.moveZ;
    let mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; mag = 1; }

    // dodge / air dash / glide dive (the stick still aims a roll out of a swing)
    if (dodgeReq && this.dodgeCd <= 0 && this.dodgeT < 0) {
      if (this.gliding) {
        this.gliding = false; this.glideDiving = true;
        this.dodgeCd = K.dodgeCooldown; this.dodgeBufT = 0;
        this.event('glideDive', 0);
        this.sfx('roll');
      } else if (!this.glideDiving && (this.grounded || !this.airDashUsed)) {
        this.startDodge(this.grounded ? 'roll' : 'air', mx, mz, mag);
      }
    }
    // mid-swing the feet stay planted
    if (this.plantT > 0 && this.dodgeT < 0) { mx = 0; mz = 0; mag = 0; }

    // jump
    const canGround = this.grounded || this.coyoteT > 0;
    if (this.jumpBufT > 0 && !rooted && !this.gliding && !this.glideDiving) {
      if (canGround) {
        this.doJump(JUMP_V, 'jump');
      } else if (!this.doubleUsed) {
        this.doubleUsed = true;
        this.doJump(DJUMP_V, 'double');
      }
    }

    // horizontal velocity
    if (this.dodgeT >= 0) {
      let sp = this.rollHalt ? 0 : dodgeV(K.dodgeDist, Math.min(this.dodgeT, K.dodgeTime));
      if (sp > 0 && this.dodgeKind === 'roll' && this.grounded) {
        // the ground a step and a body's radius on: how far it falls
        const d = sp * dt + K.radius, g = this.physics.groundAt(this.pos.x + this.dodgeDir.x * d, this.pos.z + this.dodgeDir.z * d, this.pos.y + 0.5);
        const drop = g === null ? Infinity : this.pos.y - g;
        if (drop > ROLL_SLOPE.edge + d) { this.rollHalt = true; sp = 0; }
        else if (drop > ROLL_SLOPE.slope * d) sp *= Math.max(ROLL_SLOPE.minK, (ROLL_SLOPE.slope * d) / drop);
      }
      v.x = this.dodgeDir.x * sp; v.z = this.dodgeDir.z * sp;
      this.dodgeT += dt;
      if (this.dodgeT >= K.dodgeTime) this.dodgeT = -1;
    } else if (this.lng.t > 0) {
      const L = this.lng;
      v.x = L.dx * L.speed; v.z = L.dz * L.speed;
      L.t -= dt;
      if (this.grounded && this.ledgeAhead(L.dx, L.dz, L.speed * dt)) { L.t = 0; v.x = 0; v.z = 0; }
      if (L.t <= 0) { v.x *= 0.25; v.z *= 0.25; }
    } else if (this.gliding || this.glideDiving) {
      const sp = K.glideSpeed;
      v.x = approach(v.x, mx * sp, K.glideAccel * dt * Math.max(0.3, Math.abs(mx)) + (mag < 0.05 ? 4 * dt : 0));
      v.z = approach(v.z, mz * sp, K.glideAccel * dt * Math.max(0.3, Math.abs(mz)) + (mag < 0.05 ? 4 * dt : 0));
    } else {
      const top = (I.sprint ? K.sprint : K.run) * (sheet.moveMult || 1) * (1 - 0.45 * wade);
      const tx = mx * top, tz = mz * top;
      if (this.grounded) {
        // accelerate toward the target; decelerate harder for the part of velocity we no longer want
        const dx = tx - v.x, dz = tz - v.z;
        const dl = Math.hypot(dx, dz);
        if (dl > 1e-6) {
          const along = v.x * tx + v.z * tz;
          const rate = mag > 0.05 ? (along < 0 ? K.accel + K.decel : K.accel) : K.decel;
          const s = Math.min(dl, rate * dt) / dl;
          v.x += dx * s; v.z += dz * s;
        }
      } else {
        // air control: accelerate toward input, keep momentum otherwise (light drag above run speed)
        if (mag > 0.05) {
          const dx = tx - v.x, dz = tz - v.z;
          const dl = Math.hypot(dx, dz);
          const s = dl > 1e-6 ? Math.min(dl, K.airAccel * dt) / dl : 0;
          v.x += dx * s; v.z += dz * s;
        } else {
          const hs = Math.hypot(v.x, v.z);
          if (hs > 1e-4) { const k = Math.max(0, hs - K.airDrag * dt) / hs; v.x *= k; v.z *= k; }
        }
      }
    }

    // vertical
    const draft = this.updraftAt();
    if (draft) {
      if (this.grounded) this.leaveGround();
      if (this.gliding || this.glideDiving) { this.gliding = this.glideDiving = false; this.event('glideEnd', 0); }
      v.y += (draft.speed - v.y) * Math.min(1, 5 * dt);
      this.airKind = 'fall';
    } else if (this.gliding) {
      if (v.y > -K.glideFall) v.y = Math.max(-K.glideFall, v.y - K.gravityDown * 0.5 * dt);
      else v.y += (-K.glideFall - v.y) * Math.min(1, 5 * dt);
    } else if (this.glideDiving) {
      v.y = approach(v.y, -K.glideDive, 70 * dt);
    } else if (this.dodgeT >= 0 && this.dodgeKind === 'air') {
      v.y = Math.max(v.y - 3 * dt, -2);
    } else if (this.grounded) {
      v.y = -2;
    } else {
      let g = v.y > 0 ? K.gravityUp : K.gravityDown;
      if (v.y > 0 && this.cutEnabled && !I.jumpHeld) g *= K.jumpCut;
      v.y = Math.max(v.y - g * dt, -K.terminal);
    }

    // facing
    if (!this.lockYaw) {
      let fx = 0, fz = 0;
      if (this.dodgeT >= 0) { fx = this.dodgeDir.x; fz = this.dodgeDir.z; }
      else if (mag > 0.1) { fx = mx; fz = mz; }
      if (fx || fz) this.turnToward(Math.atan2(fx, fz), dt);
    }

    // carry by the platform underfoot: a rigid move with the deck, applied straight to the body. Through
    // the controller sweep, Rapier now and then refused the whole step on a moving deck (the rider lost the
    // carry and slid aft); riding along can never push the rider into the deck's own geometry.
    if (this.platform && this.grounded) {
      const c = this.platform.carry(this.pos, this.carry);
      if (c.lengthSq() < 4) { this.pos.add(c); this.mover.setFeet(this.pos); }
      this.yaw = wrapPi(this.yaw + this.platform.dYaw);
    }

    // move (the controller sweeps only the player's own motion)
    const prevVy = v.y;
    const dx = v.x * dt, dy = v.y * dt, dz = v.z * dt;
    this.mover.setSnap(this.grounded && v.y <= 0);
    const r = this.mover.move(this.pos, dx, dy, dz, this.mres);
    // velocity loss against walls and ceilings
    if (r.wall && !draft) {
      const ax = r.dx, az = r.dz;
      const want = Math.hypot(dx, dz), got = Math.hypot(ax, az);
      if (got < want - 1e-4 && dt > 0) {
        const nx = ax / dt, nz = az / dt;
        // never speed up through the projection
        const k = Math.hypot(nx, nz) > Math.hypot(v.x, v.z) ? Math.hypot(v.x, v.z) / Math.max(Math.hypot(nx, nz), 1e-6) : 1;
        v.x = nx * k; v.z = nz * k;
      }
    }
    if (r.ceiling && v.y > 0) v.y = 0;
    if (!r.grounded && dy < 0 && r.dy > dy * 0.2 + 1e-4 && !r.wall) {
      // blocked going down while not grounded (steep slope / edge): bleed vertical speed
      v.y = Math.max(v.y, Math.min(0, r.dy / dt));
    }

    const nowGrounded = r.grounded && v.y <= 0.01;
    const buried = this.buried();
    if (nowGrounded) {
      if (!wasGrounded) this.land(prevVy);
      this.grounded = true;
      this.platform = r.platform;
      this._mode = 'ground';
      // the last safe spot: open ground only (markSafe), never while going nowhere or in a solid
      if ((this.safeT -= dt) <= 0 && this.waterDepth <= 0.05 && !r.platform && !r.crease && !buried && !this.suspect) { this.safeT = UNSTICK.safeEvery; this.markSafe(); }
      // footsteps
      const hs = Math.hypot(r.dx, r.dz);
      this.stepDist += hs;
      const stride = Math.hypot(v.x, v.z) > 8 ? 1.5 : 1.15;
      if (this.stepDist > stride && this.dodgeT < 0) { this.stepDist = 0; this.footstep(); }
    } else {
      if (wasGrounded) {
        // walked off (or knocked off): coyote time, inherit platform motion
        if (v.y <= 0) { this.coyoteT = K.coyote; this.airKind = 'fall'; this.airT = 0; v.y = 0; }
        if (this.platform) { this.platform.velocityAt(this.pos, _v); v.x += _v.x; v.z += _v.z; v.y += Math.max(0, _v.y); }
      }
      this.grounded = false;
      this.platform = null;
      this._mode = 'air';
    }
    // held still in the air by steep faces (UNSTICK)
    // (a body that only touches down now and then, in the crease of two faces too steep to climb, counts)
    this.footT = nowGrounded ? this.footT + dt : 0;
    const q = this.pos, at = this.stuckAt;
    // (and one stood in a crease that the stick cannot move on: the end of a V too narrow to turn in)
    const creased = nowGrounded && this.footT >= UNSTICK.foot && r.crease && Math.hypot(mx, mz) > 0.3;
    // (buried and boxed bodies: trapCheck, after every land or swim tick)
    if ((creased || ((!nowGrounded || this.footT < UNSTICK.foot) && dy < 0)) && !draft && !this.gliding && !this.glideDiving && this.dodgeT < 0) {
      if (Math.abs(q.y - at.y) > UNSTICK.still || Math.hypot(q.x - at.x, q.z - at.z) > 2 * UNSTICK.still) { at.copy(q); this.stuckT = 0; }
      else if ((this.stuckT += dt) >= (creased ? UNSTICK.crease : UNSTICK.wait)) this.unstick(true);
    } else { this.stuckT = 0; at.copy(q); }

    // ---- environment transitions
    this.sampleWater();
    const S = this.world.sea;
    if (this.waterDepth > 0 && this.world.inWater(this.pos.x, this.pos.y + 0.05, this.pos.z)) {
      const ground = this.physics.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.2) ?? -Infinity;
      const column = this.surfaceY - ground;
      const fromBelow = this.pos.y < CEIL + 1 && this.world.inWater(this.pos.x, this.pos.y + 0.9, this.pos.z);
      if (fromBelow || (column > K.swimDepth && (this.grounded ? this.waterDepth > K.swimDepth : this.waterDepth > 0.4 && v.y <= 0.5))) {
        this.enterWater(prevVy, fromBelow);
      }
    } else if (!this.grounded && !this.gliding && !this.glideDiving && v.y < 0 && S.inHole(this.pos.x, this.pos.z) && this.pos.y < S.level - 2) {
      this.startGlide();
    }
  }

  private startDodge(kind: 'roll' | 'air' | 'swim', mx: number, mz: number, mag: number, my = 0): void {
    if (mag > 0.2 || Math.abs(my) > 0.2) this.dodgeDir.set(mx, my, mz).normalize();
    else this.dodgeDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.dodgeKind = kind;
    this.dodgeT = 0; this.dodgeBufT = 0; this.plantT = 0; this.rollHalt = false;
    this.dodgeCd = K.dodgeCooldown;
    this.lng.t = 0;
    if (kind === 'air') { this.airDashUsed = true; this.vel.y = Math.max(this.vel.y, 0) * 0.3; }
    if (!this.lockYaw && (this.dodgeDir.x || this.dodgeDir.z)) this.yaw = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    this.event(kind === 'roll' ? 'dodge' : kind === 'air' ? 'airDash' : 'swimDash', 0);
    this.sfx(kind === 'swim' ? 'swim_stroke' : 'roll');
  }

  private doJump(vy: number, kind: AirKind): void {
    const v = this.vel;
    this.plantT = 0;
    if (this.platform && this.grounded) {
      this.platform.velocityAt(this.pos, _v);
      v.x += _v.x; v.z += _v.z; vy += Math.max(0, _v.y);
    }
    v.y = vy;
    this.jumpedNow = true;
    this.jumpBufT = 0;
    this.coyoteT = 0;
    this.cutEnabled = true;
    this.airKind = kind;
    this.airT = 0;
    this.dodgeT = -1;
    this.lng.t = 0;
    this.leaveGround();
    this.event(kind === 'double' ? 'doubleJump' : 'jump', vy);
    this.sfx('jump', kind === 'double' ? 1.2 : 1);
  }

  private leaveGround(): void {
    if (this.grounded && this.platform) { this.platform.velocityAt(this.pos, _v); this.vel.x += _v.x; this.vel.z += _v.z; }
    this.grounded = false;
    this.platform = null;
    if (this._mode === 'ground') this._mode = 'air';
  }

  private land(prevVy: number): void {
    const impact = Math.max(0, -prevVy);
    this.anim.landImpact = Math.max(this.anim.landImpact, impact);
    this.doubleUsed = false;
    this.airDashUsed = false;
    this.cutEnabled = false;
    this.airKind = 'fall';
    if (this.gliding || this.glideDiving) { this.gliding = this.glideDiving = false; this.event('glideEnd', impact); }
    this.landT = 0;
    if (impact > 3) {
      this.event('land', impact);
      this.sfx('land', clamp(impact / 20, 0.2, 1));
    }
    if (this.jumpBufT > 0 && this.rootT <= 0) this.coyoteT = K.coyote; // buffered jump fires next tick
  }

  private ledgeAhead(dx: number, dz: number, stepLen: number): boolean {
    const px = this.pos.x + dx * (stepLen + K.radius + 0.15), pz = this.pos.z + dz * (stepLen + K.radius + 0.15);
    const g = this.physics.groundAt(px, pz, this.pos.y + 0.5);
    if (g === null || g < this.pos.y - K.ledgeDrop) return true;
    // don't lunge into deep water either
    const s = this.world.sea.surfaceAt(px, pz);
    return s - g > K.swimDepth;
  }

  private turnToward(target: number, dt: number): void {
    const d = wrapPi(target - this.yaw);
    const m = K.turnRate * dt;
    this.yaw = wrapPi(this.yaw + clamp(d, -m, m));
  }

  // ---- water ------------------------------------------------------------------------------------
  private enterWater(prevVy: number, fromBelow: boolean): void {
    const v = this.vel;
    const wasAir = this._mode === 'air';
    this._mode = 'swim';
    this.grounded = false;
    this.platform = null;
    this.gliding = this.glideDiving = false;
    this.dodgeT = this.dodgeKind === 'swim' ? this.dodgeT : -1;
    this.lng.t = 0;
    this.doubleUsed = false; this.airDashUsed = false; this.cutEnabled = false;
    this.mover.setSnap(false);
    if (fromBelow) {
      this.underwater = true;
      this.autoSurface = false;
      v.y *= 0.6;
    } else if (wasAir && prevVy < -3) {
      const sp = -prevVy;
      this.event('splash', sp);
      this.sfx(sp > 12 ? 'splash_big' : 'splash_small', clamp(sp / 25, 0.3, 1));
      if (sp > 9) {
        this.underwater = true; this.autoSurface = true;
        v.y = -Math.min(sp * 0.4, 10);
        this.event('dive', sp);
      } else {
        this.underwater = false;
        v.y = prevVy * 0.3;
      }
      v.x *= 0.6; v.z *= 0.6;
    } else {
      this.underwater = this.waterDepth > K.floatDepth + 1.2;
      v.y = Math.max(v.y, -2);
    }
    this.floatPrev = NaN;
    this.event('enterWater', Math.max(0, -prevVy));
  }

  private tickSwim(dt: number, I: PlayerIntent, dodgeReq: boolean): void {
    const v = this.vel;
    const S = this.world.sea;
    const sheet = this.progress.sheet;
    const rooted = this.rootT > 0;
    let mx = rooted ? 0 : I.moveX, mz = rooted ? 0 : I.moveZ;
    let mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; mag = 1; }
    const sy = Math.sin(I.camYaw), cyw = Math.cos(I.camYaw);
    const fwd = mx * sy + mz * cyw; // forward component along the camera
    const swimMult = sheet.swimMult || 1;
    const surf = this.surfaceY;

    // ---- surface swim
    if (!this.underwater) {
      const lookDive = mag > 0.3 && fwd > 0.5 * mag && I.camPitch < K.diveLookPitch;
      if (!rooted && (I.vertical < -0.3 || lookDive) && this.dodgeT < 0) {
        this.underwater = true;
        this.autoSurface = false;
        v.y = Math.min(v.y, -3);
        this.event('dive', 0);
        this.sfx('dive');
      } else if (this.jumpBufT > 0 && !rooted && this.waterDepth < K.floatDepth + 0.6) {
        // breach hop: out of the water and onto ledges / decks
        this.jumpBufT = 0;
        v.y = K.breachSpeed;
        this.jumpedNow = true;
        this._mode = 'air';
        this.airKind = 'breach';
        this.airT = 0;
        this.cutEnabled = false;
        this.doubleUsed = false;
        this.event('breach', K.breachSpeed);
        this.sfx('splash_small', 0.6);
        const r = this.mover.move(this.pos, v.x * dt, v.y * dt, v.z * dt, this.mres);
        if (r.ceiling) v.y = 0;
        this.event('exitWater', 0);
        return;
      }
    }

    if (dodgeReq && this.dodgeCd <= 0 && this.dodgeT < 0) {
      if (this.underwater) {
        this.desiredSwim(I, mx, mz, mag, fwd);
        const d = this.desired3;
        this.startDodge('swim', d.x, d.z, Math.hypot(d.x, d.z), d.y);
      } else this.startDodge('swim', mx, mz, mag, 0);
    }

    if (this.dodgeT >= 0) {
      const sp = dodgeV(K.swimDashDist, Math.min(this.dodgeT, K.dodgeTime));
      v.x = this.dodgeDir.x * sp; v.z = this.dodgeDir.z * sp;
      if (this.underwater) v.y = this.dodgeDir.y * sp;
      this.dodgeT += dt;
      if (this.dodgeT >= K.dodgeTime) this.dodgeT = -1;
    }

    if (!this.underwater) {
      // ---- float on the animated surface
      if (this.dodgeT < 0) {
        const top = (I.sprint ? K.swimSurfSprint : K.swimSurf) * swimMult;
        this.accelH(mx * top, mz * top, mag, K.swimAccel, K.swimDecel, dt);
      }
      const target = surf - K.floatDepth;
      // (the swell's faces rise and fall at up to 2 m/s under a swimmer: she rides them, not lags them, so a crest
      // never closes over her head)
      const rise = Number.isFinite(this.floatPrev) && dt > 0 ? clamp((surf - this.floatPrev) / dt, -4, 4) : 0;
      this.floatPrev = surf;
      const want = clamp((target - this.pos.y) * 7 + rise, -5, 5);
      v.y += (want - v.y) * Math.min(1, 9 * dt);
    } else {
      this.floatPrev = NaN;
      // ---- 3D swim along the camera
      if (this.dodgeT < 0) {
        const top = (I.sprint ? K.swimUnderSprint : K.swimUnder) * swimMult;
        this.desiredSwim(I, mx, mz, mag, fwd);
        const d = this.desired3;
        const dl = d.length();
        if (dl > 0.05 || Math.abs(I.vertical) > 0.05) this.autoSurface = false;
        let tx = d.x * top, ty = d.y * top, tz = d.z * top;
        if (this.autoSurface) ty = 3;
        const ex = tx - v.x, ey = ty - v.y, ez = tz - v.z;
        const el = Math.hypot(ex, ey, ez);
        if (el > 1e-6) {
          const rate = dl > 0.05 || this.autoSurface ? K.swimAccel : K.swimDecel;
          const s = Math.min(el, rate * dt) / el;
          v.x += ex * s; v.y += ey * s; v.z += ez * s;
        }
      }
      // never rise past the floating height while diving: surface instead
      const head = this.pos.y + K.eye;
      if (head > surf - 0.15 && v.y > -0.5 && I.vertical >= -0.1) {
        this.underwater = false;
        this.autoSurface = false;
        if (this.underwaterTime > 0.6) { this.event('surface', this.underwaterTime); this.sfx(this.underwaterTime > 8 ? 'gasp' : 'surface'); }
      }
    }

    // updraft (risers) also push through water
    const draft = this.updraftAt();
    if (draft) { v.y += (draft.speed * 0.8 - v.y) * Math.min(1, 4 * dt); if (!this.underwater && this.pos.y < surf - K.floatDepth - 0.5) this.underwater = true; }

    // facing
    if (!this.lockYaw) {
      const hx = this.dodgeT >= 0 ? this.dodgeDir.x : mx, hz = this.dodgeT >= 0 ? this.dodgeDir.z : mz;
      if (Math.hypot(hx, hz) > 0.1) this.turnToward(Math.atan2(hx, hz), dt);
    }

    this.mover.setSnap(false);
    const r = this.mover.move(this.pos, v.x * dt, v.y * dt, v.z * dt, this.mres);
    if (r.wall) {
      const want = Math.hypot(v.x, v.z) * dt, got = Math.hypot(r.dx, r.dz);
      if (got < want - 1e-4) { const k = got / Math.max(want, 1e-6); v.x *= k; v.z *= k; }
    }
    if (r.ceiling && v.y > 0) v.y = 0;
    if (r.grounded && v.y < 0) v.y = 0;

    // strokes
    const hs = Math.hypot(v.x, v.z);
    if (hs > 1 || (this.underwater && v.length() > 1)) {
      this.strokeT += dt * (I.sprint ? 1.4 : 1);
      if (this.strokeT > 0.9) { this.strokeT = 0; this.event('stroke', hs); if (!this.underwater) this.sfx('swim_stroke', 0.5); }
    }

    // ---- transitions out of the water
    this.sampleWater();
    const cy = this.pos.y + 0.9;
    const x = this.pos.x, z = this.pos.z;
    if (!this.world.inWater(x, cy, z) && !this.world.inWater(x, this.pos.y + 0.1, z)) {
      const below = S.inHole(x, z) || cy < S.floorAt(x, z);
      if (below && this.surfaceY > cy || S.inHole(x, z) && this.pos.y < S.level - 2) {
        // out through the bottom of the held-up sea (or a hole's wall): bubble glide
        this._mode = 'air';
        this.underwater = false;
        this.event('exitWater', 0);
        this.startGlide();
        return;
      }
    }
    const ground = this.physics.groundAt(x, z, this.pos.y + 0.3);
    if (ground !== null && this.surfaceY - ground < K.swimExitDepth && this.pos.y - ground < 0.35 && this.pos.y - ground > -0.25) {
      // shallow enough to stand: wade out
      this._mode = 'ground';
      this.grounded = true;
      this.underwater = false;
      this.dodgeT = -1;
      this.event('exitWater', 0);
      return;
    }
    if (!this.underwater && this.waterDepth < 0.3) {
      // the water left us (tide, waves): fall
      this._mode = 'air';
      this.airKind = 'fall';
      this.event('exitWater', 0);
    }
  }

  private desiredSwim(I: PlayerIntent, mx: number, mz: number, mag: number, fwd: number): void {
    const sy = Math.sin(I.camYaw), cyw = Math.cos(I.camYaw);
    // side axis (perpendicular to the camera's horizontal forward)
    const rx = cyw, rz = -sy;
    const side = mx * rx + mz * rz;
    const cp = Math.cos(I.camPitch), sp = Math.sin(I.camPitch);
    const d = this.desired3.set(sy * cp * fwd + rx * side, sp * fwd + clamp(I.vertical, -1, 1), cyw * cp * fwd + rz * side);
    const l = d.length();
    if (l > 1) d.divideScalar(l);
  }

  private accelH(tx: number, tz: number, mag: number, accel: number, decel: number, dt: number): void {
    const v = this.vel;
    const dx = tx - v.x, dz = tz - v.z;
    const dl = Math.hypot(dx, dz);
    if (dl < 1e-6) return;
    const s = Math.min(dl, (mag > 0.05 ? accel : decel) * dt) / dl;
    v.x += dx * s; v.z += dz * s;
  }

  // ---- the Dry Deep glide ---------------------------------------------------------------------
  private startGlide(): void {
    this.gliding = true;
    this.glideDiving = false;
    this.grounded = false;
    this.platform = null;
    this._mode = 'air';
    this.airKind = 'fall';
    this.cutEnabled = false;
    this.dodgeT = -1;
    this.vel.y = Math.min(this.vel.y, -2);
    this.event('glideStart', 0);
    this.sfx('bubbles');
  }

  // ---- special modes ------------------------------------------------------------------------
  private tickDead(dt: number): void {
    const v = this.vel;
    v.x *= Math.max(0, 1 - 6 * dt); v.z *= Math.max(0, 1 - 6 * dt);
    const inW = this.world.inWater(this.pos.x, this.pos.y + 0.9, this.pos.z);
    v.y = inW ? approach(v.y, 0.5, 10 * dt) : Math.max(v.y - K.gravityDown * dt, -K.terminal);
    this.mover.setSnap(!inW);
    const r = this.mover.move(this.pos, v.x * dt, v.y * dt, v.z * dt, this.mres);
    if (r.grounded && v.y < 0) v.y = 0;
    this.safety();
  }

  private tickMounted(dt: number): void {
    const m = this.mountRef;
    if (!m) { this.resolveMode(); return; }
    m.seat(_v);
    this.vel.copy(_v).sub(this.pos).divideScalar(Math.max(dt, 1e-4));
    this.pos.copy(_v);
    this.yaw = m.yaw;
    this.mover.setFeet(this.pos);
    this.grounded = false;
    this.sampleWater();
  }

  private tickZip(dt: number): void {
    const z = this.zip;
    // a little gravity assist going downhill
    z.speed = Math.min(Math.max(z.speed + -z.dir.y * 6 * dt, 4), z.maxSpeed);
    z.s += z.speed * dt;
    const done = z.s >= z.len;
    const s = Math.min(z.s, z.len);
    const px = z.from.x + z.dir.x * s, py = z.from.y + z.dir.y * s - K.zipHang, pz = z.from.z + z.dir.z * s;
    this.vel.set(z.dir.x * z.speed, z.dir.y * z.speed, z.dir.z * z.speed);
    this.pos.set(px, py, pz);
    this.mover.setFeet(this.pos);
    if (done || this.jumpBufT > 0) {
      const jumped = !done;
      this.jumpBufT = 0;
      this._mode = 'air';
      this.airKind = 'fall';
      this.airT = 0;
      this.doubleUsed = false; this.airDashUsed = false;
      this.vel.y = Math.max(this.vel.y, 0) + (jumped ? 3 : 2);
      if (jumped) { this.vel.x *= 0.9; this.vel.z *= 0.9; }
      this.event('zipEnd', z.speed);
    }
    this.sampleWater();
  }

  private tickGrapple(dt: number): void {
    const g = this.grapple, v = this.vel;
    g.t += dt;
    const tx = g.target.x, ty = g.target.y - 1.0, tz = g.target.z;
    const dx = tx - this.pos.x, dy = ty - this.pos.y, dz = tz - this.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    const finish = (pop: boolean) => {
      this._mode = 'air';
      this.airKind = 'fall';
      this.airT = 0;
      this.doubleUsed = false; this.airDashUsed = false;
      const hs = Math.hypot(v.x, v.z);
      if (pop) { const k = hs > 0 ? Math.min(hs, 3) / hs : 0; v.x *= k; v.z *= k; v.y = 7; }
      else { v.multiplyScalar(0.6); v.y += 4; }
      this.event('grappleEnd', dist);
      this.sampleWater();
    };
    if (this.jumpBufT > 0) { this.jumpBufT = 0; finish(false); return; }
    if (dist < 0.8 || g.t > g.maxT || g.stuck > 3) { finish(true); return; }
    const sp = Math.min(g.speed, g.speed * (0.4 + g.t * 4));
    v.set(dx / dist * sp, dy / dist * sp, dz / dist * sp);
    if (Math.abs(dx) + Math.abs(dz) > 0.05) this.turnToward(Math.atan2(dx, dz), dt);
    const step = Math.min(sp * dt, dist);
    this.mover.setSnap(false);
    const r = this.mover.move(this.pos, dx / dist * step, dy / dist * step, dz / dist * step, this.mres);
    const got = Math.hypot(r.dx, r.dy, r.dz);
    g.stuck = got < step * 0.3 ? g.stuck + 1 : 0;
    this.sampleWater();
  }

  // ---- helpers ---------------------------------------------------------------------------------
  private freeMode(): boolean {
    const m = this._mode;
    return m === 'ground' || m === 'air' || m === 'swim';
  }

  /** decide ground / air / swim after a teleport or dismount */
  private resolveMode(): void {
    this.sampleWater();
    this.grounded = false;
    this.platform = null;
    this.underwater = false;
    const x = this.pos.x, z = this.pos.z;
    if (this.world.inWater(x, this.pos.y + 0.9, z)) {
      const g = this.physics.groundAt(x, z, this.pos.y + 0.2) ?? -Infinity;
      if (this.surfaceY - g > K.swimDepth) {
        this._mode = 'swim';
        this.underwater = this.waterDepth > K.floatDepth + 1.2;
        return;
      }
    }
    this._mode = 'air';
    this.airKind = 'fall';
    this.coyoteT = 0;
  }

  /** The body stands inside a solid (UNSTICK, buried). */
  private buried(): boolean { return this.buriedAt(this.pos.x, this.pos.y, this.pos.z); }
  /** The body's feet are in a solid, its chest maybe not (UNSTICK, feet sunk). */
  private feetSunk(): boolean { return this.feetSunkAt(this.pos.x, this.pos.y, this.pos.z); }

  /** A body with its feet at (x, y, z) would be in a solid: buried, or its feet in one. */
  embeddedAt(x: number, y: number, z: number): boolean { return this.buriedAt(x, y, z) || this.feetSunkAt(x, y, z); }

  /** No room at the feet nor at the chest; or inside a closed mesh (Rapier sees only its skin); or under the land. */
  private buriedAt(x: number, y: number, z: number): boolean {
    const P = this.physics, r = K.radius - 0.1;
    return (P.overlapSphere(x, y + K.radius + 0.08, z, r) && P.overlapSphere(x, y + 1.4, z, r)) || this.underLand(x, y, z) || P.insideMesh(x, y + 1.0, z) !== null;
  }

  /** The feet ball (UNSTICK feetR, feetUp over the feet: inside the capsule by 5 cm) touches a solid. */
  private feetSunkAt(x: number, y: number, z: number): boolean { return this.physics.overlapSphere(x, y + UNSTICK.feetUp, z, UNSTICK.feetR); }

  /** Feet more than UNSTICK.underLand under the island's top (above its root), or under the Deep's floor. */
  private underLand(x: number, y: number, z: number): boolean {
    const T = this.world.terrain, u = T.upperAt(x, z);
    if (u > -Infinity && y < u - UNSTICK.underLand && y > T.rootAt(x, z) + 0.2) return true;
    return y < T.lowerAt(x, z) - UNSTICK.underLand;
  }

  /** The solids a body at `from` stands in: a way out of them is no wall (the reach test leaves them out). */
  private embeddingOf(from: Vector3): Set<number> {
    const P = this.physics, s = new Set<number>(), r = K.radius - 0.02;
    P.overlapsInto(from.x, from.y + UNSTICK.feetUp, from.z, UNSTICK.feetR, s);
    P.overlapsInto(from.x, from.y + K.radius + 0.08, from.z, r, s);
    P.overlapsInto(from.x, from.y + 1.4, from.z, r, s);
    const m = P.insideMesh(from.x, from.y + 1.0, from.z);
    if (m !== null) s.add(m);
    return s;
  }

  /** A body at `from` can get to `to` (both feet): no wall, gate, door or shell on the way, at the knees or the chest, but the solids it stands in. */
  private reach(from: Vector3, to: Vector3, skip: ReadonlySet<number>): boolean {
    // (a spot within UNSTICK.near m cannot be past a wall: the body needs its radius on both sides of one)
    if (Math.hypot(to.x - from.x, to.z - from.z) <= UNSTICK.near) return true;
    const P = this.physics;
    for (const h of [UNSTICK.reachLow, UNSTICK.reachHigh]) {
      if (!P.lineClear({ x: from.x, y: from.y + h, z: from.z }, { x: to.x, y: to.y + h, z: to.z }, skip)) return false;
    }
    return true;
  }

  /** Solid within UNSTICK.boxReach of the body every way it could turn, at the knees or the chest (UNSTICK, boxed). */
  private boxed(): boolean {
    const p = this.pos, P = this.physics, d = K.radius + UNSTICK.boxReach;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, sx = Math.sin(a), cz = Math.cos(a);
      if (!P.raycast(p.x, p.y + 0.5, p.z, sx, 0, cz, d) && !P.raycast(p.x, p.y + 1.2, p.z, sx, 0, cz, d)) return false;
    }
    return true;
  }

  /**
   * UNSTICK buried, feet sunk and no progress, on foot, in the air and in the water: a body held inside a solid
   * (stick or not), with its feet in one, or pushed and going nowhere in a trap (not at a wall), is set free.
   */
  private trapCheck(dt: number, I: PlayerIntent, draft: boolean, jumped: boolean): void {
    const m = this._mode, q = this.pos, W = this.watch;
    const free = (m === 'ground' || m === 'air' || m === 'swim') && !draft && !this.gliding && !this.glideDiving && this.dodgeT < 0;
    const held = this.rootT > 0 || this.plantT > 0 || this.lng.t > 0;
    W.step(dt, q, free && !held, I.moveX, I.moveZ, jumped, m === 'air' && this.vel.y <= 0);
    if (!free) { this.buriedT = this.sunkT = 0; return; }
    // buried: inside a solid for UNSTICK.buried, sliding about in it or not
    if (this.buried()) { if ((this.buriedT += dt) >= UNSTICK.buried) { this.unstick(); return; } } else this.buriedT = 0;
    // feet sunk: the feet in a solid, going nowhere, for UNSTICK.buried
    this.sunkT = this.feetSunk() ? this.sunkT + dt : 0;
    if (this.sunkT >= UNSTICK.buried && W.still >= UNSTICK.buried) { this.unstick(); return; }
    // no progress: pushed going nowhere, and a trap: tried another way, or the feet in a solid, or boxed in
    if (W.held >= NO_PROGRESS.hold && W.trapped(this.sunkT > 0 || this.boxed())) this.unstick();
  }

  /** Room for the body standing at (x, g, z), g the ground: walkable under the feet and round them, nothing solid in the body. */
  isOpenAt(x: number, z: number, g: number, flat: number = UNSTICK.flatNy): boolean {
    const P = this.physics;
    const h = P.raycast(x, g + 0.5, z, 0, -1, 0, 1);
    if (!h || h.ny < flat || Math.abs(h.y - g) > 0.1) return false;
    for (let i = 0; i < 4; i++) {
      const ox = x + K.radius * Math.sin(i * Math.PI / 2), oz = z + K.radius * Math.cos(i * Math.PI / 2);
      const e = P.raycast(ox, g + 0.6, oz, 0, -1, 0, 1.2);
      if (!e || e.ny < flat) return false;
    }
    if (P.overlapSphere(x, g + K.radius + 0.08, z, K.radius - 0.02) || P.overlapSphere(x, g + 1.4, z, K.radius - 0.02)) return false;
    // (the body stands at g + 0.05: its feet ball, the land over it, the inside of a closed mesh)
    return !this.feetSunkAt(x, g + 0.05, z) && !this.underLand(x, g + 0.05, z) && P.insideMesh(x, g + 1.05, z) === null;
  }

  /**
   * Where a body put down at (x, y, z) can stand (a loaded save, a save about to be written, Unstuck): that
   * spot itself when it is open ground on dry land, else the nearest open ground in reach (UNSTICK rings,
   * reach doubled), else null. Returns feet coordinates in a scratch vector: copy it.
   */
  findOpenGround(x: number, y: number, z: number): Vector3 | null {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    const lim = EXTENT - 4;
    if (Math.abs(x) > lim || Math.abs(z) > lim) return null;
    const dry = (gx: number, gy: number, gz: number) => !this.world.inWater(gx, gy + 0.3, gz);
    const g = this.physics.groundAt(x, z, y + 0.6);
    if (g !== null && g > y - 1.5 && g < y + 0.65 && this.isOpenAt(x, z, g) && dry(x, g, z)) return _u.set(x, g + 0.05, z);
    _v2.set(x, y, z);
    for (const k of [1, 2]) {
      const o = this.openGround(k, _v2);
      if (o && dry(o.x, o.y, o.z)) return o;
    }
    return null;
  }

  /**
   * The menu's Unstuck: off any mount, onto the nearest open ground; pressed again within UNSTICK.again
   * seconds (that ground was no better), or with no open ground in reach, to `fallback` (the quest's respawn).
   */
  unstuckNow(fallback: { x: number; y: number; z: number; yaw: number }): 'near' | 'respawn' {
    const again = this.escapeT < UNSTICK.again;
    this.escapeT = 0;
    if (this.mountRef) this.dismount();
    const near = again || !this._alive ? null : this.findOpenGround(this.pos.x, this.pos.y, this.pos.z);
    if (near && near.distanceTo(this.pos) > 0.3) {
      const n = near.clone();
      this.teleport(n.x, n.y, n.z, this.yaw);
      this.event('fallReset', 3);
      return 'near';
    }
    this.respawn(fallback.x, fallback.y, fallback.z, fallback.yaw);
    return 'respawn';
  }

  /** Set a wedged, buried or trapped body on the nearest open ground it can reach (UNSTICK). */
  private unstick(wedged = false): void {
    const p = this.pos;
    this.stuckT = 0; this.buriedT = 0; this.sunkT = 0;
    // twice in quick succession: the ground the rings found did not hold, so back to the last safe spot
    // (unless that is where the body is held); nothing in reach: look twice as far, then the last safe
    // spot (open ground this body stood on since its last teleport), then the quest's respawn. A body
    // wedged in the air (held off the ground by steep faces, not in a trap) may go back to the open ground
    // it stood on last, even one it has not walked off yet.
    const ls = this.lastSafe, back = this.unstuckT < 2 && p.distanceTo(ls) > 1;
    const safe = this.safeOk && p.distanceTo(ls) > 0.5 && !this.embeddedAt(ls.x, ls.y, ls.z) ? ls : null;
    const pd = this.pending, last = wedged && this.pendingOk && !this.embeddedAt(pd.x, pd.y, pd.z) ? pd : null;
    const home = this.home?.();
    const near = () => this.openGround(1) ?? this.openGround(2);
    const to = (back ? null : near()) ?? last ?? safe ?? (home ? _v.set(home.x, home.y, home.z) : null) ?? (back ? near() : null);
    this.event('fallReset', 2);
    // (nowhere at all, and no respawn to go to: a bare body in a test rig, never the game; it stays)
    if (to) p.copy(to);
    this.vel.set(0, 0, 0);
    this.mover.setFeet(p);
    this.stuckAt.copy(p);
    this.watch.reset(p);
    // (the spot it was held on, if it was taken for open ground, is never kept)
    this.pendingOk = false;
    this.unstuckT = 0;
  }

  /** The nearest open ground round the feet (or round `from`) for UNSTICK, with its reach and climb scaled by `k`. */
  private openGround(k: number, from: Vector3 = this.pos): Vector3 | null {
    const p = from.clone(), P = this.physics, U = UNSTICK, flat = U.flatNy - 0.1 * (k - 1);
    const skip = this.embeddingOf(p), at = new Vector3();
    // open ground, and reachable from here: a rescue never crosses a closed gate or a wall, nor lands in a shell
    const open = (x: number, z: number, g: number): boolean => this.isOpenAt(x, z, g, flat) && this.reach(p, at.set(x, g + 0.05, z), skip);
    for (let r = U.ring; r <= U.reach * k; r += U.ring) {
      const steps = Math.max(8, Math.round((2 * Math.PI * r) / U.ring));
      let best = Infinity;
      for (let i = 0; i < steps; i++) {
        const a = ((i + 0.5 * (r / U.ring)) / steps) * 2 * Math.PI, x = p.x + r * Math.sin(a), z = p.z + r * Math.cos(a);
        const g = P.groundAt(x, z, p.y + U.climb * k);
        if (g === null || g < p.y - U.below || g > p.y + U.climb * k || g - p.y >= best || !open(x, z, g)) continue;
        best = g - p.y;
        _u.set(x, g + 0.05, z);
      }
      if (best < Infinity) return _u;
    }
    return null;
  }

  private safety(): void {
    const p = this.pos;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
      const home = this.safeOk ? null : this.home?.();
      p.copy(home ? _v.set(home.x, home.y, home.z) : this.lastSafe); this.vel.set(0, 0, 0); this.mover.setFeet(p); this.watch.reset(p); return;
    }
    const lim = EXTENT - 4;
    let moved = false;
    if (Math.abs(p.x) > lim) { p.x = clamp(p.x, -lim, lim); this.vel.x = 0; moved = true; }
    if (Math.abs(p.z) > lim) { p.z = clamp(p.z, -lim, lim); this.vel.z = 0; moved = true; }
    const T = this.world.terrain;
    const low = T.lowerAt(p.x, p.z);
    if (p.y < low - 0.75) {
      // fell out of the world: back onto the floor
      p.y = low + 0.05; this.vel.y = 0; moved = true;
      this.event('fallReset', 0);
    } else {
      const u = T.upperAt(p.x, p.z);
      if (u > -Infinity && p.y < u - 0.75 && p.y > T.rootAt(p.x, p.z) + 0.2) {
        // inside an island's rock: pop out on top
        p.y = u + 0.05; this.vel.y = Math.max(0, this.vel.y); moved = true;
        this.event('fallReset', 1);
      }
    }
    if (moved) this.mover.setFeet(p);
  }

  private footstep(): void {
    const p = this.pos;
    let name: SfxName = 'step_grass';
    if (this.waterDepth > 0.05) name = 'step_water';
    else if (this.platform) name = 'step_wood';
    else if (this.mres.ny < 0.85 || p.y < CEIL) name = 'step_stone';
    else if (p.y < 3.2) name = 'step_sand';
    this.event('step', Math.hypot(this.vel.x, this.vel.z));
    this.sfx(name, 0.5);
  }

  private sfx(name: SfxName, vol = 1): void {
    if (!this.emitSfx) return;
    this.bus.emit('sfx', { name, pos: this.pos.clone(), vol });
  }

  private event(type: PlayerEventType, strength: number): void {
    if (!this.onEvent.length) return;
    const e: PlayerEvent = { type, x: this.pos.x, y: this.pos.y, z: this.pos.z, strength };
    for (const fn of this.onEvent) fn(e);
  }

  private updateAnim(dt: number, I: PlayerIntent): void {
    const a = this.anim, v = this.vel;
    a.speed = Math.hypot(v.x, v.z);
    a.vy = v.y;
    a.grounded = this.grounded;
    if (a.speed > 0.2) a.moveYaw = Math.atan2(v.x, v.z);
    a.waterDepth = this.waterDepth < -1e5 ? -1 : this.waterDepth;
    a.surfaceY = this.surfaceY;
    const tp = this._mode === 'swim' && this.underwater ? Math.atan2(v.y, Math.max(a.speed, 0.5)) : 0;
    a.pitch += (tp - a.pitch) * Math.min(1, 8 * dt);
    if (this._submerged) this.underwaterTime += dt; else this.underwaterTime = 0;

    let s: AnimState;
    const m = this._mode;
    if (m === 'dead') s = 'dead';
    else if (m === 'sail') s = 'sail';
    else if (m === 'ride') s = 'ride';
    else if (m === 'zip') s = 'zip';
    else if (m === 'grapple') s = 'grapple';
    else if (this.hurtT > 0) s = 'hurt';
    else if (m === 'scripted') s = 'idle';
    else if (m === 'swim') {
      const sp3 = this.underwater ? v.length() : a.speed;
      s = this.underwater ? (sp3 > 0.6 ? 'dive' : 'diveIdle') : (sp3 > 0.5 ? 'swim' : 'swimIdle');
    } else if (this.dodgeT >= 0) s = 'roll';
    else if (this.inUpdraft) s = 'updraft';
    else if (this.gliding || this.glideDiving) s = 'glide';
    else if (m === 'air') {
      if (this.airKind === 'double' && this.airT < 0.45) s = 'doubleJump';
      else if (v.y > 0.5 && (this.airKind === 'jump' || this.airKind === 'breach')) s = 'jump';
      else s = this.airT < 0.08 && this.airKind === 'fall' ? (this.prevState === 'run' || this.prevState === 'sprint' ? this.prevState : 'fall') : 'fall';
    } else {
      if (this.landT < 0.14 && a.landImpact > 7) s = 'land';
      else if (this.waterDepth > 0.35 && a.speed > 0.3) s = 'wade';
      else if (a.speed > 8) s = 'sprint';
      else if (a.speed > 0.3) s = 'run';
      else s = 'idle';
    }
    if (s !== a.state) { this.prevState = a.state; a.state = s; a.stateTime = 0; }
    else a.stateTime += dt;
    void I;
  }
}
