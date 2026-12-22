// The camera director: the one owner of every lens that is not the player's own (docs/V3-MASTER-PLAN.md 5.10).
//
// Two ways to have the lens:
//   show(id, pose)   a beat that code drives each frame (a talk shot, the whirlpool ride, the title). The highest
//                    rank showing wins; letting one go hands the lens to the next, never past it. One shown each
//                    frame and then forgotten lets go by itself.
//   play(scene)      a scene from data (data.ts): cuts, moves, subtitles, events, hold to skip.
//
// The rules, each with a test in tests/shots.test.ts:
//  - however a scene ends (watched, skipped, a death, a blow, another scene) it ends in stop(), once.
//  - every event happens once. Watched or skipped, the game ends up the same.
//  - while a scene has the hero, nothing can hurt them, no foe attacks, and the day and tide wait.
//  - a scene seen once is never played again, unless it says so.
//  - the lens is never put inside a solid, and never blends through one: it cuts.
import { Vector3 } from 'three';
import type { Origin, Points, SceneDef, SubDef } from './data';
import { axes, between, type Pose } from './frame';
import { ease, Score, SWINGS } from './score';

/** who wins the lens when more than one wants it */
export const RANK = { talk: 1, lift: 2, ride: 3, beat: 4, scene: 5, front: 6, debug: 9 } as const;
export type Rank = keyof typeof RANK;
/** hold this long (s) to skip */
export const SKIP_HOLD = 0.8;
/** a player mid-swing does not lose a scene's first moments (s): a blow ends it only after this */
export const YIELD_AFTER = 0.7;
/** a shot shown each frame that has not been shown for this many frames has been forgotten */
const FORGET = 4;

export interface ShowOpts {
  rank: Rank;
  /** seconds in and out (left out: 0.8 and 0.6); 0 is a cut */
  in?: number; out?: number;
  /** set once and held until hide(), not shown again each frame */
  hold?: boolean;
  /** the point the screen-door cut keys on (a speaker's chest), in place of the hero's */
  focus?: Vector3;
}
export type Why = 'end' | 'skip' | 'dead' | 'yield' | 'pushed' | 'stopped';
/** what the director does to the game: everything here is undone by stop() */
export interface Stage {
  /** the lens at (a) sees (b): no solid between */
  clear(a: Vector3, b: Vector3): boolean;
  /** the lens would stand in a solid */
  solid(p: Vector3): boolean;
  /** the hero is taken by the hand (cannot move or be hurt), or given back */
  hero(held: boolean): void;
  /** the day and the tide wait, and foes stand off unless `act`; or the world goes on */
  world(held: boolean, act?: boolean): void;
  seen(id: string): boolean;
  see(id: string): void;
  dead(): boolean;
}
export interface PlayOpts {
  origin: Origin; points?: Points;
  /** the scene's own hand on things: called each step with its time */
  frame?(t: number, dt: number): void;
  do?(event: string, value?: string | number): void;
  /** once, whatever ended it */
  done?(why: Why): void;
}
interface Claim { id: string; pose: Pose; o: ShowOpts; fresh: number }
interface Run { def: SceneDef; score: Score; o: PlayOpts; t: number; did: number; swings: number[]; tall: boolean }

export class Director {
  /** the lens to draw and how much of it (0..1), or null: the camera rig reads these */
  pose: Pose | null = null;
  k = 0;
  focus: Vector3 | null = null;
  /** what has the lens: a scene's or a beat's id */
  owner: string | null = null;
  /** the line on screen, and how far a skip has been held (0..1): page.ts draws them */
  sub: SubDef | null = null;
  card: SceneDef['card'] | null = null;
  held = 0;
  last: { id: string; why: Why } | null = null;
  private readonly claims: Claim[] = [];
  private run: Run | null = null;
  private from: Pose | null = null;
  private blend = 1; private blendFor = 0; private outFor = 0.6;
  private readonly out: Pose = { pos: new Vector3(), look: new Vector3(), fov: 60 };

  private readonly side = new Vector3();

  constructor(private readonly stage: Stage) {}

  // ---------------------------------------------------------------- beats that code drives
  /** Show this pose; call it each frame (or once, with `hold`). The pose is copied. */
  show(id: string, pose: { pos: Vector3; look: Vector3; fov: number }, o: ShowOpts): void {
    let c = this.claims.find((q) => q.id === id);
    if (!c) this.claims.push(c = { id, pose: { pos: new Vector3(), look: new Vector3(), fov: 60 }, o, fresh: 0 });
    c.pose.pos.copy(pose.pos); c.pose.look.copy(pose.look); c.pose.fov = pose.fov; c.o = o; c.fresh = 0;
  }
  hide(id: string): void { const i = this.claims.findIndex((c) => c.id === id); if (i >= 0) this.claims.splice(i, 1); }
  /** no blend: the lens is there now (a title's first frame, a tool's still); null: at play's own */
  cutTo(id: string | null): void {
    const c = this.claims.find((q) => q.id === id);
    if (!c) { if (!this.owner) { this.k = 0; this.pose = null; } return; }
    this.owner = c.id; this.k = 1; this.blend = 1; this.from = null;
  }
  /** a lens can pass from `a` to `b` */
  open(a: Vector3, b: Vector3): boolean { return this.stage.clear(a, b); }
  showing(id: string): boolean { return this.claims.some((c) => c.id === id); }

  // ---------------------------------------------------------------- scenes
  get playing(): SceneDef | null { return this.run?.def ?? null; }
  /** nothing between a lens at `a` and `b`, and the lens in nothing */
  sees(a: Vector3, b: Vector3): boolean { return !this.stage.solid(a) && this.stage.clear(a, b); }
  get scene(): string | null { return this.run?.def.id ?? null; }
  get time(): number { return this.run?.t ?? 0; }
  /** the scene has the hero: the player's thumbs say nothing */
  get holds(): boolean { return !!this.run && !this.run.def.free; }

  /** Start a scene. False: it was seen before, or the hero is dead. One already on is ended first. */
  play(def: SceneDef, o: PlayOpts): boolean {
    if (this.stage.dead() || (!def.always && this.stage.seen(def.id))) return false;
    const score = new Score(def, o.origin, o.points ?? {}); // (throws on a scene that cannot play, before anything is touched)
    if (this.run) this.stop('pushed');
    this.run = { def, score, o, t: 0, did: 0, swings: [], tall: false };
    this.held = 0;
    if (!def.free) { this.stage.hero(true); this.stage.world(true, def.foes === 'act'); }
    return true;
  }

  /** The one way a scene ends. */
  stop(why: Why = 'stopped'): void {
    const r = this.run;
    if (!r) return;
    this.run = null; this.sub = null; this.card = null; this.held = 0; this.last = { id: r.def.id, why };
    // what it does to the game is done, however much of it was watched
    const ev = r.def.events ?? [];
    try { while (r.did < ev.length) { const e = ev[r.did++]; r.o.do?.(e.do, e.with); } }
    finally {
      if (!r.def.always) this.stage.see(r.def.id);
      if (!r.def.free) { this.stage.world(false); this.stage.hero(false); }
      this.outFor = why === 'skip' ? 0 : r.def.out ?? 0.6;
      r.o.done?.(why);
    }
  }
  /** Once a frame: is the skip key or button down? Returns how far the hold has come (0..1). */
  hold(down: boolean, dt: number): number {
    if (!this.run || !down) return (this.held = 0);
    this.held = Math.min(1, this.held + dt / SKIP_HOLD);
    if (this.held >= 1) { this.stop('skip'); return 0; }
    return this.held;
  }
  /** The player struck out: a scene that yields gives the game back at once. */
  attack(): void { if (this.run?.def.yields && this.run.t >= YIELD_AFTER) this.stop('yield'); }

  // ---------------------------------------------------------------- time
  /** Once a drawn frame, before the camera. `play`: the scene's own time, 0 while the game stands still. */
  step(dt: number, aspect: number, play = dt): void {
    const r = this.run;
    if (r && this.stage.dead()) this.stop('dead');
    else if (r) {
      r.t = Math.min(r.def.length, r.t + play);
      const ev = r.def.events ?? [];
      while (this.run === r && r.did < ev.length && ev[r.did].t <= r.t) { const e = ev[r.did++]; r.o.do?.(e.do, e.with); }
      // (one that breaks is let go: thrown again every frame, the scene would never come to its end)
      if (this.run === r && r.o.frame) try { r.o.frame(r.t, play); } catch (e) { r.o = { ...r.o, frame: undefined }; console.error('[dw] a scene\'s frame broke', r.def.id, e); }
      if (this.run === r && r.t >= r.def.length) this.stop('end');
    }
    for (let i = this.claims.length - 1; i >= 0; i--) if (!this.claims[i].o.hold && ++this.claims[i].fresh > FORGET) this.claims.splice(i, 1);
    this.compose(dt, aspect);
  }

  private compose(dt: number, aspect: number): void {
    const r = this.run;
    let top: Claim | null = null;
    for (const c of this.claims) if (!top || RANK[c.o.rank] >= RANK[top.o.rank]) top = c;
    if (r && top && RANK[top.o.rank] < RANK.scene) top = null;
    const id = top ? top.id : r ? r.def.id : null;
    this.sub = r && !top ? r.score.sub(r.t) : null;
    const c = r && !top ? r.def.card : undefined;
    this.card = c && r!.t >= c.t && r!.t < c.end ? c : null;
    if (!id) {
      // back to the player's own camera
      if (this.owner) { this.owner = null; this.focus = null; }
      this.k = this.outFor > 0 ? Math.max(0, this.k - dt / this.outFor) : 0;
      if (this.k <= 0) this.pose = null;
      return;
    }
    const want = top ? top.pose : this.outOfWall(r!, this.scenePose(r!, aspect), dt), inn = top ? top.o.in ?? 0.8 : r!.def.shots[0].ease ?? 0;
    if (this.owner !== id) {
      // from another's lens a blend starts at that lens; from play, the rig blends (k)
      this.from = this.owner && this.pose && inn > 0 && this.stage.clear(this.pose.pos, want.pos) ? { pos: this.pose.pos.clone(), look: this.pose.look.clone(), fov: this.pose.fov } : null;
      if (this.from) { this.blend = 0; this.blendFor = inn; } else { this.blend = 1; if (this.owner) this.k = 1; }
      this.owner = id;
    }
    this.outFor = top ? top.o.out ?? 0.6 : r!.def.out ?? 0.6;
    this.focus = top?.o.focus ?? null;
    this.k = inn > 0 ? Math.min(1, this.k + dt / inn) : 1;
    this.blend = this.blendFor > 0 ? Math.min(1, this.blend + dt / this.blendFor) : 1;
    if (this.from && this.blend < 1) between(this.from, want, ease(this.blend), this.out);
    else { this.from = null; this.out.pos.copy(want.pos); this.out.look.copy(want.look); this.out.fov = want.fov; }
    this.pose = this.out;
  }

  /** The scene's lens now, each shot swung round once, as it starts, to a side that sees its people. */
  private scenePose(r: Run, aspect: number): Pose {
    const tall = aspect < 1;
    if (tall !== r.tall) { r.tall = tall; r.swings = []; }
    const { i } = r.score.at(r.t);
    if (r.swings[i] === undefined) r.swings[i] = this.swing(r, i, aspect);
    return r.score.pose(r.t, aspect, r.swings);
  }
  /** No side was free of the walls (or the shot was put there by hand): in along its own line until the lens is clear, and out again slowly. */
  private outOfWall(r: Run, p: Pose, dt: number): Pose {
    const { i } = r.score.at(r.t), way = this.side.copy(p.look).sub(p.pos), L = way.length();
    if (this.wallShot !== i || this.wallRun !== r) { this.wallShot = i; this.wallRun = r; this.inward = 0; }
    let need = 0;
    const far = Math.min(L * 0.75, 8);
    while (need < far && this.stage.solid(this.spot.copy(p.pos).addScaledVector(way, need / L))) need += 0.15;
    if (need >= far) need = 0; // (all of it in the rock: no better place that way)
    this.inward = Math.max(need, this.inward - dt * 0.5);
    if (this.inward > 0) p.pos.addScaledVector(way, Math.min(far, this.inward) / L);
    return p;
  }
  private readonly spot = new Vector3();
  private inward = 0; private wallShot = -1; private wallRun: Run | null = null;

  private swing(r: Run, i: number, aspect: number): number {
    const d = r.def.shots[i], end = r.def.shots[i + 1]?.t ?? r.def.length, own = aspect < 1 ? { ...d, ...d.tall } : d;
    if (own.from) return 0; // (put there by hand)
    let best = 0, least = Infinity;
    for (const s of SWINGS) {
      let blocked = 0;
      for (const u of [0, 0.25, 0.5, 0.75, 1]) {
        const t = d.t + (end - d.t) * u, p = r.score.shotPose(i, t, aspect, s);
        if (this.stage.solid(p.pos)) blocked += 10;
        // each of them seen whole: its middle and both its sides
        const { r: right } = axes(p.pos, p.look);
        for (const q of r.score.subjects(d, t, aspect)) for (const w of [0, 0.8, -0.8]) if (!this.stage.clear(p.pos, this.side.copy(q.at).addScaledVector(right, w * q.r))) blocked++;
      }
      if (blocked < least) { least = blocked; best = s; }
      if (!blocked) break;
    }
    return best;
  }
}
