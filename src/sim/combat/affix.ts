// Elite affixes: what a generic elite carries on top of its kind, each one a thing to read and answer.
//   swift     moves 1.3x and recovers its cooldowns sooner        -> watch the tells, roll early
//   molten    leaves burning ground where it walks                -> fight across its path, not behind it
//   warded    a ward eats 75% of every blow until a heavy hit     -> the heavy (or a skill) breaks it and
//             (knock >= WARD_BREAK) cracks it open                   staggers it for a long beat
//   frenzied  below 40% health it speeds up and swings more often -> burst it down or back off
// Named elites and bosses never take one; the affix shows as a prefix on the name ("Warded Barnacle Bruiser").
// Pure apart from the Enemy fields it writes.

import type { Affix } from '../api';
import type { Habitat } from '../../data/roster';
import type { HazardDef } from './types';

export const AFFIXES: readonly Affix[] = ['swift', 'molten', 'warded', 'frenzied'];
export const AFFIX_NAME: Record<Affix, string> = { swift: 'Swift', molten: 'Molten', warded: 'Warded', frenzied: 'Frenzied' };

/** knock a hit needs to crack a ward: heavies, finishers and skills, not the light string */
export const WARD_BREAK = 6.5;
/** share of each blow a ward lets through */
export const WARD_PASS = 0.25;
/** seconds a broken ward leaves the elite reeling */
export const WARD_STAGGER = 1.6;
export const FRENZY_AT = 0.4;
export const MOLTEN_TRAIL: HazardDef & { every: number } = { hk: 'burn', kind: 'fire', r: 1.5, life: 3.5, dmg: 0.25, tick: 0.5, every: 1.1 };

/** Deterministic pick for an elite (by its id); burning ground needs feet on the ground. */
export function pickAffix(seed: number, habitat: Habitat): Affix {
  const grounded = habitat === 'land' || habitat === 'deep';
  let a = AFFIXES[((seed * 2654435761) >>> 0) % AFFIXES.length];
  if (a === 'molten' && !grounded) a = 'warded';
  return a;
}

/** The per-body knobs an affix sets. */
export interface AffixBody {
  affix: Affix | null;
  baseSpeed: number;
  speedMul: number;
  /** cooldown multiplier on every attack */
  cdMul: number;
  vars: Record<string, number>;
}

export function applyAffix(e: AffixBody, a: Affix): void {
  e.affix = a;
  e.vars.affix = AFFIXES.indexOf(a) + 1;
  if (a === 'swift') { e.baseSpeed = e.speedMul = 1.3; e.cdMul = 0.75; }
  if (a === 'warded') e.vars.ward = 1;
}

/** Damage after a ward: `broke` when this blow cracked it (the caller staggers the body). */
export function throughWard(e: AffixBody, amount: number, knock: number, dot: boolean): { amount: number; broke: boolean; held: boolean } {
  if (e.affix !== 'warded' || !e.vars.ward || dot) return { amount, broke: false, held: false };
  if (knock >= WARD_BREAK) { e.vars.ward = 0; return { amount, broke: true, held: false }; }
  return { amount: amount * WARD_PASS, broke: false, held: true };
}

/** A frenzied elite past FRENZY_AT turns: returns true the moment it does. */
export function checkFrenzy(e: AffixBody, hp: number, maxHp: number): boolean {
  if (e.affix !== 'frenzied' || e.vars.frenzy || hp <= 0 || hp > maxHp * FRENZY_AT) return false;
  e.vars.frenzy = 1;
  e.baseSpeed = 1.3; e.speedMul = Math.max(e.speedMul, 1.3); e.cdMul = 0.6;
  return true;
}

/** Back to full after a leash: the ward re-forms, a frenzy cools. */
export function resetAffix(e: AffixBody): void {
  if (!e.affix) return;
  if (e.affix === 'warded') e.vars.ward = 1;
  if (e.affix === 'frenzied' && e.vars.frenzy) { e.vars.frenzy = 0; e.baseSpeed = e.speedMul = 1; e.cdMul = 1; }
}
