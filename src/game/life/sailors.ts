// The other sailors, simulated cheaply everywhere. Each is a point on a timed route: sail to a
// stop, moor, walk ashore, do a thing there (fish off a dock, sit at a fire, shop, fight a
// staged foe by the shore, rest under the palms), walk back, sail on. Pure: no three.js, no DOM,
// no combat. Their foes are their own, staged beside them; they never touch the hero's.
// sailorView.ts gives the nearest a body and a boat, and the far ones a sail on the horizon.
//
// The first-minutes rule: a fresh game starts with one sailor fishing off the camp dock, one at
// the camp fire and one sailing in towards the camp beach, so a new player sees at least two in
// the first five minutes (tests/life-sailors.test.ts measures it).

import { pin } from '../../world/layout';
import { mulberry32, type Doing } from './director';
import { SAILORS, type SailorDef } from './people';

export type V2 = readonly [number, number];
type StopKind = 'fish' | 'fire' | 'shop' | 'fight' | 'rest' | 'happening';

export interface Stop {
  id: string;
  kind: StopKind;
  /** where people call it */
  name: string;
  /** where the boat comes alongside (a dock end, a beach) */
  landing: V2;
  /** from the landing to the spot, last point = where they stand */
  walk: readonly V2[];
  /** facing while there */
  face: number;
  /** hero levels it suits (fights only) */
  band?: readonly [number, number];
  /** what they fight there */
  foe?: string;
  /** how many may use it at once */
  cap: number;
}

const yawTo = (a: V2, b: V2): number => Math.atan2(b[0] - a[0], b[1] - a[1]);

/** The stops, each on its island. Positions follow src/render/sites.ts, sitesSurface.ts and the NPC posts. */
export const STOPS: readonly Stop[] = ([
  { id: 'camp_dock', kind: 'fish', name: 'the camp dock', landing: [-50.6, 119.4], walk: [[-50.6, 119.4]], face: Math.PI / 4, cap: 1 },
  { id: 'camp_fire', kind: 'fire', name: 'the camp fire', landing: [-50.6, 119.4], walk: [[-50.6, 119.4], [-58.5, 111.5], [-64.5, 111.8], [-67.0, 108.8], [-67.6, 107.9]], face: yawTo([-67.6, 107.9], [-70, 105]), cap: 2 },
  { id: 'camp_beach', kind: 'fight', name: 'the camp beach', landing: [-56, 104], walk: [[-56, 104], [-58, 98.5]], face: yawTo([-58, 98.5], [-61, 95]), band: [1, 5], foe: 'Sand Scuttler', cap: 1 },
  { id: 'drift_west', kind: 'fight', name: 'the Driftwood beach', landing: [-115, 104], walk: [[-115, 104], [-112, 100]], face: yawTo([-112, 100], [-108, 96]), band: [1, 5], foe: 'Sand Scuttler', cap: 1 },
  { id: 'twin_palms', kind: 'rest', name: 'Twin Palms', landing: [-4, 134], walk: [[-4, 134], [-7, 130]], face: Math.PI, cap: 1 },
  { id: 'port_market', kind: 'shop', name: 'the Port Barnacle market', landing: [-8, -170.5], walk: [[-8, -170.5], [-8, -184.5], [-5.5, -190], [-4.6, -195.4]], face: yawTo([-4.6, -195.4], [-7, -198]), cap: 2 },
  { id: 'port_dock', kind: 'fish', name: 'the Port Barnacle pier', landing: [9, -170.5], walk: [[9, -171.2]], face: 0, cap: 1 },
  { id: 'stilt_dock', kind: 'fish', name: 'the Stiltwick dock', landing: [-200.5, -4], walk: [[-201, -4]], face: Math.PI / 2, cap: 1 },
  { id: 'lh_beach', kind: 'fight', name: 'the lighthouse beach', landing: [-128, -86], walk: [[-128, -86], [-128, -89]], face: yawTo([-128, -89], [-126, -95]), band: [3, 8], foe: 'Barnacle Bruiser', cap: 1 },
  { id: 'moss_dock', kind: 'fight', name: 'the Mossback landing', landing: [-3, 151], walk: [[-3, 151], [-3, 163.5], [-6, 168]], face: yawTo([-6, 168], [-10, 175]), band: [6, 11], foe: 'Mossback Skink', cap: 1 },
  { id: 'skull_jetty', kind: 'fight', name: 'Skull Cove', landing: [84.9, -47], walk: [[84.9, -47], [88, -56.5], [89, -60.5]], face: yawTo([89, -60.5], [91, -66]), band: [9, 14], foe: 'Gull Corsair', cap: 1 },
  { id: 'ember_dock', kind: 'fight', name: 'the Emberpeak landing', landing: [129.5, 22], walk: [[129.5, 22], [143, 22], [147.5, 25.5]], face: yawTo([147.5, 25.5], [152, 28]), band: [12, 20], foe: 'Cinder Crab', cap: 1 },
] satisfies Stop[]).map((s: Stop) => ({ ...s, landing: pin(s.landing), walk: s.walk.map((p) => pin(p)) }));
export const stopById = (id: string): Stop | undefined => STOPS.find((s) => s.id === id);

// ---------------------------------------------------------------------------------- the sea lanes

/** The sea's floor height under a point (src/world/terrain.ts upperAt): < 0 is water. */
export type Height = (x: number, z: number) => number;

const WET = -1.6;            // a boat floats where the floor is below this
const MAELSTROM = { x: 140, z: -145, r: 80 };
const SAIL_SPEED = 7.5;
const WALK_SPEED = 1.7;

/** open water along a segment (sampled every 3 m) */
export function clearWater(h: Height, a: V2, b: V2): boolean {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 3));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    if (h(x, z) > WET || Math.hypot(x - MAELSTROM.x, z - MAELSTROM.z) < MAELSTROM.r) return false;
  }
  return true;
}

/** A coarse graph of open-water waypoints, and paths through it. */
export class SeaLanes {
  readonly nodes: V2[] = [];
  private edges: number[][] = [];
  constructor(readonly h: Height) {
    for (let x = -230; x <= 230; x += 28) for (let z = -230; z <= 230; z += 28) {
      const ok = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([dx, dz]) => h(x + dx, z + dz) < -3) && Math.hypot(x - MAELSTROM.x, z - MAELSTROM.z) > MAELSTROM.r + 6;
      if (ok) this.nodes.push([x, z]);
    }
    this.edges = this.nodes.map(() => []);
    for (let i = 0; i < this.nodes.length; i++) for (let j = i + 1; j < this.nodes.length; j++) {
      const a = this.nodes[i], b = this.nodes[j];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 60 && clearWater(h, a, b)) { this.edges[i].push(j); this.edges[j].push(i); }
    }
  }

  private nearestClear(p: V2): number {
    let best = -1, bd = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i], d = Math.hypot(n[0] - p[0], n[1] - p[1]);
      if (d < bd && d < 120 && clearWater(this.h, p, n)) { bd = d; best = i; }
    }
    return best;
  }

  /** A way across open water from a to b (a and b included). Straight when it can be. */
  path(a: V2, b: V2): V2[] {
    if (clearWater(this.h, a, b)) return [a, b];
    const s = this.nearestClear(a), e = this.nearestClear(b);
    if (s < 0 || e < 0) return [a, b];
    // Dijkstra over a few hundred nodes, only when a leg begins
    const n = this.nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    dist[s] = 0;
    for (;;) {
      let u = -1, ud = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
      if (u < 0 || u === e) break;
      done[u] = 1;
      for (const v of this.edges[u]) {
        const w = ud + Math.hypot(this.nodes[u][0] - this.nodes[v][0], this.nodes[u][1] - this.nodes[v][1]);
        if (w < dist[v]) { dist[v] = w; prev[v] = u; }
      }
    }
    if (dist[e] === Infinity) return [a, b];
    const mid: V2[] = [];
    for (let u = e; u >= 0; u = prev[u]) mid.unshift(this.nodes[u]);
    const out: V2[] = [a, ...mid, b];
    // shortcut corners where the water allows
    for (let i = 0; i + 2 < out.length;) { if (clearWater(this.h, out[i], out[i + 2])) out.splice(i + 1, 1); else i++; }
    return out;
  }
}

/** Where a boat comes alongside a landing: the nearest open water 3 to 16 m off it. */
export function moorFor(h: Height, landing: V2): V2 | null {
  for (let r = 3; r <= 16; r += 1) {
    const n = Math.max(8, Math.round(r * 2.2));
    let best: V2 | null = null, bh = Infinity;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = landing[0] + Math.cos(a) * r, z = landing[1] + Math.sin(a) * r;
      const y = h(x, z);
      if (y < WET - 0.6 && y < bh) { bh = y; best = [x, z]; }
    }
    if (best) return best;
  }
  return null;
}

// ---------------------------------------------------------------------------------- the sailors

export type Mode = 'sail' | 'ashore' | 'do' | 'back';

export interface Foe { name: string; x: number; z: number; hp: number; age: number; dead: number; blows: number }

export interface Boat { x: number; z: number; yaw: number; speed: number; moored: boolean }

export interface SailorState {
  readonly def: SailorDef;
  level: number;
  x: number; z: number; yaw: number;
  /** m/s now (the rig's walk cycle) */
  speed: number;
  mode: Mode;
  doing: Doing;
  stop: Stop | null;
  readonly boat: Boat;
  foe: Foe | null;
  /** counts up on each swing (the rig watches it) */
  swings: number;
  /** seconds of a wave still to play */
  wave: number;
  /** seconds of a cheer still to play */
  cheer: number;
  wins: number;
  /** inside: the way being followed, where along it, and the time left at the stop */
  way: V2[]; seg: number; left: number;
  /** a happening called them: where, and until when */
  called: { x: number; z: number; until: number; name: string } | null;
  /** caught by a happening (the Ghost Tide holds one in the surf) until the hero frees them */
  held: boolean;
  /** last time they greeted the hero */
  greeted: number;
  /** the last two stops, not chosen again straight away */
  recent: string[];
}

export interface SailorEvent { kind: 'arrive' | 'won' | 'ding' | 'greet' | 'join'; who: SailorState; stop?: Stop }

export interface Facts { hx: number; hz: number; night: boolean; time: number }

const DO_SECS: Record<StopKind, [number, number]> = { fish: [70, 150], fire: [60, 140], shop: [40, 80], fight: [0, 0], rest: [60, 120], happening: [0, 0] };
const GREET_R = 11;
const GREET_EVERY = 150;
/** wins at fights for each level they gain */
const WINS_PER_LEVEL = 5;

export class Sailors {
  readonly list: SailorState[] = [];
  readonly events: SailorEvent[] = [];
  readonly lanes: SeaLanes;
  /** where each stop's boats moor */
  readonly moors = new Map<string, V2>();
  private rng: () => number;
  private time = 0;

  constructor(readonly h: Height, seed = 20261207, defs: readonly SailorDef[] = SAILORS) {
    this.rng = mulberry32(seed);
    this.lanes = new SeaLanes(h);
    for (const s of STOPS) { const m = moorFor(h, s.landing); if (m) this.moors.set(s.id, m); }
    for (const def of defs) {
      this.list.push({
        def, level: def.level, x: 0, z: 0, yaw: 0, speed: 0, mode: 'do', doing: 'rest', stop: null,
        boat: { x: 0, z: 0, yaw: 0, speed: 0, moored: true }, foe: null, swings: 0, wave: 0, cheer: 0, wins: 0,
        way: [], seg: 0, left: 0, called: null, held: false, greeted: -Infinity, recent: [],
      });
    }
    this.start();
  }

  // ------------------------------------------------------------ a fresh game
  /** Everyone somewhere sensible at the first frame; three about the camp. */
  private start(): void {
    const at: Record<string, [string, number]> = {
      marlo: ['camp_dock', 170], wim: ['camp_fire', 230], pem: ['stilt_dock', 100], sunny: ['port_market', 60],
      nell: ['moss_dock', 0], bram: ['lh_beach', 0], dax: ['ember_dock', 0],
    };
    for (const s of this.list) {
      const a = at[s.def.id];
      if (a) { this.placeAt(s, stopById(a[0])!, a[1]); continue; }
      // kaia: under sail from Twin Palms towards the camp beach, arriving in half a minute
      const from = this.moors.get('twin_palms') ?? [-6, 140];
      s.boat.x = from[0]; s.boat.z = from[1];
      this.sailTo(s, stopById('camp_beach')!);
    }
  }

  /** put a sailor at a stop, mid-way through it */
  private placeAt(s: SailorState, stop: Stop, secs: number): void {
    const m = this.moors.get(stop.id) ?? stop.landing, p = stop.walk[stop.walk.length - 1];
    s.boat.x = m[0]; s.boat.z = m[1]; s.boat.yaw = yawTo(m, stop.landing); s.boat.moored = true; s.boat.speed = 0;
    s.x = p[0]; s.z = p[1]; s.yaw = stop.face;
    s.stop = stop; s.recent.push(stop.id);
    this.begin(s, stop, secs || undefined);
  }

  private users(stop: Stop): number { return this.list.filter((o) => o.stop === stop).length; }

  /** the next stop: suits their level, has room, not one of the last two */
  pick(s: SailorState, facts: Facts): Stop {
    const opts: { st: Stop; w: number }[] = [];
    for (const st of STOPS) {
      if (s.recent.includes(st.id) || this.users(st) >= st.cap || !this.moors.has(st.id)) continue;
      if (st.band && (s.level < st.band[0] - 1 || s.level > st.band[1] + 3)) continue;
      let w = st.kind === 'fight' ? 3 : 2;
      if (facts.night && (st.kind === 'fire' || st.kind === 'shop')) w += 3;
      if (facts.night && st.kind === 'fight') w = 0.5;
      // the camp is home for the low levels: they come back often
      if (st.id.startsWith('camp') && s.level <= 6) w += 2;
      opts.push({ st, w });
    }
    if (!opts.length) return STOPS[0];
    let r = this.rng() * opts.reduce((a, o) => a + o.w, 0);
    for (const o of opts) { if ((r -= o.w) <= 0) return o.st; }
    return opts[opts.length - 1].st;
  }

  private sailTo(s: SailorState, stop: Stop): void {
    const m = this.moors.get(stop.id) ?? stop.landing;
    s.stop = stop; s.mode = 'sail'; s.doing = 'sail'; s.foe = null;
    s.recent.push(stop.id); if (s.recent.length > 2) s.recent.shift();
    s.way = this.lanes.path([s.boat.x, s.boat.z], m); s.seg = 0;
    s.boat.moored = false;
    s.x = s.boat.x; s.z = s.boat.z;
  }

  /** what happens at the stop, for how long */
  private begin(s: SailorState, stop: Stop, secs?: number): void {
    s.mode = 'do';
    s.doing = stop.kind === 'happening' ? 'happening' : stop.kind;
    const [a, b] = DO_SECS[stop.kind];
    s.left = secs ?? a + this.rng() * (b - a);
    if (stop.kind === 'fight') { s.left = 3 + Math.floor(this.rng() * 3); this.newFoe(s); } // foes to beat
  }

  private newFoe(s: SailorState): void {
    const st = s.stop!, a = s.yaw;
    // at a happening the foes are the happening's own: no staged one is drawn
    s.foe = { name: st.kind === 'happening' ? '' : st.foe ?? 'Sand Scuttler', x: s.x + Math.sin(a) * 1.9, z: s.z + Math.cos(a) * 1.9, hp: 1, age: 0, dead: -1, blows: 0 };
  }

  /** A happening calls: the nearest one or two who are free come to it. */
  summon(x: number, z: number, secs: number, name: string, max = 2): SailorState[] {
    const free = this.list.filter((s) => !s.called).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, max);
    for (const s of free) {
      s.called = { x, z, until: this.time + secs, name };
      const landing: V2 = [x, z];
      const st: Stop = { id: 'hap:' + name, kind: 'happening', name, landing, walk: [landing], face: 0, cap: 4 };
      const m = moorFor(this.h, landing);
      if (m) this.moors.set(st.id, m); else this.moors.set(st.id, landing);
      this.sailTo(s, st);
      this.events.push({ kind: 'join', who: s, stop: st });
    }
    return free;
  }
  /** A happening catches the nearest free sailor at (x, z): they are dragged there and held. */
  capture(x: number, z: number, secs: number, name: string): SailorState | null {
    const s = this.list.filter((o) => !o.called).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (!s) return null;
    const landing: V2 = [x, z];
    const st: Stop = { id: 'hap:' + name, kind: 'happening', name, landing, walk: [landing], face: 0, cap: 4 };
    const m = moorFor(this.h, landing) ?? landing;
    this.moors.set(st.id, m);
    s.called = { x, z, until: this.time + secs, name };
    s.held = true;
    s.stop = st; s.mode = 'do'; s.doing = 'happening'; s.foe = null; s.left = secs;
    s.boat.x = m[0]; s.boat.z = m[1]; s.boat.moored = true; s.boat.speed = 0; s.boat.yaw = yawTo(m, landing);
    s.x = x + 1.2; s.z = z; s.yaw = yawTo([s.x, s.z], m);
    return s;
  }

  /** The happening is over: those it called go back to their own business (the held cheer if saved). */
  release(saved = false): void {
    for (const s of this.list) {
      if (!s.called) continue;
      if (s.held && saved) s.cheer = 2.6;
      s.called = null; s.held = false;
      if (s.mode === 'do' && s.stop?.kind === 'happening') s.left = 0;
    }
  }

  step(dt: number, facts: Facts): void {
    this.time = facts.time;
    for (const s of this.list) this.stepOne(s, dt, facts);
  }

  private follow(s: SailorState, dt: number, speed: number, boat: boolean): boolean {
    const way = s.way;
    let move = speed * dt;
    while (move > 0 && s.seg < way.length - 1) {
      const b = way[s.seg + 1], px = boat ? s.boat.x : s.x, pz = boat ? s.boat.z : s.z;
      const dx = b[0] - px, dz = b[1] - pz, d = Math.hypot(dx, dz);
      if (d <= move) { move -= d; s.seg++; if (boat) { s.boat.x = b[0]; s.boat.z = b[1]; } else { s.x = b[0]; s.z = b[1]; } continue; }
      const k = move / d, yaw = Math.atan2(dx, dz);
      if (boat) { s.boat.x += dx * k; s.boat.z += dz * k; s.boat.yaw += wrap(yaw - s.boat.yaw) * Math.min(1, dt * 2.5); }
      else { s.x += dx * k; s.z += dz * k; s.yaw += wrap(yaw - s.yaw) * Math.min(1, dt * 8); }
      move = 0;
    }
    return s.seg >= way.length - 1;
  }

  private stepOne(s: SailorState, dt: number, f: Facts): void {
    s.wave = Math.max(0, s.wave - dt); s.cheer = Math.max(0, s.cheer - dt);
    if (s.called && this.time > s.called.until) { s.called = null; s.held = false; if (s.stop?.kind === 'happening') s.left = 0; }
    switch (s.mode) {
      case 'sail': {
        s.boat.speed = SAIL_SPEED;
        const done = this.follow(s, dt, SAIL_SPEED, true);
        s.x = s.boat.x; s.z = s.boat.z; s.yaw = s.boat.yaw; s.speed = 0;
        if (done) {
          const st = s.stop!;
          s.boat.moored = true; s.boat.speed = 0;
          s.boat.yaw = yawTo([s.boat.x, s.boat.z], st.landing);
          s.mode = 'ashore'; s.doing = 'walk';
          s.way = [[s.boat.x, s.boat.z], ...st.walk]; s.seg = 0;
        }
        break;
      }
      case 'ashore': {
        s.speed = WALK_SPEED;
        if (this.follow(s, dt, WALK_SPEED, false)) {
          s.speed = 0;
          const st = s.stop!;
          s.yaw = st.kind === 'happening' ? yawTo([s.x, s.z], [s.called?.x ?? s.x, (s.called?.z ?? s.z) + 1]) : st.face;
          this.events.push({ kind: 'arrive', who: s, stop: st });
          this.begin(s, st, st.kind === 'happening' ? Math.max(5, (s.called?.until ?? this.time) - this.time) : undefined);
        }
        break;
      }
      case 'do': {
        s.speed = 0;
        const st = s.stop!;
        s.yaw += wrap(st.face - s.yaw) * Math.min(1, dt * 3) * (st.kind === 'happening' ? 0 : 1);
        if (s.held) s.left = Math.max(s.left, 1);
        else if (st.kind === 'fight' || (st.kind === 'happening' && s.called)) this.fight(s, dt);
        else s.left -= dt;
        if (st.kind === 'happening' && !s.called) s.left = 0;
        if (s.left <= 0) {
          if (st.kind === 'fight') { s.wins++; this.events.push({ kind: 'won', who: s, stop: st }); s.cheer = 1.6; if (s.wins % WINS_PER_LEVEL === 0 && s.level < 20) { s.level++; this.events.push({ kind: 'ding', who: s }); } }
          s.foe = null;
          s.mode = 'back'; s.doing = 'walk';
          s.way = [...st.walk].reverse().concat([[s.boat.x, s.boat.z] as V2]); s.seg = 0;
        }
        break;
      }
      case 'back': {
        s.speed = WALK_SPEED;
        if (this.follow(s, dt, WALK_SPEED, false)) {
          s.x = s.boat.x; s.z = s.boat.z;
          this.sailTo(s, this.pick(s, f));
        }
        break;
      }
    }
    // a hero passing close: a wave and a hello (not mid-swing, not too often)
    const hd = Math.hypot(f.hx - s.x, f.hz - s.z);
    if (hd < GREET_R && this.time - s.greeted > GREET_EVERY && s.mode !== 'sail' && !s.held) {
      s.greeted = this.time; s.wave = 2.4;
      this.events.push({ kind: 'greet', who: s });
    }
  }

  /** a staged fight: a swing every so often, the foe goes down after a few, another comes */
  private fight(s: SailorState, dt: number): void {
    if (!s.foe) this.newFoe(s);
    const foe = s.foe!;
    foe.age += dt;
    if (foe.dead >= 0) {
      foe.dead += dt;
      if (foe.dead > 2.2) { if (s.stop?.kind === 'fight') s.left -= 1; this.newFoe(s); }
      return;
    }
    // swings on a beat of about 1.1 s; the foe snaps back now and then
    const beat = 1.1;
    if (Math.floor(foe.age / beat) !== Math.floor((foe.age - dt) / beat)) {
      s.swings++;
      foe.hp -= 0.18 + this.rng() * 0.12;
      if (this.rng() < 0.35) foe.blows++;
      if (foe.hp <= 0) { foe.hp = 0; foe.dead = 0; }
    }
    // face the foe
    s.yaw += wrap(Math.atan2(foe.x - s.x, foe.z - s.z) - s.yaw) * Math.min(1, dt * 6);
  }
}

function wrap(a: number): number { return Math.atan2(Math.sin(a), Math.cos(a)); }
