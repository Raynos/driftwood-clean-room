// Phase 5b: how blows feel (hit-stop by damage, perfect dodge), the kinds' tricks (crabs flip, blobs split),
// elite affixes, ripostes and boss entrances.

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { calmWorld, lowTide, makeSim, type Sim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';
import type { SimEvents } from '../src/sim/api';
import { AFFIXES, AFFIX_NAME, FRENZY_AT, WARD_PASS, WARD_STAGGER, pickAffix } from '../src/sim/combat/affix';
import { FLIP_TAKEN, FLIP_T, SPLIT_HP } from '../src/sim/combat/tricks';
import { BOSS_INTRO, RUSTJAW_DAZE, RUSTJAW_DAZED_TAKEN } from '../src/sim/combat/bosses';
import { generateSlots } from '../src/sim/combat';
import { beginAttack } from '../src/sim/combat/attacks';
import { atkById } from '../src/sim/combat/defs';
import { dryReach } from '../src/game/actions';
import { CON_RING, FEET_LEAD, feetLook, markLook, resample, rimLoop } from '../src/render/fx/combatMarks';
import { PERFECT_COOLDOWN, PERFECT_WINDOW, STOP, blowShake, hitStop, isPerfect } from '../src/game/combat/feel';

const world = new GameWorld();
const slots = generateSlots(world);

function flatLand(w: GameWorld, x: number, z: number): Vector3 {
  for (let r = 0; r < 40; r += 1) {
    for (let k = 0; k < 12; k++) {
      const px = x + Math.sin(k * 0.52) * r, pz = z + Math.cos(k * 0.52) * r;
      const u = w.terrain.upperAt(px, pz);
      if (!(u > 1.8)) continue;
      const s = Math.hypot(w.terrain.upperAt(px + 2, pz) - w.terrain.upperAt(px - 2, pz), w.terrain.upperAt(px, pz + 2) - w.terrain.upperAt(px, pz - 2)) / 4;
      if (s < 0.25) return new Vector3(px, u, pz);
    }
  }
  throw new Error('no flat land');
}

function field(level = 5): { s: Sim; at: Vector3 } {
  const s = makeSim({ level, world });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  // a wild camp's spot, out of town (settlements are safe: foes there drop the fight)
  const slot = slots.find((q) => q.defId === 'sandCrab' && q.habitat === 'land')!;
  const at = flatLand(s.world, slot.x, slot.z);
  s.player.pos.set(at.x + 8, at.y, at.z);
  return { s, at };
}

function listen<K extends keyof SimEvents>(s: Sim, name: K): SimEvents[K][] {
  const out: SimEvents[K][] = [];
  s.bus.on(name, (e) => out.push(e));
  return out;
}

const hitFrom = (s: Sim, e: Enemy, knock: number) => s.combat.playerHit(e, 'driftSword', 0.5, 'slash', e.pos.clone(), new Vector3(0, 0, -1), knock, null);

describe('feel: hit-stop and shake follow the blow', () => {
  const blow = { amount: 5, maxHp: 500, crit: false, killed: false, boss: false, melee: true, heavy: false };
  it('a scratch holds 50 ms, a light blow at most 70, a heavy 90, a crit 30 more, a boss kill 260', () => {
    expect(hitStop(blow)).toBeCloseTo(STOP.light, 2);
    expect(hitStop({ ...blow, amount: 250, heavy: true })).toBeCloseTo(STOP.heavy, 2);
    // the light string never holds long, however hard it lands
    expect(hitStop({ ...blow, amount: 400 })).toBeCloseTo(STOP.lightCap, 2);
    expect(hitStop({ ...blow, crit: true })).toBeCloseTo(STOP.light + STOP.crit, 2);
    expect(hitStop({ ...blow, killed: true })).toBeGreaterThanOrEqual(STOP.kill);
    expect(hitStop({ ...blow, killed: true, boss: true })).toBe(STOP.bossKill);
    expect(hitStop({ ...blow, amount: 1e6, crit: true, killed: true })).toBeLessThanOrEqual(STOP.cap);
    // a heavy never feels like a scratch, even on a big body
    expect(hitStop({ ...blow, heavy: true })).toBeGreaterThan(0.075);
    // shots keep their rhythm
    expect(hitStop({ ...blow, melee: false })).toBeLessThan(0.02);
  });
  it('shake grows with the share of the bar a blow takes', () => {
    expect(blowShake({ ...blow, amount: 200 }, 0.12)).toBeGreaterThan(blowShake(blow, 0.12));
    expect(blowShake({ ...blow, crit: true }, 0.12)).toBeGreaterThan(blowShake(blow, 0.12));
  });
  it('a perfect dodge is a roll begun just before the blow, not one long finished', () => {
    expect(isPerfect(0, 99)).toBe(true);
    expect(isPerfect(PERFECT_WINDOW - 0.01, 99)).toBe(true);
    expect(isPerfect(PERFECT_WINDOW + 0.05, 99)).toBe(false);
    expect(isPerfect(-1, 99)).toBe(false);
    expect(isPerfect(0.05, PERFECT_COOLDOWN - 0.1)).toBe(false);
  });
});

describe('perfect dodge: the sim reports blows met by i-frames, and a riposte follows', () => {
  it('a strike that meets a rolling hero is an evade, not damage', () => {
    const { s, at } = field(3);
    const evades = listen(s, 'player:evade');
    const e = s.combat.spawn('sandCrab', at.x, at.y, at.z, { level: 3, aggro: true }) as Enemy;
    s.player.pos.set(at.x + 1.2, at.y, at.z);
    s.player.invulnerable = true;
    s.step(6);
    expect(s.player.taken.length).toBe(0);
    expect(evades.length).toBeGreaterThan(0);
    expect(evades.every((v) => v.fromId === e.id)).toBe(true);
  });
  it('an armed riposte makes the next blow a sure, harder crit, once', () => {
    const { s, at } = field(5);
    const e = s.combat.spawn('barnacleBruiser', at.x, at.y, at.z, { level: 5 }) as Enemy;
    const plain = hitFrom(s, e, 0)!;
    expect(plain.crit).toBe(false);
    s.combat.armRiposte();
    const r = hitFrom(s, e, 0)!;
    expect(r.crit).toBe(true);
    expect(r.amount).toBeGreaterThan(plain.amount * 1.6);
    expect(hitFrom(s, e, 0)!.crit).toBe(false);
    // and it wears off
    s.combat.armRiposte(0.5);
    s.step(0.6);
    expect(hitFrom(s, e, 0)!.crit).toBe(false);
  });
});

describe('kinds have a trick', () => {
  it('a crab hit by a heavy goes over on its back and takes more', () => {
    const { s, at } = field(3);
    const tricks = listen(s, 'enemy:trick');
    const e = s.combat.spawn('sandCrab', at.x, at.y, at.z, { level: 3 }) as Enemy;
    e.maxHp = e.hp = 10000;
    const light = hitFrom(s, e, 3)!;
    expect(e.vars.flip ?? 0).toBe(0);
    s.step(1.5);
    hitFrom(s, e, 8);
    expect(e.ai).toBe('stagger');
    expect(e.vars.flip).toBe(1);
    expect(e.stagT).toBeCloseTo(FLIP_T, 1);
    expect(tricks.some((t) => t.what === 'flip' && t.id === e.id)).toBe(true);
    const belly = hitFrom(s, e, 0)!;
    expect(belly.amount / light.amount).toBeGreaterThan(FLIP_TAKEN - 0.2);
    s.step(FLIP_T + 0.2);
    expect(e.vars.flip).toBe(0);
  });
  it('a puddle jelly splits into two droplets that do not split again', () => {
    const { s, at } = field(2);
    const e = s.combat.spawn('puddleJelly', at.x, at.y, at.z, { level: 2 }) as Enemy;
    s.combat.playerHit(e, 'driftSword', 100, 'slash', e.pos.clone(), new Vector3(0, 0, -1), 0, null);
    expect(e.alive).toBe(false);
    const drops = s.combat.enemies.filter((o) => o.alive && o.defId === 'puddleJelly') as Enemy[];
    expect(drops.length).toBe(2);
    for (const d of drops) {
      expect(d.vars.small).toBe(1);
      expect(d.scale).toBeLessThan(e.scale);
      expect(d.maxHp).toBeLessThanOrEqual(Math.ceil(e.maxHp * SPLIT_HP));
      expect(d.aggro).toBe(true);
      s.combat.playerHit(d, 'driftSword', 100, 'slash', d.pos.clone(), new Vector3(0, 0, -1), 0, null);
    }
    expect(s.combat.enemies.filter((o) => o.alive && o.defId === 'puddleJelly').length).toBe(0);
  });
});

describe('swings keep the hero on dry land', () => {
  // a beach sloping into the sea along +x: ground at 1 - 0.25 x, sea level 0
  const beach = { sea: { level: 0 }, groundAt: (x: number) => 1 - 0.25 * x, inWater: (_x: number, y: number) => y < 0 };
  it('a lunge toward the surf stops where the water passes the knees', () => {
    expect(dryReach(beach, 0, 1, 0, 1, 0, 3)).toBe(3);
    const r = dryReach(beach, 4, 0, 0, 1, 0, 3);
    expect(r).toBe(1.5); // the ground drops below the knees past x = 5.8
    expect(dryReach(beach, 4, 0, 0, -1, 0, 3)).toBe(3);
  });
});

describe('two attackers take turns', () => {
  it('two deckhands never land their blows on the hero together', () => {
    const { s, at } = field(6);
    s.player.pos.set(at.x, at.y, at.z);
    const a = s.combat.spawn('bilgeDeckhand', at.x + 2, at.y, at.z, { level: 6, aggro: true }) as Enemy;
    const b = s.combat.spawn('bilgeDeckhand', at.x - 2, at.y, at.z, { level: 6, aggro: true }) as Enemy;
    s.step(40, 1 / 60, () => { s.player.pos.set(at.x, at.y, at.z); });
    const hits = s.player.taken.filter((h) => h.id === a.id || h.id === b.id);
    expect(new Set(hits.map((h) => h.id)).size).toBe(2);
    let twins = 0;
    for (let i = 1; i < hits.length; i++) if (hits[i].id !== hits[i - 1].id && hits[i].t - hits[i - 1].t < 0.2) twins++;
    expect(twins).toBe(0);
  });
});

describe('bombs fly home', () => {
  it('a swing that catches a thrown bomb before it blows bursts it on the thrower', () => {
    const { s, at } = field(8);
    const tricks = listen(s, 'enemy:trick');
    s.player.invulnerable = true;
    const m = s.combat.spawn('powderMonkey', at.x, at.y, at.z, { level: 8, aggro: true }) as Enemy;
    s.player.pos.set(at.x + 6, at.y, at.z);
    const bomb = () => s.combat.proj.list.find((p) => p.alive && p.kind === 'bomb' && p.owner === m.id);
    s.player.pos.set(at.x + 4, at.y, at.z);
    beginAttack(s.combat, m, atkById(m.def, 'bomb')!);
    let b = bomb();
    for (let i = 0; i < 300 && !b; i++) { s.step(1 / 60); b = bomb(); }
    expect(b).toBeDefined();
    // step off the mark; it lands where the hero stood, fizzing
    s.player.pos.z += 2.5;
    for (let i = 0; i < 300 && b!.alive && !b!.landed; i++) s.step(1 / 60);
    expect(b!.landed).toBe(true);
    const hp = m.hp;
    const o = b!.pos.clone().setY(b!.pos.y + 0.8);
    s.combat.melee({ origin: o, yaw: 0, range: 3.5, arc: Math.PI * 2, vertical: 2.4, weapon: 'driftSword', power: 1, kind: 'slash', knock: 3 });
    expect(b!.alive).toBe(false);
    expect(m.hp).toBeLessThan(hp);
    expect(tricks.some((t) => t.what === 'bat_back' && t.id === m.id)).toBe(true);
  });
});

describe('elite affixes', () => {
  it('every generic elite wears one, on its name; flyers never burn the ground', () => {
    const { s, at } = field(5);
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const e = s.combat.spawn('barnacleBruiser', at.x, at.y, at.z, { level: 5, elite: true }) as Enemy;
      expect(e.affix).not.toBeNull();
      expect(e.name.startsWith(AFFIX_NAME[e.affix!] + ' ')).toBe(true);
      seen.add(e.affix!);
    }
    expect(seen.size).toBeGreaterThan(2);
    for (let id = 0; id < 50; id++) expect(pickAffix(id, 'air')).not.toBe('molten');
    expect(AFFIXES.length).toBe(4);
    // named elites and plain foes carry none
    expect((s.combat.spawn('oldPincer', at.x, at.y, at.z) as Enemy).affix).toBeNull();
    expect((s.combat.spawn('sandCrab', at.x, at.y, at.z) as Enemy).affix).toBeNull();
  });

  function elite(s: Sim, at: Vector3, want: string): Enemy {
    for (let i = 0; i < 40; i++) {
      const e = s.combat.spawn('bilgeDeckhand', at.x, at.y, at.z, { level: 5, elite: true }) as Enemy;
      if (e.affix === want) return e;
      s.combat.despawn(e, 0);
    }
    throw new Error('no ' + want);
  }

  it('a warded elite shrugs off the light string until a heavy cracks the ward', () => {
    const { s, at } = field(5);
    const tricks = listen(s, 'enemy:trick');
    const e = elite(s, at, 'warded');
    const hits = listen(s, 'hit');
    const warded = hitFrom(s, e, 3)!;
    expect(hits.at(-1)!.blocked).toBe(true);
    s.step(1);
    const broke = hitFrom(s, e, 8)!;
    expect(broke.amount / warded.amount).toBeGreaterThan(1 / WARD_PASS - 0.6);
    expect(e.vars.ward).toBe(0);
    expect(e.ai).toBe('stagger');
    expect(e.stagT).toBeCloseTo(WARD_STAGGER, 1);
    expect(tricks.some((t) => t.what === 'ward_break')).toBe(true);
  });

  it('a frenzied elite turns hot below 40%; a swift one runs and swings sooner', () => {
    const { s, at } = field(5);
    const f = elite(s, at, 'frenzied');
    expect(f.speedMul).toBe(1);
    f.hp = Math.floor(f.maxHp * FRENZY_AT) + 5;
    hitFrom(s, f, 0);
    expect(f.vars.frenzy).toBe(1);
    expect(f.speedMul).toBeGreaterThan(1.2);
    expect(f.cdMul).toBeLessThan(1);
    const w = elite(s, at, 'swift');
    expect(w.speedMul).toBeGreaterThan(1.2);
    expect(w.cdMul).toBeLessThan(1);
  });

  it('a molten elite leaves burning ground behind it', () => {
    const { s, at } = field(5);
    const m = elite(s, at, 'molten');
    s.player.invulnerable = true;
    s.player.pos.set(at.x + 14, at.y, at.z);
    s.combat.aggroOn(m, false);
    s.step(5);
    expect(s.combat.hazards.some((h) => h.owner === m.id)).toBe(true);
  });
});

describe('boss entrance', () => {
  it('a boss shows itself for a beat, untouchable, then fights', () => {
    const s = makeSim({ level: 6, world: new GameWorld() });
    lowTide(s.world);
    s.combat.naturalSpawns = false;
    const intros = listen(s, 'boss:intro');
    s.player.pos.set(-172, -2.6, 52 + 6);
    const e = s.combat.spawn('rustjaw', -172, -2.6, 52) as Enemy;
    s.step(0.3);
    expect(intros.length).toBe(1);
    expect(intros[0].title.length).toBeGreaterThan(0);
    expect(e.invuln).toBe(true);
    expect(s.combat.strike(e.id, 'driftSword', 5, 'slash')).toBeNull();
    expect(s.events('enemy:telegraph').filter((t) => t.id === e.id).length).toBe(0);
    s.step(BOSS_INTRO);
    expect(e.invuln).toBe(false);
    expect(s.combat.strike(e.id, 'driftSword', 5, 'slash')).not.toBeNull();
  });

  function rustjaw(): { s: Sim; e: Enemy } {
    const s = makeSim({ level: 6, world: new GameWorld() });
    lowTide(s.world);
    s.combat.naturalSpawns = false;
    s.player.invulnerable = true;
    s.player.pos.set(-172, -2.6, 52 + 6);
    const e = s.combat.spawn('rustjaw', -172, -2.6, 52) as Enemy;
    s.step(0.3 + BOSS_INTRO);
    return { s, e };
  }

  it('each phase changes the arena: Rustjaw\'s hold spills bilge at its edge', () => {
    const { s, e } = rustjaw();
    const mine = () => s.combat.hazards.filter((h) => h.owner === e.id && h.remaining > 30).length;
    expect(mine()).toBe(0);
    e.hp = e.maxHp * 0.6;
    s.step(0.1);
    expect(e.phase).toBe(1);
    expect(mine()).toBe(2);
    e.hp = e.maxHp * 0.3;
    s.step(0.1);
    expect(mine()).toBe(5);
  });

  it('Rustjaw\'s tuck has an answer: a heavy cracks the bell and leaves him dazed and soft', () => {
    const { s, e } = rustjaw();
    e.hp = Math.floor(e.maxHp * 0.48);
    s.step(0.5);
    expect(e.sp).toBe('tuck');
    const dir = new Vector3(0, 0, -1);
    const light = s.combat.playerHit(e, 'driftSword', 1, 'slash', e.pos.clone(), dir, 3, null)!;
    expect(e.sp).toBe('tuck');
    const heavy = s.combat.playerHit(e, 'driftSword', 1, 'slash', e.pos.clone(), dir, 9, null)!;
    expect(e.sp).toBe('dazed');
    expect(e.vars.daze).toBe(1);
    expect(heavy.amount / light.amount).toBeGreaterThan(RUSTJAW_DAZED_TAKEN / 0.2 - 1.5);
    s.step(RUSTJAW_DAZE + 0.2);
    expect(e.sp).not.toBe('dazed');
    expect(e.dmgIn).toBe(1);
  });
});

describe('combat marks stay out of the way (bible §9.3)', () => {
  it('a ring is dim at rest and only a wind-up turns it bright and red', () => {
    const rest = markLook(true, 0, 0), wind = markLook(true, 1, 0.3);
    expect(rest.k).toBeLessThanOrEqual(0.45);
    expect(rest.heat).toBe(0);
    expect(wind.heat).toBe(1);
    expect(wind.k).toBeGreaterThan(0.5);
    // the deadliest con is not drawn red: red means a blow is coming
    const red = CON_RING.red;
    expect(((red >> 8) & 0xff) > 0x40 || (red & 0xff) > 0x40).toBe(true);
  });
});

describe('tells at the feet and rims (playtest p2: a pack emptied the hero unseen)', () => {
  it('a blow lays its wedge at the hero\'s feet only in its last FEET_LEAD s, brighter as it lands', () => {
    expect(feetLook(FEET_LEAD + 0.05)).toBe(0);
    expect(feetLook(FEET_LEAD)).toBeGreaterThan(0.4);
    expect(feetLook(0.05)).toBeGreaterThan(feetLook(0.4));
  });

  it('every ground shape has a closed rim of evenly spaced points', () => {
    const shapes = [{ kind: 'circle', r: 2 }, { kind: 'cone', r: 3, angle: 1.2 }, { kind: 'line', len: 6, width: 1.4 }, { kind: 'ring', r0: 2, r1: 10 }] as const;
    for (const sh of shapes) {
      const pts = resample(rimLoop(sh, 0.5), 48);
      expect(pts.length).toBe(48);
      const far = Math.max(...pts.map(([x, z]) => Math.hypot(x, z)));
      const want = sh.kind === 'circle' ? 2 : sh.kind === 'cone' ? 3 : sh.kind === 'line' ? Math.hypot(0.7, 6) : 5;
      expect(far).toBeCloseTo(want, 1);
    }
    // a cone opens forward (+z)
    expect(Math.min(...rimLoop({ kind: 'cone', r: 3, angle: 1.2 }).map(([, z]) => z))).toBeGreaterThanOrEqual(0);
  });
});
