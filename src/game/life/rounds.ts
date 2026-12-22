// The folk's rounds: every named NPC keeps a short work round of two to four stops, each tied to
// a prop (a kettle, a stall, a dock, the lighthouse lamp, the nets), with a pose at each stop.
// At dusk the lamplighters walk to the lanterns and light them; in a storm everyone goes under
// cover; a fight nearby makes them flinch and back away. Pure: life.ts moves their bodies.
//
// Always findable (tests/life-rounds.test.ts pins each rule):
// - someone with a quest mark (to give, to hand in, a talk step) goes back to their post and waits, in a storm
//   and in a fight too: the mark on the map is their post;
// - nobody runs or shelters where the hero cannot walk up to them (tests/folk-reach.test.ts);
// - someone the hero is close to, or talking with, stops and stays;
// - nobody ever strays more than ROAM metres from their post.

import { pin } from '../../world/layout';

export type V2 = readonly [number, number];
/** what the rig plays at a stop (a humanoid MoveAnim) */
export type Pose = 'idle' | 'work' | 'sit' | 'talk' | 'cheer';

export interface RoundStop {
  x: number; z: number;
  /** facing while there */
  face: number;
  secs: number;
  pose: Pose;
  /** the prop they tend there, for the reader ("kettle", "stall", "nets") */
  prop: string;
  /** points walked through on the way here */
  via?: readonly V2[];
}

export interface RoundDef {
  /** stops[0] is the post: where the quests place them */
  stops: RoundStop[];
  /** lanterns they light at dusk (they stand at each a moment) */
  lamps?: RoundStop[];
  /** where they wait out a storm, one spot each, so the hero can talk to any of them (null: no need of one) */
  shelter: V2 | null;
}

export const ROAM = 28;
export const STAY_R = 4;
export const FIGHT_R = 12;
export const WALK = 1.35;
export const FLEE = 3.2;
/** how far from their post a fight drives them at most */
export const BACK_OFF = 3;

const at = (x: number, z: number, tx: number, tz: number): number => Math.atan2(tx - x, tz - z);
const S = (x: number, z: number, tx: number, tz: number, secs: number, pose: Pose, prop: string, via?: V2[]): RoundStop => ({ x, z, face: at(x, z, tx, tz), secs, pose, prop, via });
/** the post: as npcs.ts places them, facing what they face */
const P = (x: number, z: number, tx: number, tz: number, secs: number, pose: Pose, prop: string): RoundStop => S(x, z, tx, tz, secs, pose, prop);


/** Every named NPC's round. Posts match src/sim/quests/content/npcs.ts (the test checks). */
const SURFACE_ROUNDS: Record<string, RoundDef> = {
  // ---- Castaway Camp
  nana: {
    stops: [P(-71, 101, -70, 110, 50, 'work', 'stall'), S(-71.3, 103.2, -70, 105, 22, 'work', 'kettle'), S(-73.4, 102.6, -75.5, 97.5, 12, 'idle', 'hut')],
    shelter: [-72.6, 100.4],
  },
  pip: {
    stops: [P(-66, 99, -72, 104, 45, 'talk', 'desk'), S(-66.7, 103.4, -65, 103, 14, 'work', 'bounty board', [[-67.4, 100.8]])],
    lamps: [S(-67.2, 97.4, -67.6, 96.4, 4, 'work', 'lantern'), S(-64.8, 105.7, -63.9, 106.4, 4, 'work', 'lantern', [[-67.4, 100.8], [-66.7, 104.6]]), S(-73.4, 107.8, -74.2, 108.6, 4, 'work', 'lantern', [[-70.6, 108.4]])],
    shelter: [-73.2, 102.4],
  },
  juno: {
    stops: [P(-76, 108, -60, 125, 70, 'work', 'easel'), S(-74.6, 106.6, -76.1, 109, 14, 'idle', 'painting'), S(-79.2, 111.6, -86, 118, 16, 'idle', 'the view')],
    shelter: [-75.6, 102.8],
  },
  marin: {
    stops: [P(-73, 105.93, -75.26, 102.63, 90, 'sit', 'log'), S(-70.6, 109.6, -86, 125, 24, 'idle', 'the sea')],
    shelter: [-74.2, 101.6],
  },
  // ---- Lighthouse Rock
  fitch: {
    stops: [P(-120, -136, -125, -120, 40, 'idle', 'cottage'), S(-128, -134.2, -140, -118, 24, 'idle', 'the brow'), S(-128.2, -137.9, -125, -142, 10, 'work', 'tower wall')],
    lamps: [S(-121.6, -134.3, -121.4, -135.2, 4, 'work', 'lantern'), S(-128.6, -134.8, -129.2, -135.8, 4, 'work', 'lantern')],
    shelter: [-119.6, -137.8],
  },
  // ---- Port Barnacle quay
  odessa: {
    stops: [P(-3, -192, 0, -170, 50, 'idle', 'harbour office'), S(-5.6, -186.4, -5.6, -170, 20, 'idle', 'the moorings')],
    shelter: [-6.6, -198.0],
  },
  tully: {
    stops: [P(7, -190, 5, -175, 45, 'work', 'workbench'), S(7.9, -187.7, 9.6, -186.6, 26, 'work', 'hull on the slip'), S(12.4, -195.6, 15.5, -198.4, 12, 'idle', 'boat shed')],
    shelter: [12.0, -199.2],
  },
  marisol: {
    stops: [P(-7, -198, 0, -186, 50, 'talk', 'fish stall'), S(-10.2, -193.4, -11.2, -191.6, 16, 'work', 'fish crates')],
    shelter: [-5.4, -196.4],
  },
  rook: {
    stops: [P(6, -200, 0, -190, 30, 'work', 'crates'), S(11.2, -191.6, 12.4, -190.4, 22, 'work', 'cargo stack')],
    lamps: [S(-2.9, -187.6, -3.6, -187, 4, 'work', 'lantern', [[1, -193]]), S(3.6, -187.6, 4.2, -187, 4, 'work', 'lantern')],
    shelter: [7.4, -200.4],
  },
  ines: {
    stops: [P(-9, -190, -5, -175, 60, 'idle', 'bollard'), S(-8, -176.5, -8, -160, 26, 'idle', 'pier end', [[-8, -186]])],
    shelter: [-11.2, -193.2],
  },
  // ---- Port Barnacle upper town
  barnaby: {
    stops: [P(5, -226, 0, -214, 50, 'talk', 'tavern step'), S(9.0, -228.8, 9.8, -229.6, 15, 'work', 'ale barrels')],
    lamps: [S(4.4, -219.2, 5, -218.5, 4, 'work', 'lantern'), S(-4.4, -218.7, -5, -218, 4, 'work', 'lantern')],
    shelter: [6.8, -230.4],
  },
  quill: {
    stops: [P(-6, -221, 0, -210, 50, 'work', 'map table'), S(-2.6, -221.6, 0, -223, 15, 'idle', 'fountain')],
    shelter: [-9.8, -221.2],
  },
  margo: {
    stops: [P(2, -231, 0, -215, 50, 'idle', 'bell rope'), S(2.0, -226.0, 0, -223, 30, 'sit', 'fountain rim')],
    shelter: [2.4, -232.0],
  },
  // ---- Stiltwick
  wren: {
    stops: [P(-222, -2, -210, 5, 50, 'talk', 'chowder pot'), S(-225.6, -2.0, -229, -1.5, 15, 'idle', 'long house')],
    shelter: [-226.0, -2.6],
  },
  teo: {
    stops: [P(-229, -10, -240, -20, 30, 'idle', 'lookout'), S(-216.2, -4.4, -200, -4, 30, 'cheer', 'landing edge', [[-221, -6]])],
    lamps: [S(-220.9, 0.8, -220.5, 1.6, 4, 'work', 'lantern'), S(-223.6, -10.6, -224, -11.5, 4, 'work', 'lantern')],
    shelter: [-228.4, -4.8],
  },
  hollis: {
    stops: [P(-219, -8, -205, -20, 40, 'work', 'nets'), S(-217.6, -10.4, -218.5, -11.5, 26, 'work', 'drying racks')],
    shelter: [-231.2, -4.2],
  },
  // ---- Port Barnacle: Tarpot Lane
  dorrit: {
    stops: [P(-25.0, -219.4, -22.3, -221, 40, 'work', 'washing line'), S(-29.4, -217.4, -29.7, -214, 24, 'work', 'washing line')],
    lamps: [S(-24.4, -218.8, -23.4, -218.4, 4, 'work', 'lantern'), S(-29.2, -212.0, -28.4, -211.4, 4, 'work', 'lantern'), S(-31.6, -211.0, -32.4, -210.4, 4, 'work', 'lantern')],
    shelter: [-17.6, -223.0],
  },
  caskie: {
    stops: [P(-30.8, -215.6, -31.9, -216.2, 60, 'work', 'tar pot'), S(-30.4, -210.4, -30, -190, 20, 'idle', 'head of the stair')],
    shelter: [-31.0, -217.4],
  },
  clover: {
    stops: [P(-19.4, -221.4, -19.6, -219.4, 50, 'work', 'bread cart'), S(-15.4, -222.2, 0, -223, 18, 'idle', 'the plaza')],
    shelter: [-17.0, -220.9],
  },
  // ---- Port Barnacle: the Careenage
  hob: {
    stops: [P(-26.6, -194.8, -25.6, -197, 50, 'work', 'hull on the hard'), S(-25.6, -201.4, -25.8, -202.7, 22, 'work', 'bench')],
    lamps: [S(-29.2, -198.2, -28.6, -199.0, 4, 'work', 'lantern')],
    shelter: [-38.7, -198.2],
  },
  sela: {
    stops: [P(-32.2, -194.4, -30.5, -193.6, 55, 'work', 'crab pots'), S(-33.4, -190.6, -33, -175, 20, 'idle', 'jetty')],
    shelter: [-36.4, -196.5],
  },
  minnow: {
    stops: [P(-28.8, -195.0, -31, -186, 25, 'cheer', 'crab hole'), S(-27.6, -186.6, -27.6, -180, 22, 'idle', 'jetty end', [[-27.6, -191.4]]), S(-30.2, -197.4, -26.5, -196.8, 12, 'idle', 'hull on the hard')],
    shelter: [-37.9, -194.9],
  },
  // ---- Stiltwick's ring
  osk: {
    stops: [P(-225.8, 25.35, -225.8, 20, 50, 'talk', 'fish stall'), S(-222.8, 22.8, -222.0, 24.7, 18, 'work', 'crab pots'), S(-225.6, 21.2, -224, 0, 14, 'idle', 'bridge head')],
    lamps: [S(-226.8, 21.2, -227.6, 20.4, 4, 'work', 'lantern')],
    shelter: [-222.6, 23.2],
  },
  tansy: {
    stops: [P(-237.8, -27.0, -238.4, -24, 35, 'work', 'washing'), S(-230.0, -26.6, -222, -26, 20, 'work', 'bridge ropes')],
    shelter: [-236.4, -28.6],
  },
  pell: {
    stops: [P(-219.4, -31.4, -218.4, -33, 50, 'work', 'nets'), S(-223.4, -26.0, -222, -15, 20, 'idle', 'loft step')],
    lamps: [S(-223.8, -25.6, -224.6, -24.7, 4, 'work', 'lantern')],
    shelter: [-225.4, -26.4],
  },
  // ---- Hermit's Islet
  gus: {
    stops: [P(-208, 198, -195, 190, 40, 'idle', 'driftwood seat'), S(-205.4, 196.2, -200, 193, 20, 'talk', 'Gerald')],
    shelter: null,
  },
};
const DEEP_ROUNDS: Record<string, RoundDef> = {
  // ---- Lanternroot (the Dry Deep: no storms, no dusk)
  lumen: {
    stops: [P(-78, 92, -80, 105, 50, 'idle', 'elder seat'), S(-80.4, 81.2, -81, 76, 20, 'idle', 'the Lantern Root')],
    shelter: null,
  },
  mote: {
    stops: [P(-86, 99, -80, 95, 50, 'talk', 'stall'), S(-87.2, 100.2, -88.6, 100.6, 14, 'work', 'stall crates')],
    shelter: null,
  },
  flicker: {
    stops: [P(-72, 102, -80, 95, 30, 'idle', 'lamp pole'), S(-74.9, 104.0, -74.5, 105, 10, 'work', 'crystal lamp'), S(-69.4, 95.9, -68.6, 95.3, 10, 'work', 'crystal lamp')],
    shelter: null,
  },
  wick: {
    stops: [P(-90, 88, -80, 95, 40, 'work', 'stormglass shelf'), S(-92.6, 91.4, -99, 84, 15, 'idle', 'the huts')],
    shelter: null,
  },
  dim: {
    stops: [P(-70, 86, -78, 92, 25, 'idle', 'play spot'), S(-66.4, 89.8, -70, 86, 6, 'cheer', 'puddle'), S(-72.2, 90.4, -78, 92, 10, 'idle', 'Elder Lumen')],
    shelter: null,
  },
  // ---- Emberroot Forge
  brakka: {
    stops: [P(161, 25, 165, 22, 30, 'idle', 'forge'), S(163.0, 24.1, 164.1, 23.1, 30, 'work', 'anvil'), S(166.6, 26.2, 167.6, 24.8, 10, 'work', 'quench trough')],
    shelter: null,
  },
};

const pinStop = (s: RoundStop): RoundStop => { const [x, z] = pin([s.x, s.z]); return { ...s, x, z, ...(s.via ? { via: s.via.map((p) => pin(p)) } : {}) }; };
/** the surface folk's rounds stand with their islands */
export const ROUNDS: Record<string, RoundDef> = {
  ...Object.fromEntries(Object.entries(SURFACE_ROUNDS).map(([id, r]) => [id, { stops: r.stops.map(pinStop), ...(r.lamps ? { lamps: r.lamps.map(pinStop) } : {}), shelter: r.shelter && pin(r.shelter) }])),
  ...DEEP_ROUNDS,
};

// ------------------------------------------------------------------------------------- the runner

export type Why = 'round' | 'quest' | 'hero' | 'talk' | 'lamps' | 'storm' | 'fight';

export interface FolkState {
  id: string;
  x: number; z: number; yaw: number;
  /** m/s now (the walk cycle) */
  speed: number;
  pose: Pose | 'run' | 'hurt';
  /** why they are where they are */
  why: Why;
  /** the prop they tend now ('' while walking) */
  prop: string;
  // ---- inside
  stop: number;
  left: number;
  way: V2[];
  wayTo: 'stop' | 'lamp' | 'shelter' | 'away' | 'post';
  lamp: number;
  litNight: boolean;
  /** where a fight has driven them, step by step: the way home */
  trail: V2[];
  flinch: number;
  calm: number;
}

export interface FolkFacts {
  hx: number; hz: number;
  /** the NPC the hero is talking with */
  talking: string | null;
  /** NPCs with something for the hero: they stay at their post */
  waiting: (id: string) => boolean;
  /** dusk to first night: lanterns get lit */
  dusk: boolean;
  /** night: lanterns stay lit (a lamplighter does not go round twice) */
  night: boolean;
  /** how stormy it is at a point, 0..1 */
  storm: (x: number, z: number) => number;
  /** foes in a fight near a point (any aggro enemy), or null */
  foeNear: (x: number, z: number, r: number) => { x: number; z: number } | null;
}

export interface FolkEvent { kind: 'lit'; id: string; x: number; z: number }

export class Folk {
  readonly list: FolkState[] = [];
  readonly events: FolkEvent[] = [];
  private posts = new Map<string, RoundStop>();
  private readonly blocked: (a: V2, b: V2) => boolean;
  /** the walk between two points, round what stands in the way (the walk map, once it is baked); null: straight */
  path: ((a: V2, b: V2) => V2[] | null) | null = null;

  /** `blocked(a, b)`: the way between two points is not walkable (the wiring asks the physics); such stops are dropped */
  constructor(private rounds: Record<string, RoundDef>, ids: readonly string[], blocked: (a: V2, b: V2) => boolean = () => false) {
    this.blocked = blocked;
    for (const id of ids) {
      const r = rounds[id];
      if (!r) continue;
      const post = r.stops[0];
      // drop any stop (or lantern) whose way there and back is not walkable
      const ok = (st: RoundStop, from: RoundStop): boolean => { const pts: V2[] = [[from.x, from.z], ...(st.via ?? []), [st.x, st.z]]; for (let i = 0; i + 1 < pts.length; i++) if (blocked(pts[i], pts[i + 1])) return false; return true; };
      r.stops = [post, ...r.stops.slice(1).filter((s) => ok(s, post))];
      if (r.lamps) r.lamps = r.lamps.filter((s) => ok(s, post));
      // no cover they can walk to: they stay at their post
      if (r.shelter && blocked([post.x, post.z], r.shelter)) r.shelter = null;
      this.posts.set(id, post);
      this.list.push({ id, x: post.x, z: post.z, yaw: post.face, speed: 0, pose: post.pose, why: 'round', prop: post.prop, stop: 0, left: post.secs * (0.3 + 0.7 * hash(id)), way: [], wayTo: 'stop', lamp: -1, litNight: false, trail: [], flinch: 0, calm: 0 });
    }
  }

  get(id: string): FolkState | undefined { return this.list.find((f) => f.id === id); }

  private go(f: FolkState, to: V2, via: readonly V2[] = [], kind: FolkState['wayTo']): void {
    f.way = [];
    let at: V2 = [f.x, f.z];
    for (const p of [...via, to]) { f.way.push(...(this.path?.(at, p) ?? [p])); at = p; }
    f.wayTo = kind; f.prop = '';
  }

  step(dt: number, facts: FolkFacts): void {
    for (const f of this.list) this.stepOne(f, dt, facts);
  }

  private stepOne(f: FolkState, dt: number, F: FolkFacts): void {
    const r = this.rounds[f.id], post = this.posts.get(f.id)!;
    const hero = Math.hypot(F.hx - f.x, F.hz - f.z);
    f.flinch = Math.max(0, f.flinch - dt);
    // ---- talk and a hero close by: stop and stay
    if (F.talking === f.id) { f.speed = 0; f.why = 'talk'; f.pose = 'talk'; return; }
    // ---- a fight close by: flinch, then back away from it
    const foe = F.foeNear(f.x, f.z, FIGHT_R);
    if (foe) {
      if (f.why !== 'fight') { f.flinch = 0.5; f.why = 'fight'; }
      f.calm = 0;
      const ax = f.x - foe.x, az = f.z - foe.z, d = Math.hypot(ax, az) || 1;
      f.yaw = Math.atan2(foe.x - f.x, foe.z - f.z);
      if (f.flinch > 0) { f.speed = 0; f.pose = 'hurt'; return; }
      f.speed = 0; f.pose = 'idle';
      // someone the hero needs stands their ground
      if (F.waiting(f.id) && Math.hypot(f.x - post.x, f.z - post.z) < 1) return;
      // away from it, or aslant, half a metre at a time over ground they can walk
      const from: V2 = [f.x, f.z], look = 1;
      for (const turnBy of [0, 0.6, -0.6, 1.2, -1.2]) {
        const c = Math.cos(turnBy), sn = Math.sin(turnBy), ux = (ax * c + az * sn) / d, uz = (az * c - ax * sn) / d;
        if (Math.hypot(f.x + ux * look - post.x, f.z + uz * look - post.z) > BACK_OFF) continue;
        if (this.blocked(from, [f.x + ux * look, f.z + uz * look])) continue;
        const last = f.trail.at(-1) ?? [post.x, post.z];
        if (Math.hypot(last[0] - f.x, last[1] - f.z) > 0.8) f.trail.push(from);
        f.x += ux * FLEE * dt; f.z += uz * FLEE * dt; f.speed = FLEE; f.pose = 'run';
        break;
      }
      return;
    }
    if (f.why === 'fight') { f.calm += dt; if (f.calm < 3) { f.speed = 0; f.pose = 'idle'; return; } this.go(f, [post.x, post.z], [...f.trail].reverse(), 'post'); f.trail = []; f.why = 'round'; f.stop = 0; }
    if (hero < STAY_R && f.way.length) { f.speed = 0; f.pose = 'idle'; f.why = 'hero'; f.yaw = Math.atan2(F.hx - f.x, F.hz - f.z); return; }
    // ---- a quest mark: back to the post, and wait there
    if (F.waiting(f.id)) {
      if (f.why !== 'quest') { const way = f.why === 'round' && f.way.length && f.wayTo === 'post' ? f.way : [...(f.why === 'storm' ? [] : this.back(f)), [post.x, post.z] as V2]; f.why = 'quest'; f.stop = 0; f.left = post.secs; f.way = Math.hypot(f.x - post.x, f.z - post.z) > 0.2 ? way : []; f.wayTo = 'post'; f.prop = ''; }
      if (!this.walk(f, dt)) { f.speed = 0; f.pose = post.pose; f.prop = post.prop; f.yaw = turn(f.yaw, post.face, dt); }
      return;
    }
    // ---- a storm: under cover until it passes
    if (r.shelter && F.storm(post.x, post.z) > 0.35) {
      if (f.why !== 'storm') { f.why = 'storm'; this.go(f, r.shelter, f.stop || f.way.length ? [...this.back(f), [post.x, post.z]] : [], 'shelter'); f.stop = 0; }
      if (!this.walk(f, dt)) { f.speed = 0; f.pose = 'idle'; f.prop = 'cover'; }
      return;
    }
    if (f.why === 'storm') { f.why = 'round'; f.stop = 0; this.go(f, [post.x, post.z], [], 'post'); }
    if (f.why === 'quest') f.why = 'round';
    // ---- dusk: the lamplighter goes round the lanterns once a night
    if (!F.night && !F.dusk) f.litNight = false;
    if (r.lamps?.length && F.dusk && !f.litNight && f.lamp < 0 && !f.way.length) { f.lamp = 0; f.why = 'lamps'; const l = r.lamps[0]; this.go(f, [l.x, l.z], l.via ?? [], 'lamp'); }
    if (this.walk(f, dt)) { f.why = f.lamp >= 0 ? 'lamps' : f.why === 'hero' ? 'round' : f.why; return; }
    if (f.why === 'hero') f.why = f.lamp >= 0 ? 'lamps' : 'round';
    // ---- at a stop: do the thing, then on to the next
    f.speed = 0;
    if (f.lamp >= 0 && r.lamps) {
      const l = r.lamps[f.lamp];
      f.pose = l.pose; f.prop = l.prop; f.yaw = turn(f.yaw, l.face, dt);
      if (f.left <= 0 && f.wayTo === 'lamp') { f.left = l.secs; f.wayTo = 'stop'; }
      f.left -= dt;
      if (f.left <= 0) {
        this.events.push({ kind: 'lit', id: f.id, x: l.x + Math.sin(l.face) * 0.8, z: l.z + Math.cos(l.face) * 0.8 });
        f.lamp++;
        if (f.lamp >= r.lamps.length) { f.lamp = -1; f.litNight = true; f.why = 'round'; f.stop = 0; f.left = post.secs; this.go(f, [post.x, post.z], [], 'post'); }
        else { const n = r.lamps[f.lamp]; this.go(f, [n.x, n.z], n.via ?? [], 'lamp'); }
      }
      return;
    }
    const st = r.stops[f.stop];
    f.pose = st.pose; f.prop = st.prop; f.yaw = turn(f.yaw, st.face, dt);
    f.left -= dt;
    if (f.left <= 0 && r.stops.length > 1) {
      const from = st, next = (f.stop + 1) % r.stops.length, to = r.stops[next];
      // the way back to the post retraces the way out
      const via = next === 0 ? [...(from.via ?? [])].reverse() : to.via ?? [];
      f.stop = next; f.left = to.secs;
      this.go(f, [to.x, to.z], via, 'stop');
    } else if (f.left <= 0) f.left = st.secs;
  }

  /** the way back to the post from wherever they stand (their stop's way out, reversed) */
  private back(f: FolkState): V2[] {
    const st = this.rounds[f.id].stops[f.stop];
    return f.stop === 0 ? [] : [...(st?.via ?? [])].reverse();
  }

  /** walk the way; false when there is nowhere to go */
  private walk(f: FolkState, dt: number): boolean {
    if (!f.way.length) return false;
    let move = WALK * dt;
    while (move > 0 && f.way.length) {
      const [tx, tz] = f.way[0], dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz);
      if (d < 1e-3) { f.way.shift(); continue; }
      f.yaw = turn(f.yaw, Math.atan2(dx, dz), dt * 2);
      if (d <= move) { f.x = tx; f.z = tz; f.way.shift(); move -= d; } else { f.x += (dx / d) * move; f.z += (dz / d) * move; move = 0; }
    }
    f.speed = WALK; f.pose = 'idle';
    return true;
  }
}

function turn(a: number, b: number, dt: number): number { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, dt * 5); }
function hash(s: string): number { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000; return h / 1000; }
