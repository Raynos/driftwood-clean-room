// Fights the main quest starts itself: the gull's nest, the eels round each net, the crawlers each lantern
// draws, the ghost tide. Two sorts:
//
//   - a step's own fight (`quest`, `step`): the step has a trigger objective '<id>:beaten'. It starts when
//     the hero is close, and starts over if they fall, leave, or load a save in the middle of it, so the
//     quest can never be left waiting for a fight that is gone.
//   - an ambush (`on`): using that thing starts it, once. Nothing waits for it.

import { Vector3 } from 'three';
import type { SimContext } from '../api';
import type { EnemyId } from '../../data/roster';
import { snap } from './positions';
import type { At } from './types';
import { pin } from '../../world/layout';

export interface WaveFoe { enemy: EnemyId; n: number; elite?: boolean; rare?: boolean }

export interface EncounterDef {
  id: string;
  quest: string;
  /** a step's own fight */
  step?: number;
  /** ... which only starts once this interactable has been used */
  after?: string;
  /** an ambush: using any of these starts it */
  on?: readonly string[];
  /** where it happens (an interactable's id); an ambush happens at the thing used */
  at?: string;
  /** ... or a place of its own */
  spot?: At;
  /** they all come from one side: the bearing from the middle (rad), and how wide the front is */
  from?: { a: number; wide: number };
  /** how near the hero must come (m) */
  r?: number;
  level: number;
  /** night falls first, and stays until it is over (the drowned fade in daylight) */
  night?: boolean;
  waves: readonly (readonly WaveFoe[])[];
  /** how far out they appear (m) */
  ring: number;
  /** where they appear: standing on the ground, or off it at the anchor's own height (swimmers, flyers) */
  where: 'ground' | 'around';
}

export const ENCOUNTERS: readonly EncounterDef[] = [
  {
    id: 'nest', quest: 'mq02_boat', step: 0, after: 'sailcloth_nest', at: 'sailcloth_nest', r: 16, level: 2, ring: 5, where: 'around',
    waves: [[{ enemy: 'biscuitGull', n: 1, elite: true, rare: true }]],
  },
  {
    id: 'ghosts', quest: 'mq05_lamp', step: 2, spot: pin([-155, -100, 'land'] as const), r: 17, level: 6, night: true, ring: 9, where: 'ground',
    // out of the sea, up the aisle of the lost ship's ribs (render/sitesGrown.ts)
    from: { a: -Math.PI / 2, wide: 0.9 },
    waves: [[{ enemy: 'lostSailor', n: 3 }], [{ enemy: 'lostSailor', n: 3 }], [{ enemy: 'lostSailor', n: 1, elite: true, rare: true }, { enemy: 'lostSailor', n: 2 }]],
  },
  { id: 'eels', quest: 'mq06_skimmer', on: ['net_1', 'net_2', 'net_3', 'net_4'], level: 8, ring: 6, where: 'around', waves: [[{ enemy: 'reefEel', n: 2 }]] },
  {
    id: 'lantern', quest: 'mq08_beacons', on: ['beacon_falls', 'beacon_kelp', 'beacon_dunes'], level: 11, ring: 9, where: 'ground',
    waves: [[{ enemy: 'glowCrawler', n: 3 }], [{ enemy: 'glowCrawler', n: 2 }, { enemy: 'coralGolem', n: 1 }]],
  },
];

export const encounterTag = (id: string) => `story:${id}`;
/** seconds between one wave falling and the next coming */
const GAP = 1.6;
/** the middle of the night, and how much of a day passes in a second while it falls */
const MIDNIGHT = 0.9, NIGHTFALL = 0.12;
/** the hero this far off has left (m) */
const LEAVE = 45;
/** how far the wild camps keep from a fight with its own ground (m) */
const CLEAR = 48;

export interface EncounterHost {
  ctx: SimContext;
  /** is this step's fight still to be won? */
  wants(e: EncounterDef): boolean;
  questOn(id: string): boolean;
  /** where an interactable is */
  at(id: string): Vector3 | null;
}

interface Run { def: EncounterDef; at: Vector3; wave: number; wait: number; ids: Set<number> }

export class EncounterRunner {
  private run: Run | null = null;
  private pollT = 0;
  private cleared = false;

  constructor(private host: EncounterHost) {
    host.ctx.bus.on('interact', ({ id }) => {
      const def = ENCOUNTERS.find((e) => e.on?.includes(id));
      const at = def && host.at(id);
      // a second ambush does not interrupt the first
      if (def && at && !this.run && host.questOn(def.quest)) this.begin(def, at);
    });
    // one that fell in the sea or was swept off is gone too: the fight never waits for it
    host.ctx.bus.on('enemy:remove', ({ id }) => this.onDeath(id));
  }

  /** the fight going on now, and which wave of it, for barks and the HUD */
  get active(): { id: string; wave: number; waves: number } | null {
    return this.run && { id: this.run.def.id, wave: this.run.wave, waves: this.run.def.waves.length };
  }

  step(dt: number): void {
    const { ctx } = this.host, run = this.run;
    if (!run) {
      if ((this.pollT += dt) < 0.25) return;
      this.pollT = 0;
      if (!ctx.player.alive) return;
      let clear: { x: number; z: number; r: number } | null = null;
      for (const e of ENCOUNTERS) {
        if (e.step === undefined) continue;
        const at = this.placeOf(e);
        // no wild camp walks in on a fight that has a beach to itself
        if (at && e.spot && this.host.wants(e)) { clear = { x: at.x, z: at.z, r: CLEAR }; ctx.combat.keepClear?.(clear); this.cleared = true; }
        if (at && at.distanceTo(ctx.player.pos) < (e.r ?? 15) && this.host.wants(e)) { this.begin(e, at); return; }
      }
      if (this.cleared && !clear) { this.cleared = false; ctx.combat.keepClear?.(null); }
      return;
    }
    if (!ctx.player.alive || run.at.distanceTo(ctx.player.pos) > LEAVE) { this.stop(); return; }
    if (run.def.night) {
      const left = (MIDNIGHT - ctx.world.env.dayPhase + 1) % 1;
      // past midnight (left near 1) hold it there; before it, let the day run out
      if (left > 0.004 && left < 0.95) { ctx.world.env.dayPhase = (ctx.world.env.dayPhase + Math.min(left, NIGHTFALL * dt)) % 1; if (run.wave === 0) return; }
    }
    if (run.ids.size > 0) return;
    if (run.wave >= run.def.waves.length) {
      this.stop();
      if (run.def.step !== undefined) ctx.bus.emit('trigger', { id: `${run.def.id}:beaten` });
      return;
    }
    if ((run.wait -= dt) <= 0) this.spawn(run);
  }

  /** where a step's own fight is */
  placeOf(e: EncounterDef): Vector3 | null { return e.spot ? snap(this.host.ctx.world, e.spot) : e.at ? this.host.at(e.at) : null; }

  onDeath(id: number): void {
    const r = this.run;
    if (r?.ids.delete(id) && r.ids.size === 0) r.wait = GAP;
  }

  private begin(def: EncounterDef, at: Vector3): void {
    this.run = { def, at: at.clone(), wave: 0, wait: 0.7, ids: new Set() };
    this.host.ctx.bus.emit('trigger', { id: `${def.id}:start` });
  }

  private stop(): void {
    if (this.run) this.host.ctx.combat.clearTag(encounterTag(this.run.def.id));
    this.run = null;
  }

  private spawn(run: Run): void {
    const { ctx } = this.host, { def, at } = run;
    const foes = def.waves[run.wave++].flatMap((w) => Array.from({ length: w.n }, () => w));
    const turn = ctx.rand() * Math.PI * 2;
    foes.forEach((w, i) => {
      const a = def.from ? def.from.a + (foes.length > 1 ? i / (foes.length - 1) - 0.5 : 0) * def.from.wide : turn + (i / foes.length) * Math.PI * 2;
      const p = this.spot(def, at, a);
      const e = ctx.combat.spawn(w.enemy, p.x, p.y, p.z, { level: def.level, elite: w.elite, rare: w.rare, tag: encounterTag(def.id), aggro: true, leash: LEAVE });
      run.ids.add(e.id);
    });
  }

  /** somewhere on the ring it can stand (or swim), on the hero's own floor; closer in when the ring hangs over a cliff */
  private spot(def: EncounterDef, at: Vector3, a: number): Vector3 {
    const W = this.host.ctx.world, P = this.host.ctx.player.pos;
    // (the anchor may be the top of a lantern: foes on another level could never be reached)
    const y = Math.hypot(P.x - at.x, P.z - at.z) < 12 && Math.abs(P.y - at.y) < 6 ? P.y : at.y;
    let best: Vector3 | null = null, off = Infinity;
    for (const k of [1, 0.7, 0.45, 0.3]) for (const turn of [0, 0.5, -0.5, 1, -1]) {
      const x = at.x + Math.sin(a + turn) * def.ring * k, z = at.z + Math.cos(a + turn) * def.ring * k;
      const g = W.groundAt(x, z, at.y + 2);
      if (def.where === 'around') { if (g < at.y + 1.2) return new Vector3(x, at.y + 1.8, z); continue; }
      const f = W.groundAt(x, z, y + 1.5), d = Math.abs(f - y);
      if (d < 1.6) return new Vector3(x, f + 0.2, z);
      if (d < off) { off = d; best = new Vector3(x, f + 0.2, z); }
    }
    return best && off < 4 ? best : new Vector3(at.x, at.y + 0.5, at.z);
  }
}
