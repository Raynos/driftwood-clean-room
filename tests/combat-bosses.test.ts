// Boss fights driven by a simple scripted bot: stand next to the boss (or its live part) and swing on a cooldown.

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { EnemyState, PlayerMode } from '../src/sim/api';
import type { EnemyId } from '../src/data/roster';
import { calmWorld, lowTide, makeSim, type Sim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';
import { BOSS_INTRO } from '../src/sim/combat/bosses';

interface BotOpts { power?: number; maxT?: number; mode?: (s: Sim, e: Enemy) => PlayerMode; every?: () => void }

/** Swing at the boss every 0.35 s until it dies (or maxT). Returns sim seconds taken. */
function bot(s: Sim, boss: EnemyState, o: BotOpts = {}): number {
  const e = boss as Enemy;
  const power = o.power ?? 3.6; // (a bot that only swings: the counters, breaks and finishers are worth about this)
  const t0 = s.t;
  let cd = 0;
  const tgt = new Vector3();
  while (e.alive && s.t - t0 < (o.maxT ?? 240)) {
    s.step(1 / 30, 1 / 30, o.every);
    cd -= 1 / 30;
    if (cd > 0) continue;
    cd = 0.35;
    const kite = (s.t - t0) % 6 > 4;
    // target: a weak live part, else any live part, else the body
    const live = e.parts.filter((p) => p.alive);
    const part = live.find((p) => p.weak) ?? live[0];
    let r: number;
    if (part) { tgt.copy(part.pos); r = part.radius; } else { e.centre(tgt); r = e.radius; }
    const mode = o.mode?.(s, e) ?? 'ground';
    s.player.mode = mode;
    s.player.submerged = mode === 'swim';
    // stand just outside the target, on its near side
    const dx = s.player.pos.x - tgt.x, dz = s.player.pos.z - tgt.z, d = Math.hypot(dx, dz) || 1;
    const gap = kite ? r + 7 : r + 1.2;
    let px = tgt.x + (dx / d) * gap, pz = tgt.z + (dz / d) * gap;
    // stay inside the lair (walking out is a leash reset, tested separately)
    const sc = e.script!, ox = px - sc.ax, oz = pz - sc.az, od = Math.hypot(ox, oz);
    if (od > sc.ar + 4) { px = sc.ax + (ox / od) * (sc.ar + 4); pz = sc.az + (oz / od) * (sc.ar + 4); }
    if (mode === 'swim') s.player.pos.set(px, tgt.y - 1.2, pz);
    else {
      // (never through the floor: off the camp's beach the ground below can be the Dry Deep, 170 m down)
      const g = s.world.groundAt(px, pz, tgt.y + 2);
      s.player.pos.set(px, Number.isFinite(g) && g > tgt.y - 6 ? g : tgt.y, pz);
    }
    if (kite) continue;
    const chest = s.player.aimPoint(new Vector3());
    const yaw = Math.atan2(tgt.x - chest.x, tgt.z - chest.z);
    s.combat.melee({ origin: chest, yaw, range: r + 2.5, arc: Math.PI, vertical: Math.max(3, Math.abs(tgt.y - chest.y) + 1), weapon: 'driftSword', power, kind: 'slash', knock: 2, already: new Set() });
  }
  return s.t - t0;
}

function expectFullFight(s: Sim, e: EnemyState, defId: EnemyId) {
  expect(e.alive, `${defId} should be dead`).toBe(false);
  expect(s.events('boss:start').filter((b) => b.defId === defId).length).toBe(1);
  expect(s.events('boss:phase').filter((b) => b.defId === defId).map((b) => b.phase)).toEqual([1, 2]);
  expect(s.events('boss:end').filter((b) => b.defId === defId)).toEqual([{ defId, won: true }]);
  expect(s.events('enemy:death').filter((d) => d.id === e.id).length).toBe(1);
  expect(s.events('enemy:telegraph').filter((t) => t.id === e.id).length).toBeGreaterThan(2);
  expect(s.player.taken.filter((t) => t.id === e.id).length, `${defId} never landed a hit`).toBeGreaterThan(0);
  expect(s.combat.activeBoss).toBeNull();
  const used = new Map<string, number>();
  for (const t of s.events('enemy:telegraph')) if (t.id === e.id) used.set(t.attackId, (used.get(t.attackId) ?? 0) + 1);
  console.log(`[bosses] ${defId}: ${[...used].map(([k, n]) => k + ' x' + n).join(', ')}; player took ${s.player.taken.filter((t) => t.id === e.id).length} hits`);
}

function bossSim(level: number): Sim {
  const s = makeSim({ level, seed: 7 });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  return s;
}

describe('bosses', () => {
  it('Bosun Rustjaw: hides at high tide, fights dry, tucks at 50%, dies', () => {
    const s = bossSim(6);
    s.player.pos.set(-172, -2.6, 52 + 8);
    const e = s.combat.spawn('rustjaw', -172, -2.6, 52) as Enemy;
    s.step(1);
    expect(e.ai).toBe('hidden');
    expect(e.vars.shell).toBe(1);
    expect(s.combat.strike(e.id, 'driftSword', 1, 'slash')).toBeNull();
    expect(s.events('boss:start').length).toBe(0);
    lowTide(s.world);
    s.step(0.5);
    expect(s.combat.activeBoss).toBe(e);
    let tucked = false;
    const took = bot(s, e, { every: () => { if (e.vars.tuck) tucked = true; } });
    expect(tucked).toBe(true);
    expectFullFight(s, e, 'rustjaw');
    console.log(`[bosses] rustjaw down in ${took.toFixed(0)} s`);
  });

  it('Bosun Rustjaw keeps to the floor and shuts his bell on a hero perched out of reach', () => {
    const s = bossSim(6);
    lowTide(s.world);
    s.player.pos.set(-172, -2.6, 52 + 6);
    const e = s.combat.spawn('rustjaw', -172, -2.6, 52) as Enemy;
    s.step(0.5 + BOSS_INTRO); // he shows himself first
    expect(s.combat.activeBoss).toBe(e);
    expect(e.yMax).toBeCloseTo(-1.4);
    // up on the deck: after a moment the shell shuts and blows mostly bounce off
    s.player.pos.set(-170, 2, 52 + 5);
    s.step(4);
    expect(e.sp).toBe('shut');
    expect(e.dmgIn).toBe(0.2);
    expect(e.vars.tuck).toBe(1);
    expect(e.pos.y).toBeLessThan(-1.4);
    // back on the floor: he opens up and comes on again
    s.player.pos.set(-172, -2.6, 52 + 6);
    s.step(0.2);
    expect(e.sp).toBe('');
    expect(e.dmgIn).toBe(1);
    expect(e.vars.tuck).toBe(0);
    s.step(6);
    expect(s.events('enemy:telegraph').filter((t) => t.id === e.id).length).toBeGreaterThan(0);
  });

  it('a hero who drifts out of the arena is told, and has seven seconds to come back before the boss heals', () => {
    const s = bossSim(6);
    lowTide(s.world);
    const at = (d: number) => s.player.pos.set(-172, -2.6, 52 + d);
    at(6);
    const e = s.combat.spawn('rustjaw', -172, -2.6, 52) as Enemy;
    s.step(0.5 + BOSS_INTRO);
    for (let i = 0; i < 5; i++) s.combat.strike(e.id, 'driftSword', 5, 'slash');
    const hurt = e.hp, ends = () => s.events('boss:end').length, said: string[] = [], told = () => said.length;
    s.ctx.bus.on('toast', (t) => { if (/rest and heal/.test(t.text)) said.push(t.text); });
    expect(hurt).toBeLessThan(e.maxHp);
    const rim = 34;
    // over the edge for five seconds, twice: told each time, and the fight goes on
    for (let n = 1; n <= 2; n++) {
      at(rim); s.step(5);
      expect([ends(), told(), e.hp < e.maxHp]).toEqual([0, n, true]);
      at(6); s.step(1);
    }
    // and for good: he goes home and heals
    at(rim); s.step(7.5);
    expect([ends(), e.hp]).toEqual([1, e.maxHp]);
  });

  it('Bosun Rustjaw resets to full when the player dies', () => {
    const s = bossSim(6);
    lowTide(s.world);
    s.player.pos.set(-172, -2.6, 52 + 6);
    const e = s.combat.spawn('rustjaw', -172, -2.6, 52) as Enemy;
    s.step(0.5 + BOSS_INTRO); // he shows himself first
    for (let i = 0; i < 5; i++) s.combat.strike(e.id, 'driftSword', 5, 'slash');
    expect(e.hp).toBeLessThan(e.maxHp);
    s.player.alive = false;
    s.player.mode = 'dead';
    s.step(0.2);
    expect(s.events('boss:end')).toEqual([{ defId: 'rustjaw', won: false }]);
    expect(e.hp).toBe(e.maxHp);
    expect(s.combat.activeBoss).toBeNull();
    // and again when leashed out (far past the edge there is no waiting)
    s.player.alive = true; s.player.mode = 'ground';
    s.player.pos.set(-172, -2.6, 52 + 6);
    s.step(0.5);
    expect(s.combat.activeBoss).toBe(e);
    s.combat.strike(e.id, 'driftSword', 5, 'slash');
    s.player.pos.set(-172, 2, 52 + 52);
    s.step(0.2);
    expect(e.hp).toBe(e.maxHp);
    expect(s.events('boss:end').length).toBe(2);
  });

  it('Captain Scuttle: whistles up two corsairs carrying his tag', () => {
    const s = bossSim(12);
    s.player.pos.set(-70, 2.4, 103 + 5);
    // out of a boss fight two foes may swing at once; in one the crew takes turns behind the boss
    expect(s.combat.maxTokens).toBe(2);
    const e = s.combat.spawn('captainScuttle', -70, 2.4, 103, { tag: 'ship', aggro: true }) as Enemy;
    let adds = 0;
    let crewTokens = 0;
    const took = bot(s, e, { power: 1.8, maxT: 400, every: () => {
      adds = Math.max(adds, s.combat.enemies.filter((q) => q.defId === 'gullCorsair' && (q as Enemy).tag === 'ship').length);
      if (s.combat.activeBoss) crewTokens = Math.max(crewTokens, s.combat.enemies.filter((q) => !(q as Enemy).boss && (q as Enemy).token).length);
    } });
    expect(adds).toBe(2);
    expect(crewTokens).toBe(1);
    expect(e.vars.whistle).toBe(1);
    expect(s.events('projectile:spawn').length).toBeGreaterThan(0);
    expectFullFight(s, e, 'captainScuttle');
    console.log(`[bosses] captainScuttle down in ${took.toFixed(0)} s`);
  });

  it('Dread Admiral Maw: spouts, lightning, enrage', () => {
    const s = bossSim(15);
    s.player.pos.set(140, -120, -145 + 9);
    const e = s.combat.spawn('admiralMaw', 140, -120, -145) as Enemy;
    let spouts = 0;
    const took = bot(s, e, { every: () => { spouts = Math.max(spouts, s.combat.hazards.filter((h) => h.kind === 'spout').length); } });
    expect(spouts).toBeGreaterThan(0);
    expect(s.events('enemy:telegraph').some((t) => t.attackId === 'lightning')).toBe(true);
    expectFullFight(s, e, 'admiralMaw');
    console.log(`[bosses] admiralMaw down in ${took.toFixed(0)} s`);
  });

  it('The Pearl Warden: circles the chamber, weak pearl, calls jellies', () => {
    const s = bossSim(18);
    const y = s.world.terrain.lowerAt(165, 165) + 6;
    s.player.mode = 'swim';
    s.player.submerged = true;
    s.player.pos.set(165, y, 165 + 10);
    const e = s.combat.spawn('pearlWarden', 165, y, 165) as Enemy;
    expect(e.parts[0].id).toBe('pearl');
    expect(e.parts[0].weak).toBe(true);
    let jellies = 0;
    const took = bot(s, e, { mode: () => 'swim', every: () => { jellies = Math.max(jellies, s.combat.enemies.filter((q) => q.defId === 'abyssJelly').length); } });
    expect(jellies).toBe(2);
    expect(s.events('hit').some((h) => h.targetId === e.id && h.weak)).toBe(true);
    expectFullFight(s, e, 'pearlWarden');
    console.log(`[bosses] pearlWarden down in ${took.toFixed(0)} s`);
  });

  it('Old Hunger: crown:set wakes it; the sea opens, floods, strands; the ending fires', () => {
    const s = bossSim(20);
    s.player.pos.set(0, -212, 12);
    s.step(0.1); // combat subscribes to the bus on its first step
    const modes: string[] = [s.world.sea.throneMode];
    const track = () => { const m = s.world.sea.throneMode; if (modes[modes.length - 1] !== m) modes.push(m); };
    s.bus.emit('trigger', { id: 'crown:set' });
    s.step(0.1);
    const e = s.combat.enemies.find((q) => q.defId === 'oldHunger') as Enemy;
    expect(e).toBeDefined();
    expect(s.combat.activeBoss).toBe(e);
    expect(e.parts.map((p) => p.id)).toEqual(['t0', 't1', 't2', 't3', 'eye']);
    // body is untouchable while the sea is open
    expect(s.combat.strike(e.id, 'driftSword', 5, 'slash')).toBeNull();
    s.step(4.5, 1 / 30, track);
    expect(s.world.sea.throneR).toBeCloseTo(46, 0);
    const took = bot(s, e, { power: 1.2, mode: (_s, b) => (b.phase === 1 ? 'swim' : 'ground'), every: track });
    track();
    expect(modes).toEqual(['none', 'hole', 'flood', 'hole', 'none']);
    expectFullFight(s, e, 'oldHunger');
    const end = s.log.findIndex((l) => l.name === 'boss:end');
    const ending = s.log.findIndex((l) => l.name === 'trigger' && (l.e as { id: string }).id === 'ending');
    expect(ending).toBeGreaterThan(end);
    for (const k of ['headX', 'headY', 'headZ']) expect(Number.isFinite(e.vars[k])).toBe(true);
    console.log(`[bosses] oldHunger down in ${took.toFixed(0)} s`);
  });

  it('Old Hunger: a hero who falls resumes the fight at the phase they reached', () => {
    const s = bossSim(20);
    s.player.pos.set(0, -212, 12);
    s.step(0.1);
    s.bus.emit('trigger', { id: 'crown:set' });
    s.step(0.1);
    const e = s.combat.enemies.find((q) => q.defId === 'oldHunger') as Enemy;
    s.step(4.5, 1 / 30);
    // a tentacle severed before falling is still severed, and still paid for, at the rematch
    e.parts[1].alive = false; e.parts[1].hp = 0;
    s.step(0.2, 1 / 30);
    expect(e.phase).toBe(0);
    s.player.alive = false;
    s.step(0.2, 1 / 30);
    expect(s.combat.activeBoss).toBeNull();
    expect(e.parts.slice(0, 4).map((p) => p.alive)).toEqual([true, false, true, true]);
    expect(e.hp).toBe(e.maxHp - e.parts[1].maxHp);
    s.player.alive = true; s.player.mode = 'ground';
    s.player.pos.set(0, -212, 12);
    s.bus.emit('trigger', { id: 'crown:set' });
    s.step(1, 1 / 30);
    expect(s.combat.activeBoss).toBe(e);
    expect(e.phase).toBe(0);
    expect(e.parts.slice(0, 4).map((p) => p.alive)).toEqual([true, false, true, true]);
    s.step(3.5, 1 / 30);
    for (const p of e.parts.slice(0, 4)) { p.alive = false; p.hp = 0; }
    s.step(0.2, 1 / 30);
    expect(e.phase).toBe(1);
    s.player.alive = false;
    s.step(0.2, 1 / 30);
    expect(s.combat.activeBoss).toBeNull();
    expect(e.hp).toBe(e.maxHp - 4 * e.parts[0].maxHp);
    s.player.alive = true;
    s.bus.emit('trigger', { id: 'crown:set' });
    s.step(0.2, 1 / 30);
    expect(s.combat.activeBoss).toBe(e);
    expect(e.phase).toBe(1);
    expect(e.hp).toBe(Math.round(e.maxHp * 0.66));
    expect(s.world.sea.throneMode).toBe('flood');
    // ...and it is down in the arena, not left up on the sea wall
    expect(e.pos.y).toBeLessThan(-185);
    // push it to the last phase, fall again: the rematch finds it beached, eye within a sword's reach of the floor
    s.step(3.5, 1 / 30);
    e.hp = Math.round(e.maxHp * 0.3);
    s.step(0.2, 1 / 30);
    expect(e.phase).toBe(2);
    s.player.alive = false;
    s.step(0.2, 1 / 30);
    expect(s.combat.activeBoss).toBeNull();
    s.player.alive = true;
    s.bus.emit('trigger', { id: 'crown:set' });
    s.step(4, 1 / 30);
    expect(s.combat.activeBoss).toBe(e);
    expect(e.phase).toBe(2);
    expect(e.hp).toBe(Math.round(e.maxHp * 0.5));
    expect(e.pos.y).toBe(-212);
    const eye = e.parts[4];
    expect(eye.alive).toBe(true);
    expect(eye.pos.y).toBeLessThan(-205);
  });

  it('named elites stand at their lairs and respawn after five minutes', () => {
    const s = makeSim({ level: 3 });
    calmWorld(s.world);
    s.player.pos.set(-100, 2, 108);
    s.player.invulnerable = true;
    s.step(1);
    const p = s.combat.enemies.find((q) => q.defId === 'oldPincer') as Enemy;
    expect(p).toBeDefined();
    expect(p.elite).toBe(true);
    expect(Math.hypot(p.pos.x + 104, p.pos.z - 112)).toBeLessThan(8);
    while (p.alive) s.combat.strike(p.id, 'driftSword', 20, 'slash');
    s.player.pos.set(-60, 2, 60);
    s.step(200, 1 / 10);
    expect(s.combat.enemies.some((q) => q.defId === 'oldPincer')).toBe(false);
    s.step(110, 1 / 10);
    expect(s.combat.enemies.some((q) => q.defId === 'oldPincer' && q.alive)).toBe(true);
  });
});
