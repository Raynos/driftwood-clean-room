// The boss rubric (docs/REMASTER-PLAN.md, Combat: Bosses): phases with a new move and an arena change at each,
// a mechanic to answer (adds, a weak point), an entrance, and a defeat beat; never a health drain.
// Bosun Rustjaw, Captain Scuttle, Dread Admiral Maw and the Pearl Warden, driven through their phases by hand.

import { beforeAll, describe, expect, it } from 'vitest';
import type { EnemyId } from '../src/data/roster';
import { calmWorld, lowTide, makeSim, type Sim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';
import { BOSS_INTRO, DEFEAT_FADE, type BossBase } from '../src/sim/combat/bosses';
import { ROUT_T } from '../src/sim/combat/ai';
import { fight, useFairWorld } from '../src/sim/combat/fairbot';
import { bossLairs, echoLairs, namedLairs } from '../src/sim/combat/lairs';
import { GameWorld } from '../src/world/world';
import { getTerrain } from '../src/world/terrain';
import { browserSolids } from './world-solids';

interface Lair { id: EnemyId; level: number; x: number; y: (s: Sim) => number; z: number; swim?: boolean; tide?: boolean; opts?: object }
const LAIRS: Lair[] = [
  { id: 'rustjaw', level: 6, x: -172, y: () => -2.6, z: 52, tide: true },
  { id: 'captainScuttle', level: 12, x: -70, y: () => 2.4, z: 103, opts: { tag: 'ship', aggro: true } },
  { id: 'emberTyrant', level: 15, x: 212.5, y: () => 219, z: 5 },
  { id: 'admiralMaw', level: 15, x: 140, y: () => -120, z: -145 },
  { id: 'pearlWarden', level: 18, x: 165, y: (s) => s.world.terrain.lowerAt(165, 165) + 6, z: 165, swim: true },
];

function start(l: Lair): { s: Sim; e: Enemy } {
  const s = makeSim({ level: l.level, seed: 3 });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  const y = l.y(s);
  if (l.swim) { s.player.mode = 'swim'; s.player.submerged = true; }
  s.player.pos.set(l.x, y, l.z + 6);
  const e = s.combat.spawn(l.id, l.x, y, l.z, l.opts) as Enemy;
  s.step(0.2);
  if (l.tide) { lowTide(s.world); s.step(0.3); }
  return { s, e };
}

/** a hero who keeps 4-7 m from the boss (rolling clear, closing in) while it fights for `secs`; takes no harm */
function fightFor(s: Sim, e: Enemy, secs: number, l: Lair): void {
  let k = 0;
  s.step(secs, 1 / 30, () => {
    const dx = s.player.pos.x - e.pos.x, dz = s.player.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
    const want = 4 + 3 * (0.5 + 0.5 * Math.sin((k++ / 30) * 0.9));
    if (Math.abs(d - want) > 1) s.player.pos.set(e.pos.x + (dx / d) * want, l.swim ? e.pos.y : s.player.pos.y, e.pos.z + (dz / d) * want);
  });
}

let calmBody: () => (x: number, z: number) => number;
beforeAll(async () => { const T = getTerrain(), { physics } = await browserSolids(T); useFairWorld(T, physics); physics.update(1 / 60); calmBody = () => (x, z) => physics.groundAt(x, z, 226) ?? NaN; }, 60_000);

describe('boss rubric', () => {
  for (const l of LAIRS) {
    it(`${l.id}: an entrance, a new move and an arena change each phase, a mechanic to answer, a defeat beat`, () => {
      const { s, e } = start(l);
      const script = e.script as BossBase;
      // the entrance
      expect(s.events('boss:start').length, 'engaged').toBe(1);
      expect(s.log.some((q) => q.name === 'boss:start'), 'boss:start').toBe(true);
      s.step(BOSS_INTRO + 0.2);
      // a new move in each phase's list
      const ids = script.lists.map((list) => new Set(list.map((a) => a.id)));
      for (let p = 1; p < ids.length; p++) {
        const fresh = [...ids[p]].filter((id) => !ids[p - 1].has(id));
        expect(fresh.length, `${l.id} phase ${p} brings a new move`).toBeGreaterThan(0);
      }
      // each phase: the arena changes (lasting hazards of its own), and it fights with the phase's moves
      const seen = new Set<string>();
      s.bus.on('enemy:telegraph', (t) => { if (t.id === e.id) seen.add(t.attackId); });
      let hazards = 0;
      for (const p of [1, 2]) {
        e.hp = Math.floor(e.maxHp * script.thresholds[p - 1]) - 1;
        fightFor(s, e, 0.5, l);
        expect(e.phase, `${l.id} phase`).toBe(p);
        const now = s.combat.hazards.filter((h) => h.owner === e.id && h.remaining > 20).length;
        expect(now, `${l.id} phase ${p}: the arena changes`).toBeGreaterThan(hazards);
        hazards = now;
        fightFor(s, e, 25, l);
        if (l.id === 'rustjaw' && p === 1) { e.hp = Math.floor(e.maxHp * 0.45); fightFor(s, e, 6, l); }
      }
      const fresh2 = [...ids[2]].filter((id) => !ids[1].has(id));
      expect(fresh2.some((id) => seen.has(id)), `${l.id}: the last phase's new move is used (${[...seen].join(', ')})`).toBe(true);
      // a mechanic to answer: adds that fight for it, or a weak point
      const adds = s.combat.enemies.filter((q) => q !== e && (q as Enemy).tag === (e.tag ?? `boss:${e.id}`) && q.alive);
      const weak = e.parts.some((p) => p.weak);
      expect(adds.length > 0 || weak, `${l.id}: adds or a weak point`).toBe(true);
      // the defeat beat: its adds break and run, then fade; its arena dies down over DEFEAT_FADE s
      // (whoever else was fighting beside it stops as well: nobody hits him in the middle of the moment)
      const guard = s.combat.spawn('coralGolem', s.player.pos.x + 3, s.player.pos.y, s.player.pos.z, { aggro: true }) as Enemy;
      s.combat.kill(e); s.step(0.5);
      expect(guard.aggro, `${l.id}: a guard near by loses heart`).toBe(false);
      expect(s.events('boss:end').at(-1)).toEqual({ defId: l.id, won: true });
      for (const a of adds) { expect(a.removed, 'the add is not popped').toBe(false); expect(a.vars.rout).toBe(1); expect(a.targetable).toBe(false); }
      const left = s.combat.hazards.filter((h) => h.owner === e.id && h.remaining > 0);
      expect(left.length, `${l.id}: the hazards linger a moment`).toBeGreaterThan(0);
      expect(Math.max(...left.map((h) => h.remaining))).toBeLessThanOrEqual(DEFEAT_FADE);
      s.step(ROUT_T + 2.5);
      for (const a of adds) expect(a.removed, `the add has gone (${a.defId} ${a.ai} ${a.sp} ${a.spT.toFixed(1)})`).toBe(true);
      expect(s.combat.hazards.filter((h) => h.owner === e.id && h.remaining > 0).length).toBe(0);
    });
  }
});

// The V3 pass mark (docs/V3-MASTER-PLAN.md 4): a fair player wins within three tries, in two to four minutes. The
// fair-fight bot, in the boss's own lair, with three coconuts a try; a fall wipes the fight as in the game (Old Hunger
// keeps the phase reached). tools/bots/duel.ts gives the same over 40 seeds; here 8 at skill 0.6 and 6 at 0.4 (4 and 4 aboard the ship).
//   0.6 at the boss's level: at most one seed in eight needs a fourth try, and a won fight lasts 90-240 s;
//   0.4: half of them within three tries, and it is a fight (a fall, or under a third of health, in 4 of 6).
describe('the bosses are beatable by a fair player', () => {
  for (const l of bossLairs(getTerrain())) {
    it(`${l.id} at L${l.level}`, () => {
      const run = (skill: number, n: number) => Array.from({ length: n }, (_, k) => fight({ defId: l.id, level: l.level, skill, seed: k + 1, lair: l, heals: 3, maxT: 1500, maxDeaths: 3 })!); // (a third fall is already a fail)
      // (aboard the sailing ship the physics steps the whole island every tick, 13 s a fight: fewer seeds here)
      const n6 = l.ship ? 4 : 8, n4 = l.ship ? 4 : 6, at6 = run(0.6, n6), at4 = run(0.4, n4), falls = (rs: { deaths: number }[]) => rs.map((r) => r.deaths).join(' ');
      expect(at6.filter((r) => r.won && r.deaths <= 2).length, `0.6, falls ${falls(at6)}`).toBeGreaterThanOrEqual(n6 - 1);
      const secs = at6.filter((r) => r.won).map((r) => (l.id === 'oldHunger' ? r.t : r.tryT)).sort((a, b) => a - b), mid = secs[secs.length >> 1];
      // (Cindermaw is the short one, in the middle of a climb: 60 to 90 s; halfway review #5)
      const [least, most] = l.id === 'emberTyrant' ? [60, 95] : [90, 240];
      expect(mid, `0.6, seconds ${secs.map((t) => t.toFixed(0))}`).toBeGreaterThan(least);
      expect(mid, `0.6, seconds ${secs.map((t) => t.toFixed(0))}`).toBeLessThan(most);
      expect(at4.filter((r) => r.won && r.deaths <= 2).length, `0.4, falls ${falls(at4)}`).toBeGreaterThanOrEqual(n4 / 2);
      expect(at4.filter((r) => r.deaths > 0 || r.low < 1 / 3).length, `0.4 is a fight: lows ${at4.map((r) => r.low.toFixed(2))}`).toBeGreaterThanOrEqual(l.ship ? 2 : 4);
    }, l.ship ? 300_000 : 120_000);
  }
});

// The rematches of "Seconds, Anyone?", at 20 in the lairs where the spawner sets them, with whoever lives beside them. The
// Mother of Lures used to fall in seven seconds; she has a boss's fight now, at her own level too.
describe('the echoes are fights of a minute or two', () => {
  for (const l of [...echoLairs(new GameWorld()), ...namedLairs(new GameWorld()).filter((q) => q.id === 'hollowMother')]) {
    it(`${l.opts?.tag ?? l.id} at L${l.level}`, () => {
      const rs = [1, 2, 3, 4].map((seed) => fight({ defId: l.id, level: l.level, skill: 0.6, seed, lair: l, heals: 3, maxT: 900, maxDeaths: 3 })!);
      expect(rs.filter((r) => r.won && r.deaths <= 2).length, `falls ${rs.map((r) => r.deaths)}`).toBe(4);
      const secs = rs.map((r) => r.tryT).sort((a, b) => a - b);
      expect(secs[1], `seconds ${secs.map((t) => t.toFixed(0))}`).toBeGreaterThan(45);
      expect(secs[2], `seconds ${secs.map((t) => t.toFixed(0))}`).toBeLessThan(120);
    }, 240_000);
  }
});

describe("Cindermaw's caldera (halfway review #5)", () => {
  it('is a clear floor with a wall all the way round it, and no rock for the lens to sit in', () => {
    const T = getTerrain(), l = bossLairs(T).find((q) => q.id === 'emberTyrant')!, w = calmBody();
    for (let a = 0; a < 6.28; a += 0.2) {
      for (let d = 0; d <= 11; d += 1) expect(Math.abs(w(l.x + Math.sin(a) * d, l.z + Math.cos(a) * d) - 219), `floor ${a.toFixed(1)} ${d}`).toBeLessThan(0.5);
      let top = 0; for (let d = 13; d < 18; d += 0.5) top = Math.max(top, T.upperAt(l.x + Math.sin(a) * d, l.z + Math.cos(a) * d));
      expect(top, `wall ${a.toFixed(1)}`).toBeGreaterThan(222.5);
    }
  });
  it('his ram ends at the wall, where he hangs dazed and soft', () => {
    const { s, e } = start(LAIRS.find((q) => q.id === 'emberTyrant')!);
    s.step(BOSS_INTRO + 0.2);
    let dazed = 0;
    s.step(40, 1 / 30, () => { s.player.pos.set(e.pos.x + Math.sin(e.yaw + 1.4) * 6, 219, e.pos.z + Math.cos(e.yaw + 1.4) * 6); if (e.vars.daze) { dazed += 1 / 30; expect(e.dmgIn).toBeGreaterThan(1.2); } });
    expect(dazed).toBeGreaterThan(2);
    expect(e.vars.daze ? 0 : e.dmgIn).toBeLessThanOrEqual(1);
  });
});

describe('waterspouts', () => {
  it("one foe's spouts don't stack on the hero", () => {
    const s = makeSim({ level: 15, seed: 3 });
    calmWorld(s.world);
    s.combat.naturalSpawns = false;
    const P = s.player, e = s.combat.spawn('admiralMaw', P.pos.x + 30, P.pos.y, P.pos.z) as Enemy;
    const spout = { hk: 'spout', kind: 'water', r: 2.2, life: 9, dmg: 0.45, tick: 0.5 } as const;
    for (let i = 0; i < 3; i++) s.combat.proj.addHazard(spout as never, P.pos.x, P.pos.y, P.pos.z, 5, e.id);
    const hp = P.hp;
    s.step(0.1);
    expect(hp - P.hp).toBeCloseTo(5, 5);
  });
});
