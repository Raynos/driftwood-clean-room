// Camera rig: third-person orbit with collision, a smooth slide into first person for ranged
// weapons, shake, recoil and scripted shots.
// Yaw convention everywhere: forward = (sin yaw, 0, cos yaw). Pitch > 0 looks up.

import * as THREE from 'three';
import type { World } from '../sim/api';
import type { SolidQuery } from '../world/world';
import { setScreenDoor } from '../render/screenDoor';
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
/** the yaw swings a near wall tries, nearest first (rad); then the same, risen */
const YAW_TRIES = [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.8, -1.8, 2.3, -2.3, 3.1];
const RISE_TRIES = [0, -0.3, -0.6];
/** the boom's lens keeps this clear of anything solid (m) */
export const BOOM_R = 0.4;
/** a talk shot wants no occluder this near the lens anywhere in its frame but the top (m) */
export const NEAR_CLEAR = 1.6;
const UP = new THREE.Vector3(0, 1, 0);
/** the composed tilt eases at most this fast (rad/s, §9.5b) */
const TILT_RATE = 2.5;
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
 * In the air the boom passes a thin round solid (a palm trunk, a post: physics THIN_R) as if it were not
 * there, and a boom swept into any other solid primitive (a boulder) comes in at most this fast (m/s), so
 * long as the lens itself stays out of it (LENS_R). A zip through the palms at the Lookout Zipline's foot
 * yanked it in 6-8 m in a frame and let it out over a second (docs/look/camera/). The ground and a site's
 * walls (meshes) still pull it in at once: their inside never shows.
 */
const AIR_IN = 6;
/** the lens's own clearance for that test (m) */
const LENS_R = 0.25;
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
}

export class CameraRig {
  yaw = 2.4;
  pitch = -0.2;
  /** 0 third person .. 1 first person */
  fp = 0;
  wantFp = false;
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
  private recoilP = 0; private recoilY = 0;
  private curDist = 5;
  private t = 0;
  private pivot = new THREE.Vector3(); private first = true;
  /** scripted shot: when set, blends in over `blend` seconds */
  shot: { pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus?: THREE.Vector3 } | null = null;
  private shotK = 0;
  private tmp = new THREE.Vector3(); private dir = new THREE.Vector3(); private eyeP = new THREE.Vector3(); private tpP = new THREE.Vector3();
  readonly forward = new THREE.Vector3();
  /** world-space point the first-person crosshair looks from */
  readonly eyePos = new THREE.Vector3();
  autoFollow = true;
  /**
   * Seconds a mouse-look heading is held (desktop, once the player has steered with the mouse; 0 elsewhere):
   * no swing behind the run, round to a foe or off a wall until the mouse has rested this long, and then the
   * run only pulls the lens round when it heads away from it, never on a strafe or a back-step (playtest 2,
   * #3: the lens swung behind a sideways walk and the stairs went out of frame).
   */
  holdLook = 0;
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

  constructor(readonly camera: THREE.PerspectiveCamera, private world: World) {}

  look(dx: number, dy: number): void {
    this.yaw -= dx;
    this.pitch = Math.max(-1.35, Math.min(1.25, this.pitch - dy));
  }
  shake(k: number): void { this.trauma = Math.min(1, this.trauma + k); }
  kick(fov: number): void { this.fovKick += fov; }
  recoil(pitch: number, yaw = 0): void { this.recoilP += pitch; this.recoilY += yaw; }
  /**
   * A framing beat for `secs`: the frame swings round behind the hero to hold `at` (a boss's feet, `h` tall)
   * whatever the thumb does, pulls the boom out a quarter and widens a touch, then hands back.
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
    this.heldY = this.heldP = 0; this.going = false; this.from = null;
  }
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
    // a held mouse-look reads as the hand still on the look until it has rested holdLook seconds
    const held = this.holdLook > 0;
    if (held) lookIdle = lookIdle < this.holdLook ? 0 : lookIdle - this.holdLook + LOOK_GRACE + 0.1;
    const air = !!tg.air;
    this.t += dt;
    const aspect = cam.aspect, portrait = smooth((1.25 - aspect) / 0.7);
    const wide = FRAMING[this.touch ? 'landscape' : 'desktop'], tall = FRAMING.portrait;
    const boom0 = wide.boom + (tall.boom - wide.boom) * portrait, feet0 = wide.feet + (tall.feet - wide.feet) * portrait;
    const shoulder = wide.shoulder + (tall.shoulder - wide.shoulder) * portrait;
    const { beat, push } = this.beats();
    this.beatT = Math.max(0, this.beatT - dt); this.pushT = Math.max(0, this.pushT - dt);
    // a fight: the foe within reach of the frame (in a beat, the boss showing itself)
    const near = this.fight.foe && this.fight.foe.distanceTo(tg.pos) < 18 ? this.fight.foe : null;
    const foe = beat > 0.01 ? this.beatAt : near && this.engaged(near, tg) ? near : null;
    this.framed = foe;
    // let go faster when the hero turns from a foe still there (no slow drift after the walk away)
    this.fightK = damp(this.fightK, foe ? 1 : 0, foe ? 3 : near ? 3 : 1.2, dt);
    // recoil settles back
    const rp = this.recoilP * Math.min(1, dt * 14), ry = this.recoilY * Math.min(1, dt * 14);
    this.pitch = Math.min(1.25, this.pitch + rp); this.yaw += ry; this.recoilP -= rp; this.recoilY -= ry;
    this.fp = Math.max(0, Math.min(1, this.fp + (this.wantFp ? dt : -dt) / 0.26));
    const f = smooth(this.fp);

    // gentle auto-follow behind the direction of travel when the thumb is off the look pad
    if (this.autoFollow && !this.wantFp && lookIdle > LOOK_GRACE && tg.speed > 2.5 && !this.going && Math.abs(this.heldY) < 0.05) {
      const d = angDiff(this.yaw, tg.moveYaw);
      if (Math.abs(d) < (held ? 0.9 : 2.4)) this.yaw += d * Math.min(1, dt * 0.9 * Math.min(1, (lookIdle - LOOK_GRACE) * 1.2));
      this.pitch = damp(this.pitch, -0.16, 0.5 * Math.min(1, lookIdle - LOOK_GRACE), dt);
    }
    // a fight: swing round behind the hero toward the foe (and its warning) when they slide off the side;
    // never in the air, never inside the grace after a look, and never round onto a shorter boom
    if (foe && !this.wantFp && (beat > 0.01 || (lookIdle > LOOK_GRACE && !air))) {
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

    // a near wall filling the frame: swing away toward the open side, and rise if that is not enough;
    // once the way back is clear, ease back (combat strip p1, Mossback's cliffs)
    if (this.clearView && f < 0.5 && !this.shot && !this.keepUnder && !this.keepAbove) {
      const fightBoom0 = 1 + this.fightK * (foe ? Math.min(0.35, Math.max(0, foe.distanceTo(tg.pos) - 3) / 30) : 0);
      this.steerClear(dt, lookIdle, air, tg, { boom: boom0 * this.zoom * this.boomK * fightBoom0, fight: fightBoom0, feet: feet0, shoulder, fov: 54 + portrait * 22, aspect });
    }

    // a hillside or wall close behind: rather than jam the lens into the hero's hair, swing the boom up and look down over them
    {
      const wantTilt = f < 0.5 ? this.tiltAt(this.yaw, this.pitch, boom0 * this.zoom * this.boomK) : 0;
      this.tiltGoal = wantTilt;
      this.tilt = damp(this.tilt, wantTilt, wantTilt > this.tilt ? 5 : 2, dt);
    }
    const lookPitch = Math.max(-1.25, this.pitch - this.tilt * (1 - f));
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
    const d = Math.max(0.6, Math.min(want, this.boomReach(want, this.dir, air)));
    this.distGoal = d;
    if (d < this.curDist) {
      // in the air, past a trunk or a post, the boom comes in at a capped rate while the lens is clear
      const step = Math.max(d, this.curDist - AIR_IN * dt);
      this.curDist = air && this.reachPrim && !this.lensIn(step) ? step : damp(this.curDist, d, 30, dt);
    } else this.curDist = damp(this.curDist, d, 4, dt); // and eases back out over about 0.8 s
    this.dist = this.curDist;
    const side = shoulder;
    this.tpP.copy(this.pivot).addScaledVector(this.dir, this.curDist);
    this.tpP.x += -Math.cos(this.yaw) * side; this.tpP.z += Math.sin(this.yaw) * side;

    // keep the lens clear of the ground so slopes never slice through the frame
    {
      const gy = this.world.terrain.groundAt(this.tpP.x, this.tpP.z, this.tpP.y + 1.5);
      const lift = gy + 0.85 - this.tpP.y;
      this.groundLift = lift > this.groundLift ? damp(this.groundLift, lift, 18, dt) : damp(this.groundLift, Math.max(0, lift), 5, dt);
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

    // the shoulder and the lifts moved the lens off the swept line: sweep pivot to lens once more, so a cliff
    // face or a trunk beside or above that line holds it off too
    if (f < 0.5) this.settleLens(air);

    // first-person eye
    this.eyeP.set(tg.pos.x + Math.sin(this.yaw) * 0.12, tg.pos.y + tg.eye, tg.pos.z + Math.cos(this.yaw) * 0.12);
    this.eyePos.copy(this.eyeP);

    cam.position.copy(this.tpP).lerp(this.eyeP, f);
    const fovTP = 54 + portrait * 22, fovFP = 68 + portrait * 16;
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
      this.aim += Math.max(-TILT_RATE * dt, Math.min(TILT_RATE * dt, want - this.aim));
      const a = this.aim + (lookPitch - this.aim) * f, ca = Math.cos(a);
      this.lookDir.set(yx * ca, Math.sin(a), yz * ca);
    }
    // the screen-door cut keys on the hero's chest (none in first person); in a talk shot, on the speaker's
    const fc = this.shot?.focus;
    if (fc && this.shotK > 0.2) setScreenDoor(fc.x, fc.y, fc.z, 1);
    else setScreenDoor(tg.pos.x, tg.pos.y + 1.2 + tg.lift, tg.pos.z, 1 - f);
    this.tmp.copy(cam.position).add(this.lookDir);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.tmp);

    let fov = fovTP + (fovFP - fovTP) * f + this.fovKick - 5 * push * (1 - f);
    this.fovKick = damp(this.fovKick, 0, 7, dt);

    // scripted shot
    this.shotK = Math.max(0, Math.min(1, this.shotK + (this.shot ? dt / 0.8 : -dt / 0.6)));
    if (this.shot && this.shotK > 0) {
      const k = smooth(this.shotK);
      cam.position.lerp(this.shot.pos, k);
      const q0 = cam.quaternion.clone();
      cam.lookAt(this.shot.look);
      cam.quaternion.slerpQuaternions(q0, cam.quaternion.clone(), k);
      fov += (this.shot.fov - fov) * k;
    }

    // trauma shake
    if (this.trauma > 0) {
      const s = this.trauma * this.trauma, t = this.t * 38;
      cam.position.x += (Math.sin(t * 1.3) + Math.sin(t * 2.9)) * 0.06 * s;
      cam.position.y += (Math.sin(t * 1.7 + 1) + Math.sin(t * 3.3)) * 0.06 * s;
      cam.rotateZ(Math.sin(t * 2.1) * 0.03 * s);
      cam.rotateX(Math.sin(t * 1.9 + 2) * 0.02 * s);
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  /**
   * How far the boom reaches back along `dir` before the lens would touch something solid. With physics up
   * it sweeps a BOOM_R ball, so a tree trunk or a cliff face beside the line (not only on it) holds the lens
   * off and nothing fills the near plane (combat strip p1, Mossback); headless, a ray kept 0.45 m short.
   */
  /** the last boom sweep hit a solid primitive (RayHit.prim) */
  private reachPrim = false;
  private boomReach(want: number, D: THREE.Vector3 = this.dir, thin = false): number {
    const P = this.pivot;
    const solids = (this.world as { solids?: SolidQuery | null }).solids;
    if (solids?.sphereCast) {
      const h = solids.sphereCast(P.x, P.y, P.z, D.x, D.y, D.z, BOOM_R, want + 0.5, false, thin);
      this.reachPrim = !!h?.prim;
      return h ? h.dist - 0.05 : want;
    }
    const hit = this.world.raycast(P.x, P.y, P.z, D.x, D.y, D.z, want + 0.5);
    return hit ? hit.dist - 0.45 : want;
  }

  /** How far the boom reaches back at this yaw (the current pitch and tilt). */
  private reachAt(yaw: number): number {
    const p = Math.max(-1.25, this.pitch - this.tilt), c = Math.cos(p), D = this.tmp2.set(-Math.sin(yaw) * c, -Math.sin(p), -Math.cos(yaw) * c);
    return this.boomReach(30, D);
  }
  private tmp2 = new THREE.Vector3();

  /** Whether a lens `L` m back along `D` from the pivot would sit inside something solid. */
  private lensIn(L: number, D: THREE.Vector3 = this.dir): boolean {
    const solids = (this.world as { solids?: SolidQuery | null }).solids, P = this.pivot;
    return !!solids?.overlapSphere?.(P.x + D.x * L, P.y + D.y * L, P.z + D.z * L, LENS_R);
  }

  private steerClear(dt: number, lookIdle: number, air: boolean, tg: CamTarget, k: PoseK): void {
    // in the air only what is truly in the way moves the lens: the near share at the steering limit, no wall
    // alongside and no swing back (a glide past a cliff no longer swings the view off and back)
    if (air) {
      lookIdle = 0;
      // a swing under way at take-off stops where it is: a wall beside the run-up is no reason to turn a jump
      if (!this.wasAir) { this.going = false; this.from = null; }
    }
    this.wasAir = air;
    const limit = lookIdle > LOOK_GRACE ? VIEW_NEAR.idle : VIEW_NEAR.steer;
    this.viewT -= dt; this.lockT -= dt;
    // A hero standing still: look only once the lens has come to rest (the boom's length and tilt at what they
    // head for). A look at a lens still easing out after a swing or a teleport read a frame that depended on
    // how many frames had passed, and the swing it chose (or not) with it: at the camp fire the view came to
    // rest at -2.41 or -2.22 for one asked at -2.51, by frame rate (lane G, the budget tool).
    const settled = tg.speed > 0.5 || (Math.abs(this.curDist - this.distGoal) < 0.04 * Math.max(1, this.distGoal) && Math.abs(this.tilt - this.tiltGoal) < 0.02);
    if (this.viewT <= 0 && !this.going && settled) {
      this.viewT = 0.2;
      // the frame as it stands (last frame's lens and look); the tries below are predictions, and the next
      // look measures where they landed
      const idle = lookIdle > LOOK_GRACE;
      const nowS = this.frameShares(this.camera.position, this.lookDir, k.fov, k.aspect, 8, 16);
      const now = this.viewNear = nowS.near;
      const nowS0 = { ...nowS, boom: this.camera.position.distanceTo(this.pivot) / Math.max(0.1, k.boom * (1 + Math.max(0, -this.pitch) * 0.25)) };
      const over = (sh: { near: number; wall: number }, m: number) => sh.near > limit * m || (idle && sh.wall > VIEW_WALL.idle * m);
      // a short boom fills the frame with the hero's back: it counts as near as a wall would
      const score = (sh: { near: number; wall: number; boom: number }) => sh.near + (idle ? sh.wall : 0) + Math.max(0, 0.75 - sh.boom) * 2;
      const from = this.from;
      this.from = null;
      if (from && score(nowS0) > from.share + 0.02) {
        // the prediction was wrong: the frame it found is nearer than the one it left; go back, wait a while
        this.goY = from.y; this.goP = from.p; this.going = true; this.lockT = 2;
      } else if (over(nowS, 1) && this.lockT <= 0) {
        // the open bearings round the hero: sky and sea count, a wall within 25 m does not
        const open = this.openRing();
        let best: { dy: number; dp: number; cost: number; share: number } | null = null;
        for (const dp of RISE_TRIES) {
          const p = Math.max(-1.2, this.pitch + dp);
          for (const dy of YAW_TRIES) {
            const sh = this.shareFor(this.yaw + dy, p, tg, k);
            const ok = !over(sh, 0.75) && sh.boom >= 0.75;
            // hysteresis: swung one way already, the other side costs more (no flip from side to side)
            const flip = Math.abs(this.heldY) > 0.05 && (this.heldY + dy) * this.heldY < 0 ? 0.6 : 0;
            const cost = (ok ? 0 : 10 + score(sh) * 10) + Math.abs(dy) * 0.5 + Math.abs(p - this.pitch) * 1.5 - 0.6 * open(this.yaw + dy) + flip;
            if (!best || cost < best.cost) best = { dy, dp: p - this.pitch, cost, share: score(sh) };
          }
          if (best && best.cost < 10) break;
        }
        if (best && best.share < score(nowS0) - 0.05) {
          this.from = { y: this.yaw, p: this.pitch, share: score(nowS0) };
          this.goY = this.yaw + best.dy; this.goP = this.pitch + best.dp; this.going = true;
        } else this.lockT = 1;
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
      const sy = Math.sign(dy) * Math.min(Math.abs(dy), 1.6 * dt * (0.35 + Math.min(1, Math.abs(dy) * 2))), sp = Math.sign(dp) * Math.min(Math.abs(dp), 1.0 * dt);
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
    const d = Math.max(0.6, Math.min(want, this.boomReach(want, dir)));
    const pos = P.clone().addScaledVector(dir, d);
    pos.x += -Math.cos(yaw) * k.shoulder; pos.z += Math.sin(yaw) * k.shoulder;
    const gy = this.world.terrain.groundAt(pos.x, pos.z, pos.y + 1.5);
    if (pos.y < gy + 0.85) pos.y = gy + 0.85;
    this.settle(pos);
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

  /** Pull the lens in along its line from the pivot to where a BOOM_R ball first touches something solid. */
  private settleLens(thin = false): void { this.settle(this.tpP, thin); }
  private settle(lens: THREE.Vector3, thin = false): void {
    const solids = (this.world as { solids?: SolidQuery | null }).solids;
    if (!solids?.sphereCast) return;
    const P = this.pivot, d = this.tmp.copy(lens).sub(P), L = d.length();
    if (L < 0.7) return;
    d.divideScalar(L);
    const h = solids.sphereCast(P.x, P.y, P.z, d.x, d.y, d.z, BOOM_R, L, false, thin);
    if (h && thin && h.prim && !solids.overlapSphere?.(lens.x, lens.y, lens.z, LENS_R)) return;
    if (h && h.dist - 0.05 < L) lens.copy(P).addScaledVector(d, Math.max(0.6, h.dist - 0.05));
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
