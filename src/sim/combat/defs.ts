// Enemy tuning: one record per roster id and per BOSSES entry.
// Damage = enemyDamage(level) * dmgMul * attack.dmg * takenMod(enemy - player level).
// Health = enemyHp(level) * hpMul (rare x2, elite x5); bosses use bossHp(level) * hpMul.
//
// Attack anim tags per archetype (the renderer maps archetype + tag to a pose):
//   quick = light jab/pinch/slash      heavy = big overhead/claw     lunge = forward thrust/bite
//   ranged = spit/shot/throw           slam = body or weapon slam    spin = spinning sweep
//   cast = channel/aim/summon/howl     charge = dash/dive/strafe     burst = pulse/inflate/erupt
//   special1 = flurry/coil/lightning   special2 = whistle/call/rain  special3 = boss extra

import type { AttackAnim, DamageKind, TelegraphShape } from '../api';
import { BOSSES, ROSTER, type EnemyId } from '../../data/roster';
import type { EAtk, EnemyDef, Fx, HazardDef, ProjDef } from './types';

const circle = (r: number): TelegraphShape => ({ kind: 'circle', r });
const cone = (r: number, angle: number): TelegraphShape => ({ kind: 'cone', r, angle });
const line = (len: number, width: number): TelegraphShape => ({ kind: 'line', len, width });
const ring = (r0: number, r1: number): TelegraphShape => ({ kind: 'ring', r0, r1 });

function A(id: string, anim: AttackAnim, windup: number, active: number, recover: number, range: number, shape: TelegraphShape | null, kind: DamageKind, fx: Fx, dmg: number, cd: number, extra: Partial<EAtk> = {}): EAtk {
  return { id, anim, windup, active, recover, range, shape, kind, fx, dmg, cd, idx: 0, ...extra };
}

// ---- shared projectile / hazard recipes
const BURN: HazardDef = { hk: 'burn', kind: 'fire', r: 1.4, life: 4, dmg: 0.3, tick: 0.5 };
const ACID: HazardDef = { hk: 'acid', kind: 'poison', r: 1.5, life: 3, dmg: 0.25, tick: 0.5 };
const INK: HazardDef = { hk: 'ink', kind: 'poison', r: 4, life: 8, dmg: 0.3, tick: 0.5, sphere: true };
const SPOUT: HazardDef = { hk: 'spout', kind: 'water', r: 2.2, life: 9, dmg: 0.45, tick: 0.5, seek: 2.6 };
const SPIT: ProjDef = { kind: 'spit', speed: 0, radius: 0.25, range: 24, lob: 0.95, gravity: 18, blast: 1.4 };
const ACIDSPIT: ProjDef = { kind: 'spit', speed: 0, radius: 0.25, range: 20, lob: 0.9, gravity: 16, blast: 1.5, hazard: ACID };
const MAGMA: ProjDef = { kind: 'glob', speed: 0, radius: 0.3, range: 24, lob: 1.0, gravity: 16, blast: 1.8, hazard: BURN };
const BULLET: ProjDef = { kind: 'bullet', speed: 45, radius: 0.1, range: 24 };
const BOMB: ProjDef = { kind: 'bomb', speed: 0, radius: 0.3, range: 20, lob: 0.85, gravity: 16, fuse: 0.9, blast: 2.5 };
const KEG: ProjDef = { kind: 'bomb', speed: 0, radius: 0.4, range: 24, lob: 1.0, gravity: 16, fuse: 1.0, blast: 3.2 };
const SPINE: ProjDef = { kind: 'spine', speed: 10, radius: 0.15, range: 4.5 };
const SPEAR: ProjDef = { kind: 'spear', speed: 24, radius: 0.2, range: 24 };
const SPARK: ProjDef = { kind: 'spark', speed: 6, radius: 0.3, range: 60, homing: 1.8, life: 5 };
const WEB: ProjDef = { kind: 'glob', speed: 16, radius: 0.35, range: 18, root: 1.5 };

type Base = Partial<Omit<EnemyDef, 'id' | 'attacks'>>;

function D(id: EnemyId, base: Base, attacks: EAtk[]): EnemyDef {
  attacks.forEach((a, i) => (a.idx = i));
  return {
    id, hpMul: 1, dmgMul: 1, walk: 1.6, run: 4, turn: 5, accel: 14, aggro: 13, leash: 32, style: 'melee',
    orbitR: 4, kite: [7, 13], alt: [6, 10], poise: 4, staggerT: 0.45, wander: 6, pack: [2, 4],
    ...base, attacks,
  };
}

const list: EnemyDef[] = [
  // ---- band 1-3
  D('sandCrab', { hpMul: 0.8, dmgMul: 0.8, walk: 1.6, run: 4.2, turn: 7, aggro: 11, leash: 28, style: 'orbit', orbitR: 2.8, poise: 2.5, skittish: 0.3 }, [
    A('pinch', 'quick', 0.62, 0.4, 0.5, 1.8, cone(1.9, 1.5), 'slash', 'strike', 0.75, 1.4, { pulses: 2, follow: true, track: 4 }),
  ]),
  D('puddleJelly', { walk: 1.1, run: 2.6, turn: 4, aggro: 10, poise: 3, hop: true }, [
    A('flop', 'slam', 0.65, 0.35, 0.9, 4.0, circle(1.8), 'water', 'leap', 1.5, 2.2, { atTarget: true }),
  ]),
  D('biscuitGull', { hpMul: 0.7, dmgMul: 0.9, walk: 4, run: 7, turn: 3.5, aggro: 15, leash: 34, style: 'flyer', orbitR: 5, alt: [6, 9], poise: 2, pack: [2, 3] }, [
    A('dive', 'charge', 0.75, 0.55, 0.4, 11, line(9, 1.2), 'pierce', 'dash', 1.1, 2.6, { speed: 20, follow: true, track: 3, groundedOnMiss: 1.6 }),
  ]),
  // ---- band 4-6
  D('barnacleBruiser', { hpMul: 2.2, dmgMul: 1.3, walk: 1.1, run: 2.4, turn: 2.5, aggro: 9, poise: 7, guard: 0.35, pack: [2, 3] }, [
    A('slam', 'heavy', 1.1, 0.25, 1.0, 2.6, line(3.0, 2.0), 'blunt', 'strike', 1.7, 3.0, { knock: 6, follow: true, track: 2 }),
    A('pinch', 'quick', 0.55, 0.25, 0.6, 1.9, cone(2.1, 1.3), 'slash', 'strike', 0.8, 1.8, { follow: true, track: 3 }),
  ]),
  D('snapjaw', { hpMul: 0.8, dmgMul: 0.75, walk: 2.5, run: 5.5, turn: 6, aggro: 13, leash: 26, style: 'orbit', orbitR: 4, poise: 2, fleeAfter: 1.6, pack: [3, 4] }, [
    A('bite', 'lunge', 0.5, 0.3, 0.3, 4.5, line(4.5, 1.0), 'pierce', 'dash', 1.0, 2.2, { speed: 12, follow: true, track: 4 }),
    // fish leap: out of the surf at a hero on the beach; it flops where it lands (soft), then hops back
    A('breach', 'lunge', 0.8, 0.55, 0.4, 8, circle(1.5), 'pierce', 'leap', 1.1, 5, { atTarget: true, minRange: 2.5, when: 'ashore', breach: true }),
  ]),
  D('bilgeDeckhand', { hpMul: 1.1, walk: 1.8, run: 4.4, turn: 5, backoff: 1.0 }, [
    A('combo', 'quick', 0.6, 0.6, 0.6, 2.1, cone(2.4, 1.8), 'slash', 'strike', 0.65, 2.6, { pulses: 2, follow: true, track: 3 }),
    A('lunge', 'lunge', 0.7, 0.3, 0.7, 5, line(5, 1.2), 'slash', 'dash', 1.0, 5, { minRange: 3, speed: 12, follow: true, track: 2.5 }),
  ]),
  D('pufferpop', { hpMul: 0.9, dmgMul: 1.2, walk: 1.2, run: 2.6, turn: 3, aggro: 10, style: 'drift', poise: 3 }, [
    A('burst', 'burst', 1.2, 0.15, 2.0, 3.2, circle(4.5), 'pierce', 'proj', 0.9, 4.5, { proj: SPINE, count: 12, radial: true, inner: 1.6 }),
  ]),
  D('lostSailor', { hpMul: 1.0, dmgMul: 1.1, walk: 1.0, run: 1.8, turn: 3, aggro: 15, style: 'drift', blink: 4 }, [
    A('lantern', 'heavy', 0.75, 0.25, 0.8, 2.3, cone(2.6, 2.0), 'blunt', 'strike', 1.2, 2.2, { follow: true, track: 2.5 }),
  ]),
  // ---- band 7-9
  D('mossSkink', { walk: 2.5, run: 6.5, turn: 8, aggro: 14, style: 'orbit', orbitR: 5 }, [
    A('pounce', 'lunge', 0.6, 0.45, 0.6, 7.5, circle(1.7), 'pierce', 'leap', 1.3, 3.2, { minRange: 3, atTarget: true }),
    A('tail', 'spin', 0.45, 0.2, 0.5, 2.6, cone(2.8, 2.4), 'blunt', 'strike', 0.9, 2.0, { when: 'behind', back: true, knock: 5, weight: 3 }),
    A('bite', 'quick', 0.5, 0.2, 0.5, 1.9, cone(2.1, 1.3), 'pierce', 'strike', 0.85, 1.6, { follow: true, track: 4 }),
    // beasts charge in a straight line: step aside and let it run into the bank (dazed, x1.5)
    A('charge', 'charge', 0.8, 0.7, 0.7, 11, line(11, 1.4), 'blunt', 'dash', 1.2, 6, { minRange: 5, speed: 15, follow: true, track: 2, lockLast: 0.35, knock: 6, wallStun: 2.2, weight: 2 }),
  ]),
  D('snapvine', { hpMul: 1.3, walk: 0, run: 0, turn: 3, aggro: 17, leash: 99, style: 'rooted', poise: 6, duck: 3, wander: 0, pack: [2, 3] }, [
    // a direct hit of sap roots the hero for a moment (plants root): roll the lob, don't tank it
    A('spit', 'ranged', 0.7, 0.1, 0.6, 16, circle(1.4), 'poison', 'proj', 1.0, 1.4, { minRange: 2.8, atTarget: true, proj: { ...SPIT, root: 0.7 } }),
    A('bite', 'lunge', 0.55, 0.2, 0.7, 2.8, cone(3.0, 1.6), 'pierce', 'strike', 1.2, 1.8, { follow: true, track: 3, weight: 3 }),
    // roots burst up in a ring where the hero stands and close: roll out of it before it does, or stand rooted
    A('tangle', 'cast', 1.0, 0.25, 0.7, 10, circle(2.3), 'poison', 'strike', 0.5, 7, { atTarget: true, minRange: 3, root: 1.8, weight: 2 }),
  ]),
  D('lanternJelly', { hpMul: 0.9, dmgMul: 0.9, walk: 1.0, run: 1.6, turn: 2, aggro: 11, style: 'drift', poise: 3 }, [
    A('pulse', 'burst', 0.9, 0.35, 1.6, 2.6, circle(2.8), 'shock', 'strike', 1.1, 0.6, { unflinching: 3 }),
  ]),
  D('reefEel', { dmgMul: 1.3, walk: 1.5, run: 3, turn: 5, aggro: 9, leash: 14, style: 'ambush', fleeAfter: 2.0, retreatHome: true, wander: 2, pack: [2, 3] }, [
    A('lunge', 'lunge', 1.0, 0.35, 0.5, 6.5, line(7, 1.2), 'pierce', 'dash', 1.5, 2.6, { speed: 16, follow: true, track: 1.5, unflinching: 3 }),
  ]),
  D('cutthroat', { hpMul: 1.1, walk: 2, run: 5, turn: 6, aggro: 14, dodge: 2 }, [
    A('flurry', 'special1', 0.6, 0.9, 0.8, 2.2, cone(2.5, 1.6), 'slash', 'strike', 0.7, 3.0, { pulses: 3, follow: true, track: 2.5, unflinching: 3 }),
    A('slash', 'quick', 0.62, 0.2, 0.5, 2.0, cone(2.3, 1.5), 'slash', 'strike', 0.85, 1.6, { follow: true, track: 3 }),
  ]),
  D('powderMonkey', { hpMul: 0.8, walk: 2, run: 4.2, turn: 5, aggro: 17, style: 'kite', kite: [7, 13], poise: 3 }, [
    A('pistol', 'ranged', 1.0, 0.1, 0.7, 15, line(16, 0.5), 'shot', 'proj', 1.3, 2.6, { minRange: 3.5, follow: true, track: 3, lockLast: 0.3, proj: BULLET }),
    A('bomb', 'cast', 0.7, 0.15, 0.8, 5.5, circle(2.5), 'fire', 'proj', 1.6, 6, { atTarget: true, proj: BOMB, weight: 4 }),
  ]),
  // ---- band 10-12
  D('tigerfin', { hpMul: 1.6, dmgMul: 1.3, walk: 3, run: 5, turn: 1.8, aggro: 18, leash: 40, style: 'orbit', orbitR: 10, poise: 7, pack: [2, 3] }, [
    A('charge', 'charge', 0.9, 0.75, 1.2, 13, line(14, 1.8), 'pierce', 'dash', 1.6, 3.6, { minRange: 4, speed: 17, follow: true, track: 1.5, knock: 6 }),
    A('bite', 'quick', 0.6, 0.2, 0.6, 2.6, cone(3.0, 1.2), 'pierce', 'strike', 1.1, 2.2, { follow: true, track: 2 }),
    A('breach', 'lunge', 0.9, 0.6, 0.4, 10, circle(2.0), 'pierce', 'leap', 1.4, 6, { atTarget: true, minRange: 3, when: 'ashore', breach: true }),
  ]),
  D('gullCorsair', { hpMul: 1.6, dmgMul: 1.3, walk: 1.8, run: 4.0, turn: 4, poise: 6 }, [
    A('overhead', 'heavy', 1.0, 0.2, 0.9, 2.8, line(3.2, 1.6), 'slash', 'strike', 1.4, 3.2, { knock: 5, follow: true, track: 2 }),
    A('shoulder', 'charge', 0.7, 0.5, 0.8, 8, line(8, 1.4), 'blunt', 'dash', 1.2, 5.5, { minRange: 3, speed: 13, knock: 8, follow: true, track: 2 }),
    A('slash', 'quick', 0.62, 0.2, 0.55, 2.4, cone(2.6, 1.6), 'slash', 'strike', 0.9, 1.8, { follow: true, track: 3 }),
  ]),
  D('glowCrawler', { hpMul: 1.3, dmgMul: 1.2, walk: 1.6, run: 3.4, turn: 4, poise: 5, burrow: true }, [
    A('acid', 'ranged', 0.7, 0.1, 0.6, 12, circle(1.5), 'poison', 'proj', 1.0, 2.8, { minRange: 4, atTarget: true, proj: ACIDSPIT }),
    A('erupt', 'burst', 0.8, 0.25, 0.9, 99, circle(2.2), 'blunt', 'strike', 1.6, 7, { knock: 7, auto: true }),
    A('pinch', 'quick', 0.55, 0.25, 0.6, 2.0, cone(2.2, 1.4), 'slash', 'strike', 0.9, 1.8, { follow: true, track: 3 }),
  ]),
  D('lanternMoth', { hpMul: 0.8, dmgMul: 0.9, walk: 2.5, run: 5, turn: 4, aggro: 14, style: 'flyer', orbitR: 4, alt: [2.5, 5], poise: 2, dust: 2.2 }, [
    A('swoop', 'charge', 0.7, 0.6, 0.5, 9, line(8, 1.2), 'blunt', 'dash', 1.1, 3.2, { speed: 15, follow: true, track: 2.5 }),
  ]),
  D('coralGolem', { hpMul: 2.5, dmgMul: 1.5, walk: 1.1, run: 2.0, turn: 1.6, aggro: 12, poise: 9, staggerT: 0.6, pack: [2, 2], accel: 6 }, [
    A('slam', 'slam', 1.2, 1.0, 1.2, 5, ring(1.5, 10), 'blunt', 'ring', 1.3, 6, { inner: 2.4, knock: 6 }),
    A('sweep', 'heavy', 1.0, 0.3, 1.0, 3.6, cone(4.2, 2.6), 'blunt', 'strike', 1.4, 3, { knock: 7, follow: true, track: 1.2 }),
  ]),
  // ---- band 13-15
  D('cinderCrab', { hpMul: 1.4, dmgMul: 1.1, walk: 1.5, run: 3.3, turn: 4, poise: 5, trail: { ...BURN, r: 1.3, every: 1.2 } }, [
    A('glob', 'ranged', 0.8, 0.1, 0.7, 13, circle(1.8), 'fire', 'proj', 1.2, 3.2, { minRange: 4, atTarget: true, proj: MAGMA }),
    A('pinch', 'quick', 0.55, 0.25, 0.6, 2.0, cone(2.2, 1.4), 'slash', 'strike', 0.9, 1.8, { follow: true, track: 3 }),
  ]),
  D('ashHawk', { hpMul: 0.9, dmgMul: 1.2, walk: 5, run: 10, turn: 2.6, aggro: 18, leash: 40, style: 'flyer', orbitR: 9, alt: [9, 14], poise: 2, pack: [2, 3] }, [
    A('strafe', 'charge', 0.8, 1.1, 0.5, 16, line(18, 2.0), 'fire', 'dash', 1.0, 4.2, { speed: 19, follow: true, track: 2, embers: 0.14 }),
  ]),
  D('keepMarine', { hpMul: 1.5, dmgMul: 1.3, walk: 1.6, run: 3.8, turn: 3.5, aggro: 14, poise: 6, guard: 0.65, formation: true, pack: [3, 4] }, [
    A('thrust', 'lunge', 0.8, 0.25, 0.7, 3.6, line(3.8, 1.0), 'pierce', 'strike', 1.2, 2.4, { follow: true, track: 2 }),
    A('bash', 'quick', 0.6, 0.2, 0.6, 2.0, cone(2.2, 1.4), 'blunt', 'strike', 0.9, 4, { knock: 7, follow: true, track: 3 }),
  ]),
  D('boneHound', { dmgMul: 1.1, walk: 2.5, run: 7, turn: 6, aggro: 16, flank: true, howl: true, pack: [3, 4] }, [
    A('lunge', 'lunge', 0.55, 0.3, 0.6, 4.2, line(4.4, 1.2), 'pierce', 'dash', 1.2, 2.4, { speed: 12, follow: true, track: 3 }),
    A('charge', 'charge', 0.8, 0.7, 0.7, 12, line(12, 1.4), 'blunt', 'dash', 1.3, 6, { minRange: 5, speed: 16, follow: true, track: 2, lockLast: 0.35, knock: 6, wallStun: 2.2, weight: 2 }),
    A('howl', 'cast', 1.0, 0.2, 0.4, 40, null, 'blunt', 'buff', 0, 14, { free: true, auto: true }),
  ]),
  D('kelpStalker', { hpMul: 1.4, dmgMul: 1.3, walk: 1.2, run: 3.5, turn: 4, aggro: 7, leash: 12, style: 'ambush', camo: true, poise: 5, wander: 0 }, [
    A('lash', 'lunge', 0.55, 0.2, 0.6, 5, line(5.5, 1.2), 'slash', 'strike', 1.2, 2.0, { follow: true, track: 3 }),
    A('coil', 'special1', 0.9, 1.2, 0.8, 2.4, circle(2.4), 'crush', 'strike', 0.6, 7, { pulses: 3, root: 1.4, weight: 2 }),
  ]),
  // ---- band 16-18
  D('trenchAngler', { hpMul: 1.5, dmgMul: 1.6, walk: 1.2, run: 3, turn: 2.5, aggro: 14, style: 'ambush', lure: true, poise: 6, wander: 2, pack: [2, 2] }, [
    A('lure', 'cast', 0.8, 1.6, 0.1, 11, circle(10), 'water', 'pull', 0, 8, { pull: 7, next: 'bite', minRange: 3.5, weight: 3 }),
    A('bite', 'heavy', 0.7, 0.25, 1.0, 3.6, cone(3.6, 1.4), 'pierce', 'strike', 1.4, 3, { follow: true, track: 2 }),
  ]),
  D('drownedSentinel', { hpMul: 1.8, dmgMul: 1.4, walk: 1.8, run: 3.6, turn: 3, aggro: 15, poise: 7, guard: 0.6 }, [
    A('thrust', 'lunge', 0.8, 0.25, 0.7, 4, line(4.2, 1.0), 'pierce', 'strike', 1.4, 2.2, { follow: true, track: 2 }),
    A('spin', 'spin', 0.9, 0.5, 0.8, 3, circle(3.2), 'slash', 'strike', 1.3, 4.5, { knock: 6 }),
    A('spear', 'ranged', 0.95, 0.1, 0.8, 18, line(20, 0.8), 'pierce', 'proj', 1.5, 5, { minRange: 6, follow: true, track: 2.5, proj: SPEAR }),
  ]),
  D('abyssJelly', { hpMul: 2.0, dmgMul: 1.3, walk: 0.9, run: 1.6, turn: 1.5, aggro: 13, style: 'drift', poise: 8 }, [
    A('sting', 'burst', 0.8, 0.4, 1.4, 3.0, circle(3.2), 'shock', 'strike', 1.2, 2.4),
    A('sparks', 'cast', 1.0, 0.2, 1.0, 16, circle(1.6), 'shock', 'proj', 0.5, 6.5, { minRange: 4, count: 3, spread: 0.8, proj: SPARK }),
  ]),
  D('hollowStalker', { hpMul: 1.6, dmgMul: 1.5, walk: 1.8, run: 5.2, turn: 5, aggro: 15, poise: 6, lure: true, pack: [2, 3] }, [
    A('web', 'ranged', 0.75, 0.1, 0.6, 13, line(14, 1.0), 'poison', 'proj', 0.5, 5, { minRange: 4, follow: true, track: 2.5, proj: WEB }),
    A('leap', 'lunge', 0.8, 0.5, 0.8, 10, circle(1.9), 'pierce', 'leap', 1.3, 4, { minRange: 3, atTarget: true }),
    A('stab', 'quick', 0.55, 0.2, 0.6, 2.6, cone(2.8, 1.2), 'pierce', 'strike', 1.0, 1.8, { follow: true, track: 3 }),
  ]),
  D('stormWisp', { hpMul: 0.8, dmgMul: 1.2, walk: 2, run: 3.5, turn: 4, aggro: 16, style: 'flyer', orbitR: 8, alt: [1.8, 3.5], blink: 3.5, poise: 3, arcs: true }, [
    A('zap', 'cast', 0.9, 0.15, 0.8, 14, line(14, 1.0), 'shock', 'zap', 1.3, 3, { follow: true, track: 2.5, lockLast: 0.3 }),
  ]),

  // ---- named elites
  D('oldPincer', { dmgMul: 1.3, walk: 1.3, run: 3.6, turn: 3, aggro: 12, leash: 22, poise: 9, guard: 0.6, wander: 3 }, [
    A('crush', 'heavy', 0.85, 0.25, 0.8, 2.8, cone(3.2, 1.4), 'crush', 'strike', 1.5, 2.6, { knock: 6, follow: true, track: 2 }),
    A('slam', 'slam', 1.0, 0.25, 1.0, 3.0, circle(3.4), 'blunt', 'strike', 1.3, 5),
    A('scuttle', 'charge', 0.8, 0.6, 0.9, 9, line(9, 2.2), 'blunt', 'dash', 1.2, 6, { minRange: 3.5, speed: 13, knock: 7, follow: true, track: 1.5 }),
  ]),
  D('mossKing', { hpMul: 1.2, dmgMul: 1.3, walk: 0, run: 0, turn: 2, aggro: 18, leash: 99, style: 'rooted', poise: Infinity, wander: 0 }, [
    A('chomp', 'heavy', 0.9, 0.25, 0.9, 4.4, cone(4.8, 1.6), 'pierce', 'strike', 1.8, 2.6, { follow: true, track: 2, weight: 2 }),
    A('vine', 'slam', 1.1, 0.3, 1.0, 10, line(10, 1.8), 'blunt', 'strike', 1.5, 4, { minRange: 3, follow: true, track: 1.6, knock: 6 }),
    A('seeds', 'ranged', 1.0, 0.2, 0.8, 18, circle(1.6), 'poison', 'proj', 1.1, 5, { minRange: 4, atTarget: true, count: 5, spread: 5, proj: { ...SPIT, lob: 1.1, blast: 1.6 } }),
    A('thorns', 'burst', 1.2, 1.0, 1.0, 9, ring(1.5, 11), 'pierce', 'ring', 1.3, 9, { inner: 2.5 }),
  ]),
  // (she fights as a boss does: bosses.ts Mother, health by bossHp)
  D('hollowMother', { hpMul: 0.75, dmgMul: 1.1, walk: 1.6, run: 4.8, turn: 3, aggro: 16, leash: 30, poise: Infinity, lure: true, wander: 3 }, [
    A('lure', 'cast', 0.9, 1.8, 0.1, 14, circle(13), 'pierce', 'pull', 0, 9, { pull: 7, next: 'bite', minRange: 4, weight: 2 }),
    A('bite', 'heavy', 0.7, 0.25, 1.0, 3.6, cone(4.0, 1.4), 'pierce', 'strike', 1.7, 3, { follow: true, track: 2 }),
    A('web', 'ranged', 0.8, 0.1, 0.6, 14, line(15, 1.2), 'poison', 'proj', 0.6, 6, { minRange: 4, count: 3, spread: 0.25, follow: true, track: 2, proj: WEB }),
    A('leap', 'lunge', 0.85, 0.55, 0.8, 11, circle(2.4), 'pierce', 'leap', 1.8, 5, { minRange: 3.5, atTarget: true }),
  ]),
  D('galeRider', { hpMul: 1.5, dmgMul: 1.4, walk: 6, run: 11, turn: 2.6, aggro: 40, leash: 120, style: 'flyer', orbitR: 12, alt: [10, 16], poise: Infinity, perch: true }, [
    A('stormDive', 'charge', 1.0, 1.0, 0.6, 18, line(20, 2.4), 'shock', 'dash', 1.5, 4.5, { speed: 20, follow: true, track: 2 }),
    A('bolts', 'cast', 1.1, 0.2, 0.8, 30, circle(2.6), 'shock', 'strike', 1.4, 5, { atTarget: true, count: 4, spread: 6 }),
    A('gale', 'burst', 1.2, 1.4, 1.0, 14, ring(2, 16), 'blunt', 'ring', 1.1, 8),
  ]),

  // ---- bosses (scripts in bosses.ts pick from these per phase)
  D('rustjaw', { dmgMul: 1, walk: 1.4, run: 3.2, turn: 2.2, style: 'boss', poise: Infinity, aggro: 10, leash: 15 }, [
    A('clawSweep', 'heavy', 0.9, 0.3, 0.9, 5, cone(5.5, 2.0), 'slash', 'strike', 1.4, 2.4, { knock: 6, follow: true, track: 1.8 }),
    A('bellSlam', 'slam', 1.2, 1.2, 1.1, 6, ring(4, 15), 'blunt', 'ring', 1.0, 6, { inner: 4, innerDmg: 1.6, knock: 7 }),
    A('shellSpin', 'spin', 1.0, 1.4, 1.2, 14, line(16, 3.6), 'blunt', 'dash', 1.5, 8, { speed: 12, knock: 9, follow: true, track: 1.5 }),
    // phase 1: he tears barnacles off his shell and lobs them (reaches a hero up on the decks too)
    A('barnacles', 'ranged', 0.9, 0.2, 0.8, 18, circle(1.8), 'blunt', 'proj', 1.0, 6, { minRange: 4, atTarget: true, count: 3, spread: 3.5, proj: { ...SPIT, kind: 'glob', lob: 1.0, blast: 1.8 } }),
    // phase 2: the anchor chain: he hauls the hero in, then sweeps (roll out as the claw comes)
    A('haul', 'cast', 0.8, 1.2, 0.1, 13, circle(13), 'blunt', 'pull', 0, 9, { pull: 6, next: 'clawSweep', minRange: 5 }),
  ]),
  // the short one: a minute or so on the mountain's top. His ram is the fight: step out of its line and he runs into the
  // caldera's wall and hangs there, dazed and soft (wallStun)
  D('emberTyrant', { hpMul: 0.7, dmgMul: 1.05, walk: 1.6, run: 3.8, turn: 2.6, style: 'boss', poise: Infinity, aggro: 11, leash: 16 }, [
    A('claw', 'heavy', 0.85, 0.25, 0.9, 3.8, cone(4.4, 1.7), 'fire', 'strike', 1.3, 2.4, { knock: 6, follow: true, track: 2 }),
    A('volley', 'ranged', 1.0, 0.2, 0.8, 18, circle(2.0), 'fire', 'proj', 1.0, 5, { minRange: 4, atTarget: true, count: 3, spread: 4, proj: MAGMA }),
    A('ram', 'charge', 1.1, 1.3, 1.1, 20, line(22, 3.8), 'blunt', 'dash', 1.4, 7, { minRange: 3, speed: 15, knock: 9, follow: true, track: 1.6, wallStun: 2.4, embers: 0.22 }),
    // phase 1: he strikes the floor and the fire under it runs out in a ring
    A('eruption', 'slam', 1.2, 1.2, 1.2, 9, ring(3, 14), 'fire', 'ring', 1.1, 8, { inner: 3.4, innerDmg: 1.4, knock: 7 }),
    // phase 2: the mountain answers: five marked spots go up at once
    A('mountain', 'special1', 1.2, 0.25, 1.0, 99, circle(2.2), 'fire', 'strike', 1.1, 7, { atTarget: true, count: 5, spread: 6.5 }),
  ]),
  D('captainScuttle', { hpMul: 1.25, dmgMul: 0.88, walk: 2, run: 4.6, turn: 5, style: 'boss', poise: Infinity, aggro: 12, leash: 16 }, [
    A('sabreFlurry', 'special1', 0.8, 0.9, 0.8, 2.6, cone(3.0, 1.8), 'slash', 'strike', 0.4, 2.6, { pulses: 3, follow: true, track: 2.5 }),
    A('pistolShot', 'ranged', 1.0, 0.1, 0.6, 20, line(22, 0.6), 'shot', 'proj', 1.4, 3.6, { minRange: 4, follow: true, track: 3, lockLast: 0.3, proj: BULLET }),
    A('powderKeg', 'cast', 0.8, 0.2, 0.9, 14, circle(3.2), 'fire', 'proj', 1.8, 7, { atTarget: true, minRange: 3, proj: KEG }),
    A('lunge', 'lunge', 0.7, 0.35, 0.8, 7, line(7, 1.4), 'slash', 'dash', 1.2, 5, { minRange: 3, speed: 14, follow: true, track: 2 }),
    A('whistle', 'special2', 1.2, 0.3, 0.6, 99, null, 'blunt', 'summon', 0, 999, { free: true, auto: true }),
    // phase 2: the swivel guns on the rail: three marked spots on the deck, all at once
    A('grapeshot', 'special3', 1.0, 0.2, 0.8, 99, circle(2.2), 'shot', 'strike', 0.9, 6, { atTarget: true, count: 3, spread: 5 }),
  ]),
  D('admiralMaw', { hpMul: 1.1, dmgMul: 0.85, walk: 2, run: 4.4, turn: 3.5, style: 'boss', poise: Infinity, aggro: 14, leash: 26 }, [
    A('tridentThrust', 'lunge', 0.8, 0.3, 0.8, 7, line(7.5, 1.6), 'pierce', 'strike', 1.5, 2.4, { follow: true, track: 2 }),
    A('tridentSweep', 'spin', 0.9, 0.35, 0.9, 4.5, cone(5, 2.6), 'slash', 'strike', 1.3, 3.5, { knock: 6, follow: true, track: 2 }),
    A('tidalRing', 'slam', 1.2, 1.6, 1.0, 10, ring(2, 22), 'water', 'ring', 1.2, 8, { inner: 3 }),
    A('waterspouts', 'cast', 1.0, 0.3, 0.8, 99, circle(2.4), 'water', 'hazard', 0.45, 12, { count: 3, hazard: SPOUT }),
    A('lightning', 'special1', 1.0, 0.2, 0.8, 99, circle(2.6), 'shock', 'strike', 1.4, 6, { atTarget: true, count: 4, spread: 7 }),
    // phase 1: he musters two marines from the Keep's gate
    A('muster', 'special2', 1.2, 0.3, 0.6, 99, null, 'blunt', 'summon', 0, 999, { free: true, auto: true }),
    // phase 2: the Maelstrom drags the hero to his trident, then the sweep
    A('maelstrom', 'cast', 0.9, 1.4, 0.1, 16, circle(16), 'water', 'pull', 0, 10, { pull: 6.5, next: 'tridentSweep', minRange: 3.5 }),
  ]),
  D('pearlWarden', { hpMul: 1.9, dmgMul: 0.74, walk: 4, run: 7, turn: 2, style: 'boss', poise: Infinity, aggro: 18, leash: 24 }, [
    A('chargeThrough', 'charge', 1.1, 1.2, 1.2, 24, line(24, 3.2), 'pierce', 'dash', 1.25, 6, { speed: 18, follow: true, track: 1.4, knock: 8 }),
    A('tailSweep', 'spin', 0.9, 0.35, 1.0, 7, cone(7, 2.4), 'blunt', 'strike', 1.05, 3.5, { knock: 7, follow: true, track: 1.5 }),
    A('pearlSparks', 'cast', 1.0, 0.3, 0.9, 99, circle(3), 'shock', 'proj', 0.5, 7, { count: 4, spread: 1.2, proj: SPARK }),
    A('call', 'special2', 1.2, 0.3, 0.6, 99, null, 'blunt', 'summon', 0, 999, { free: true, auto: true }),
    // phase 1: the undertow: the chamber's water runs to it, then the tail
    A('undertow', 'cast', 0.9, 1.4, 0.1, 18, circle(18), 'water', 'pull', 0, 10, { pull: 6, next: 'tailSweep', minRange: 6 }),
    // phase 2: the pearl flares and throws a ring of shards out flat (change depth or roll through)
    A('pearlNova', 'burst', 1.1, 0.15, 1.0, 10, circle(10), 'shock', 'proj', 1.0, 8, { proj: { ...SPINE, speed: 11, radius: 0.35, range: 14 }, count: 14, radial: true, inner: 3 }),
  ]),
  D('oldHunger', { hpMul: 1.2, dmgMul: 1.3, walk: 4, run: 10, turn: 1.2, style: 'boss', poise: Infinity, aggro: 44, leash: 44 }, [
    A('tentacleSlam', 'slam', 1.2, 0.3, 1.0, 99, line(50, 4), 'crush', 'strike', 1.6, 3.5, { knock: 8 }),
    A('tentacleSweep', 'heavy', 1.0, 0.4, 1.0, 99, cone(18, 1.0), 'blunt', 'strike', 1.3, 4.5, { knock: 7 }),
    A('charge', 'charge', 1.1, 1.6, 1.4, 99, line(40, 6), 'crush', 'dash', 1.8, 6, { speed: 24, knock: 9, follow: true, track: 1.2 }),
    A('ink', 'cast', 0.9, 0.3, 0.8, 99, circle(4), 'poison', 'hazard', 0.3, 7, { atTarget: true, count: 3, spread: 7, hazard: INK }),
    A('whirl', 'special1', 1.2, 3.5, 1.0, 99, circle(22), 'water', 'custom', 0.6, 14, { pull: 6 }),
    A('bite', 'heavy', 1.0, 0.3, 1.0, 13, cone(11, 1.3), 'pierce', 'strike', 1.7, 3.2, { follow: true, track: 1.2, knock: 8 }),
    A('tidalRing', 'slam', 1.2, 2.0, 1.0, 99, ring(6, 44), 'water', 'ring', 1.3, 7),
    A('tentacleRain', 'special2', 1.1, 0.3, 1.0, 99, circle(3), 'crush', 'strike', 1.2, 6, { atTarget: true, count: 6, spread: 9 }),
    A('call', 'special3', 1.2, 0.3, 0.6, 99, null, 'blunt', 'summon', 0, 999, { free: true, auto: true }),
  ]),
];

export const DEFS: Record<EnemyId, EnemyDef> = Object.fromEntries(list.map((d) => [d.id, d])) as Record<EnemyId, EnemyDef>;

/** Every id that must have tuning. */
export const ALL_IDS: EnemyId[] = [...ROSTER.map((r) => r.id), ...BOSSES.map((b) => b.id)];

export function atkById(def: EnemyDef, id: string): EAtk | undefined {
  return def.attacks.find((a) => a.id === id);
}

/** A faster copy of an attack (boss enrage): windup/recover scaled, same cooldown slot. */
export function hasten(a: EAtk, k: number, cdK = k): EAtk {
  return { ...a, windup: Math.max(0.45, a.windup * k), recover: a.recover * k, cd: a.cd * cdK };
}
