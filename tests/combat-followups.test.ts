// Combat follow-ups: charm mods, body separation, notice beats, boss echoes, density / LOD.

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import type { EnemyId } from '../src/data/roster';
import { generateSlots } from '../src/sim/combat/spawner';
import { calmWorld, makeSim, type Sim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';
import type { CharmMods } from '../src/sim/combat';
import { createQuests } from '../src/sim/quests';

const world = new GameWorld();
const slots = generateSlots(world);
// Mossback landing pad: flat dry land outside any settlement (settlements are safe: no wild foe fights there)
const CAMP = new Vector3(-3, 3.0, 172);

function sim(level: number, mods?: CharmMods): Sim {
  const s = makeSim({ level, world });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  if (mods) (s.progress as { mods?: CharmMods }).mods = { burnOnHit: 0, burnSeconds: 3, shockPower: 1, rareBonus: 0, ...mods };
  s.player.pos.copy(CAMP);
  return s;
}

const fireHits = (s: Sim, id: number) => s.events('hit').filter((h) => h.targetId === id && h.kind === 'fire');

describe('charm mods', () => {
  it('burnOnHit: melee and shots set enemies burning for burnSeconds, as fire hits', () => {
    const s = sim(5, { burnOnHit: 0.3, burnSeconds: 3 });
    s.player.invulnerable = true;
    const e = s.combat.spawn('coralGolem', CAMP.x, CAMP.y, CAMP.z + 2, { level: 5 }) as Enemy;
    const chest = new Vector3(CAMP.x, CAMP.y + 1.2, CAMP.z);
    const [hit] = s.combat.melee({ origin: chest, yaw: 0, range: 3, arc: 2, weapon: 'driftSword', power: 3, kind: 'slash' });
    expect(hit.amount).toBeGreaterThan(20);
    expect(e.vars.burn).toBe(1);
    s.step(1.2);
    expect(fireHits(s, e.id).length).toBe(2);
    s.step(2.2);
    const fire = fireHits(s, e.id);
    expect(fire.length).toBe(6); // a tick every 0.5 s for 3 s
    const total = fire.reduce((a, h) => a + h.amount, 0);
    expect(Math.abs(total - hit.amount * 0.3)).toBeLessThanOrEqual(3);
    expect(e.vars.burn).toBe(0);
    s.step(2);
    expect(fireHits(s, e.id).length).toBe(6);
    // a hitscan shot burns too; strike() (direct damage / burns) does not
    const shot = s.combat.shoot({ origin: chest, dir: new Vector3(0, 0, 1), range: 10, weapon: 'flintlock', power: 1, kind: 'shot' });
    expect(shot.hits.length).toBe(1);
    expect(e.vars.burn).toBe(1);
    s.step(4);
    s.combat.strike(e.id, 'driftSword', 1, 'slash');
    expect(e.vars.burn).toBe(0);
    // burn ticks never stagger or trigger reactions
    expect(e.ai).not.toBe('stagger');
  });

  it('no mods (stub progress): no burn', () => {
    const s = sim(5);
    s.player.invulnerable = true;
    const e = s.combat.spawn('coralGolem', CAMP.x, CAMP.y, CAMP.z + 2, { level: 5 });
    s.combat.melee({ origin: new Vector3(CAMP.x, CAMP.y + 1.2, CAMP.z), yaw: 0, range: 3, arc: 2, weapon: 'driftSword', power: 1, kind: 'slash' });
    s.step(3.5);
    expect(fireHits(s, e.id).length).toBe(0);
  });

  it('burning can finish an enemy off, once', () => {
    const s = sim(5, { burnOnHit: 9, burnSeconds: 1 });
    s.player.invulnerable = true;
    const e = s.combat.spawn('sandCrab', CAMP.x, CAMP.y, CAMP.z + 2, { level: 5 });
    s.combat.melee({ origin: new Vector3(CAMP.x, CAMP.y + 1.2, CAMP.z), yaw: 0, range: 3, arc: 2, weapon: 'driftSword', power: 0.5, kind: 'slash' });
    expect(e.alive).toBe(true);
    s.step(2);
    expect(e.alive).toBe(false);
    expect(s.events('enemy:death').filter((d) => d.id === e.id).length).toBe(1);
  });

  it('shockPower multiplies chain lightning', () => {
    const dmg = (shockPower: number) => {
      const s = sim(10, { shockPower });
      s.player.invulnerable = true;
      const a = s.combat.spawn('coralGolem', CAMP.x, CAMP.y, CAMP.z + 3, { level: 10 });
      const b = s.combat.spawn('coralGolem', CAMP.x + 2.5, CAMP.y, CAMP.z + 3, { level: 10 });
      const hits = s.combat.chain(a.id, 'trident', 2, 2, 8);
      expect(hits.map((h) => h.enemy.id).sort()).toEqual([a.id, b.id].sort());
      expect(s.events('hit').some((h) => h.kind === 'fire')).toBe(false);
      return hits.reduce((t, h) => t + h.amount, 0);
    };
    expect(dmg(1.25) / dmg(1)).toBeCloseTo(1.25, 1);
  });

  it('rareBonus raises the natural rare chance', () => {
    const rares = (rareBonus: number) => {
      const s = sim(3, { rareBonus });
      s.combat.naturalSpawns = true;
      s.player.invulnerable = true;
      let n = 0, r = 0;
      for (const at of slots.filter((q) => q.kind === 'normal' && q.band[1] <= 6).slice(0, 12)) {
        s.player.pos.set(at.x, at.y, at.z);
        s.step(0.3);
      }
      for (const e of s.combat.enemies) if (!e.elite && !e.boss) { n++; if (e.rare) r++; }
      return { n, r };
    };
    const lucky = rares(15); // RARE_CHANCE * 16 = 1
    expect(lucky.n).toBeGreaterThan(10);
    expect(lucky.r).toBe(lucky.n);
    const plain = rares(0);
    expect(plain.r).toBeLessThan(plain.n * 0.4);
  });
});

// ---------------------------------------------------------------------------------------------

/** in a dash or leap active window (allowed to pass through the player) */
const lunging = (e: Enemy) => e.ai === 'attack' && (e.cur?.fx === 'dash' || e.cur?.fx === 'leap');

interface Crowding { inside: number; worst: number; stacked: number; pairs: number; frames: number }

/** Step and watch: how often does a body end up inside the player, and how often do two enemies stack? */
function watch(s: Sim, seconds: number, onlyIds?: Set<number>): Crowding {
  const out: Crowding = { inside: 0, worst: 0, stacked: 0, pairs: 0, frames: 0 };
  const P = s.player;
  s.step(seconds, 1 / 60, () => {
    out.frames++;
    const live = s.combat.enemies.filter((e) => e.alive && !(e as Enemy).flyer && (!onlyIds || onlyIds.has(e.id))) as Enemy[];
    for (const e of live) {
      if (lunging(e) || e.ai === 'hidden' || e.sp === 'burrow' || e.def.style === 'rooted') continue;
      const yo = e.grounded ? e.pos.y <= P.pos.y + P.height && e.pos.y + e.height >= P.pos.y : e.pos.y >= P.pos.y - e.radius && e.pos.y <= P.pos.y + P.height + e.radius;
      if (!yo) continue;
      const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
      const short = e.radius + P.radius - d;
      if (short > 0.02) { out.inside++; out.worst = Math.max(out.worst, short); }
    }
    if (out.frames % 10) return;
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        if (lunging(a) || lunging(b)) continue;
        out.pairs++;
        if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < (a.radius + b.radius) * 0.7) out.stacked++;
      }
    }
  });
  return out;
}

describe('body separation', () => {
  it('walkers stop at range, never stand inside the player, and fan out', () => {
    const s = sim(5);
    s.player.invulnerable = true;
    const ids: EnemyId[] = ['sandCrab', 'sandCrab', 'sandCrab', 'cutthroat', 'cutthroat', 'bilgeDeckhand', 'bilgeDeckhand', 'barnacleBruiser', 'puddleJelly'];
    ids.forEach((id, i) => {
      const a = (i / ids.length) * Math.PI * 2;
      s.combat.spawn(id, CAMP.x + Math.sin(a) * 5, CAMP.y, CAMP.z + Math.cos(a) * 5, { level: 5, aggro: true });
    });
    const w = watch(s, 20);
    console.log(`[crowd] walkers: inside ${w.inside}/${w.frames} frames (worst ${w.worst.toFixed(2)} m), stacked ${w.stacked}/${w.pairs} pair samples`);
    expect(s.events('enemy:attack').length).toBeGreaterThan(10);
    expect(w.inside).toBe(0);
    expect(w.stacked / w.pairs).toBeLessThan(0.02);
  });

  it('a crab that is reeled in or knocked onto the player is pushed back out', () => {
    const s = sim(3);
    s.player.invulnerable = true;
    const e = s.combat.spawn('sandCrab', CAMP.x + 0.2, CAMP.y, CAMP.z + 0.1, { level: 3, aggro: true }) as Enemy;
    s.step(1 / 60);
    expect(Math.hypot(e.pos.x - CAMP.x, e.pos.z - CAMP.z)).toBeGreaterThanOrEqual(e.radius + 0.4 - 0.02);
  });

  it('swimmers keep off a swimming player', () => {
    const s = sim(5);
    s.player.invulnerable = true;
    const at = slots.find((q) => q.defId === 'snapjaw')!;
    s.player.mode = 'swim';
    s.player.submerged = true;
    s.player.pos.set(at.x, at.y - 0.6, at.z);
    for (let i = 0; i < 4; i++) s.combat.spawn('snapjaw', at.x + 3 * Math.sin(i * 1.6), at.y, at.z + 3 * Math.cos(i * 1.6), { level: 5, aggro: true });
    s.combat.spawn('pufferpop', at.x - 3, at.y, at.z, { level: 5, aggro: true });
    const w = watch(s, 15);
    console.log(`[crowd] swimmers: inside ${w.inside}/${w.frames} frames (worst ${w.worst.toFixed(2)} m), stacked ${w.stacked}/${w.pairs}`);
    expect(w.inside).toBe(0);
    expect(w.stacked / w.pairs).toBeLessThan(0.05);
  });

  it('bosses respect their body: Rustjaw and the Admiral never end up on top of the player', () => {
    const r = sim(6);
    r.world.env.tidePhase = 0.5; // low tide: Rustjaw fights dry
    r.player.invulnerable = true;
    r.player.pos.set(-172, -2.6, 52 + 1.5);
    const rj = r.combat.spawn('rustjaw', -172, -2.6, 52) as Enemy;
    r.step(0.1); // the tide settles; the bell lifts
    const a = watch(r, 25, new Set([rj.id]));
    console.log(`[crowd] rustjaw: inside ${a.inside}/${a.frames} (worst ${a.worst.toFixed(2)} m)`);
    expect(r.combat.activeBoss).toBe(rj);
    expect(a.inside).toBe(0);

    const m = sim(15);
    m.player.invulnerable = true;
    m.player.pos.set(140, -120, -145 + 1);
    const ad = m.combat.spawn('admiralMaw', 140, -120, -145) as Enemy;
    m.step(1 / 60); // engages this frame
    const b = watch(m, 25, new Set([ad.id]));
    console.log(`[crowd] admiralMaw: inside ${b.inside}/${b.frames} (worst ${b.worst.toFixed(2)} m)`);
    expect(b.inside).toBe(0);
  });
});

// ---------------------------------------------------------------------------------------------

/** A spot r m from (x, y, z) that suits the habitat (dry ground / water), or null. */
function spotNear(x: number, y: number, z: number, r: number, water: boolean): Vector3 | null {
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    if (water) { if (world.sea.inWater(px, y, pz) && world.sea.floorAt(px, pz) < y - 0.8) return new Vector3(px, y, pz); continue; }
    const g = world.groundAt(px, pz, y + 1.5);
    if (Number.isFinite(g) && Math.abs(g - y) < 1 && !world.sea.inWater(px, g + 0.3, pz)) return new Vector3(px, g, pz);
  }
  return null;
}

describe('notice beat', () => {
  it('no enemy can land a hit in the first second after it aggroes, even spawned on top of the player', () => {
    const rows: string[] = [];
    let worst = Infinity, worstId = '';
    for (const at of slots) {
      if (at.kind === 'boss' || slots.find((q) => q.defId === at.defId) !== at) continue;
      for (const r of [1.6, 3, 6]) {
        const s = sim(Math.max(at.band[0], 1));
        s.world.env.dayPhase = 0.9;
        const water = at.habitat === 'water', flyer = at.habitat === 'air' || at.habitat === 'deepair';
        s.player.mode = water ? 'swim' : 'ground';
        s.player.submerged = water;
        const p = flyer ? new Vector3(at.x, world.groundAt(at.x, at.z, at.y), at.z) : spotNear(at.x, at.y, at.z, r, water);
        if (!p) continue;
        s.player.pos.set(p.x, water ? p.y - 0.8 : p.y, p.z);
        const e = s.combat.spawn(at.defId, at.x, at.y, at.z, { level: at.band[0], aggro: true }) as Enemy;
        s.step(3);
        const ag = s.log.find((l) => l.name === 'enemy:aggro' && (l.e as { id: number }).id === e.id);
        const first = s.player.taken.find((t) => t.id === e.id);
        if (!ag || !first) continue;
        const dt = first.t - ag.t;
        if (dt < worst) { worst = dt; worstId = `${at.defId} @${r} m`; }
        if (dt < 1.2) rows.push(`${at.defId.padEnd(16)} @${r} m: first hit ${dt.toFixed(2)} s after aggro`);
      }
    }
    console.log(`[notice] earliest first hit ${worst.toFixed(2)} s (${worstId})\n` + rows.join('\n'));
    expect(worst).toBeGreaterThanOrEqual(1.0 - 1e-6);
  });

  it('a noticed enemy shows the alert beat before it moves', () => {
    const s = sim(3);
    const e = s.combat.spawn('sandCrab', CAMP.x, CAMP.y, CAMP.z + 1.6, { level: 3 }) as Enemy;
    e.yaw = Math.PI; // facing the player
    let alerted = false;
    s.step(1, 1 / 60, () => { if (e.ai === 'alert') alerted = true; });
    expect(e.aggro).toBe(true);
    expect(alerted).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------

describe('boss echoes (sq_rematch)', () => {
  const lairOf = (id: EnemyId) => slots.find((q) => q.defId === id && q.kind !== 'normal')!;

  /** walk up to a lair and wait for its occupant */
  function visit(s: Sim, id: EnemyId): Enemy | undefined {
    const l = lairOf(id);
    const water = l.habitat === 'water';
    s.player.mode = water ? 'swim' : 'ground';
    s.player.submerged = water;
    s.player.pos.set(l.x + 9, water ? l.y : s.world.groundAt(l.x + 9, l.z, l.y + 3), l.z);
    s.step(1);
    return s.combat.enemies.find((q) => q.defId === id && q.alive) as Enemy | undefined;
  }

  function slay(s: Sim, e: Enemy): void {
    for (let i = 0; i < 400 && e.alive; i++) { s.combat.strike(e.id, 'driftSword', 400, 'slash'); s.step(1 / 30); }
  }

  it('after the ending the five lairs hold level-20 echoes; laying them to rest completes the quest', () => {
    const s = makeSim({ level: 20, world });
    calmWorld(s.world);
    s.player.invulnerable = true;
    const q = createQuests(s.ctx);
    s.ctx.quests = q;
    // before the ending: the real Rustjaw at level 6, no Scuttle anywhere
    const real = visit(s, 'rustjaw')!;
    expect(real.level).toBe(6);
    expect(real.echo).toBe(false);
    expect(visit(s, 'captainScuttle')).toBeUndefined();
    expect(s.combat.echoAwake('rustjaw')).toBe(false);

    q.deserialize({ quests: { sq_rematch: { s: 'active', step: 0, c: [0, 0, 0, 0, 0] } }, flags: ['ending_seen'] });
    expect(s.combat.echoAwake('rustjaw')).toBe(true);
    expect(s.combat.echoAwake('sandCrab')).toBe(false);
    // the old Rustjaw is still standing until it despawns out of range; then the lair wakes its echo
    s.player.pos.set(-60, 2, 100);
    s.step(1);
    expect(real.alive && !(real as Enemy).removed).toBe(false);

    s.world.env.tidePhase = 0.5; // Rustjaw only fights at low tide
    for (const id of ['rustjaw', 'captainScuttle', 'admiralMaw', 'pearlWarden', 'hollowMother'] as EnemyId[]) {
      s.combat.peace = 0; // (nobody picks a fight for 6 s after a boss falls; the way to the next lair is longer)
      const e = visit(s, id);
      expect(e, id).toBeDefined();
      expect(e!.echo, id).toBe(true);
      expect(e!.level, id).toBe(20);
      expect(e!.vars.echo, id).toBe(1);
      expect(e!.name.startsWith('Echo of'), e!.name).toBe(true);
      expect(e!.tag).toBe(`echo:${id}`);
      slay(s, e!);
      expect(e!.alive, id).toBe(false);
      s.step(7); // (nobody picks a fight for six seconds after a boss falls, the next lair's included)
      expect(s.events('enemy:death').some((d) => d.id === e!.id && d.defId === id && d.level === 20)).toBe(true);
      s.step(6.2); // (nobody picks a fight for six seconds after a boss falls: bosses.ts DEFEAT_PEACE)
    }
    const view = q.quests().find((v) => v.id === 'sq_rematch')!;
    expect(view.objectives.every((o) => o.done), JSON.stringify(view.objectives)).toBe(true);
    expect(view.state).toBe('ready');
  });

  it('spawnEcho and an echo tag spawn echoes anywhere; echoes keep their mark through a wipe', () => {
    const s = sim(20);
    const a = s.combat.spawnEcho('admiralMaw', 140, -120, -145) as Enemy;
    expect(a.echo && a.level === 20 && a.tag === 'echo:admiralMaw').toBe(true);
    const plain = s.combat.spawn('admiralMaw', 140, -120, -145) as Enemy;
    expect(plain.echo).toBe(false);
    expect(plain.level).toBe(15);
    const b = s.combat.spawn('captainScuttle', CAMP.x, CAMP.y, CAMP.z + 4, { tag: 'echo-ship', aggro: true }) as Enemy;
    expect(b.echo && b.level === 20).toBe(true);
    expect(b.maxHp).toBeGreaterThan(plain.maxHp * 0.8);
    s.step(0.5);
    s.player.alive = false; s.player.mode = 'dead';
    s.step(0.2);
    expect(s.events('boss:end').some((x) => x.defId === 'captainScuttle' && !x.won)).toBe(true);
    expect(b.vars.echo).toBe(1);
    // a plain roster id ignores the echo switch
    const crab = s.combat.spawn('sandCrab', CAMP.x, CAMP.y, CAMP.z, { tag: 'echo', level: 3 }) as Enemy;
    expect(crab.echo).toBe(false);
    expect(crab.level).toBe(3);
  });
});
