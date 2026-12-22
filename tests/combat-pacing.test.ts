// Pacing: a careless player (runs straight at an idle enemy 10 m away, never dodges, swings the Driftwood
// Sword combo every 0.5 s once in lunge range)
// against same-level enemies at levels 1, 5, 10, 15, 20. Prints time-to-kill, swings and damage taken.
// Targets: normal enemy dies in 3-7 swings and costs 15-30% HP; elites take about 3x as long; any single hit
// over 20% HP has a windup of at least 0.45 s (dodge: 0.3 s i-frames, 0.7 s cooldown).

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { ROSTER, type EnemyId } from '../src/data/roster';
import { playerMaxHp } from '../src/data/balance';
import { SWORD_TIERS } from '../src/data/items';
import { DEFS } from '../src/sim/combat/defs';
import { foeDamage } from '../src/sim/combat/index';
import { calmWorld, makeSim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';
import type { ProgressApi } from '../src/sim/api';

const world = new GameWorld();

/** driftSword combo from src/game/actions.ts: windup, range, arc, power, knock, lunge */
const COMBO = [
  { windup: 0.08, range: 2.9, arc: 2.5, power: 1.0, knock: 3, lunge: 1.3 },
  { windup: 0.08, range: 2.9, arc: 2.5, power: 1.1, knock: 3, lunge: 1.3 },
  { windup: 0.14, range: 3.2, arc: 2.9, power: 1.75, knock: 8, lunge: 2.3 },
];
const SWING = 0.5;
/** start distance: the enemy notices the player on the way in */
const START = 10;

/** swings = swings that connected */
interface Duel { id: EnemyId; level: number; elite: boolean; swings: number; ttk: number; dmgPct: number; maxHitPct: number; killed: boolean }

function tierFor(level: number): number {
  let t = 0;
  for (let i = 0; i < SWORD_TIERS.length; i++) if (level >= SWORD_TIERS[i].level) t = i;
  return t;
}

/** a straight, dry run from (x, y, z) to (tx, tz) with no step over 0.6 m per 0.5 m */
function walkable(x: number, y: number, z: number, tx: number, tz: number): boolean {
  const d = Math.hypot(tx - x, tz - z), n = Math.ceil(d / 0.5);
  let py = y;
  for (let i = 1; i <= n; i++) {
    const px = x + ((tx - x) * i) / n, pz = z + ((tz - z) * i) / n;
    const g = world.groundAt(px, pz, py + 1);
    if (!Number.isFinite(g) || Math.abs(g - py) > 0.6 || world.sea.inWater(px, g + 0.4, pz)) return false;
    py = g;
  }
  return true;
}

/** A valid standing point for the enemy's habitat about `r` m from (x, z), within 2 m of it: a camp on a sea rock
 *  too small for the run-in is passed over for the kind's next camp, not fought from 5 m. */
function spotNear(x: number, y: number, z: number, r0: number, water: boolean): Vector3 | null {
  for (const r of [r0, r0 - 1, r0 + 1, r0 - 2, r0 + 2]) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (water) {
        if (world.sea.inWater(px, y, pz) && world.sea.floorAt(px, pz) < y - 0.8) return new Vector3(px, y, pz);
        continue;
      }
      const g = world.groundAt(px, pz, y + 1.5);
      if (!Number.isFinite(g) || Math.abs(g - y) > 2.5) continue;
      if (world.sea.inWater(px, g + 0.3, pz)) continue;
      if (!walkable(x, y, z, px, pz)) continue;
      return new Vector3(px, g, pz);
    }
  }
  return null;
}

/** the duel averaged over three seeds */
function duel(id: EnemyId, level: number, elite = false): Duel | null {
  const runs = [11, 12, 13].map((seed) => duel1(id, level, elite, seed));
  if (runs.some((r) => !r)) return null;
  const rs = runs as Duel[], avg = (f: (d: Duel) => number) => rs.reduce((a, d) => a + f(d), 0) / rs.length;
  return { id, level, elite, swings: avg((d) => d.swings), ttk: avg((d) => d.ttk), dmgPct: avg((d) => d.dmgPct), maxHitPct: Math.max(...rs.map((d) => d.maxHitPct)), killed: rs.every((d) => d.killed) };
}

/**
 * Where each duel is fought: the first camp of each type as V2's land laid them (and, for a flyer, the ground under it).
 * Written down, so that pacing is judged on the same ground when an island grows and the camps are laid afresh. It is
 * one patch of ground each, and a slope matters: averaged over a type's first four camps, level 1 deals 9 to 13%.
 */
const STAGES: Partial<Record<EnemyId, { habitat: 'land' | 'water' | 'air' | 'deep' | 'deepair'; x: number; y: number; z: number; ground?: [number, number, number] }>> = {
  sandCrab: { habitat: 'land', x: -84, y: 12.53, z: 90 },
  puddleJelly: { habitat: 'land', x: -90, y: 1.71, z: 126 },
  biscuitGull: { habitat: 'air', x: -30, y: 8, z: 108, ground: [-84, 12.53, 90] },
  barnacleBruiser: { habitat: 'land', x: -120, y: 18.47, z: -120 },
  snapjaw: { habitat: 'water', x: -144, y: -4, z: 96 },
  bilgeDeckhand: { habitat: 'land', x: -126, y: 2.9, z: -90 },
  pufferpop: { habitat: 'water', x: -174, y: -4, z: 18 },
  lostSailor: { habitat: 'land', x: -54, y: 2.21, z: 78 },
  tigerfin: { habitat: 'water', x: 0, y: -4, z: 0 },
  gullCorsair: { habitat: 'land', x: -210, y: 9.96, z: -212 },
  glowCrawler: { habitat: 'deep', x: -12, y: -188.78, z: 174 },
  lanternMoth: { habitat: 'deepair', x: -66, y: -217.43, z: 174, ground: [-12, -188.78, 174] },
  cinderCrab: { habitat: 'land', x: 246, y: 1.61, z: 72 },
  ashHawk: { habitat: 'air', x: 138, y: 8, z: -144, ground: [204, 234.1, -6] },
  keepMarine: { habitat: 'deep', x: 132, y: -120, z: -132 },
  boneHound: { habitat: 'deep', x: 150, y: -204.36, z: 18 },
  kelpStalker: { habitat: 'water', x: 198, y: -45.31, z: 192 },
  trenchAngler: { habitat: 'water', x: 198, y: -4, z: -228 },
  drownedSentinel: { habitat: 'water', x: 156, y: -145.87, z: 186 },
  abyssJelly: { habitat: 'water', x: 126, y: -221.25, z: 156 },
  hollowStalker: { habitat: 'deep', x: -192, y: -232.59, z: 192 },
  stormWisp: { habitat: 'deepair', x: -216, y: -169.07, z: 216, ground: [-192, -232.59, 192] },
};

function duel1(id: EnemyId, level: number, elite: boolean, seed: number): Duel | null {
  const at = STAGES[id];
  if (!at) return null;
  const s = makeSim({ level, seed, log: false });
  calmWorld(s.world);
  s.world.env.dayPhase = 0.9; // ghosts are nocturnal
  s.combat.naturalSpawns = false;
  const tier = tierFor(level);
  (s.progress as { weaponPower: ProgressApi['weaponPower'] }).weaponPower = (w) => (w === 'driftSword' ? 1 + 0.08 * tier : 1);
  const water = at.habitat === 'water';
  const flyer = at.habitat === 'air' || at.habitat === 'deepair';
  const P = s.player;
  P.mode = water ? 'swim' : 'ground';
  P.submerged = water;
  let ppos: Vector3, epos: Vector3 | null;
  if (flyer) {
    // stand on the ground the flyer patrols (the first walker camp in one of its places), the flyer 5 m off at altitude
    if (!at.ground) return null;
    const g = new Vector3(...at.ground);
    ppos = g.clone();
    const alt = DEFS[id].alt;
    epos = new Vector3(g.x + START, g.y + (alt[0] + alt[1]) / 2, g.z);
  } else {
    ppos = water ? new Vector3(at.x, at.y - 1.2, at.z) : new Vector3(at.x, at.y, at.z);
    epos = spotNear(at.x, at.y, at.z, START, water);
  }
  P.pos.copy(ppos);
  if (!epos) return null;
  // the enemy idles START m away, facing the player; the player runs straight at it
  const e = s.combat.spawn(id, epos.x, epos.y, epos.z, { level, elite }) as Enemy;
  e.yaw = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
  e.home.copy(e.pos);
  const maxHp = playerMaxHp(level);
  let swings = 0, next = 0, strikeAt = -1, combo = 0, t0 = -1, maxHit = 0;
  const chest = new Vector3(), c = new Vector3();
  const dt = 1 / 60;
  for (let t = 0; t < 90 && e.alive; t += dt) {
    s.step(dt, dt);
    if (!e.alive) break;
    e.centre(c);
    const dx = c.x - P.pos.x, dz = c.z - P.pos.z, dh = Math.hypot(dx, dz) || 1e-3;
    const reach = COMBO[combo].range + e.radius;
    // run in (careless, but not idle) when out of lunge reach
    if (dh > 6.5 + e.radius || Math.abs(c.y - (P.pos.y + 1)) > 2.6) {
      const step = Math.min(5.5 * dt, Math.max(0, dh - reach + 0.5));
      const nx = P.pos.x + (dx / dh) * step, nz = P.pos.z + (dz / dh) * step;
      if (water) P.pos.set(nx, P.pos.y + Math.max(-step, Math.min(step, c.y - 1 - P.pos.y)), nz);
      else { const g = world.groundAt(nx, nz, P.pos.y + 2); if (Number.isFinite(g) && Math.abs(g - P.pos.y) < 2.5 && !world.sea.inWater(nx, g + 0.6, nz)) P.pos.set(nx, g, nz); }
    }
    if (strikeAt >= 0 && s.t >= strikeAt) {
      const m = COMBO[combo];
      chest.set(P.pos.x, P.pos.y + 1, P.pos.z);
      const yaw = Math.atan2(c.x - chest.x, c.z - chest.z);
      if (s.combat.melee({ origin: chest, yaw, range: m.range, arc: m.arc, vertical: 2.4, weapon: 'driftSword', power: m.power, kind: 'slash', knock: m.knock, already: new Set() }).length) swings++;
      strikeAt = -1;
      combo = (combo + 1) % COMBO.length;
    }
    if (s.t >= next && dh < 6.5 + e.radius && Math.abs(c.y - (P.pos.y + 1)) < 3.5) {
      if (t0 < 0) t0 = s.t;
      const m = COMBO[combo];
      // the hero's lunge toward a soft-locked target (actions.ts)
      const lunge = Math.max(0, Math.min(m.lunge * 2.4 + 0.8, dh - e.radius - m.range * 0.55));
      const nx = P.pos.x + (dx / dh) * lunge, nz = P.pos.z + (dz / dh) * lunge;
      if (water) P.pos.set(nx, P.pos.y, nz);
      else { const g = world.groundAt(nx, nz, P.pos.y + 2); if (Number.isFinite(g) && Math.abs(g - P.pos.y) < 2.5 && !world.sea.inWater(nx, g + 0.6, nz)) P.pos.set(nx, g, nz); }
      next = s.t + SWING;
      strikeAt = s.t + m.windup;
    }
  }
  let taken = 0;
  for (const h of P.taken) { taken += h.amount; maxHit = Math.max(maxHit, h.amount); }
  return { id, level, elite, swings, ttk: t0 < 0 ? NaN : s.t - t0, dmgPct: (taken / maxHp) * 100, maxHitPct: (maxHit / maxHp) * 100, killed: !e.alive };
}

const LEVELS = [1, 5, 10, 15, 20];
/** the roster types a player meets at a level (band 16-18 stands in for 20) */
function typesAt(level: number): EnemyId[] {
  const L = Math.min(level, 18);
  return ROSTER.filter((r) => (L >= r.band[0] && L <= r.band[1]) || (L === 1 && r.band[0] <= 2)).map((r) => r.id as EnemyId);
}

const median = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2 : NaN; };
const fmt = (d: Duel) => `${String(d.level).padStart(2)} ${d.id.padEnd(16)}${d.elite ? ' elite' : '      '} ${d.swings.toFixed(1).padStart(4)} sw ${d.ttk.toFixed(1).padStart(5)} s  ${d.dmgPct.toFixed(0).padStart(3)}% hp  max hit ${d.maxHitPct.toFixed(0).padStart(2)}%${d.killed ? '' : '  (survived)'}`;

describe('pacing', () => {
  it('careless player vs same-level normals and elites', () => {
    const rows: string[] = [];
    const summary: string[] = [];
    const checks: (() => void)[] = [];
    for (const L of LEVELS) {
      const normals: Duel[] = [], elites: Duel[] = [];
      for (const id of typesAt(L)) {
        const n = duel(id, L);
        const el = duel(id, L, true);
        if (n) { normals.push(n); rows.push(fmt(n)); }
        if (el) { elites.push(el); rows.push(fmt(el)); }
      }
      const ms = median(normals.map((d) => d.swings)), md = median(normals.map((d) => d.dmgPct));
      const ratio = median(elites.map((d) => d.ttk)) / median(normals.map((d) => d.ttk));
      summary.push(`L${String(L).padStart(2)}: normal median ${ms.toFixed(1)} swings, ${md.toFixed(0)}% hp; elite/normal ttk x${ratio.toFixed(1)}, elite ${median(elites.map((d) => d.dmgPct)).toFixed(0)}% hp`);
      checks.push(() => {
      expect(normals.every((d) => d.killed), `L${L} every normal dies`).toBe(true);
      expect(ms, `L${L} median swings`).toBeGreaterThanOrEqual(3);
      expect(ms, `L${L} median swings`).toBeLessThanOrEqual(7); // (V3: long enough to break and finish; the string is faster)
      expect(md, `L${L} median damage`).toBeGreaterThanOrEqual(15);
      expect(md, `L${L} median damage`).toBeLessThanOrEqual(30);
      expect(ratio, `L${L} elite ttk ratio`).toBeGreaterThan(2.2);
      expect(ratio, `L${L} elite ttk ratio`).toBeLessThan(4);
      });
    }
    console.log('[pacing]\n' + rows.join('\n') + '\n[pacing] summary\n' + summary.join('\n'));
    for (const f of checks) f();
  }, 120_000);

  it('every hit over 20% hp (elite, rare, same level) telegraphs for at least 0.45 s', () => {
    const heavy: string[] = [];
    for (const r of ROSTER) {
      const d = DEFS[r.id as EnemyId];
      for (let L = r.band[0]; L <= r.band[1]; L++) {
        for (const a of d.attacks) {
          if (!(a.dmg > 0)) continue;
          const pct = (foeDamage(L) * d.dmgMul * a.dmg * 1.25 * 1.15 * 100) / playerMaxHp(L);
          if (pct <= 20) continue;
          if (L === r.band[0]) heavy.push(`${r.id}.${a.id} ${pct.toFixed(0)}% windup ${a.windup}`);
          expect(a.windup, `${r.id}.${a.id} at L${L}: ${pct.toFixed(0)}% hp`).toBeGreaterThanOrEqual(0.45);
        }
      }
    }
    console.log('[pacing] heavy hits\n' + heavy.join('\n'));
  });
});
