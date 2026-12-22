// What a blow does to the body it lands on, drawn only: a snap back along the blow while the freeze holds, a slide out
// and the way home once it lets go, a tip of the whole body away from the blow, a squash. The simulated body stays
// where the fight put it (reach, fairness and the bosses are untouched), so every shove comes home before the next
// blow of a string and never leaves a deck, passes a cliff's edge or enters a wall (`room`).
//
// How far: the move's knock says how hard, the body's weight how much of it shows. A gull is flung, a crab hops, a
// bruiser rocks on its feet, a boss stands and shudders where it was struck (`Shudder`).

import * as THREE from 'three';

const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t: number) => t * t * (3 - 2 * t);
const UP = new THREE.Vector3(0, 1, 0);

/** how a body takes a blow: metres and radians of a blow of strength 1 (a heavy), and seconds to come home */
export interface Weight { slide: number; tip: number; hop: number; squash: number; home: number }

/** what is known of a struck body */
export interface Struck { archetype: string; look: string; radius: number; scale: number; boss: boolean; elite: boolean }

/** kilos do not matter, only the look of them: 1 is a grown pirate */
export function massOf(e: Struck): number {
  if (e.boss) return 14;
  const size = Math.max(0.2, e.radius * e.scale);
  const base = e.archetype === 'flyer' ? 0.22 : e.archetype === 'blob' ? 0.6 : e.archetype === 'jelly' ? 0.5 : e.archetype === 'fish' ? 0.35 + size * 1.1
    : e.archetype === 'humanoid' ? (e.look === 'ghost' ? 0.7 : size < 0.6 ? 1 : 1 + (size - 0.6) * 5) : e.archetype === 'plant' ? 3 : 0.25 + size * size * 1.7;
  return base * (e.elite ? 1.35 : 1);
}

export function weightOf(e: Struck): Weight {
  if (e.boss) return { slide: 0.07, tip: 0.02, hop: 0, squash: 0.02, home: 0.2 };
  const m = massOf(e), k = Math.pow(m, -0.55), rooted = e.archetype === 'plant';
  return {
    slide: rooted ? 0.12 : Math.min(1.1, 0.62 * k), tip: rooted ? 0.42 : Math.min(0.62, 0.34 * Math.pow(m, -0.4)),
    hop: rooted || e.archetype === 'flyer' || e.archetype === 'jelly' || e.archetype === 'fish' ? 0 : Math.min(0.3, 0.13 * Math.pow(m, -1.1)), squash: e.archetype === 'blob' ? 0.3 : 0.12, home: Math.min(0.34, 0.22 + 0.05 * m),
  };
}

/** the hero gives way like a light pirate: seen, and home before the next step */
export const HERO_WEIGHT: Weight = { slide: 0.42, tip: 0.3, hop: 0.06, squash: 0.1, home: 0.24 };

/** How hard a blow looks, 1 = a sword's heavy: from the move's knock (data/moves.ts), a shot's own, and what became of it. */
export function strengthOf(b: { knock: number; melee: boolean; crit: boolean; blocked: boolean; share: number }): number {
  const s = b.melee ? 0.2 + b.knock * 0.1 : 0.22 + Math.min(0.5, b.share);
  return Math.min(1.7, s * (b.blocked ? 0.35 : b.crit ? 1.2 : 1));
}

/** the share of the slide shown while the freeze holds, seconds from there to its end, and the breath it hangs there */
const SNAP = 0.45, OUT = 0.07, HANG = 0.05;

/** the shove `t` seconds after the freeze let go: 0..1 of its reach */
export function shoveAt(t: number, home: number): number {
  if (t <= 0) return SNAP;
  if (t < OUT) { const u = t / OUT; return SNAP + (1 - SNAP) * (1 - (1 - u) * (1 - u)); }
  return 1 - ease(sat((t - OUT - HANG) / home));
}

/** how far, up to `len`, a body may go along (dx, dz) */
export type Room = (x: number, y: number, z: number, dx: number, dz: number, len: number, r: number, floor: boolean) => number;

export interface RoomWorld { groundAt(x: number, z: number, y: number): number; blocked(x: number, y: number, z: number, r: number): boolean }

/** Room by steps of a quarter metre: a wall stops it, and so does a floor that drops away or rises more than a step. */
export function roomIn(w: RoomWorld): Room {
  return (x, y, z, dx, dz, len, r, floor) => {
    let at = y, d = 0;
    const br = Math.max(0.2, Math.min(0.6, r * 0.7));
    while (d < len) {
      const n = Math.min(len, d + 0.25), px = x + dx * n, pz = z + dz * n;
      if (floor) { const g = w.groundAt(px, pz, at + 0.5); if (!(Math.abs(g - at) < 0.34)) break; at = g; }
      if (w.blocked(px, at + br + 0.35, pz, br)) break;
      d = n;
    }
    return d;
  };
}

/** One body's answer to the blows it takes. `off` and `turn` go on the drawn root; nothing here knows the scene. */
export class Recoil {
  /** metres to add to the drawn place, a turn to put before the body's own, and its width and height */
  readonly off = new THREE.Vector3(); readonly turn = new THREE.Quaternion();
  wide = 1; tall = 1;
  /** the last blow's way (level, unit) and strength */
  readonly dir = new THREE.Vector3(0, 0, 1); strength = 0;
  /** seconds since the freeze let go; the freeze itself is 0 */
  t = 9;
  private reach = 0; private tip = 0; private hop = 0; private squash = 0; private home = 0.25;
  private readonly from = new THREE.Vector3(); private readonly axis = new THREE.Vector3(1, 0, 0); private real = 0; private fresh = false;

  get live(): boolean { return this.t < OUT + HANG + this.home; }

  /** Struck along (dx, dz) by a blow of `strength`, with `room` metres free that way. */
  hit(dx: number, dz: number, strength: number, w: Weight, room = Infinity): void {
    const l = Math.hypot(dx, dz);
    if (l > 1e-4) this.dir.set(dx / l, 0, dz / l);
    // struck again on the way home: it goes on from where it is, and never piles up past one blow's reach and a half
    this.from.copy(this.off).setY(0); const had = this.from.length(), most = w.slide * strength * 0.5; if (had > most) this.from.multiplyScalar(most / had);
    this.strength = strength; this.t = 0; this.real = 0; this.fresh = true;
    this.reach = Math.min(w.slide * strength, room); this.tip = w.tip * Math.min(1.25, strength); this.hop = w.hop * strength; this.squash = w.squash * Math.min(1.2, 0.45 + strength * 0.6); this.home = w.home;
    this.axis.crossVectors(UP, this.dir).normalize();
    this.pose();
  }

  /** `dt` 0 while the freeze holds; `raw` real seconds */
  update(dt: number, raw: number): void {
    if (this.fresh) { this.fresh = false; return; } // (the frame it landed on shows the snap itself, whatever is left of the freeze)
    this.real += raw;
    if (this.t < 9) this.t += dt;
    this.pose();
  }

  private pose(): void {
    if (!this.live) { this.off.set(0, 0, 0); this.turn.identity(); this.wide = this.tall = 1; return; }
    const t = this.t, k = shoveAt(t, this.home), end = OUT + HANG + this.home, away = 1 - sat(t / 0.12);
    // it shivers where it was struck while the world holds
    const shiver = t === 0 && this.strength > 0.9 && this.real > 0.04 ? 0.03 * Math.exp(-this.real * 9) * (Math.floor(this.real * 45) % 2 ? 1 : -1) : 0;
    this.off.copy(this.dir).multiplyScalar(this.reach * k + shiver).addScaledVector(this.from, away);
    this.off.y = this.hop * 4 * (() => { const u = sat(t / 0.26); return u * (1 - u); })();
    // the body goes over with the blow, comes back a little past upright and settles
    const u = sat(t / end), lean = t < OUT ? 0.6 + 0.4 * (t / OUT) : Math.cos(Math.min(1, (t - OUT) / (end - OUT)) * Math.PI * 1.5) * (1 - u);
    this.turn.setFromAxisAngle(this.axis, this.tip * lean);
    const q = t === 0 ? 1 : Math.cos(Math.min(1, t / 0.2) * Math.PI * 1.5) * (1 - sat(t / 0.2));
    this.wide = 1 + this.squash * 0.45 * q; this.tall = 1 - this.squash * q;
  }
}

/** A boss's struck part shakes on its joint. The bone is put back before the model poses it again. */
export class Shudder {
  private bone: THREE.Object3D | null = null; private readonly was = new THREE.Quaternion(); private readonly q = new THREE.Quaternion(); private readonly axis = new THREE.Vector3();
  private t = 9; private amp = 0; private set = false;

  /** the joint nearest `at` (world) among `bones` takes the blow */
  hit(bones: Iterable<THREE.Object3D>, at: { x: number; y: number; z: number }, dir: { x: number; z: number }, strength: number, amp = 0.16): void {
    this.undo();
    let best: THREE.Object3D | null = null, bd = Infinity;
    for (const b of bones) {
      if (b.name === 'root' || !b.parent) continue;
      const m = b.matrixWorld.elements, d = (m[12] - at.x) ** 2 + (m[13] - at.y) ** 2 + (m[14] - at.z) ** 2;
      if (d < bd) { bd = d; best = b; }
    }
    this.bone = best; this.t = 0; this.amp = amp * Math.min(1.3, strength);
    if (!best) return;
    // across the blow, in the joint's own frame
    best.parent!.getWorldQuaternion(this.q).invert();
    this.axis.set(dir.z, 0, -dir.x).applyQuaternion(this.q).normalize();
  }
  /** before the model writes its pose */
  undo(): void { if (this.bone && this.set) { this.bone.quaternion.copy(this.was); this.set = false; } }
  /** after it */
  apply(dt: number): void {
    const b = this.bone; if (!b) return;
    this.t += dt;
    if (this.t > 0.42) { this.bone = null; return; }
    this.was.copy(b.quaternion); this.set = true;
    b.quaternion.premultiply(this.q.setFromAxisAngle(this.axis, this.amp * Math.cos(this.t * 72) * Math.exp(-this.t * 8)));
  }
}
