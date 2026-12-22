// Deterministic spawn slots for the whole zone, plus activation around the player.
//
// Layout: for every banded place and every habitat present in it, sample valid points on a grid,
// then place camp centres by farthest-point sampling until every valid point is within COVER metres
// of a camp. Camps get 2-4 slots of one roster type. Named elites and lair bosses get fixed slots.

import type { World } from '../api';
import type { Terrain } from '../../world/terrain';
import { inTrenchMassif } from '../../world/terrain';
import { CEIL, PADS, pin, PLACES, type PlaceDef } from '../../world/layout';
import { rng } from '../../world/noise';
import { RARE_CHANCE } from '../../data/balance';
import { bossById, ROSTER, type EnemyId, type Habitat, type RosterEntry } from '../../data/roster';
import { DEFS } from './defs';
import type { Combat } from './index';
import type { Enemy } from './enemy';
import type { SlotDef } from './types';

/** Max distance (m) from any valid point of a habitat in a place to a camp centre. */
const COVER = 34;
/** Natural slots in the whole zone (lairs included). 200: about 3/4 of walk/swim ground within 35 m of a camp. */
export const SLOT_BUDGET = 200;
/** Each banded place's share of SLOT_BUDGET (the lairs take the rest), before QUEST_MIN's top-ups and the
 *  PINNED_CAMPS. Fixed here, so the ground of one place never takes slots from another: the shares are what the
 *  one zone-wide farthest-point pass gave each place when it last ran (2026-12-08). A place not listed gets one
 *  camp of each of its types. */
export const PLACE_SLOTS: Readonly<Record<string, number>> = {
  driftwood: 9, sands: 9, wreck: 11, stiltreef: 5, lighthouse: 6, shoals: 7, cutthroat: 4, turtle: 4, crown: 4,
  skull: 4, maelstrom: 2, ember: 16, twinpalms: 4, mossback: 6, stormwatch: 4, teeth: 2, lastlight: 2, hermit: 2,
  coral: 12, kelpshelf: 10, trench: 4, dunes: 6, falls: 6, kelpwood: 14, fleet: 6, keep: 3, forge: 5,
  bonefields: 5, hollow: 10, quarry: 4, palace: 6,
};
const GRID = 6;
export const ACTIVATE_R = 75;
export const DESPAWN_R = 110;
export const MAX_LIVE = 32;
export const RESPAWN_CLEAR = 30;
/** From band 7 on, a wild foe now and then comes as an elite wearing an affix (Swift, Molten, Warded, Frenzied:
 *  affix.ts), so the affixes are met in the world and not only in a quest's script. */
export const ELITE_BAND = 7;
export const ELITE_CHANCE = 0.08;
/** [place, enemy, minimum slots]: quest targets that must be on hand (mq01, mq03) */
const QUEST_MIN: readonly [string, string, number][] = [['driftwood', 'sandCrab', 6], ['lighthouse', 'bilgeDeckhand', 4], ['lighthouse', 'barnacleBruiser', 3]];

interface Lair { defId: EnemyId; x: number; z: number; y?: number; layer: 'upper' | 'lower' | 'water'; kind: 'elite' | 'boss'; echoOnly?: boolean; place?: string }
/** Fixed lairs; those on land stand with their islands. Gale-Rider has none: a storm happening spawns it. */
export const LAIRS: Lair[] = ([
  { defId: 'oldPincer', x: -104, z: 112, layer: 'upper', kind: 'elite' },      // tidepool on Driftwood's west beach
  { defId: 'mossKing', x: 4, z: 205, layer: 'upper', kind: 'elite' },          // Mossback ruins pad
  { defId: 'emberTyrant', x: 213, z: 5, layer: 'upper', kind: 'boss' },        // Emberpeak crater
  { defId: 'hollowMother', x: -195, z: 195, layer: 'lower', kind: 'elite' },   // Anglers' Hollow, the Dry Deep
  { defId: 'rustjaw', x: -172, z: 52, y: -2.6, layer: 'upper', kind: 'boss' },  // the Marigold's wreck floor
  { defId: 'admiralMaw', x: 140, z: -145, y: -120, layer: 'lower', kind: 'boss' }, // Maelstrom Keep mesa top
  { defId: 'pearlWarden', x: 165, z: 165, layer: 'water', kind: 'boss' },      // Sunken Palace chamber
  // echo only: Scuttle's ship is gone after the main quest, so his echo haunts the corsairs' Skull Cove camp
  { defId: 'captainScuttle', x: 91, z: -66, layer: 'upper', kind: 'boss', echoOnly: true, place: 'skull' },
] satisfies Lair[]).map((l: Lair) => { if (l.layer !== 'upper') return l; const [x, z] = pin([l.x, l.z]); return { ...l, x, z }; });

/** Camps set by hand, laid after the generated camps and the lairs (so none of those move): a spot the
 *  generator can't be trusted to find. Each member stands where it is written; a spot must be valid ground
 *  for the habitat in the place, and a player must walk to it (tests/combat-camps.test.ts walks it). */
interface HandCamp { defId: EnemyId; place: string; at: readonly (readonly [number, number])[]; why: string }
/** (every hand-set camp is on an island) */
const onLand = (c: HandCamp): HandCamp => ({ ...c, at: c.at.map((p) => pin(p)) });
export const PINNED_CAMPS: HandCamp[] = ([
  // Snapvines flank the head of the jungle steps on the Mossback terrace and spit at climbers: the only
  // other vines grow on the summit, where few go
  { defId: 'snapvine', place: 'mossback', at: [[12, 192], [14.5, 195]], why: 'the jungle steps' },
  // The Last Bell asks for three anglers: the place's own share is two, and none come back while the hero stands by
  { defId: 'trenchAngler', place: 'lastlight', at: [[218, 244]], why: 'sq_lastlight: the south shore' },
] satisfies HandCamp[]).map(onLand);

/** Generated camps set down by hand where the generator's spot can't hold a fight (the rest keep theirs: only these
 *  slots' positions change, after the draw). Each member stands at its point, in order. */
export const MOVED_CAMPS: HandCamp[] = ([
  // the gunners stood at the very edge of Cutthroat Point, where the port's safe ground begins: a Powder Monkey
  // backing off to aim stepped into the town and gave up the fight. Up on the point's knoll, inside the wild ground
  { defId: 'powderMonkey', place: 'cutthroat', at: [[39, -203], [40, -205], [38, -202], [39, -205]], why: 'off the port\'s safe edge' },
] satisfies HandCamp[]).map(onLand);

type Cand = { x: number; y: number; z: number };

function slope(T: Terrain, lower: boolean, x: number, z: number): number {
  const f = lower ? (a: number, b: number) => T.lowerAt(a, b) : (a: number, b: number) => T.upperAt(a, b);
  const hx = f(x + 1, z) - f(x - 1, z), hz = f(x, z + 1) - f(x, z - 1);
  const s = Math.hypot(hx, hz) / 2;
  return Number.isFinite(s) ? s : Infinity;
}

/** A valid spawn point for a habitat inside a place, or null. */
export function validPoint(w: World, place: PlaceDef, hab: Habitat, x: number, z: number): Cand | null {
  const T = w.terrain, sea = w.sea;
  if (Math.hypot(x - place.x, z - place.z) > place.r) return null;
  if (Math.abs(x) > 246 || Math.abs(z) > 246) return null;
  let y: number;
  switch (hab) {
    case 'land': {
      const u = T.upperAt(x, z);
      if (!(u > 1.6) || slope(T, false, x, z) >= 0.6) return null;
      for (const p of PADS) if (p.layer === 'upper' && Math.hypot(x - p.x, z - p.z) < p.r + 3) return null;
      y = u;
      if (w.placeAt(x, y + 0.5, z)?.id !== place.id) return null;
      return { x, y, z };
    }
    case 'deep': {
      const l = T.lowerAt(x, z);
      if (!(l < CEIL - 10) || slope(T, true, x, z) >= 0.6) return null;
      if (inTrenchMassif(x, z) || sea.inWater(x, l + 0.5, z)) return null;
      for (const p of PADS) {
        if (p.layer !== 'lower') continue;
        const d = Math.hypot(x - p.x, z - p.z);
        // the Keep's courtyard is the pad itself: allow its outer ring, keep the Admiral's centre clear
        if (place.id === 'keep' && Math.abs(p.x - 140) < 1 && Math.abs(p.z + 145) < 1) { if (d < 14) return null; continue; }
        if (d < p.r + 3) return null;
      }
      y = l;
      if (w.placeAt(x, y + 0.5, z)?.id !== place.id) return null;
      return { x, y, z };
    }
    case 'water': {
      const f = sea.floorAt(x, z);
      const depth = 0 - f;
      if (depth < 2.5 || sea.inHole(x, z)) return null;
      if (place.layer === 'surface') y = Math.max(f + 1.2, -4);
      else y = f + Math.max(2, Math.min(depth * 0.3, inTrenchMassif(x, z) ? 8 : 10));
      if (y > -1.2) return null;
      if (!sea.inWater(x, y, z)) return null;
      if (w.placeAt(x, y, z)?.id !== place.id) return null;
      return { x, y, z };
    }
    case 'air': {
      const u = T.upperAt(x, z);
      const base = Math.max(u, 0);
      if (w.placeAt(x, base + 0.5, z)?.id !== place.id) return null;
      return { x, y: base + 8, z };
    }
    case 'deepair': {
      const l = T.lowerAt(x, z);
      if (!(l < CEIL - 10) || inTrenchMassif(x, z)) return null;
      const u = T.upperAt(x, z);
      const top = (u > -Infinity ? Math.min(T.rootAt(x, z), CEIL) : CEIL) - 1.2;
      if (top - l < 9) return null;
      if (w.placeAt(x, l + 0.5, z)?.id !== place.id) return null;
      return { x, y: l + 3.5, z };
    }
  }
}

function sample(w: World, place: PlaceDef, hab: Habitat, grid = GRID): Cand[] {
  const out: Cand[] = [];
  const x0 = Math.ceil((place.x - place.r) / grid) * grid, z0 = Math.ceil((place.z - place.r) / grid) * grid;
  for (let z = z0; z <= place.z + place.r; z += grid) {
    for (let x = x0; x <= place.x + place.r; x += grid) {
      const p = validPoint(w, place, hab, x, z);
      if (p) out.push(p);
    }
  }
  return out;
}

const cache = new WeakMap<Terrain, SlotDef[]>();

interface GCand extends Cand { place: PlaceDef; hab: Habitat }

function candidates(w: World): { all: GCand[]; byKey: Map<string, GCand[]>; entriesOf: Map<string, RosterEntry[]> } {
  const all: GCand[] = [];
  const byKey = new Map<string, GCand[]>();
  const entriesOf = new Map<string, RosterEntry[]>();
  for (const place of PLACES as readonly PlaceDef[]) {
    if (!place.band || place.safe || place.id === 'throne') continue;
    const entries = (ROSTER as readonly RosterEntry[]).filter((r) => (r.places as readonly string[]).includes(place.id));
    if (!entries.length) continue;
    entriesOf.set(place.id, entries);
    for (const hab of new Set(entries.map((r) => r.habitat))) {
      let pts = sample(w, place, hab);
      if (pts.length < 3) pts = sample(w, place, hab, 2); // tiny habitats (reef tops, a sandbar) need a finer look
      const list = pts.map((c) => ({ ...c, place, hab }));
      byKey.set(place.id + '/' + hab, list);
      // flyers share the airspace over everyone else's camps: coverage is driven by where the player walks and swims
      if (hab !== 'air' && hab !== 'deepair') for (const c of list) all.push(c);
    }
  }
  return { all, byKey, entriesOf };
}

/** Every valid spawn point of every banded place, per habitat present there (coverage checks). */
export function coveragePoints(w: World): { x: number; y: number; z: number; place: string; hab: Habitat }[] {
  return candidates(w).all.filter((c) => c.hab !== 'air' && c.hab !== 'deepair').map((c) => ({ x: c.x, y: c.y, z: c.z, place: c.place.id, hab: c.hab }));
}

/** A place's own seed: FNV-1a of its id, so one place's draws never depend on another's. */
function placeSeed(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return (h ^ 0x5eed) >>> 0;
}

/**
 * The zone's spawn slots (deterministic for a terrain). Each place is laid out on its own, from its own seed,
 * its own ground and its own share of SLOT_BUDGET (PLACE_SLOTS), so a change to the ground in one place moves
 * only that place's camps:
 *  A. one camp per roster type of the place, each at the valid point farthest from the place's camps so far;
 *  B. coverage camps by farthest-point sampling (3D) over the place's ground and water points until every point
 *     is within COVER of a camp or the share runs out (flyers share the airspace over the place's camps);
 *  C. leftover share grows camps toward their pack size;
 *  D. early main-quest steps' minimums (QUEST_MIN), on top of the share.
 */
export function generateSlots(w: World): SlotDef[] {
  const hit = cache.get(w.terrain);
  if (hit) return hit;
  const { byKey, entriesOf } = candidates(w);
  const camps: { c: Cand; place: PlaceDef; entry: RosterEntry; n: number; R: () => number }[] = [];
  for (const [pid, entries] of entriesOf) {
    const R = rng(placeSeed(pid));
    const place = PLACES.find((p) => p.id === pid)! as PlaceDef;
    const share = PLACE_SLOTS[pid] ?? 0;
    const all: GCand[] = [];
    for (const hab of new Set(entries.map((r) => r.habitat))) if (hab !== 'air' && hab !== 'deepair') all.push(...(byKey.get(pid + '/' + hab) ?? []));
    const minD = new Float64Array(all.length).fill(Infinity);
    const used = new Map<string, number>();
    const mine: typeof camps = [];
    let count = 0;
    const nearest = (list: GCand[] | undefined, c: Cand, lim: number): GCand | null => {
      let best: GCand | null = null, bd = lim;
      if (list) for (const q of list) { const d = Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z); if (d < bd) { bd = d; best = q; } }
      return best;
    };
    const addCamp = (c: Cand, entry: RosterEntry, n: number) => {
      mine.push({ c, place, entry, n, R });
      count += n;
      used.set(entry.id, (used.get(entry.id) ?? 0) + 1);
      for (let i = 0; i < all.length; i++) {
        const d = Math.hypot(all[i].x - c.x, all[i].y - c.y, all[i].z - c.z);
        if (d < minD[i]) minD[i] = d;
      }
    };
    // A: every type of the place
    for (const e of entries) {
      const list = byKey.get(pid + '/' + e.habitat);
      if (!list?.length) continue;
      let best = list[0], bs = -Infinity;
      for (const q of list) {
        let d = 60;
        for (const cp of mine) d = Math.min(d, Math.hypot(q.x - cp.c.x, q.y - cp.c.y, q.z - cp.c.z));
        const s = d - 0.08 * Math.hypot(q.x - place.x, q.z - place.z) + R() * 0.5;
        if (s > bs) { bs = s; best = q; }
      }
      addCamp(best, e, DEFS[e.id as EnemyId].pack[0]);
    }
    // B: fill the biggest gaps
    while (count + 2 <= share && all.length) {
      let far = -1, fd = -1;
      for (let i = 0; i < all.length; i++) if (minD[i] > fd) { fd = minD[i]; far = i; }
      if (fd < COVER) break;
      const g = all[far];
      let pick: { e: RosterEntry; c: GCand } | null = null, pu = Infinity;
      for (const e of entries) {
        const c = e.habitat === g.hab ? g : nearest(byKey.get(pid + '/' + e.habitat), g, 12);
        if (!c) continue;
        const u = (used.get(e.id) ?? 0) + R() * 0.5;
        if (u < pu) { pu = u; pick = { e, c }; }
      }
      if (!pick) { minD[far] = 0; continue; }
      addCamp(pick.c, pick.e, 2);
    }
    // C: grow camps toward their pack size
    for (let guard = 0; count < share && mine.length && guard < 2000; guard++) {
      const cp = mine[Math.floor(R() * mine.length)];
      if (cp.n >= DEFS[cp.entry.id as EnemyId].pack[1]) continue;
      cp.n++; count++;
    }
    // D: early main-quest steps ask for these by name; the place must supply them without a wait for respawns
    for (const [, id, min] of QUEST_MIN.filter(([pl]) => pl === pid)) {
      const q = mine.filter((cp) => cp.entry.id === id);
      let have = 0;
      for (const cp of q) have += cp.n;
      for (let i = 0; have < min && q.length; i++) { q[i % q.length].n++; have++; }
    }
    camps.push(...mine);
  }
  const slots: SlotDef[] = [];
  camps.forEach(({ c, place, entry: r, n, R }, camp) => {
    for (let k = 0; k < n; k++) {
      let p: Cand | null = c;
      if (k > 0) {
        p = null;
        for (let t = 0; t < 6 && !p; t++) {
          const ang = R() * Math.PI * 2, rr = 2 + R() * 2.5;
          p = validPoint(w, place, r.habitat, c.x + Math.sin(ang) * rr, c.z + Math.cos(ang) * rr);
        }
        p ??= c;
      }
      slots.push({ index: slots.length, defId: r.id as EnemyId, x: p.x, y: p.y, z: p.z, place: place.id, band: place.band!, camp, kind: 'normal', habitat: r.habitat, nocturnal: !!r.nocturnal, respawn: [60, 90] });
    }
  });
  for (const mc of MOVED_CAMPS) {
    const place = PLACES.find((p) => p.id === mc.place)!, mine = slots.filter((q) => q.defId === mc.defId && q.place === mc.place);
    mine.forEach((q, i) => {
      const [x, z] = mc.at[i % mc.at.length];
      const p = validPoint(w, place, q.habitat, x, z);
      if (!p) throw new Error(`moved ${mc.defId} to ${x},${z} is not ${q.habitat} ground in ${mc.place}`);
      q.x = p.x; q.y = p.y; q.z = p.z;
    });
  }
  let camp = camps.length;
  for (const l of LAIRS) {
    const T = w.terrain;
    let y = l.y ?? (l.layer === 'upper' ? T.upperAt(l.x, l.z) : T.lowerAt(l.x, l.z));
    if (l.layer === 'water') y = T.lowerAt(l.x, l.z) + 6;
    const b = bossById(l.defId)!;
    slots.push({ index: slots.length, defId: l.defId, x: l.x, y, z: l.z, place: l.place ?? b.place, band: [b.level, b.level], camp: camp++, kind: l.kind, habitat: b.habitat, nocturnal: false, respawn: [300, 300], echoOnly: l.echoOnly });
  }
  for (const pc of PINNED_CAMPS) {
    const place = PLACES.find((p) => p.id === pc.place)!, r: RosterEntry = ROSTER.find((q) => q.id === pc.defId)!;
    for (const [x, z] of pc.at) {
      const p = validPoint(w, place, r.habitat, x, z);
      if (!p) throw new Error(`pinned ${pc.defId} at ${x},${z} is not ${r.habitat} ground in ${pc.place}`);
      slots.push({ index: slots.length, defId: pc.defId, x: p.x, y: p.y, z: p.z, place: place.id, band: place.band!, camp, kind: 'normal', habitat: r.habitat, nocturnal: !!r.nocturnal, respawn: [60, 90] });
    }
    camp++;
  }
  cache.set(w.terrain, slots);
  return slots;
}

interface SlotState { enemy: Enemy | null; readyAt: number; killed: boolean }

const inside = (c: { x: number; z: number; r: number }, p: { x: number; z: number }) => Math.hypot(p.x - c.x, p.z - c.z) < c.r;

export class Spawner {
  slots: SlotDef[] = [];
  state: SlotState[] = [];
  private t = 0;
  private cand: number[] = [];
  private dist = new Float64Array(0);
  private byDist = (a: number, b: number) => this.dist[a] - this.dist[b];

  constructor(private c: Combat) {}

  init(): void {
    this.slots = generateSlots(this.c.ctx.world);
    this.state = this.slots.map(() => ({ enemy: null, readyAt: 0, killed: false }));
    this.dist = new Float64Array(this.slots.length);
  }

  onGone(e: Enemy, killed: boolean, delay = 5): void {
    const s = e.slot;
    if (!s) return;
    const st = this.state[s.index];
    if (st.enemy !== e) return;
    st.enemy = null;
    st.killed = killed;
    st.readyAt = this.c.time + (killed ? s.respawn[0] + this.c.rand() * (s.respawn[1] - s.respawn[0]) : delay);
  }

  /** beaten slots of these kinds in a place are ready again, wherever the hero stands (never lairs, never at arm's length) */
  restock(place: string, defIds: readonly EnemyId[]): number {
    const P = this.c.ctx.player.pos;
    let n = 0;
    this.slots.forEach((s, i) => {
      const st = this.state[i];
      if (s.kind !== 'normal' || s.place !== place || !defIds.includes(s.defId) || st.enemy || Math.hypot(s.x - P.x, s.y - P.y, s.z - P.z) < 9) return;
      st.killed = false; st.readyAt = 0; n++;
    });
    return n;
  }

  step(dt: number): void {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    const c = this.c, w = c.ctx.world, P = c.ctx.player.pos;
    // despawn idle enemies far away
    for (const st of this.state) {
      const e = st.enemy;
      if (!e || !e.alive || e.removed) continue;
      if (e.aggro || e.script?.engaged) continue;
      // (one on a story fight's ground goes too, unless the hero would see it go)
      if (e.pos.distanceTo(P) > (c.ground && e.slot?.kind === 'normal' && inside(c.ground, e.pos) ? 26 : DESPAWN_R)) c.despawn(e, 0);
    }
    if (c.peace > 0 || !c.ctx.player.alive) return;
    const night = w.env.night > 0.5;
    this.cand.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const st = this.state[i];
      const s = this.slots[i];
      if (st.enemy || (c.time < st.readyAt && !(s.kind !== 'normal' && this.hunted(s.defId)))) continue;
      const d = Math.hypot(s.x - P.x, s.y - P.y, s.z - P.z);
      if (d > ACTIVATE_R) continue;
      if (st.killed && d < RESPAWN_CLEAR) continue;
      if (c.ground && s.kind === 'normal' && inside(c.ground, s)) continue;
      if (s.nocturnal && !night) continue;
      if (s.echoOnly && !c.echoAwake(s.defId)) continue;
      const hab = s.habitat;
      if (hab === 'land' && s.kind === 'normal' && w.sea.level - s.y > 0.5) continue;
      if (hab === 'water' && (!w.sea.inWater(s.x, s.y, s.z) || w.sea.surfaceAt(s.x, s.z) - w.sea.floorAt(s.x, s.z) < 1.2)) continue;
      this.dist[i] = d;
      this.cand.push(i);
    }
    if (!this.cand.length) return;
    this.cand.sort(this.byDist);
    let live = 0;
    for (const e of c.enemies) if (e.alive && !e.removed) live++;
    for (const i of this.cand) {
      const s = this.slots[i];
      if (live >= MAX_LIVE && s.kind !== 'boss') continue;
      this.spawnSlot(i);
      live++;
    }
  }

  /** the main quest sends the hero to this one now: it is home, however lately it was beaten (nobody waits out five minutes) */
  private hunted(defId: EnemyId): boolean {
    return !!(this.c.ctx.quests as { hunts?(id: EnemyId): boolean } | null)?.hunts?.(defId);
  }

  private spawnSlot(i: number): void {
    const c = this.c, s = this.slots[i];
    const normal = s.kind === 'normal';
    const level = normal ? s.band[0] + Math.floor(c.rand() * (s.band[1] - s.band[0] + 1)) : undefined;
    const rare = normal && c.rand() < RARE_CHANCE * (1 + Math.max(0, c.mods().rareBonus ?? 0));
    const elite = normal && !rare && s.band[0] >= ELITE_BAND && c.rand() < ELITE_CHANCE;
    const echo = !normal && c.echoAwake(s.defId);
    const e = c.spawnInternal(s.defId, s.x, s.y, s.z, echo ? { echo, tag: `echo:${s.defId}` } : { level, rare, elite });
    e.slot = s;
    e.yaw = c.rand() * Math.PI * 2;
    this.state[i].enemy = e;
    this.state[i].killed = false;
  }
}
