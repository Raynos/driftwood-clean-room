// Camera rig: third-person orbit with collision, a smooth slide into first person for ranged
// weapons, shake, recoil and scripted shots.
// Yaw convention everywhere: forward = (sin yaw, 0, cos yaw). Pitch > 0 looks up.

import * as THREE from 'three';
import type { RayHit, World } from '../sim/api';
import type { SolidQuery } from '../world/world';
import type { Director } from './shots/director';
import { FirstPerson } from './cameraFp';
import { DOOR_NEAR, setScreenDoor } from '../render/screenDoor';
import { LensCount, lensIn, type LensIn } from './lens';
import { SEATS, STANCE_SEATS, type SeatId } from '../ui/layout';

/** talk shots tried in turn: [swing off the hero's line (rad), share of the boom]; the last is close in */
export const SPEAKER_SHOTS: readonly (readonly [number, number])[] = [
  [0.55, 1], [-0.55, 1], [0.95, 1], [-0.95, 1], [0.25, 0.75], [-0.25, 0.75], [0.55, 0.6], [-0.55, 0.6], [1.4, 0.75], [-1.4, 0.75], [0, 0.45], [0.3, 0.35],
];
/**
 * A near wall (a cliff, a trunk, a hull) may fill at most this share of the frame, counting what lies within
 * VIEW_NEAR.depth m of the lens: `idle` with the thumb off the look pad, `steer` while it turns the view.
 */
export const VIEW_NEAR = { depth: 2.5, idle: 0.2, steer: 0.35 } as const;
/**
 * With the thumb off the pad, a wall face (steeper than 53 deg, not the ground) within `depth` m may fill at
 * most `idle` of the frame: a cliff alongside the hero that does not touch the lens still turns the view.
 */
export const VIEW_WALL = { depth: 8, idle: 0.3 } as const;
/** the yaw swings a near wall tries, nearest first (rad); then the same risen, then sunk (under a rib or an arch the way out is low) */
const YAW_TRIES = [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.8, -1.8, 2.3, -2.3, 3.1];
const RISE_TRIES = [0, -0.3, -0.6, 0.22, 0.4];
/** how many of them are looked at in one frame (each is 128 rays: all 65 at once took 30 ms, every second a hero stood in a corner) */
const TRIES_FRAME = 4;
/** the boom's lens keeps this clear of anything solid (m) */
export const BOOM_R = 0.4;
/** a talk shot wants no occluder this near the lens anywhere in its frame but the top (m) */
export const NEAR_CLEAR = 1.6;
const UP = new THREE.Vector3(0, 1, 0);
/** the lens rises over ground coming up under it at most this fast (m/s); the sweep keeps it out of it meanwhile */
const LIFT_RATE = 9;
/** the composed tilt eases at most this fast (rad/s, §9.5b) */
const TILT_RATE = 2.5;
/** the boom swings up over a wall behind, and back, at most this fast (rad/s) */
const TILT_SWING = 1.5;
/** After the player turns the view, nothing turns it for them for this long (s): the auto-follow behind the
 *  run, the swing round to a foe and the swing off a wall all wait (Jake: the camera fights my control). */
export const LOOK_GRACE = 2.5;
/**
 * Fight framing holds a foe only while the hero is at it: within `level` m of the hero's height, in plain
 * sight of the hero, and not while the hero heads more than `away` rad off the bearing to it (unless struck
 * or striking under `hot` s ago: a knockback or a lunge is not a walk away). Jake: "it's trying to snap to
 * enemies, but I'm trying to walk away"; "it goes too close to me ... up the little watch tower".
 */
export const FIGHT_HOLD = { level: 4, away: (100 * Math.PI) / 180, hot: 0.6 } as const;
/**
 * The boom and what stands in its way (updateBoom). It passes a thin round solid (a palm trunk, a post:
 * physics THIN_R) as if it were not there, since those dissolve before the lens (render/screenDoor.ts), and it
 * looks ahead: `ahead` seconds on, at the hero's speed and the view's turn, it sweeps where the lens will
 * stand, and comes in at up to `inn` m/s so as to be there in time. A boulder, a hut or a wall that crosses
 * the line unforeseen is let stand there while the lens comes in at that same rate, so long as the lens itself
 * is in the open (they dissolve on the line too); the land never is, for its inside shows.
 */
const BOOM = { ahead: [0.12, 0.25, 0.4, 0.55], inn: 11, out: 4 } as const;
/** a boom under this share of its length (the hero's back fills the frame) turns the view as a near wall does */
const CRUSHED = { idle: 0.45, steer: 0.2 } as const;
/** the lens's own clearance (m): a little over the near plane's ball (lens.ts LENS_NEAR), which stays out of every solid */
export const LENS_R = 0.34;
/** the hero's chest over the feet (m): the middle of the body's capsule, so always clear of solids, and where every sweep starts */
const CHEST = 1.2;
/** a mode's boom (gliding, a zip) eases in on a critically damped spring of this rate (1/s): about 0.5 s */
const BOOM_W = 8;
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export function angDiff(a: number, b: number): number { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

/**
 * Travel framing (bible §9.5b), per layout: the boom from the chest (m), how far up the screen the feet
 * sit (0 bottom .. 1 top), and the shoulder offset to the right (m).
 */
export const FRAMING = {
  portrait: { boom: 6.6, feet: 0.15, shoulder: 0.5 },
  landscape: { boom: 5.7, feet: 0.10, shoulder: 0.6 },
  desktop: { boom: 6.1, feet: 0.20, shoulder: 0.7 },
} as const;
export type Layout = keyof typeof FRAMING;
export function layoutFor(aspect: number, touch: boolean): Layout { return aspect < 1 ? 'portrait' : touch ? 'landscape' : 'desktop'; }

/** Look pitch (rad, > 0 up) that sets a point `anchor` m below the lens and `depth` m ahead at `ndcY` on screen. */
export function tiltFor(anchor: number, depth: number, ndcY: number, vfovDeg: number): number {
  return -Math.atan2(anchor, Math.max(0.1, depth)) - Math.atan(ndcY * Math.tan((vfovDeg * Math.PI) / 360));
}
/** The travel tilt: the feet `feet` of the way up the screen (§9.5b: tilt = atan(-(feetNdc tan(vfov/2) + anchor/depth))). */
export function travelTilt(anchor: number, depth: number, feet: number, vfovDeg: number): number {
  return tiltFor(anchor, depth, feet * 2 - 1, vfovDeg);
}
/** Screen band (NDC y) a fight keeps hero, foe and warning inside. */
export const FIGHT_BAND = { lo: -0.86, hi: 0.72, x: 0.78 } as const;
/**
 * The pitch nearest `want` that keeps every point (anchor below the lens, depth ahead) inside the band;
 * when no pitch holds them all, the one that splits the miss evenly.
 */
export function fitTilt(want: number, pts: readonly { anchor: number; depth: number; lo?: number }[], vfovDeg: number, lo: number = FIGHT_BAND.lo, hi: number = FIGHT_BAND.hi): number {
  let min = -Infinity, max = Infinity;
  for (const p of pts) {
    if (p.depth < 0.5) continue;
    // a point sits lower on screen as the lens tilts up: tilt for it at the band's top is the least
    min = Math.max(min, tiltFor(p.anchor, p.depth, hi, vfovDeg));
    max = Math.min(max, tiltFor(p.anchor, p.depth, Math.max(lo, p.lo ?? lo), vfovDeg));
  }
  if (min > max) return (min + max) / 2;
  return Math.max(min, Math.min(max, want));
}

/** A rect on screen in fractions of its width and height, y up from the bottom. */
export interface ScreenRect { x0: number; x1: number; y0: number; y1: number }
/**
 * The fight stance's thumb buttons on a touch screen `w` x `h` px, as rects in screen fractions: the seats
 * of src/ui/layout.ts at the HUD's scale (hud.ts layout), the cluster on the thumb side, `far` across.
 */
export function thumbRects(w: number, h: number, lefty: boolean): ScreenRect[] {
  const table = SEATS[h > w ? 'portrait' : 'landscape'], s = Math.max(0.78, Math.min(1.5, Math.min(w, h) / 400));
  const out: ScreenRect[] = [];
  for (const id of Object.keys(STANCE_SEATS.fight) as SeatId[]) {
    const seat = table[id], d = Math.max(44, s * seat.d), x = s * seat.x, y = s * seat.y;
    const right = id === 'far' ? lefty : !lefty;
    const x0 = right ? w - x - d : x;
    out.push({ x0: x0 / w, x1: (x0 + d) / w, y0: y / h, y1: (y + d) / h });
  }
  return out;
}
/** A fight on a touch screen sets the hero's feet this far up, clear of the thumb cluster (travel stays low). */
export const FIGHT_FEET = 0.32;
/** what keeps clear of a thumb button: this much screen (fraction of the height) over its top */
const THUMB_MARGIN = 0.03;

/** what a pose needs from the frame being composed */
interface PoseK { boom: number; fight: number; feet: number; shoulder: number; fov: number; aspect: number }

export interface CamTarget {
  /** feet */
  pos: THREE.Vector3;
  /** eye height above the feet */
  eye: number;
  /** horizontal speed and move yaw for auto-follow */
  speed: number;
  moveYaw: number;
  /** vertical framing nudge (swimming flat, riding) */
  lift: number;
  /** off the ground: a jump, a fall, a glide, an updraft, a zip or a grapple */
  air?: boolean;
  /** the look steers up and down too (swimming under water): the auto-follow leaves the pitch alone */
  free?: boolean;
}

type ToolShot = { pos: THREE.Vector3; look: THREE.Vector3; fov: number };
const TOOL = { rank: 'debug', hold: true } as const;

export class CameraRig {
  yaw = 2.4;
  pitch = -0.2;
  /** the first-person half: cameraFp.ts */
  readonly eyes = new FirstPerson();
  /** 0 third person .. 1 first person */
  get fp(): number { return this.eyes.fp; }
  get wantFp(): boolean { return this.eyes.want; }
  set wantFp(on: boolean) { this.eyes.want = on; }
  dist = 5;
  /** multiplier from the zoom wheel / settings */
  zoom = 1;
  /** set by the game while the hero rides the manta below the surface */
  keepUnder = false;
  /** set by the game while sailing on the surface */
  keepAbove = false;
  /** set by the game while the hero rides the swell (at the helm, swimming at the surface): the lens's height
   *  follows it slowly, so a 2 m swell lifts the frame and lets it down without heaving it at every wave */
  riding = false;
  /** at the helm, the least height the lens keeps over the sea: up at once with a crest, down slowly after it */
  private seaFloor = -Infinity;
  /** boom multiplier set by the game per activity (sailing pulls out) */
  boom = 1;
  private boomK = 1;
  private groundLift = 0;
  /** extra downward look, eased in when something close behind would crush the boom */
  private tilt = 0;
  trauma = 0;
  private fovKick = 0;
  private curDist = 5;
  private t = 0;
  private pivot = new THREE.Vector3(); private first = true;
  /** the scripted lens, when there is one: shots/director.ts owns it, and only it */
  director: Director | null = null;
  private get scripted(): boolean { return !!this.director?.owner; }
  /** For tools (tools/look, tools/media, the console): a lens of their own, over everything; null lets go. The game calls the director. */
  get shot(): ToolShot | null { return this.toolShot; }
  set shot(s: ToolShot | null) { this.toolShot = s; if (s) this.director?.show('tool', s, TOOL); else this.director?.hide('tool'); }
  private toolShot: ToolShot | null = null;
  set shotK(k: number) { if (this.director) { if (k >= 1 && this.toolShot) this.director.cutTo('tool'); else if (k <= 0 && !this.toolShot) this.director.cutTo(null); } }
  private tmp = new THREE.Vector3(); private dir = new THREE.Vector3(); private tpP = new THREE.Vector3();
  readonly forward = new THREE.Vector3();
  /** world-space point the first-person crosshair looks from */
  get eyePos(): THREE.Vector3 { return this.eyes.eyePos; }
  /** the lens's offset to the right this frame (m) */
  shoulder = 0;
  private readonly sightCast = (o: THREE.Vector3, d: THREE.Vector3, far: number): number => this.world.raycast(o.x, o.y, o.z, d.x, d.y, d.z, far)?.dist ?? far;
  autoFollow = true;
  /**
   * The view is on a mouse: the hand is on it all the time, so nothing else turns it. A foe or a boss changes nothing in
   * the frame, and no swing goes behind the run or off a wall; the boom still shortens and lifts. Only a hero lost to
   * sight with the mouse at rest is found again (findHim). Jake: "the camera keeps pulling to enemies and fighting my
   * own mouse controls". As the other clean rooms do it: Pine Hollow, Nine Dragon, Sky Reach and Nalati never turn
   * to a foe, Brasscap only on a phone, Signal Dunes only on a lock.
   */
  mouse = false;
  /** a touch screen: a wide screen frames as a phone held sideways, not a desktop */
  touch = false;
  /** set by the game in a fight: the foe to keep in frame and the warning on the ground (null when none) */
  readonly fight: { foe: THREE.Vector3 | null; warn: THREE.Vector3 | null; since: number } = { foe: null, warn: null, since: Infinity };
  /** the foe fight framing holds this frame (null: none, or the hero is not at it; FIGHT_HOLD) */
  framed: THREE.Vector3 | null = null;
  /** the last line-of-sight check to the foe: when, where the foe stood, and whether it was clear */
  private seenT = -1; private seenAt = new THREE.Vector3(); private seen = false;
  /** the mode boom's rate of change (BOOM_W) */
  private boomV = 0;
  /** the look pitch the frame is composed with (third person), eased at most TILT_RATE */
  private aim = NaN;
  private fightK = 0;
  private lookDir = new THREE.Vector3();
  /** meshes that block a view but not the boom (the sites' tents, stalls, awnings): a talk shot looks round them */
  occluders: THREE.Mesh[] = [];
  /** the thumb buttons on screen in a fight (thumbRects; set by the game on a touch screen, empty elsewhere) */
  thumbs: ScreenRect[] = [];
  /** turn off the near-wall swing (the audit's before) */
  clearView = true;
  /** the near-wall swing: what it has added to yaw and pitch, where it is headed, the next look */
  private heldY = 0; private heldP = 0; private goY = 0; private goP = 0; private going = false; private viewT = 0;
  /** where the boom's length and the tilt are headed this frame: a look at the frame waits until the lens is there */
  private distGoal = 0; private tiltGoal = 0;
  /** a swing to check once it lands: the frame it left and how near that one was; a pause before the next search */
  private from: { y: number; p: number; share: number } | null = null; private lockT = 0;
  /** the share of the frame within VIEW_NEAR.depth at the last look (0..1) */
  viewNear = 0;
  /** a framing beat (a boss showing itself): the point held in frame, its height, and the time left of it */
  private beatAt = new THREE.Vector3(); private beatH = 0; private beatT = 0; private beatLen = 0;
  /** a slow push in (a perfect dodge): its share of the boom and the time left of it */
  private pushAmt = 0; private pushT = 0; private pushLen = 0;
  private readonly ray = new THREE.Raycaster();
  /** frames drawn with the lens in something solid (lens.ts): the polish run reads it, and it should stay 0 */
  readonly solid = new LensCount();
  /** the lens is in the hero's hair (his back is to a wall it cannot pass): the game leaves him out of the frame */
  tooClose = false;
  /** he is out of the frame, or his back fills it, until the view has swung clear: the swing hurries */
  private lost = false; private lostT = 0; private rest = 0;

  constructor(readonly camera: THREE.PerspectiveCamera, private world: World) {}

  look(dx: number, dy: number): void {
    this.eyes.pulled(dx, dy);
    this.yaw -= dx;
    this.pitch = Math.max(-1.35, Math.min(1.25, this.pitch - dy));
  }
  /** how much of every shake is felt, 0..1 (Settings) */
  shakeK = 1;
  shake(k: number): void { this.trauma = Math.min(1, this.trauma + k * this.shakeK); }
  kick(fov: number): void { this.fovKick += fov; }
  recoil(pitch: number, yaw = 0): void { this.eyes.recoil(pitch, yaw); }
  /**
   * A framing beat for `secs`: the frame swings round behind the hero to hold `at` (a boss's feet, `h` tall)
   * whatever the thumb does (never with a mouse), pulls the boom out a quarter and widens a touch, then hands back.
   */
  beat(at: THREE.Vector3, h: number, secs: number): void {
    this.beatAt.copy(at); this.beatH = h; this.beatT = this.beatLen = Math.max(0.6, secs);
    this.kick(4);
  }
  /** A slow push in: the boom eases in by `amt` of its length and the lens narrows, over `secs`, then back. */
  push(amt: number, secs: number): void { this.pushAmt = amt; this.pushT = this.pushLen = Math.max(0.3, secs); }
  /** the beat's and the push's weights now (0..1) */
  beats(): { beat: number; push: number } {
    const ease = (t: number, len: number, inn: number, out: number) => t > 0 ? smooth(Math.min(1, (len - t) / inn)) * smooth(Math.min(1, t / out)) : 0;
    return { beat: ease(this.beatT, this.beatLen, 0.45, 0.6), push: ease(this.pushT, this.pushLen, 0.15, 0.3) };
  }

  snapBehind(yaw: number): void {
    this.yaw = yaw; this.pitch = -0.2; this.first = true; this.aim = NaN;
    // a new heading: no wall swing is held or under way (one kept across a teleport swung the view round)
    this.heldY = this.heldP = 0; this.going = false; this.from = this.hunt = null;
    this.eyes.cut(); this.snapped = true;
  }
  /** put behind the hero this frame (a teleport, a scene's end): the first frame drawn is already a clear one */
  private snapped = false;
  /** off the ground last frame (a swing under way at take-off is dropped) */
  private wasAir = false;

  /** Whether the hero is at `foe` (FIGHT_HOLD): level with it, in sight of it, not walking off from it. */
  private engaged(foe: THREE.Vector3, tg: CamTarget): boolean {
    const P = tg.pos;
    if (Math.abs(foe.y - P.y) > FIGHT_HOLD.level) return false;
    const bearing = Math.atan2(foe.x - P.x, foe.z - P.z);
    if (tg.speed > 1.5 && Math.abs(angDiff(tg.moveYaw, bearing)) > FIGHT_HOLD.away && this.fight.since > FIGHT_HOLD.hot) return false;
    // a clear line from the hero's chest to the foe's (rechecked every 0.15 s or when the foe moves)
    if (this.t - this.seenT > 0.15 || this.seenAt.distanceToSquared(foe) > 0.25) {
      this.seenT = this.t; this.seenAt.copy(foe);
      const ax = P.x, ay = P.y + 1.2, az = P.z, dx = foe.x - ax, dy = foe.y + 0.5 - ay, dz = foe.z - az, L = Math.hypot(dx, dy, dz);
      this.seen = L < 1 || !this.world.raycast(ax, ay, az, dx / L, dy / L, dz / L, L - 0.6);
    }
    return this.seen;
  }

  update(dt: number, tg: CamTarget, lookIdle: number, underwater: boolean): void {
    const cam = this.camera;
    // (a mouse at rest is still a hand on the look)
    this.rest = lookIdle;
    if (this.mouse) lookIdle = 0;
    const air = !!tg.air;
    this.t += dt;
    const aspect = cam.aspect, portrait = smooth((1.25 - aspect) / 0.7);
    const wide = FRAMING[this.touch ? 'landscape' : 'desktop'], tall = FRAMING.portrait;
    const boom0 = wide.boom + (tall.boom - wide.boom) * portrait, feet0 = wide.feet + (tall.feet - wide.feet) * portrait;
    const shoulder = wide.shoulder + (tall.shoulder - wide.shoulder) * portrait;
    const b = this.beats(), push = b.push, beat = this.mouse ? 0 : b.beat;
    this.beatT = Math.max(0, this.beatT - dt); this.pushT = Math.max(0, this.pushT - dt);
    // a fight: the foe within reach of the frame (in a beat, the boss showing itself)
    const near = !this.mouse && this.fight.foe && this.fight.foe.distanceTo(tg.pos) < 18 ? this.fight.foe : null;
    const foe = beat > 0.01 ? this.beatAt : near && this.engaged(near, tg) ? near : null;
    this.framed = foe;
    // let go faster when the hero turns from a foe still there (no slow drift after the walk away)
    this.fightK = damp(this.fightK, foe ? 1 : 0, foe ? 3 : near ? 3 : 1.2, dt);
    // recoil, and the raise to the eyes holding the point under the crosshair (cameraFp.ts)
    this.shoulder = shoulder;
    const f = this.eyes.settle(dt, this, cam, tg, this.sightCast);

    // gentle auto-follow behind the direction of travel when the thumb is off the look pad
    if (this.autoFollow && !this.wantFp && lookIdle > LOOK_GRACE && tg.speed > 2.5 && !this.going && Math.abs(this.heldY) < 0.05) {
      const d = angDiff(this.yaw, tg.moveYaw);
      if (Math.abs(d) < 2.4) this.yaw += d * Math.min(1, dt * 0.9 * Math.min(1, (lookIdle - LOOK_GRACE) * 1.2));
      if (!tg.free) this.pitch = damp(this.pitch, -0.16, 0.5 * Math.min(1, lookIdle - LOOK_GRACE), dt);
    }
    // a fight: swing round behind the hero toward the foe (and its warning) when they slide off the side;
    // never in the air, never inside the grace after a look, and never round onto a shorter boom
    // (nor while the view is finding its way out from against a rock: the two pulled against each other, and neither got there)
    if (foe && !this.wantFp && (beat > 0.01 || (lookIdle > LOOK_GRACE && !air && !this.going && !this.hunt))) {
      const w = beat > 0.01 ? null : this.fight.warn;
      const fx = w ? (foe.x + w.x) / 2 : foe.x, fz = w ? (foe.z + w.z) / 2 : foe.z;
      const d = angDiff(this.yaw, Math.atan2(fx - tg.pos.x, fz - tg.pos.z));
      const half = Math.atan(Math.tan(((54 + portrait * 22) * Math.PI) / 360) * aspect) * FIGHT_BAND.x;
      // a beat swings all the way round (the boss square behind the hero); a fight only far enough
      if (beat > 0.01) this.yaw += d * Math.min(1, dt * 3.2 * beat);
      else if (Math.abs(d) > half * 0.7 && Math.abs(d) < 2.9) {
        const step = (d - Math.sign(d) * half * 0.5) * Math.min(1, dt * 2.5);
        if (this.reachAt(this.yaw + step) >= Math.min(this.reachAt(this.yaw), this.distGoal || Infinity) - 0.05) this.yaw += step;
      }
    }

    const pivotH = 1.5 + portrait * 0.4 + tg.lift;
    if (this.first) { this.pivot.set(tg.pos.x, tg.pos.y + pivotH, tg.pos.z); this.first = false; }
    this.pivot.x = tg.pos.x; this.pivot.z = tg.pos.z;
    // pivot follows the hero's height with a little lag so jumps read; at the helm and swimming, the swell's
    // slow follow. A step down a ledge snaps it (3 m); in the air never (a dive or a rise is followed
    // through, where it jumped 3 m mid-flight), only a teleport does
    const ty = tg.pos.y + pivotH;
    this.pivot.y = damp(this.pivot.y, ty, this.riding ? 3 : 16, dt);
    if (Math.abs(this.pivot.y - ty) > (this.riding ? 4.5 : air ? 25 : 3)) this.pivot.y = ty;
    this.freePivot(tg);

    // a near wall filling the frame: swing away toward the open side, and rise if that is not enough;
    // once the way back is clear, ease back (combat strip p1, Mossback's cliffs)
    if (this.clearView && f < 0.5 && !this.scripted && !this.keepUnder && !this.keepAbove) {
      const fightBoom0 = 1 + this.fightK * (foe ? Math.min(0.35, Math.max(0, foe.distanceTo(tg.pos) - 3) / 30) : 0);
      const k = { boom: boom0 * this.zoom * this.boomK * fightBoom0, fight: fightBoom0, feet: feet0, shoulder, fov: 54 + portrait * 22, aspect };
      if (this.snapped) this.snapClear(tg, k); else this.steerClear(dt, lookIdle, air, tg, k);
    }

    // a hillside or wall close behind: rather than jam the lens into the hero's hair, swing the boom up and look down over them
    {
      const wantTilt = f < 0.5 ? this.tiltAt(this.yaw, this.pitch, boom0 * this.zoom * this.boomK) : 0;
      this.tiltGoal = wantTilt;
      if (this.snapped) this.tilt = wantTilt;
      const next = damp(this.tilt, wantTilt, wantTilt > this.tilt ? 5 : 2, dt);
      this.tilt += Math.max(-TILT_SWING * dt, Math.min(TILT_SWING * dt, next - this.tilt));
    }
    const lookPitch = this.wantFp ? this.pitch : Math.max(-1.25, this.pitch - this.tilt * (1 - f));
    const cp = Math.cos(lookPitch), sp = Math.sin(lookPitch);
    this.forward.set(Math.sin(this.yaw) * cp, sp, Math.cos(this.yaw) * cp);

    // third-person boom with collision
    {
      // a mode's boom (a glide, a zip) eases in and out over about half a second, never with a jolt
      const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (let i = 0; i < n; i++) { this.boomV += (BOOM_W * BOOM_W * (this.boom - this.boomK) - 2 * BOOM_W * this.boomV) * h; this.boomK += this.boomV * h; }
    }
    // the boom: the layout's travel length, out a little more for a fight with the foe some way off
    const fightBoom = 1 + this.fightK * (foe ? Math.min(0.35, Math.max(0, foe.distanceTo(tg.pos) - 3) / 30) : 0);
    const want = boom0 * this.zoom * this.boomK * fightBoom * (1 + Math.max(0, -this.pitch) * 0.25) * (1 + 0.25 * beat) * (1 - this.pushAmt * push);
    this.dir.copy(this.forward).multiplyScalar(-1);
    this.updateBoom(dt, want, shoulder, tg);
    this.tooClose = f < 0.5 && !this.scripted && this.curDist < (this.tooClose ? 1.05 : 0.85);
    if (this.curDist < 1.2 && f < 0.5) { this.lost = true; this.lostT += dt; } else { this.lostT = 0; if (!this.going && !this.hunt) this.lost = false; }
    this.dist = this.curDist;
    this.tpP.copy(this.root).addScaledVector(this.dir, this.curDist);

    // keep the lens clear of the ground so slopes never slice through the frame
    {
      const gy = this.world.terrain.groundAt(this.tpP.x, this.tpP.z, this.tpP.y + 1.5);
      const lift = gy + 0.85 - this.tpP.y;
      this.groundLift = lift > this.groundLift ? Math.min(damp(this.groundLift, lift, 18, dt), this.groundLift + LIFT_RATE * dt) : damp(this.groundLift, Math.max(0, lift), 5, dt);
      if (this.groundLift > 0.001 && f < 0.5) this.tpP.y += this.groundLift;
    }

    // keep the lens off the waterline (either the sea surface or the ceiling of the Dry Deep)
    const sea = this.world.sea;
    const surf = sea.surfaceAt(this.tpP.x, this.tpP.z);
    if (surf > -1e5 && Math.abs(this.tpP.y - surf) < 0.3 && f < 0.5) this.tpP.y = surf + (underwater ? -0.3 : 0.3);
    // at the helm the lens never dips under the sea
    if (this.keepAbove && surf > -1e5) {
      this.seaFloor = surf + 0.45 > this.seaFloor ? surf + 0.45 : damp(this.seaFloor, surf + 0.45, 1.5, dt);
      if (this.tpP.y < this.seaFloor && f < 0.5) this.tpP.y = this.seaFloor;
    } else this.seaFloor = -Infinity;
    // riding something that swims: the lens stays down in the water with it
    if (this.keepUnder && surf > -1e5 && this.tpP.y > surf - 0.5) this.tpP.y = surf - 0.5;

    // the lifts moved the lens off the swept line: sweep to it once more, so nothing is between it and the hero
    if (f < 0.5) this.holdOut(dt);

    // first-person eye
    this.eyes.eye(tg, this.yaw);

    this.eyes.place(cam.position, this.tpP, tg, f);
    const fovTP = 54 + portrait * 22;
    // compose the third-person frame (§9.5b): the boom sits where the orbit puts it, the lens tilts so the
    // feet sit low on the screen and the way ahead fills it; in a fight, so hero, foe and warning all show
    {
      const yx = Math.sin(this.yaw), yz = Math.cos(this.yaw), P = this.tpP;
      const depth = (x: number, z: number) => (x - P.x) * yx + (z - P.z) * yz;
      // a fight on a touch screen lifts the feet clear of the thumbs (playtest strip p1-grass-declutter)
      const thumbs = this.touch ? this.thumbs : [];
      const feet = thumbs.length ? feet0 + (Math.max(feet0, FIGHT_FEET) - feet0) * this.fightK : feet0;
      let want = travelTilt(P.y - tg.pos.y, depth(tg.pos.x, tg.pos.z), feet, fovTP);
      if (this.fightK > 0.01) {
        // each point keeps above the thumb buttons in its column of the screen
        const th = Math.tan((fovTP * Math.PI) / 360) * aspect, rx = -yz, rz = yx;
        const lo = (x: number, z: number): number => {
          const d = depth(x, z);
          if (d < 0.5) return FIGHT_BAND.lo;
          const sx = ((((x - P.x) * rx + (z - P.z) * rz) / d / th) + 1) / 2;
          let top = -1;
          for (const r of thumbs) if (sx > r.x0 - 0.04 && sx < r.x1 + 0.04) top = Math.max(top, r.y1 + THUMB_MARGIN);
          return top < 0 ? FIGHT_BAND.lo : top * 2 - 1;
        };
        const hl = lo(tg.pos.x, tg.pos.z);
        const pts: { anchor: number; depth: number; lo?: number }[] = [{ anchor: P.y - tg.pos.y, depth: depth(tg.pos.x, tg.pos.z), lo: hl }, { anchor: P.y - tg.pos.y - 1.8, depth: depth(tg.pos.x, tg.pos.z) }];
        if (foe) pts.push({ anchor: P.y - foe.y, depth: depth(foe.x, foe.z), lo: lo(foe.x, foe.z) }, { anchor: P.y - foe.y - (beat > 0.01 ? Math.max(1.6, this.beatH) : 1.6), depth: depth(foe.x, foe.z) });
        const w = this.fight.warn;
        if (w) pts.push({ anchor: P.y - w.y, depth: depth(w.x, w.z), lo: lo(w.x, w.z) });
        want += (fitTilt(want, pts, fovTP) - want) * this.fightK;
      }
      if (this.aim !== this.aim) this.aim = want;
      const tr = (this.lost ? 5 : 1) * TILT_RATE * dt; // (as fast as the swing that finds him: the lens was round, and looked over his head)
      this.aim += Math.max(-tr, Math.min(tr, want - this.aim));
      const ca = Math.cos(this.aim);
      this.lookDir.set(yx * ca, Math.sin(this.aim), yz * ca);
      this.eyes.aimLook(this.lookDir, cam.position, this, f);
    }
    // the screen-door cut keys on the hero's chest (none in first person); in a talk shot, on the speaker's
    const dir = this.director, fc = dir?.focus;
    if (fc && dir!.k > 0.2) setScreenDoor(fc.x, fc.y, fc.z, 1);
    else setScreenDoor(tg.pos.x, tg.pos.y + 1.2 + tg.lift, tg.pos.z, 1 - f);
    DOOR_NEAR.uDoorNear.value = (1 - f) * (dir ? 1 - smooth(dir.k) : 1);
    this.tmp.copy(cam.position).add(this.lookDir);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.tmp);

    let fov = this.eyes.lensFov(fovTP, portrait, f) + this.fovKick - 5 * push * (1 - f);
    this.fovKick = damp(this.fovKick, 0, 7, dt);

    // scripted shot
    if (dir?.pose && dir.k > 0) {
      // blended in from play and back out, but never through a wall: then it cuts
      let k = smooth(dir.k);
      if (k < 1 && !dir.open(cam.position, dir.pose.pos)) k = dir.owner ? 1 : 0;
      cam.position.lerp(dir.pose.pos, k);
      const q0 = cam.quaternion.clone();
      this.tmp.copy(dir.pose.look);
      cam.quaternion.copy(q0);
      if (k > 0) {
        const at = cam.position.clone();
        cam.position.copy(dir.pose.pos); cam.lookAt(this.tmp); cam.position.copy(at);
        cam.quaternion.slerpQuaternions(q0, cam.quaternion.clone(), k);
      }
      fov += (dir.pose.fov - fov) * k;
    }

    // trauma shake
    if (this.trauma > 0) {
      const s = this.trauma * this.trauma, t = this.t * 38;
      cam.position.x += (Math.sin(t * 1.3) + Math.sin(t * 2.9)) * 0.06 * s;
      cam.position.y += (Math.sin(t * 1.7 + 1) + Math.sin(t * 3.3)) * 0.06 * s;
      cam.rotateZ(Math.sin(t * 2.1) * 0.03 * s);
      cam.rotateX(Math.sin(t * 1.9 + 2) * 0.02 * s);
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
      // a shake never knocks the lens into the wall beside it
      if (f < 0.5 && !this.scripted && lensIn(this.world as never, cam.position.x, cam.position.y, cam.position.z)) cam.position.copy(this.tpP);
    }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    { const c = cam.position; let now = lensIn(this.world as never, c.x, c.y, c.z); if (now === 1 && f < 0.5) now = this.edgeOff(c);
      // the hero carried by script through a post (up to a zipline's launch), and the lens drawn in to them: it waits where it last stood clear
      if (now === 2 && f < 0.5 && !this.scripted && this.waited < 0.6 && this.lastClear.distanceTo(this.pivot) < 9 && !lensIn(this.world as never, this.lastClear.x, this.lastClear.y, this.lastClear.z)) { c.copy(this.lastClear); this.waited += dt; now = 0; }
      else if (now === 0) { this.lastClear.copy(c); this.waited = 0; }
       this.solid.step(dt, now, c.x, c.y, c.z, dir?.owner ?? null, !!this.solids?.overlapSphere?.(c.x, c.y, c.z, 0.03)); }
  }

  /** where the boom starts this frame: the pivot, moved out to the shoulder as far as there is room */
  private root = new THREE.Vector3();
  private sideK = NaN; private lastYaw = NaN; private yawRate = 0; private lastPos = new THREE.Vector3(); private vel = new THREE.Vector3();
  private get solids(): SolidQuery | null { return (this.world as { solids?: SolidQuery | null }).solids ?? null; }

  /** Free travel (m, at most `max`) of a ball from `P` along `D`; the hit's own word on what stopped it in `this.met`. */
  private sweep(P: THREE.Vector3, D: THREE.Vector3, max: number, r: number): number {
    const S = this.solids;
    this.met = null;
    if (max <= 0) return 0;
    if (S?.sphereCast) {
      const h = S.sphereCast(P.x, P.y, P.z, D.x, D.y, D.z, r, max, true, true);
      this.met = h;
      // begun already touching something (a zip carries the hero closer by a boulder than his body could walk):
      // its middle line decides
      if (h && !h.land && h.dist <= 1e-3) {
        const m = this.met = this.world.raycast(P.x, P.y, P.z, D.x, D.y, D.z, max);
        const lim = m ? Math.max(0, m.dist - r) : max;
        // (and once clear of what it touched, the ball again: the line alone passed the Gull's mast too near)
        for (let s = 2 * r; s < lim; s += r) {
          const q = S.sphereCast(P.x + D.x * s, P.y + D.y * s, P.z + D.z * s, D.x, D.y, D.z, r, lim - s, true, true);
          if (!q) break;
          if (q.dist > 1e-3) { this.met = q; return s + Math.max(0, q.dist - 0.02); }
        }
        return lim;
      }
      return h ? Math.max(0, h.dist - 0.02) : max;
    }
    const h = this.world.raycast(P.x, P.y, P.z, D.x, D.y, D.z, max + r + 0.05);
    this.met = h;
    return h ? Math.max(0, Math.min(max, h.dist - r - 0.05)) : max;
  }
  private met: RayHit | null = null;

  /**
   * The pivot stands over the hero's head, where a low roof may be, and lags a jump, where the ground may be:
   * slide it from the chest, which is always clear, to where it wants to stand, and stop at what it meets.
   */
  private freePivot(tg: CamTarget): void {
    const y0 = tg.pos.y + CHEST, d = this.pivot.y - y0;
    if (Math.abs(d) < 1e-3) return;
    this.tmp.set(this.pivot.x, y0, this.pivot.z); this.tmp2.set(0, Math.sign(d), 0);
    const free = this.sweep(this.tmp, this.tmp2, Math.abs(d), LENS_R + 0.02);
    if (free < Math.abs(d)) this.pivot.y = y0 + Math.sign(d) * free;
  }

  /** The boom's length this frame (curDist) and its root at the shoulder: see BOOM. */
  private updateBoom(dt: number, want: number, shoulder: number, tg: CamTarget): void {
    // the view's turn and the hero's speed, eased a little (a frame's jitter is no turn)
    const k = 1 - Math.exp(-18 * dt), inv = dt > 1e-5 ? 1 / dt : 0;
    const jump = this.lastYaw !== this.lastYaw || this.lastPos.distanceToSquared(this.pivot) > 9;
    if (jump) { this.yawRate = 0; this.vel.set(0, 0, 0); }
    else {
      this.yawRate += (angDiff(this.lastYaw, this.yaw) * inv - this.yawRate) * k;
      this.vel.x += ((this.pivot.x - this.lastPos.x) * inv - this.vel.x) * k; this.vel.y += ((this.pivot.y - this.lastPos.y) * inv - this.vel.y) * k; this.vel.z += ((this.pivot.z - this.lastPos.z) * inv - this.vel.z) * k;
    }
    this.lastYaw = this.yaw; this.lastPos.copy(this.pivot);

    // out to the shoulder, as far as there is room beside the hero
    const right = this.tmp2.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const room = this.sweep(this.pivot, right, shoulder, LENS_R + 0.01);
    if (jump || this.sideK !== this.sideK) this.sideK = room;
    this.sideK = Math.min(room, damp(this.sideK, room, 6, dt));
    this.root.copy(this.pivot).addScaledVector(right, this.sideK);

    // how far back the lens can stand now, and how far it may stand now to be in time for what is coming
    let d = Math.min(want, this.boomReach(want, this.dir));
    this.distGoal = d;
    if (!jump && (Math.abs(this.yawRate) > 0.05 || this.vel.lengthSq() > 0.25)) {
      const speed = this.vel.length(), far = BOOM.ahead[BOOM.ahead.length - 1];
      const path = speed > 0.5 ? this.sweep(this.root, this.tmp2.copy(this.vel).divideScalar(speed), speed * far, LENS_R) / speed : far;
      const cp = Math.hypot(this.dir.x, this.dir.z);
      for (const t of BOOM.ahead) {
        if (t > path + 0.02) break;
        const a = this.yaw + Math.max(-2.5, Math.min(2.5, this.yawRate)) * t;
        this.tmp3.copy(this.root).addScaledVector(this.vel, t);
        this.tmp2.set(-Math.sin(a) * cp, this.dir.y, -Math.cos(a) * cp);
        d = Math.min(d, this.sweep(this.tmp3, this.tmp2, want, BOOM_R) + BOOM.inn * t);
      }
    }
    if (this.snapped) this.curDist = d; else if (jump) this.curDist = Math.min(this.curDist, d);
    this.snapped = false;
    this.curDist = d < this.curDist ? Math.max(d, this.curDist - BOOM.inn * dt) : damp(this.curDist, d, BOOM.out, dt);
    void tg;
  }
  private tmp3 = new THREE.Vector3();

  /** The last word on the lens: nothing solid between it and the hero, nor round it (but what BOOM lets cross). */
  private holdOut(dt: number): void {
    const S = this.solids, d = this.tmp3.copy(this.tpP).sub(this.root), L = d.length();
    if (!S?.sphereCast || L < 1e-3) return;
    d.divideScalar(L);
    const free = this.sweep(this.root, d, L, LENS_R);
    if (free >= L - 0.021) { this.easeThin(dt, S); return; }
    if (!this.met?.land && !lensIn(this.world as never, this.tpP.x, this.tpP.y, this.tpP.z)) return;
    this.tpP.copy(this.root).addScaledVector(d, free);
    this.curDist = Math.min(this.curDist, free);
  }

  private readonly lastClear = new THREE.Vector3(1e9, 0, 0); private waited = 0;
  /** The near plane cuts a face though the lens is clear of it (crushed on a moving deck, or half way into a shot): the least step that clears it. */
  private edgeOff(c: THREE.Vector3): LensIn {
    for (const r of [0.03, 0.06, 0.1, 0.15, 0.2, 0.3]) for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 4, x = i < 8 ? Math.sin(a) * r : 0, z = i < 8 ? Math.cos(a) * r : 0, y = i < 8 ? 0 : i === 8 ? r : -r;
      if (lensIn(this.world as never, c.x + x, c.y + y, c.z + z) || this.world.raycast(c.x, c.y, c.z, x / r, y / r, z / r, r)) continue;
      c.x += x; c.y += y; c.z += z;
      return 0;
    }
    return 1;
  }

  /** A trunk or a post the lens comes to rest in: slide out of it, never a step. */
  private thinX = 0; private thinZ = 0;
  private easeThin(dt: number, S: SolidQuery): void {
    let x = 0, z = 0;
    const out = S.outOfThin?.(this.tpP.x + this.thinX, this.tpP.y, this.tpP.z + this.thinZ, LENS_R);
    if (out) { x = this.thinX + out.x; z = this.thinZ + out.z; }
    const k = 1 - Math.exp(-(out ? 7 : 2) * dt);
    this.thinX += (x - this.thinX) * k; this.thinZ += (z - this.thinZ) * k;
    const l = Math.hypot(this.thinX, this.thinZ);
    if (l < 1e-3) return;
    const free = this.sweep(this.tpP, this.tmp2.set(this.thinX / l, 0, this.thinZ / l), l, LENS_R);
    this.tpP.x += this.tmp2.x * free; this.tpP.z += this.tmp2.z * free;
  }

  /** How far back along `dir` a BOOM_R ball goes from the pivot (or the shoulder, `root`) before it meets something solid. */
  private boomReach(want: number, D: THREE.Vector3 = this.dir, P: THREE.Vector3 = D === this.dir ? this.root : this.pivot): number {
    return this.sweep(P, D, want, BOOM_R);
  }

  /** How far the boom reaches back at this yaw (the current pitch and tilt). */
  private reachAt(yaw: number): number {
    const p = Math.max(-1.25, this.pitch - this.tilt), c = Math.cos(p), D = this.tmp2.set(-Math.sin(yaw) * c, -Math.sin(p), -Math.cos(yaw) * c);
    return this.boomReach(30, D);
  }
  private tmp2 = new THREE.Vector3();

  /**
   * A cut to behind the hero with a wall at his back: the nearest bearing whose frame is clear, found before it is drawn.
   * (steerClear swings off it too, but it takes a second or more, and until then the frame was the inside of his hair.)
   */
  private snapClear(tg: CamTarget, k: PoseK): void {
    const over = (s: { near: number; boom: number }, m: number): boolean => s.near > VIEW_NEAR.idle * m || s.boom < CRUSHED.idle;
    const now = this.shareFor(this.yaw, this.pitch, tg, k);
    if (!over(now, 1)) return;
    const Y = this.yaw, P = this.pitch, bad = (s: { near: number; boom: number }): number => s.near + Math.max(0, 0.75 - s.boom) * 2;
    let best = { yaw: Y, pitch: P, bad: bad(now) - 0.05 };
    search: for (const dp of RISE_TRIES) for (const dy of YAW_TRIES) {
      const p = Math.max(-1.2, P + dp), s = this.shareFor(Y + dy, p, tg, k);
      if (!over(s, 0.75) && s.boom >= 0.75) { best = { yaw: Y + dy, pitch: p, bad: 0 }; break search; }
      if (bad(s) < best.bad) best = { yaw: Y + dy, pitch: p, bad: bad(s) };
    }
    // (held as a swing is: once the wall is behind him the view eases back to the one asked for)
    this.yaw = best.yaw; this.pitch = best.pitch; this.heldY = angDiff(Y, best.yaw); this.heldP = best.pitch - P;
  }
  /**
   * The hero has been out of the picture for a moment, whatever put him there: a fight, a walk along a wall, a step down
   * beside a boulder. Round, or up and over, by the shortest way to where the boom is long again; no weighing of what else
   * the frame would hold, for there is none now. Every bearing is looked at at once (the boom alone: a few sweeps each).
   */
  private findHim(tg: CamTarget, k: PoseK): void {
    let best: { yaw: number; pitch: number; bad: number } | null = null;
    for (const dp of [0, -0.3, -0.6, 0.22, -0.9]) for (const dy of [0, ...YAW_TRIES, 2.7, -2.7]) {
      const pitch = Math.max(-1.2, this.pitch + dp), b = this.shareFor(this.yaw + dy, pitch, tg, k, 0, 0).boom;
      const bad = Math.max(0, 0.75 - b) * 8 + Math.abs(dy) * 0.4 + Math.abs(dp);
      if (!best || bad < best.bad) best = { yaw: this.yaw + dy, pitch, bad };
    }
    this.lostT = -0.35; // (time to get there, before it is asked again)
    this.goY = best!.yaw; this.goP = best!.pitch; this.going = true; this.hunt = this.from = null;
  }
  /** a better view being looked for, a few tries a frame */
  private hunt: { yaw: number; pitch: number; at: number; idle: boolean; limit: number; share: number; open: (yaw: number) => number; best: { dy: number; dp: number; cost: number; share: number } | null } | null = null;

  private steerClear(dt: number, lookIdle: number, air: boolean, tg: CamTarget, k: PoseK): void {
    // in the air only what is truly in the way moves the lens: the near share at the steering limit, no wall
    // alongside and no swing back (a glide past a cliff no longer swings the view off and back)
    if (air) {
      lookIdle = 0;
      // a swing under way at take-off stops where it is: a wall beside the run-up is no reason to turn a jump
      if (!this.wasAir) { this.going = false; this.from = this.hunt = null; }
    }
    this.wasAir = air;
    // the mouse turns the view alone: no better view is looked for, and a swing to find the hero stops under the hand
    if (this.mouse) { this.hunt = this.from = null; this.heldY = this.heldP = 0; if (this.rest < 0.4) this.going = false; }
    const limit = lookIdle > LOOK_GRACE ? VIEW_NEAR.idle : VIEW_NEAR.steer;
    this.viewT -= dt; this.lockT -= dt;
    // A hero standing still: look only once the lens has come to rest (the boom's length and tilt at what they
    // head for). A look at a lens still easing out after a swing or a teleport read a frame that depended on
    // how many frames had passed, and the swing it chose (or not) with it: at the camp fire the view came to
    // rest at -2.41 or -2.22 for one asked at -2.51, by frame rate (lane G, the budget tool).
    if (this.lostT > 0.25 && this.rest > 0.4) this.findHim(tg, k);
    const settled = tg.speed > 0.5 || (Math.abs(this.curDist - this.distGoal) < 0.04 * Math.max(1, this.distGoal) && Math.abs(this.tilt - this.tiltGoal) < 0.02);
    const overOf = (idle: boolean, lim: number) => (sh: { near: number; wall: number; boom: number }, m: number) => sh.near > lim * m || (idle && sh.wall > VIEW_WALL.idle * m) || sh.boom < (idle ? CRUSHED.idle : CRUSHED.steer);
    // a short boom fills the frame with the hero's back: it counts as near as a wall would
    const scoreOf = (idle: boolean) => (sh: { near: number; wall: number; boom: number }) => sh.near + (idle ? sh.wall : 0) + Math.max(0, 0.75 - sh.boom) * 2;
    const H = this.hunt;
    if (H) {
      // (the player has turned the view, or the hero has gone off: what was being looked for is no more)
      if (this.going || Math.abs(angDiff(this.yaw, H.yaw)) > 0.06 || Math.abs(this.pitch - H.pitch) > 0.06 || (H.idle && lookIdle <= LOOK_GRACE)) this.hunt = null;
      else {
        const over = overOf(H.idle, H.limit), score = scoreOf(H.idle), Y = YAW_TRIES.length;
        for (let n = 0; n < TRIES_FRAME * (this.lost ? 3 : 1) && this.hunt; n++) {
          const dy = YAW_TRIES[H.at % Y], p = Math.max(-1.2, H.pitch + RISE_TRIES[Math.floor(H.at / Y)]), sh = this.shareFor(H.yaw + dy, p, tg, k);
          const ok = !over(sh, 0.75) && sh.boom >= 0.75;
          // hysteresis: swung one way already, the other side costs more (no flip from side to side)
          const flip = Math.abs(this.heldY) > 0.05 && (this.heldY + dy) * this.heldY < 0 ? 0.6 : 0;
          const cost = (ok ? 0 : 10 + score(sh) * 10) + Math.abs(dy) * 0.5 + Math.abs(p - H.pitch) * 1.5 - 0.6 * H.open(H.yaw + dy) + flip;
          if (!H.best || cost < H.best.cost) H.best = { dy, dp: p - H.pitch, cost, share: score(sh) };
          H.at++;
          if (H.at < Y * RISE_TRIES.length && !(H.at % Y === 0 && H.best.cost < 10)) continue;
          this.hunt = null;
          if (H.best.share < H.share - 0.05) {
            this.from = { y: H.yaw, p: H.pitch, share: H.share };
            this.goY = H.yaw + H.best.dy; this.goP = H.pitch + H.best.dp; this.going = true;
          } else this.lockT = this.lost ? 0.3 : 1;
        }
      }
    }
    if (this.viewT <= 0 && !this.going && !this.hunt && settled && !this.mouse) {
      this.viewT = 0.2;
      // the frame as it stands (last frame's lens and look); the tries below are predictions, and the next
      // look measures where they landed
      const idle = lookIdle > LOOK_GRACE;
      const nowS = this.frameShares(this.camera.position, this.lookDir, k.fov, k.aspect, 8, 16);
      const now = this.viewNear = nowS.near;
      const nowS0 = { ...nowS, boom: this.camera.position.distanceTo(this.pivot) / Math.max(0.1, k.boom * (1 + Math.max(0, -this.pitch) * 0.25)) };
      const over = overOf(idle, limit), score = scoreOf(idle);
      const from = this.from;
      this.from = null;
      if (from && score(nowS0) > from.share + 0.02) {
        // the prediction was wrong: the frame it found is nearer than the one it left; go back, wait a while
        this.goY = from.y; this.goP = from.p; this.going = true; this.lockT = this.lost ? 0.3 : 2;
      } else if (over(nowS0, 1) && this.lockT <= 0) {
        // the open bearings round the hero: sky and sea count, a wall within 25 m does not
        this.hunt = { yaw: this.yaw, pitch: this.pitch, at: 0, idle, limit, share: score(nowS0), open: this.openRing(), best: null };
      } else if (!this.going && lookIdle > LOOK_GRACE && (Math.abs(this.heldY) > 0.02 || Math.abs(this.heldP) > 0.02)) {
        // the wall is behind us: go back to the frame the player had, if that one is clear now
        // (with the boom long there too, by more than a swing asks: a wall that crushed the boom onto the hero's
        // back is not behind us, and going back to it swung the view off and back again every 0.7 s)
        const back = this.shareFor(this.yaw - this.heldY, this.pitch - this.heldP, tg, k);
        if (!over(back, 0.5) && back.boom >= 0.9) {
          this.goY = this.yaw - this.heldY; this.goP = this.pitch - this.heldP; this.going = true;
        }
      }
    }
    if (this.going) {
      const dy = angDiff(this.yaw, this.goY), dp = this.goP - this.pitch;
      // (with the hero lost to sight there is no picture to be gentle with: round in a quarter of a second)
      const fast = this.lost ? 5 : 1;
      const sy = Math.sign(dy) * Math.min(Math.abs(dy), 1.6 * fast * dt * (0.35 + Math.min(1, Math.abs(dy) * 2))), sp = Math.sign(dp) * Math.min(Math.abs(dp), 1.0 * fast * dt);
      this.yaw += sy; this.pitch += sp; this.heldY = angDiff(0, this.heldY + sy); this.heldP += sp;
      // arrived: exactly where it was headed, whatever the frame's length
      if (Math.abs(dy - sy) < 0.01 && Math.abs(dp - sp) < 0.01) { this.yaw += dy - sy; this.pitch += dp - sp; this.heldY = angDiff(0, this.heldY + dy - sy); this.heldP += dp - sp; this.going = false; }
    }
  }

  /** The boom's swing up over a hillside or wall close behind, for this yaw and pitch (0, 0.4 or 0.8 rad). */
  private tiltAt(yaw: number, pitch: number, reach0: number): number {
    const reach = (tilt: number): number => {
      const p = pitch - tilt, c = Math.cos(p);
      const h = this.world.raycast(this.pivot.x, this.pivot.y, this.pivot.z, -Math.sin(yaw) * c, -Math.sin(p), -Math.cos(yaw) * c, reach0 + 0.5);
      return h ? h.dist : reach0 + 0.5;
    };
    const r0 = reach(0);
    if (r0 >= reach0 * 0.62) return 0;
    const r1 = reach(0.4), r2 = reach(0.8);
    return r1 > r0 * 1.25 || r2 > r0 * 1.25 ? (r1 >= reach0 * 0.62 || r1 >= r2 ? 0.4 : 0.8) : 0;
  }

  /** Bearing (yaw) -> how open the view that way is (0..1): twelve rays round the pivot, out 25 m. */
  private openRing(): (yaw: number) => number {
    const P = this.pivot, n = 12, far = 25, d: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      d.push((this.world.raycast(P.x, P.y, P.z, Math.sin(a), 0.05, Math.cos(a), far)?.dist ?? far) / far);
    }
    return (yaw: number) => {
      let s = 0, w = 0;
      for (let i = 0; i < n; i++) { const g = Math.max(0, 1 - Math.abs(angDiff(yaw, (i / n) * Math.PI * 2)) / 0.9); s += d[i] * g; w += g; }
      return w ? s / w : 0;
    };
  }

  /**
   * Where the third-person lens would stand and look for this yaw and pitch (the boom, its sweep, the ground
   * lift and the travel tilt, without the easing), and the share of that frame within VIEW_NEAR.depth.
   */
  shareFor(yaw: number, pitch: number, tg: CamTarget, k: PoseK, cols = 8, rows = 16): { near: number; wall: number; boom: number; pos: THREE.Vector3; look: THREE.Vector3 } {
    const lp = Math.max(-1.25, pitch - this.tiltAt(yaw, pitch, k.boom / Math.max(0.01, k.fight)));
    const c = Math.cos(lp), P = this.pivot;
    const dir = new THREE.Vector3(-Math.sin(yaw) * c, -Math.sin(lp), -Math.cos(yaw) * c);
    const want = k.boom * (1 + Math.max(0, -pitch) * 0.25);
    // (in the rig's own order, updateBoom: out to the shoulder, then back along the boom)
    const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const root = P.clone().addScaledVector(right, this.sweep(P, right, k.shoulder, LENS_R + 0.01));
    const pos = root.clone().addScaledVector(dir, this.boomReach(want, dir, root));
    const gy = this.world.terrain.groundAt(pos.x, pos.z, pos.y + 1.5);
    if (pos.y < gy + 0.85) pos.y = gy + 0.85;
    this.settle(pos, root);
    const depth = (tg.pos.x - pos.x) * Math.sin(yaw) + (tg.pos.z - pos.z) * Math.cos(yaw);
    const a = travelTilt(pos.y - tg.pos.y, depth, k.feet, k.fov), ca = Math.cos(a);
    const look = new THREE.Vector3(Math.sin(yaw) * ca, Math.sin(a), Math.cos(yaw) * ca);
    // the boom's share of its length: a swing into a wall that crushes the lens onto the hero's back is no fix
    return { ...this.frameShares(pos, look, k.fov, k.aspect, cols, rows), boom: pos.distanceTo(P) / want, pos, look };
  }

  /**
   * The share of a frame (lens at `pos` looking along `look`, vertical fov in degrees) that lies within
   * `depth` m of the lens: a cols x rows grid of rays against the solids (the audit's metric, VIEW_NEAR).
   */
  nearShare(pos: THREE.Vector3, look: THREE.Vector3, fov: number, aspect: number, cols = 16, rows = 32, depth: number = VIEW_NEAR.depth): number {
    return this.frameShares(pos, look, fov, aspect, cols, rows, depth, 0).near;
  }

  /** The VIEW_NEAR share and the VIEW_WALL share (wall faces only) of one frame, from one grid of rays. */
  frameShares(pos: THREE.Vector3, look: THREE.Vector3, fov: number, aspect: number, cols = 16, rows = 32, depth: number = VIEW_NEAR.depth, wallDepth: number = VIEW_WALL.depth): { near: number; wall: number } {
    const fwd = look.clone().normalize();
    const right = new THREE.Vector3().crossVectors(fwd, UP);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);
    const tv = Math.tan((fov * Math.PI) / 360), th = tv * aspect, r = new THREE.Vector3();
    let near = 0, wall = 0;
    if (!cols) return { near, wall };
    const far = Math.max(depth, wallDepth);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = ((i + 0.5) / cols) * 2 - 1, y = ((j + 0.5) / rows) * 2 - 1;
      r.copy(fwd).addScaledVector(right, x * th).addScaledVector(up, y * tv);
      const cosA = 1 / r.length();
      r.multiplyScalar(cosA);
      const h = this.world.raycast(pos.x, pos.y, pos.z, r.x, r.y, r.z, far / cosA);
      if (!h) continue;
      if (h.dist * cosA <= depth) near++;
      if (h.dist * cosA <= wallDepth && Math.abs(h.ny) < 0.6) wall++;
    }
    return { near: near / (cols * rows), wall: wall / (cols * rows) };
  }

  /** Pull the lens in along its line from the boom's root to where a ball first touches something solid. */
  private settle(lens: THREE.Vector3, root: THREE.Vector3): void {
    const d = this.tmp.copy(lens).sub(root), L = d.length();
    if (L < 1e-3 || !this.solids?.sphereCast) return;
    d.divideScalar(L);
    lens.copy(root).addScaledVector(d, this.sweep(root, d, L, LENS_R));
  }

  /** Nothing solid and no occluder between two points (ends excluded by `pad` m). */
  sightline(a: THREE.Vector3, b: THREE.Vector3, pad = 0.3): boolean {
    const d = this.tmp.copy(b).sub(a), L = d.length();
    if (L < pad * 2) return true;
    d.divideScalar(L);
    if (this.world.raycast(a.x, a.y, a.z, d.x, d.y, d.z, L - pad)) return false;
    this.ray.set(a, d); this.ray.near = 0.05; this.ray.far = L - pad;
    for (const m of this.occluders) {
      if (this.ray.intersectObject(m, false).length) return false;
    }
    return true;
  }

  /**
   * A talk shot of a speaker the hero faces: over the hero's shoulder at the speaker, from the first of
   * SPEAKER_SHOTS whose lens sees the speaker's face and chest (playtest 1, #8: Pip spoke from behind a
   * tent). If none does, the closest in, which nothing stands in front of.
   */
  speakerShot(npc: THREE.Vector3, hero: THREE.Vector3, portrait: boolean): { pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: THREE.Vector3 } {
    const dx = hero.x - npc.x, dz = hero.z - npc.z, d = Math.hypot(dx, dz) || 1;
    const look = new THREE.Vector3(npc.x + (dx / d) * 0.3, npc.y + (portrait ? 0.75 : 1.25), npc.z + (dz / d) * 0.3);
    const face = new THREE.Vector3(npc.x, npc.y + 1.5, npc.z), chest = new THREE.Vector3(npc.x, npc.y + 1.0, npc.z);
    const base = portrait ? 4.7 : 3.3, fov = portrait ? 52 : 36;
    let seen: THREE.Vector3 | null = null, pos: THREE.Vector3 | null = null;
    for (const [da, k] of SPEAKER_SHOTS) {
      const a = Math.atan2(dx, dz) + da, r = base * k;
      const p = new THREE.Vector3(npc.x + Math.sin(a) * r, npc.y + 1.55, npc.z + Math.cos(a) * r);
      const g = this.world.terrain.groundAt(p.x, p.z, p.y + 1);
      if (g > p.y - 0.5) p.y = g + 0.9;
      pos = p;
      if (!this.sightline(p, face, 0.4) || !this.sightline(p, chest, 0.4)) continue;
      if (this.frameClear(p, look, fov)) return { pos: p, look, fov, focus: chest };
      seen ??= p;
    }
    // nothing clean: one that sees the speaker (the cut, keyed on the speaker, fades what stands near the lens)
    return { pos: seen ?? pos!, look, fov, focus: chest };
  }

  /**
   * No occluder within NEAR_CLEAR m of a lens at `pos` looking at `look`, over the frame's sides and lower
   * half, where the dialogue panel does not cover it (playtest 1: a tent's edge sliced Pip's foreground).
   */
  frameClear(pos: THREE.Vector3, look: THREE.Vector3, fov: number, aspect = this.camera.aspect): boolean {
    if (!this.occluders.length) return true;
    const fwd = new THREE.Vector3().subVectors(look, pos).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize(), up = new THREE.Vector3().crossVectors(right, fwd);
    const tv = Math.tan((fov * Math.PI) / 360), th = tv * (aspect || 1);
    const d = new THREE.Vector3();
    for (const v of [0.6, 0, -0.5, -0.95]) for (const u of [-0.95, -0.5, 0, 0.5, 0.95]) {
      d.copy(fwd).addScaledVector(right, u * th).addScaledVector(up, v * tv).normalize();
      this.ray.set(pos, d); this.ray.near = 0; this.ray.far = NEAR_CLEAR;
      for (const m of this.occluders) {
        if (this.ray.intersectObject(m, false).length) return false;
      }
    }
    return true;
  }

  /** Convert stick input to a world-space direction on the ground. */
  moveDir(x: number, y: number, out: { x: number; z: number }): void {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    out.x = s * y - c * x; out.z = c * y + s * x;
  }
}
