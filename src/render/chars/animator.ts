// What a V3 character does with the game's state: picks clips, keeps gaits in step, lays the weapon arm and the
// attacks over the legs, and passes from one clip to the next without a pop. It makes a Pose and never touches the
// scene, so the node tests run it whole. feet.ts plants the feet after it.
//
// Passing between clips is by inertia: at a switch the difference between what was on show and what the new clip
// asks for is kept and let die away over a few hundredths of a second, so only one clip is ever sampled for the
// body and a cut taken in mid-swing starts from where the arm is.

import type { AttackName, MoveAnim } from '../models/humanoid';
import type { SwimMotion } from '../../game/swim';
import { Pose, blendPose, sample, type Clip, type ClipBank } from './clips';

export interface AnimIn {
  move: MoveAnim; speed: number; vy: number; pitch: number;
  /** -1..1, + turning left; and the body's yaw */
  turn: number; yaw: number;
  attack: AttackName | null; atkPhase: number; atkU: number; atkFull: boolean;
  /** the move's own name: a counter, a swap strike and a finisher have clips of their own (MOVES) */
  atkId?: string | null;
  /** what the right hand holds, and what kind of thing it is */
  hold: 'driftSword' | 'anchor' | 'trident' | 'pistol' | 'long' | null;
  /** the swimmer's own numbers (game/swim.ts): arm cycle, bank, pitch, dash, haul. Left out, they are guessed from the rest. */
  swim?: SwimMotion;
  /** going up something, hand over hand (game/traversal.ts, the climb to a zipline) */
  climb?: boolean;
  /** a clip a scene or a talk has him play over all of this; a loop goes on, a one-shot holds its last frame */
  act?: string | null;
}

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const GROUND = new Set<MoveAnim>(['idle', 'run', 'sprint', 'land', 'wade', 'hurt', 'stagger', 'aim', 'talk', 'work', 'cheer']);
const WATER = new Set<MoveAnim>(['swim', 'swimIdle', 'dive', 'diveIdle']);
const AIR = new Set<MoveAnim>(['jump', 'doubleJump', 'fall', 'glide', 'updraft']);
/** the blade goes on the back for these (both hands are busy) */
export const STOWED = new Set<MoveAnim>(['swim', 'swimIdle', 'dive', 'diveIdle', 'glide', 'sail', 'ride', 'zip', 'grapple', 'sit', 'talk', 'work']);
const GAITS = ['walk', 'jog', 'run', 'sprint'] as const;

const ATTACKS: Record<string, Partial<Record<AttackName, string>>> = {
  driftSword: { slash1: 'sword_1', slash2: 'sword_2', slash3: 'sword_3', spin: 'sword_spin', sweep: 'sword_wave', slam: 'anchor_drop', thrust: 'trident_1', uppercut: 'sword_wave' },
  anchor: { sweep: 'anchor_1', slam: 'anchor_2', uppercut: 'anchor_up', slash1: 'anchor_1', slash2: 'anchor_1', slash3: 'anchor_2', spin: 'sword_spin' },
  trident: { thrust: 'trident_1', sweep: 'trident_3', slam: 'anchor_drop', slash1: 'trident_1', slash2: 'trident_2', slash3: 'trident_3', spin: 'sword_spin' },
};
const SWIM_ATTACKS: Partial<Record<AttackName, string>> = { slash1: 'swim_cut_1', slash2: 'swim_cut_2', slash3: 'swim_thrust', thrust: 'swim_thrust', sweep: 'swim_cut_1', slam: 'swim_cut_1', spin: 'swim_cut_1', uppercut: 'swim_cut_2' };

/** moves with a clip of their own, over what their `anim` would play (data/moves.ts) */
const MOVES: Record<string, string> = {
  'driftSword.finisher': 'sword_finisher', 'driftSword.counter': 'sword_counter', 'driftSword.swap': 'sword_swap',
  'anchor.finisher': 'anchor_finisher', 'anchor.counter': 'anchor_counter', 'anchor.swap': 'anchor_swap',
  'trident.finisher': 'trident_finisher', 'trident.counter': 'trident_counter', 'trident.swap': 'trident_swap',
};

export class Animator {
  readonly out: Pose;
  /** the clip on show, and where in it */
  clip = 'idle'; t = 0;
  /** 0..1 through the stride (a left foot strikes at 0, a right one at half) */
  phase = 0;
  /** 0..1 how sure the clip is that a foot is on the ground; contact strings of what is playing */
  footL = 1; footR = 1;
  /** the feet belong on the ground now (feet.ts plants them) */
  grounded = true;
  /** how much of the attack is on show */
  atkW = 0;
  private a: Pose; private b: Pose; private shown: Pose; private off: Pose; private raw: Pose;
  private offT = 1; private offD = 0.12;
  private prevMove: MoveAnim = 'idle'; private prevSpeed = 0; private lastSpeed = 0; private yaw0 = NaN; private spun = 0;
  private atkKey = ''; private atkClip: string | null = null; private atkT = 0; private sinceAtk = 99; private lastAtk = ''; private atkFirst = true;
  private idleT = 0; private fidget: string | null = null; private fidgetN = 0;
  private hurtN = 0; private lean = 0; private pitchS = 0; private accel = 0; private dip = 0; private dipV = 0; private airVy = 0; private bank = 0; private roll = 0;
  private inT = 9; private upT = 9; private wasHaul = false;
  private carryW = 0; private gripW = 0; private one: string | null = null; private oneT = 0; private time = 0;
  private acting: string | null = null; private actT = 0;
  private readonly rArm: Float32Array; private readonly upper: Float32Array; private readonly gripMask: Float32Array;
  readonly I: Record<string, number>;

  constructor(readonly bank_: ClipBank) {
    const n = bank_.bones.length; this.I = bank_.index;
    this.out = new Pose(n); this.a = new Pose(n); this.b = new Pose(n); this.shown = new Pose(n); this.off = new Pose(n); this.raw = new Pose(n);
    const mask = (f: (name: string) => number): Float32Array => Float32Array.from(bank_.bones, (x) => f(x.name));
    this.rArm = mask((s) => (/^(arm|fore|twist|hand|thumb.|index.|fingers.)R$/.test(s) ? 1 : s === 'clavR' ? 0.7 : 0));
    this.gripMask = mask((s) => (/^(thumb.|index.|fingers.)R$/.test(s) ? 1 : 0));
    this.upper = mask((s) => (s === 'hips' || /^(leg|shin|foot|toe)/.test(s) ? 0 : s === 'spine' ? 0.55 : 1));
    this.sampleInto('idle', 0, this.out); this.shown.copy(this.out);
  }
  private c(n: string): Clip { return this.bank_.clips.get(n) ?? this.bank_.clips.get('idle')!; }
  private sampleInto(n: string, t: number, p: Pose): void { sample(this.c(n), t, p); }

  /** start the change-over: what is on show now dies away over `secs` */
  private cut(secs: number): void { this.offD = secs; this.offT = 0; }

  /** play a one-shot over whatever the state asks for, until it ends or the state moves on */
  private shot(n: string, blend = 0.08): void { this.one = n; this.oneT = 0; this.cut(blend); }

  update(dt: number, s: AnimIn): Pose {
    const { bank_ } = this, m = s.move, was = this.prevMove, changed = m !== was;
    this.time += dt; this.sinceAtk += dt;
    // ---- how fast he turns and gathers speed, smoothed
    if (dt > 0) {
      const acc = clamp((s.speed - this.lastSpeed) / dt / 60, -1, 1); this.accel += (acc - this.accel) * Math.min(1, dt * 9);
      let dy = isNaN(this.yaw0) ? 0 : s.yaw - this.yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw0 = s.yaw;
      this.spun = this.spun * Math.exp(-dt * 7) + dy;
      this.prevSpeed = Math.max(s.speed, this.prevSpeed - dt * 14);
    }
    this.lastSpeed = s.speed;
    const moving = m === 'run' || m === 'sprint' || m === 'wade';

    // ---- entering a state
    if (changed) {
      this.t = 0; this.fidget = null; this.idleT = 0;
      const fast = m === 'roll' || m === 'doubleJump' || m === 'hurt' || m === 'land';
      this.cut(fast ? 0.07 : WATER.has(m) || WATER.has(was) ? 0.22 : AIR.has(m) ? 0.10 : 0.14);
      this.one = null;
      if (moving && was === 'idle' && this.prevSpeed < 7 && s.speed > 2.2) this.shot('start', 0.06);
      else if (m === 'idle' && (was === 'run' || was === 'sprint') && this.prevSpeed > 4) this.shot('stop', 0.09);
      else if (!s.swim && WATER.has(m) && AIR.has(was) && m !== 'swimIdle') this.shot('dive_in', 0.08);
      else if (!s.swim && (m === 'swim' || m === 'swimIdle') && (was === 'dive' || was === 'diveIdle')) this.shot('surface', 0.12);
      if (moving && was !== 'run' && was !== 'sprint' && was !== 'wade') this.phase = AIR.has(was) ? 0.0 : 0.27;
      if (m === 'hurt') this.hurtN++;
      if (AIR.has(was) && GROUND.has(m)) {
        const fall = Math.max(0, -this.airVy - 3); this.dipV = -Math.min(2.6, fall * 0.16);
        if (m === 'idle' && fall > 0) this.shot('land', 0.05);
      }
      this.prevMove = m;
    }
    // ---- into the water and up out of it, told by the swimmer's own clocks
    const M = WATER.has(m) ? s.swim : undefined;
    if (M) {
      if (M.sinceIn < this.inT && (M.inBy === 'drop' || M.inBy === 'plunge')) this.shot('dive_in', 0.08);
      else if (M.sinceUp < this.upT && M.sinceDive > 0.5 && M.sinceIn > 0.7) this.shot('surface', 0.12);
      this.inT = M.sinceIn; this.upT = M.sinceUp;
      const h = M.haul >= 0; if (h !== this.wasHaul) { this.one = null; this.cut(h ? 0.08 : 0.16); this.wasHaul = h; }
      if (M.dash >= 0 && this.one) this.one = null;
    } else this.wasHaul = false;
    if (AIR.has(m)) this.airVy = Math.min(this.airVy, s.vy); else if (!changed) this.airVy = 0;
    // an about-face at a run: he plants and throws himself round
    if (Math.abs(this.spun) > 1.75 && this.prevSpeed > 4.5 && (moving || m === 'idle') && this.one !== 'turn' && this.one !== 'turn_r' && !s.attack) { this.shot(this.spun > 0 ? 'turn' : 'turn_r', 0.07); this.spun = 0; }

    // ---- the body's clip
    this.t += dt;
    const base = this.a; let loco = false; let cl = '', ct = 0;
    if (this.one) {
      this.oneT += dt; const c = this.c(this.one), cutAt = this.one === 'start' ? 0.23 : this.one === 'turn' || this.one === 'turn_r' ? 0.27 : c.dur;
      const brk = (this.one === 'stop' || this.one === 'land') && moving;
      if (this.oneT >= cutAt || brk) { const n = this.one; this.one = null; this.cut(n === 'stop' || n === 'land' ? 0.16 : 0.10); if (n === 'start') this.phase = 0.27; if (n === 'turn') this.phase = 0.79; if (n === 'turn_r') this.phase = 0.29; }
    }
    const act = s.act && bank_.clips.has(s.act) ? s.act : null;
    if (act !== this.acting) { this.cut(this.acting && act ? 0.22 : 0.3); this.acting = act; this.actT = 0; this.one = null; this.fidget = null; this.idleT = 0; } else this.actT += dt;
    const stance = this.sinceAtk < 4.5 && !!s.hold;
    // (the game lifts him over the edge; the clip's last third, standing up, plays on as he comes to rest)
    if (act) { cl = act; ct = this.actT; }
    else if (M && M.haul >= 0) { cl = 'climb_out'; ct = M.haul * 0.66; }
    else if (s.climb) { cl = 'climb'; ct = this.time * 1.8; }
    else if (this.one) { cl = this.one; ct = this.oneT; }
    else if (M && M.dash >= 0 && m === 'dive') { cl = 'swim_dash'; ct = M.dash * this.c(cl).dur; }
    else if (M && (m === 'swim' || m === 'swimIdle' || m === 'dive')) {
      cl = m === 'swimIdle' ? 'tread' : m === 'swim' ? (M.effort > 0.68 ? 'crawl_fast' : 'crawl') : M.effort > 0.72 ? 'kick' : 'breast';
      // the arms go round on the game's own stroke, so its splash and ripple fall with the hand
      this.phase = M.stroke; ct = m === 'swimIdle' ? this.time : M.stroke * this.c(cl).dur;
    }
    else switch (m) {
      case 'idle': {
        this.idleT += dt;
        if (stance) { cl = 'ready'; ct = this.time; if (this.fidget) this.fidget = null; }
        else if (this.fidget) { cl = this.fidget; ct = this.t; if (ct >= this.c(cl).dur) { this.fidget = null; this.idleT = 0; cl = 'idle'; ct = this.time; this.cut(0.2); } }
        else { cl = 'idle'; ct = this.time; if (this.idleT > 6.5) { this.fidget = this.fidgetN++ % 3 === 2 ? 'idle_stretch' : 'idle_look'; this.t = 0; this.cut(0.25); } }
        break;
      }
      case 'run': case 'sprint': case 'wade': loco = true; break;
      case 'jump': cl = 'jump'; ct = this.t + 0.02; break;
      case 'doubleJump': cl = 'djump'; ct = this.t; break;
      case 'land': cl = 'land'; ct = this.t; break;
      case 'roll': cl = 'roll'; ct = this.t; break;
      case 'hurt': cl = this.hurtN % 2 ? 'hurt_a' : 'hurt_b'; ct = this.t; break;
      case 'dead': cl = 'dead'; ct = this.t; break;
      case 'aim': cl = s.hold === 'pistol' ? 'aim_pistol' : 'aim_long'; ct = this.time; break;
      case 'swimIdle': cl = 'tread'; ct = this.time; break;
      case 'swim': cl = s.speed > 5 ? 'crawl_fast' : 'crawl'; this.phase = (this.phase + dt / this.c(cl).dur * clamp(s.speed / (s.speed > 5 ? 6 : 4.2), 0.55, 1.25)) % 1; ct = this.phase * this.c(cl).dur; break;
      case 'diveIdle': cl = 'hover'; ct = this.time; break;
      case 'dive': {
        // a dash is over 9 m/s: arms locked, one turn about his own length; fast is the dolphin kick, slow the breaststroke
        cl = s.speed > 5.6 || Math.abs(s.vy) > 5.6 ? 'kick' : 'breast';
        this.phase = (this.phase + dt / this.c(cl).dur) % 1; ct = this.phase * this.c(cl).dur; break;
      }
      case 'float': cl = 'hover'; ct = this.time; break;
      case 'stagger': case 'glide': case 'updraft': case 'fall': case 'sail': case 'ride': case 'zip': case 'grapple': case 'sit': case 'talk': case 'cheer': case 'work': cl = m; ct = this.time; break;
      default: cl = 'idle'; ct = this.time;
    }
    if (loco) this.gait(dt, s, base);
    else {
      if (cl !== this.clip) { if (this.offT >= this.offD || this.offT > 0.03) this.cut(Math.max(0.12, this.offD - this.offT)); this.clip = cl; }
      this.sampleInto(cl, ct, base);
      const c = this.c(cl); this.contacts(c, ct);
    }
    this.grounded = GROUND.has(m) || (m === 'dead' && this.t > 99);
    if (m === 'jump' || m === 'fall') this.footL = this.footR = 0;

    // ---- what the right hand carries while the legs go about their business
    const carry = s.hold && !STOWED.has(m) && !s.attack && m !== 'dead' && m !== 'hurt' && m !== 'aim' && m !== 'roll' && m !== 'cheer' && m !== 'doubleJump' && !stanceClip(cl) ? s.hold : null;
    const run = clamp((s.speed - 1.5) / 3, 0, 1), air = AIR.has(m);
    let want = 0;
    if (carry) {
      const up = s.hold === 'anchor' ? 'carry_anchor' : s.hold === 'trident' ? 'carry_trident' : 'carry_sword';
      this.sampleInto(up, this.time, this.b);
      if (run > 0 && s.hold !== 'anchor') { this.sampleInto(s.hold === 'trident' ? 'carry_trident_run' : 'carry_run', 0, this.raw); blendPose(this.b, this.raw, run); }
      // (a light blade swings with the run: some of the runner's own arm stays in it)
      want = s.hold === 'anchor' || s.hold === 'trident' ? 1 : air ? 0.35 : loco ? 0.72 : 1;
    }
    this.carryW += (want - this.carryW) * Math.min(1, dt * 12);
    if (this.carryW > 0.01 && carry) blendPose(base, this.b, this.carryW, this.rArm);
    // a fist round the grip whenever something is in it
    this.gripW += ((s.hold && !STOWED.has(m) ? 1 : 0) - this.gripW) * Math.min(1, dt * 14);
    if (this.gripW > 0.01) { this.sampleInto('ready', 0, this.b); blendPose(base, this.b, this.gripW, this.gripMask); }

    // ---- the attack over it all, its time read off the game's own phases
    if (s.attack) {
      const name = this.pickAttack(s, dt);
      const c = this.c(name), mk = c.marks ?? { wind: c.dur * 0.3, hit: c.dur * 0.5 };
      const t = s.atkPhase === 0 ? s.atkU * mk.wind : s.atkPhase === 1 ? mk.wind + s.atkU * (mk.hit - mk.wind) : mk.hit + s.atkU * (c.dur - mk.hit);
      this.atkT = t; this.sinceAtk = 0;
      this.sampleInto(name, t, this.b);
      const full = s.atkFull || WATER.has(m);
      blendPose(base, this.b, 1, full ? undefined : this.upper);
      if (full) this.contacts(c, t);
      this.atkW = 1;
    } else if (this.atkW) { this.atkW = 0; this.atkKey = ''; this.atkClip = null; this.cut(0.16); }

    // ---- let what was on show die away into it
    const o = this.out; o.copy(base);
    if (this.offT === 0) this.keepOffset(base);
    this.offT += dt;
    if (this.offT < this.offD) {
      const u = this.offT / this.offD, w = (1 - u) * (1 - u) * (1 + 2 * u);
      for (let b = 0; b < o.n; b++) addRot(o.q, b * 4, this.off.q, b * 4, w);
      for (let i = 0; i < 3; i++) o.p[i] += this.off.p[i] * w;
    }
    this.shown.copy(o);
    this.dress(dt, s, bank_);
    return o;
  }

  /** the walk, jog, run and sprint in one stride: the two nearest by speed, in step, going round as fast as the ground passes */
  private gait(dt: number, s: AnimIn, out: Pose): void {
    if (this.clip !== 'gait') { this.clip = 'gait'; }
    if (s.move === 'wade') {
      const c = this.c('wade'); this.phase = (this.phase + dt * Math.max(0.5, s.speed) / (c.speed * c.dur)) % 1;
      this.sampleInto('wade', this.phase * c.dur, out); this.contacts(c, this.phase * c.dur); return;
    }
    let i = 0; while (i < GAITS.length - 2 && s.speed > this.c(GAITS[i + 1]).speed) i++;
    const A = this.c(GAITS[i]), B = this.c(GAITS[i + 1]), k = clamp((s.speed - A.speed) / (B.speed - A.speed), 0, 1);
    const stride = A.speed * A.dur * (1 - k) + B.speed * B.dur * k;
    this.phase = (this.phase + (dt * Math.max(0.6, s.speed)) / stride) % 1;
    sample(A, this.phase * A.dur, out);
    if (k > 0.001) { sample(B, this.phase * B.dur, this.raw); blendPose(out, this.raw, k); }
    const D = k > 0.5 ? B : A; this.contacts(D, this.phase * D.dur);
  }

  private contacts(c: Clip, t: number): void {
    const at = (s: string): number => { const u = c.loop ? (((t / c.dur) % 1) + 1) % 1 : clamp(t / c.dur, 0, 0.9999); return s.charCodeAt(Math.min(s.length - 1, Math.floor(u * s.length))) === 49 ? 1 : 0; };
    this.footL = at(c.cl); this.footR = at(c.cr);
  }

  private pickAttack(s: AnimIn, dt: number): string {
    const own = s.atkId && !WATER.has(s.move) && this.bank_.clips.has(MOVES[s.atkId] ?? '') ? MOVES[s.atkId] : null;
    const key = own ?? `${s.attack}:${s.atkFull ? 1 : 0}`, restart = key !== this.atkKey || (s.atkPhase === 0 && this.atkFirst === false && s.atkU < 0.5 && this.lastPhase > 0);
    if (restart || !this.atkClip) {
      this.atkKey = key; this.atkFirst = false;
      let n: string;
      if (own) n = own;
      else if (s.attack === 'shoot') n = s.hold === 'pistol' ? 'shoot_pistol' : 'shoot_long';
      else if (s.attack === 'punch' || s.attack === 'throw') n = s.attack;
      else if (s.attack === 'cast') n = 'trident_cast';
      else if (WATER.has(s.move)) n = SWIM_ATTACKS[s.attack!] ?? 'swim_cut_1';
      else n = ATTACKS[s.hold ?? 'driftSword']?.[s.attack!] ?? 'sword_1';
      // the second of two quick thrusts goes in high, off the other foot
      if (n === 'trident_1' && this.sinceAtk < 0.25 && this.lastAtk === 'trident_1') n = 'trident_2';
      this.lastAtk = n; this.atkClip = n; this.cut(0.05); this.lastU = s.atkU;
    } else if (this.atkClip === 'trident_1' && s.atkPhase === 0 && s.atkU > this.lastU && dt > 0 && dt / (s.atkU - this.lastU) > 0.12) { this.atkClip = this.lastAtk = 'trident_skewer'; this.cut(0.05); } // a slow wind-up is the heavy
    this.lastPhase = s.atkPhase; this.lastU = s.atkU;
    return this.atkClip!;
  }
  private lastPhase = 0; private lastU = 0;

  private keepOffset(to: Pose): void {
    const o = this.off, a = this.shown;
    for (let b = 0; b < o.n; b++) relRot(o.q, b * 4, a.q, b * 4, to.q, b * 4);
    for (let i = 0; i < 3; i++) o.p[i] = a.p[i] - to.p[i];
  }

  /** The knock of a landing or a blow (m/s down): the knees take it. */
  bump(v: number): void { this.dipV = Math.min(this.dipV, v); }

  /** leans, the landing spring, the bank of a swimmer: small turns over the finished pose */
  private dress(dt: number, s: AnimIn, bank: ClipBank): void {
    const o = this.out, I = bank.index, m = s.move, g = m === 'run' || m === 'sprint' || m === 'wade';
    // the spring (bible 8.3): 0.89 of critical, stepped fine
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) { this.dipV += (-120 * this.dip - 19.5 * this.dipV) * h; this.dip += this.dipV * h; }
    this.dip = clamp(this.dip, -0.24, 0.06);
    if (GROUND.has(m)) { o.p[1] += this.dip; turn(o.q, I.spine * 4, 0, -this.dip * 1.3); turn(o.q, I.head * 4, 0, this.dip * 0.9); }
    const k = Math.min(1, dt * 9);
    // into a turn like a runner, more the faster he goes
    this.lean += ((g ? clamp(s.turn, -1, 1) * clamp(s.speed / 9, 0, 1) * 0.30 : 0) - this.lean) * k;
    this.pitchS += ((g ? this.accel * 0.16 : 0) - this.pitchS) * k;
    if (Math.abs(this.lean) > 0.001) { turnRoot(o.q, 2, -this.lean); turn(o.q, I.head * 4, 2, this.lean * 0.55); turn(o.q, I.head * 4, 1, this.lean * 0.5); }
    if (Math.abs(this.pitchS) > 0.001) turnRoot(o.q, 0, this.pitchS);
    // under water the body lies along its way and banks into a turn; a dash is a corkscrew
    const dive = m === 'dive' && !s.attack ? 1 : 0;
    const hauling = !!s.swim && s.swim.haul >= 0;
    this.bank += ((hauling ? 0 : (dive || m === 'swim') && s.swim ? s.swim.bank : dive || m === 'swim' ? clamp(s.turn * 1.4, -0.7, 0.7) : m === 'glide' ? clamp(s.turn, -1, 1) * 0.5 : 0) - this.bank) * Math.min(1, dt * 5);
    if (Math.abs(this.bank) > 0.001) turnRoot(o.q, 2, -this.bank);
    if (dive && !hauling) turnRoot(o.q, 0, -(s.swim ? s.swim.pitch : s.pitch));
    if (s.swim) { const d = s.swim.dash; if (dive && d >= 0) turnOwn(o.q, 1, d * d * (3 - 2 * d) * Math.PI * 2); return; }
    const dash = dive && Math.hypot(s.speed, s.vy) > 8.6;
    if (dash || this.roll > 0) { this.roll += dt / 0.42; if (this.roll >= 1) this.roll = dash ? this.roll - 1 : 0; const r = this.roll; turnOwn(o.q, 1, r * r * (3 - 2 * r) * Math.PI * 2); }
  }
}

const stanceClip = (c: string): boolean => c === 'ready' || c === 'stop' || c === 'dive_in' || c === 'surface';

/** out = a * inverse(b) */
function relRot(o: Float32Array, i: number, a: Float32Array, ai: number, b: Float32Array, bi: number): void {
  const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = -b[bi], by = -b[bi + 1], bz = -b[bi + 2], bw = b[bi + 3];
  o[i] = ax * bw + aw * bx + ay * bz - az * by; o[i + 1] = ay * bw + aw * by + az * bx - ax * bz; o[i + 2] = az * bw + aw * bz + ax * by - ay * bx; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** q = (w of the way from nothing to r) * q */
function addRot(q: Float32Array, i: number, r: Float32Array, ri: number, w: number): void {
  const s = r[ri + 3] < 0 ? -w : w; let x = r[ri] * s, y = r[ri + 1] * s, z = r[ri + 2] * s, c = 1 - w + Math.abs(r[ri + 3]) * w;
  const n = 1 / Math.hypot(x, y, z, c); x *= n; y *= n; z *= n; c *= n;
  mulInto(q, i, x, y, z, c);
}
/** q = (x, y, z, w) * q */
function mulInto(q: Float32Array, i: number, x: number, y: number, z: number, w: number): void {
  const a = q[i], b = q[i + 1], c = q[i + 2], d = q[i + 3];
  q[i] = x * d + w * a + y * c - z * b; q[i + 1] = y * d + w * b + z * a - x * c; q[i + 2] = z * d + w * c + x * b - y * a; q[i + 3] = w * d - x * a - y * b - z * c;
}
/** turn a bone about its parent's axis (0 x, 1 y, 2 z) */
function turn(q: Float32Array, i: number, axis: number, a: number): void { const s = Math.sin(a / 2); mulInto(q, i, axis === 0 ? s : 0, axis === 1 ? s : 0, axis === 2 ? s : 0, Math.cos(a / 2)); }
/** turn the whole body about its hips, in the model's axes */
function turnRoot(q: Float32Array, axis: number, a: number): void { turn(q, 0, axis, a); }
/** turn the whole body about its own axis */
function turnOwn(q: Float32Array, axis: number, a: number): void {
  const s = Math.sin(a / 2), w = Math.cos(a / 2), x = axis === 0 ? s : 0, y = axis === 1 ? s : 0, z = axis === 2 ? s : 0, A = q[0], B = q[1], C = q[2], D = q[3];
  q[0] = A * w + D * x + B * z - C * y; q[1] = B * w + D * y + C * x - A * z; q[2] = C * w + D * z + A * y - B * x; q[3] = D * w - A * x - B * y - C * z;
}
