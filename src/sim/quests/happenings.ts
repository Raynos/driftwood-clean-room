// Happenings runtime: picks a suitable event every few minutes, runs it, pays out.
// Content (names, sites, courses) lives in content/happenings.ts.

import { Vector3 } from 'three';
import type { HappeningView, SimContext } from '../api';
import { questXp } from '../../data/balance';
import type { ItemId } from '../../data/items';
import { bossById, rosterById, type EnemyId } from '../../data/roster';
import { HAPPENINGS } from './content/happenings';
import type { SolidQuery } from '../../world/world';
import { slopeOf, spotProblem } from './positions';
import type { At, HappeningDef, HappeningSite, InteractDef } from './types';

/** What the runner needs from the quest system. */
export interface HappeningHost {
  readonly ctx: SimContext;
  toast(text: string, kind?: 'info' | 'good' | 'warn' | 'loot' | 'title'): void;
  grant(xp: number, dollars: number, items: readonly { item: ItemId; count?: number }[]): void;
  /** move a dynamic interactable (the whale cache) */
  place(id: string, x: number, y: number, z: number): void;
  setUsed(id: string, used: boolean): void;
  /** the galeRider side quest is active (storms spawn the rider below level 19 too) */
  wantsRider(): boolean;
  /** happenings start by themselves only once this is true (after the intro) */
  ready(): boolean;
}

export interface RaceRing { x: number; y: number; z: number; r: number; passed: boolean }
export interface WhaleState {
  /** current whale position (body centre) and heading */
  x: number; y: number; z: number; dirX: number; dirZ: number;
  /** straight path it swims along */
  path: { ax: number; az: number; bx: number; bz: number; y: number };
  /** 0..1 along the path */
  t: number;
  singing: boolean;
  /** where it sang: the cache lies on the ground below */
  cache: { x: number; y: number; z: number } | null;
}

const FIRST_DELAY = 150;
const RETRY = 20;
const STORM_R = 85;
const STORM_SPEED = 2.2;
const STORM_INSIDE_NEED = 40;
const RACE_RING_R = 7;
const RING_Y = 1.5;
const WHALE_Y = -112;
const WHALE_SWIM = 60;
const WHALE_SING_AT = 0.45;
export const WHALE_CACHE_ID = 'whale_cache';
/** how long (s) the next storm holds off from somebody who hunts its rider */
const RIDER_WAIT = 15;
/** how far off a happening may start (m): by boat or across the Deep, and on foot, where a site two isles off is only noise */
const CALLS = 150, CALLS_WALKER = 90;
/** one nobody came to is given up once the hero is this far off (m), or after this long (s); the next comes sooner */
const LEFT = 190, SNUBBED = 100, NEXT_SOON = 60;
/** a fight has at least this long to run when the hero gets there (s) */
const FIGHT_TIME = 80;
const AT_SEA: ReadonlySet<string> = new Set(['sail', 'swim', 'ride']);
const TAG = (id: string) => `hap:${id}`;

interface Run {
  def: HappeningDef;
  site: HappeningSite;
  t: number;
  x: number; z: number; r: number;
  progress: number;
  // combat
  ids: Set<number>;
  wave: number;
  killed: number;
  total: number;
  // storm
  vx: number; vz: number;
  inside: number;
  riderId: number | null;
  riderDead: boolean;
  // race
  rings: RaceRing[];
  ring: number;
  // dig
  dig: Set<string>;
  dug: number;
  // whale
  whale: WhaleState | null;
  found: boolean;
  /** the hero came for it: only then is losing it news */
  joined: boolean;
}

const lvlClamp = (l: number, band: [number, number]) => Math.max(band[0], Math.min(band[1], l));
const isFlyer = (id: EnemyId) => {
  const r = rosterById(id);
  const h = r ? r.habitat : bossById(id)?.habitat;
  return h === 'air' || h === 'deepair';
};

export class HappeningRunner {
  view: HappeningView | null = null;
  private run: Run | null = null;
  private cooldown = FIRST_DELAY;
  private stormFade = 0;
  private readonly tmp = new Vector3();

  constructor(private host: HappeningHost) {}

  private get ctx() { return this.host.ctx; }

  /** Dig spots and the whale cache: hidden until a happening shows them. */
  static dynamicDefs(): InteractDef[] {
    const out: InteractDef[] = [];
    for (const d of HAPPENINGS) {
      if (d.type !== 'dig') continue;
      for (const s of d.sites) (s.spots ?? []).forEach((at, i) => out.push({ id: `dig_${s.id}_${i + 1}`, kind: 'chest', at, prompt: 'Dig', happening: true, data: { model: 'digSpot' } }));
    }
    // placeholder spot; moved under the whale when it sings
    out.push({ id: WHALE_CACHE_ID, kind: 'chest', at: [-40, -64, 'deep'], prompt: 'Open', happening: true, data: { model: 'whaleCache' } });
    return out;
  }

  get active(): boolean { return this.run !== null; }
  get activeId(): string | null { return this.run?.def.id ?? null; }

  /** dynamic interactable currently shown */
  shows(id: string): boolean {
    const r = this.run;
    if (!r) return false;
    if (id === WHALE_CACHE_ID) return !!r.whale?.cache && !r.found;
    return r.dig.has(id);
  }

  raceRings(): readonly RaceRing[] | null { return this.run?.def.type === 'race' ? this.run.rings : null; }
  nextRing(): number { return this.run?.def.type === 'race' ? this.run.ring : -1; }
  /** where the running storm's rider is, or the storm's own middle */
  storm(): { x: number; y: number; z: number } | null {
    const r = this.run;
    if (r?.def.type !== 'storm') return null;
    const e = r.riderId === null ? null : this.ctx.combat.enemies.find((q) => q.id === r.riderId && q.alive);
    return e ? { x: e.pos.x, y: e.pos.y, z: e.pos.z } : { x: r.x, y: 0, z: r.z };
  }
  whale(): WhaleState | null { return this.run?.whale ?? null; }

  // ---- choosing ----------------------------------------------------------------------------

  private playerLayer(): 'surface' | 'deep' {
    const p = this.ctx.player.pos;
    return this.ctx.world.layerAt(p.x, p.y, p.z) === 'deep' ? 'deep' : 'surface';
  }

  private level(): number { return this.ctx.progress.sheet.level; }

  /** sites of a happening that suit the player right now, nearest first */
  candidates(def: HappeningDef, force = false): HappeningSite[] {
    const ctx = this.ctx, env = ctx.world.env, lvl = this.level();
    if (!force) {
      const layer = this.playerLayer();
      if (def.layer !== 'any' && def.layer !== layer) return [];
      if (def.night && !env.isNight) return [];
      if (def.needsLowTide && !(env.lowness > 0.7 && env.lowRemaining > 40)) return [];
      if (def.needsItem && !ctx.progress.has(def.needsItem)) return [];
      if (def.minLevel && lvl < def.minLevel) return [];
      if (def.type === 'race' && ctx.player.mode !== 'sail') return [];
    }
    const p = ctx.player.pos;
    const layer = this.playerLayer();
    const out: { s: HappeningSite; d: number }[] = [];
    for (const s of def.sites) {
      if (!force && (lvl < s.band[0] - 1 || lvl > s.band[1] + 4)) continue;
      let d = 0;
      if (s.at) {
        if (!force && (s.at[2] === 'deep') !== (layer === 'deep')) continue;
        d = Math.hypot(s.at[0] - p.x, s.at[1] - p.z);
        if (!force && d > (layer === 'deep' || AT_SEA.has(ctx.player.mode) ? CALLS : CALLS_WALKER)) continue;
      } else if (s.rings) {
        d = Math.hypot(s.rings[0][0] - p.x, s.rings[0][1] - p.z);
        if (!force && d > 200) continue;
      }
      out.push({ s, d });
    }
    out.sort((a, b) => a.d - b.d);
    return out.map((o) => o.s);
  }

  private pick(): boolean {
    const opts: { def: HappeningDef; site: HappeningSite }[] = [];
    for (const def of HAPPENINGS) {
      const c = this.candidates(def);
      if (c.length) opts.push({ def, site: c[0] });
    }
    if (!opts.length) return false;
    const storm = this.host.wantsRider() ? opts.find((o) => o.def.type === 'storm') : undefined;
    if (storm) return this.begin(storm.def, storm.site);
    const o = opts[Math.floor(this.ctx.rand() * opts.length) % opts.length];
    return this.begin(o.def, o.site);
  }

  /** Start a happening by id (debug, tests, set pieces). Ignores timing/suitability unless `strict`. */
  start(id: string, siteId?: string, strict = false): boolean {
    const def = HAPPENINGS.find((h) => h.id === id);
    if (!def) return false;
    if (this.run) this.end(false, true);
    const c = this.candidates(def, !strict);
    const site = siteId ? def.sites.find((s) => s.id === siteId) : c[0];
    if (!site) return false;
    return this.begin(def, site);
  }

  private begin(def: HappeningDef, site: HappeningSite): boolean {
    const ctx = this.ctx, p = ctx.player.pos;
    const run: Run = {
      def, site, t: 0, x: p.x, z: p.z, r: 40, progress: 0,
      ids: new Set(), wave: 0, killed: 0, total: (def.waves ?? 1) * (def.perWave ?? 0),
      vx: 0, vz: 0, inside: 0, riderId: null, riderDead: false,
      rings: [], ring: 0, dig: new Set(), dug: 0, whale: null, found: false, joined: false,
    };
    if (site.at) { run.x = site.at[0]; run.z = site.at[1]; }
    this.run = run;
    switch (def.type) {
      case 'storm': {
        const a = this.openWater(p.x, p.z, ctx.rand() * Math.PI * 2);
        run.x = clampCube(p.x + Math.cos(a) * 150);
        run.z = clampCube(p.z + Math.sin(a) * 150);
        const dx = p.x - run.x, dz = p.z - run.z, d = Math.hypot(dx, dz) || 1;
        run.vx = (dx / d) * STORM_SPEED; run.vz = (dz / d) * STORM_SPEED;
        run.r = STORM_R;
        const s = ctx.world.env.storm;
        s.active = true; s.x = run.x; s.z = run.z; s.r = STORM_R; s.intensity = 0;
        this.stormFade = 0;
        if (this.level() > 18 || this.host.wantsRider()) {
          const e = ctx.combat.spawn('galeRider', run.x, 30, run.z, { level: 20, tag: TAG(def.id), aggro: false, leash: 200 });
          run.riderId = e.id;
          run.ids.add(e.id);
        }
        break;
      }
      case 'ghosts': case 'raid': case 'swarm':
        run.r = 30;
        this.spawnWave(run);
        break;
      case 'dig':
        run.r = 18;
        (site.spots ?? []).forEach((_, i) => { const id = `dig_${site.id}_${i + 1}`; run.dig.add(id); this.host.setUsed(id, false); });
        break;
      case 'race': {
        run.rings = (site.rings ?? []).map(([x, z]) => ({ x, y: RING_Y, z, r: RACE_RING_R, passed: false }));
        run.x = run.rings[0]?.x ?? p.x; run.z = run.rings[0]?.z ?? p.z; run.r = 60;
        break;
      }
      case 'whale': {
        const a = ctx.rand() * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const ax = clampCube(p.x - c * 180), az = clampCube(p.z - s * 180);
        const bx = clampCube(p.x + c * 180), bz = clampCube(p.z + s * 180);
        run.whale = { x: ax, y: WHALE_Y, z: az, dirX: c, dirZ: s, path: { ax, az, bx, bz, y: WHALE_Y }, t: 0, singing: false, cache: null };
        run.r = 60;
        this.host.setUsed(WHALE_CACHE_ID, false);
        break;
      }
    }
    this.refreshView();
    ctx.bus.emit('happening:start', { id: def.id });
    ctx.bus.emit('sfx', { name: def.type === 'storm' ? 'thunder' : 'quest_start' });
    this.host.toast(`${def.name.replace(/!$/, '')}! ${def.text.replace('{site}', site.name)}`, 'info');
    return true;
  }

  /** The bearing nearest `a` with a clear sail of 150 m from here: a storm behind an island, or off the edge of the chart, cannot be sailed to. */
  private openWater(x: number, z: number, a: number): number {
    const T = this.ctx.world.terrain;
    let best = a, most = -1;
    for (let i = 0; i < 24; i++) {
      const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12);
      let far = 0;
      for (let d = 10; d <= 150; d += 5) {
        const X = x + Math.cos(b) * d, Z = z + Math.sin(b) * d;
        if (Math.abs(X) > 235 || Math.abs(Z) > 235) break;
        // (the water he stands in may be shoal; past it, a keel's depth at low tide)
        if (T.upperAt(X, Z) > -7) { if (d > 30) break; continue; }
        far = d;
      }
      if (far > most) { best = b; most = far; }
      if (far >= 150) break;
    }
    return best;
  }

  private spawnWave(run: Run): void {
    const ctx = this.ctx, site = run.site;
    const n = run.def.perWave ?? 3;
    const kinds = site.enemies ?? ['sandCrab'];
    const lvl = lvlClamp(this.level(), site.band);
    const taken: { x: number; z: number }[] = [];
    for (let i = 0; i < n; i++) {
      const id = kinds[(run.wave * n + i) % kinds.length];
      const at = openSpot(ctx, site.at!, (i / n) * Math.PI * 2 + ctx.rand() * 0.8, taken);
      taken.push(at);
      const e = ctx.combat.spawn(id, at.x, at.y + (isFlyer(id) ? 7 : 0), at.z, { level: lvl, tag: TAG(run.def.id), aggro: true, leash: 45 });
      run.ids.add(e.id);
    }
    run.wave++;
  }

  // ---- events ------------------------------------------------------------------------------

  onDeath(enemyId: number): void {
    const run = this.run;
    if (!run || !run.ids.has(enemyId)) return;
    run.ids.delete(enemyId);
    if (run.def.type === 'storm') {
      if (enemyId === run.riderId) run.riderDead = true;
    } else {
      run.killed++;
      if (run.ids.size === 0) {
        if (run.wave < (run.def.waves ?? 1)) this.spawnWave(run);
        else run.progress = 1;
      }
    }
    this.refreshView();
    if (run.progress >= 1 || run.riderDead) this.end(true);
  }

  /** a dynamic interactable was used; returns true if it belonged to the running happening */
  use(id: string): boolean {
    const run = this.run;
    if (!run) return false;
    if (run.dig.has(id)) {
      run.dig.delete(id);
      run.dug++;
      this.host.setUsed(id, true);
      const lvl = this.level();
      const pay = 8 + 3 * lvl, pearl = this.ctx.rand() < 0.35;
      this.host.grant(0, pay, pearl ? [{ item: 'pearl' }] : []);
      this.host.toast(`Treasure! ${pay} sand dollars${pearl ? ', a Sea Pearl' : ''}, and sand in your boots.`, 'loot');
      run.progress = run.dug / (run.dug + run.dig.size);
      this.refreshView();
      if (run.dig.size === 0) this.end(true);
      return true;
    }
    if (id === WHALE_CACHE_ID && run.whale?.cache && !run.found) {
      run.found = true;
      this.host.setUsed(id, true);
      this.host.grant(0, 0, [{ item: 'glowcap', count: 2 }, { item: 'pearl', count: 2 }]);
      run.progress = 1;
      this.end(true);
      return true;
    }
    return false;
  }

  // ---- per frame ---------------------------------------------------------------------------

  step(dt: number): void {
    const ctx = this.ctx;
    // storms fade out after their happening ends
    if (this.stormFade > 0) {
      const s = ctx.world.env.storm;
      this.stormFade -= dt;
      s.intensity = Math.max(0, s.intensity - dt / 8);
      if (this.stormFade <= 0 || s.intensity <= 0) { s.active = false; s.intensity = 0; this.stormFade = 0; }
    }
    const run = this.run;
    if (!run) {
      // a hunt for the Gale-Rider is not a wait for the weather
      if (this.host.wantsRider()) this.cooldown = Math.min(this.cooldown, RIDER_WAIT);
      this.cooldown -= dt;
      if (this.cooldown <= 0) {
        this.cooldown = RETRY;
        if (!ctx.combat.activeBoss && ctx.player.alive && this.host.ready()) this.pick();
      }
      return;
    }
    // no happening during a boss fight: one that is running is called off (no win, no loss)
    if (ctx.combat.activeBoss) {
      this.host.toast(`The ${run.def.name} breaks up: something bigger is here.`, 'warn');
      this.end(false, true);
      return;
    }
    run.t += dt;
    const p = ctx.player.pos, env = ctx.world.env;
    if (!run.joined && (run.progress > 0 || run.killed > 0 || (run.def.type !== 'storm' && run.def.type !== 'whale' && Math.hypot(p.x - run.x, p.z - run.z) < run.r + 15))) {
      run.joined = true;
      // whoever comes gets the time to win it, however long the walk was
      if (run.def.perWave) run.t = Math.min(run.t, run.def.duration - FIGHT_TIME);
    }
    // nobody is coming: it ends without a word, and does not hold up the next
    if (!run.joined && (run.def.perWave || run.def.type === 'dig' || run.def.type === 'race')) {
      const d = Math.hypot(p.x - run.x, p.z - run.z);
      if (d > LEFT || (run.t > SNUBBED && d > run.r + 40)) { this.end(false); this.cooldown = NEXT_SOON; return; }
    }
    switch (run.def.type) {
      case 'storm': {
        run.x = clampCube(run.x + run.vx * dt);
        run.z = clampCube(run.z + run.vz * dt);
        const s = env.storm, dur = run.def.duration;
        // her storm does not blow out in the middle of the fight
        const rider = run.riderId === null ? null : ctx.combat.enemies.find((e) => e.id === run.riderId && e.alive);
        if (rider && Math.hypot(rider.pos.x - p.x, rider.pos.z - p.z) < 70) run.t = Math.min(run.t, dur - 16);
        s.active = true; s.x = run.x; s.z = run.z; s.r = run.r;
        s.intensity = Math.min(1, run.t / 20, Math.max(0, (dur - run.t) / 15));
        const inside = Math.hypot(p.x - run.x, p.z - run.z) < run.r * 0.85 && p.y > -12 && AT_SEA.has(ctx.player.mode); // ("ride it out at sea")
        if (inside) run.inside += dt;
        run.progress = run.riderId !== null ? (run.riderDead ? 1 : 0) : Math.min(1, run.inside / STORM_INSIDE_NEED);
        if (run.progress >= 1) { this.end(true); return; }
        break;
      }
      case 'ghosts':
        if (!env.isNight) { this.end(false); return; }
        break;
      case 'dig':
        if (env.lowness < 0.2) { this.end(false); return; }
        break;
      case 'race': {
        const ring = run.rings[run.ring];
        if (ring && Math.hypot(p.x - ring.x, p.z - ring.z) < ring.r && Math.abs(p.y - ring.y) < 6) {
          ring.passed = true;
          run.ring++;
          ctx.bus.emit('sfx', { name: run.ring >= run.rings.length ? 'quest_done' : 'quest_step', pos: this.tmp.set(ring.x, ring.y, ring.z) });
          run.progress = run.ring / run.rings.length;
          if (run.ring >= run.rings.length) { this.end(true); return; }
          const nx = run.rings[run.ring];
          run.x = nx.x; run.z = nx.z;
        }
        break;
      }
      case 'whale': {
        const w = run.whale!;
        w.t = Math.min(1, run.t / WHALE_SWIM);
        w.x = w.path.ax + (w.path.bx - w.path.ax) * w.t;
        w.z = w.path.az + (w.path.bz - w.path.az) * w.t;
        w.singing = w.t >= WHALE_SING_AT && w.t < WHALE_SING_AT + 0.12;
        if (!w.cache && w.t >= WHALE_SING_AT) {
          const c = findDeepGround(ctx, w.x, w.z) ?? findDeepGround(ctx, p.x, p.z) ?? { x: p.x, z: p.z };
          const y = ctx.world.groundAt(c.x, c.z, -100);
          w.cache = { x: c.x, y, z: c.z };
          this.host.place(WHALE_CACHE_ID, c.x, y, c.z);
          run.x = c.x; run.z = c.z; run.r = 12;
          ctx.bus.emit('sfx', { name: 'geyser', pos: this.tmp.set(w.x, w.y, w.z) });
          this.host.toast('The whale sings! Something drifts down to the sand below it.', 'info');
        }
        break;
      }
    }
    if (run.t >= run.def.duration) { this.end(false); return; }
    this.refreshView();
  }

  private refreshView(): void {
    const run = this.run;
    if (!run) { this.view = null; return; }
    const v = this.view ?? (this.view = { id: '', name: '', text: '', x: 0, z: 0, r: 0, remaining: 0, progress: 0 });
    v.id = run.def.id;
    v.name = run.def.name;
    v.text = run.def.text.replace('{site}', run.site.name);
    v.x = run.x; v.z = run.z; v.r = run.r;
    v.remaining = Math.max(0, run.def.duration - run.t);
    const t = run.def.type;
    v.tally = t === 'race' ? `${run.ring} of ${run.rings.length} rings` : t === 'dig' ? `${run.dug} of ${run.dug + run.dig.size} dug`
      : run.total > 0 ? `${Math.min(run.killed, run.total)} of ${run.total} beaten` : t === 'storm' ? (run.inside > 0 ? 'riding it out' : 'sail into it') : run.whale ? (run.whale.singing ? 'she sings: look below' : 'follow her') : '';
    v.progress = run.total > 0 && run.def.type !== 'storm' ? run.killed / run.total : run.progress;
  }

  /** end the running happening; `silent` skips rewards and toasts (deserialize, restarts) */
  end(success: boolean, silent = false): void {
    const run = this.run;
    if (!run) return;
    this.run = null;
    this.view = null;
    const ctx = this.ctx;
    ctx.combat.clearTag(TAG(run.def.id));
    for (const id of run.dig) this.host.setUsed(id, true);
    if (run.def.type === 'storm') this.stormFade = 8;
    this.cooldown = 180 + ctx.rand() * 120;
    if (silent) {
      if (run.def.type === 'storm') { ctx.world.env.storm.active = false; ctx.world.env.storm.intensity = 0; this.stormFade = 0; }
      return;
    }
    const lvl = this.level(), dollars = 25 + 10 * lvl, items: { item: ItemId; count?: number }[] = [];
    if (success) switch (run.def.type) {
      case 'storm': items.push({ item: 'stormglass' }); break;
      case 'ghosts': items.push({ item: 'ghostRope' }); break;
      case 'raid': items.push({ item: 'gingerFizz' }); break;
      case 'swarm': items.push({ item: 'coconut', count: 2 }); break;
      case 'race': items.push({ item: 'pearl', count: 2 }); break;
      default: break;
    }
    ctx.bus.emit('happening:end', { id: run.def.id, success, joined: success || run.joined, ...(success ? { dollars, items } : {}) });
    if (success) {
      this.host.grant(Math.round(questXp(lvl) * 0.25), dollars, items);
      ctx.bus.emit('sfx', { name: 'quest_done' });
      this.host.toast(run.def.successText, 'good');
    } else if (run.joined) {
      ctx.bus.emit('sfx', { name: 'ui_deny' });
      this.host.toast(run.def.failText, 'warn');
    }
  }

  serialize(): { cooldown: number } { return { cooldown: Math.round(this.cooldown) }; }
  deserialize(d: { cooldown?: unknown } | undefined): void {
    this.end(false, true);
    this.cooldown = typeof d?.cooldown === 'number' && isFinite(d.cooldown) ? Math.max(30, d.cooldown) : FIRST_DELAY;
  }
}

/** foes of one wave stand this far apart, or one blow takes them all */
const APART = 2.4;
/**
 * Open ground for one of a wave, 6 to 14 m off the middle of the place, toward `a` if there is room there: on the
 * land itself (never on a roof over it), clear of anything solid, near the middle's own height and in sight of it.
 */
export function openSpot(ctx: SimContext, at: At, a: number, taken: readonly { x: number; z: number }[]): { x: number; y: number; z: number } {
  const W = ctx.world, T = W.terrain, S = (W as { solids?: SolidQuery | null }).solids, deep = at[2] === 'deep';
  const land = (x: number, z: number) => (deep ? T.lowerAt(x, z) : T.upperAt(x, z));
  const y0 = land(at[0], at[1]), stand = (x: number, z: number) => W.groundAt(x, z, land(x, z) + 1.2);
  let near: { x: number; y: number; z: number } | null = null;
  for (const r of [9, 7, 11, 5.5, 14, 4]) for (let k = 0; k < 16; k++) {
    const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8), x = at[0] + Math.cos(b) * r, z = at[1] + Math.sin(b) * r, g = land(x, z);
    if (!(g > -Infinity) || (!deep && g < 0.6) || Math.abs(g - y0) > 4 || slopeOf(W, at[2], x, z) > 0.6) continue;
    const y = stand(x, z);
    if (Math.abs(y - g) > 1 || S?.overlapSphere?.(x, y + 1, z, 0.55)) continue;
    if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < APART)) continue;
    near ??= { x, y, z };
    const dx = x - at[0], dy = y - y0, dz = z - at[1], d = Math.hypot(dx, dy, dz);
    if (W.raycast(at[0], y0 + 1.6, at[1], dx / d, dy / d, dz / d, d - 0.5)) continue;
    return { x, y, z };
  }
  if (near) return near;
  const i = taken.length, x = at[0] + Math.cos(i * 2.4) * (i ? 2.6 : 0), z = at[1] + Math.sin(i * 2.4) * (i ? 2.6 : 0);
  return { x, y: stand(x, z), z };
}

function clampCube(v: number): number { return Math.max(-235, Math.min(235, v)); }

/** a dry, flat Dry Deep spot near (x, z), or null */
function findDeepGround(ctx: SimContext, x: number, z: number): { x: number; z: number } | null {
  for (let r = 0; r <= 30; r += 3) {
    const n = Math.max(1, r * 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = Math.round(x + r * Math.cos(a)), pz = Math.round(z + r * Math.sin(a));
      if (!spotProblem(ctx.world, [px, pz, 'deep'])) return { x: px, z: pz };
    }
  }
  return null;
}
