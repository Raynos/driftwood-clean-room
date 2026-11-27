// Derive the player sheet from level, charms and buffs.

import { MAX_LEVEL, playerAttack, playerMaxHp, xpToNext } from '../../data/balance';
import type { ItemId } from '../../data/items';
import type { PlayerSheet } from '../api';
import { BASE_BREATH, BASE_CRIT, BASE_CRIT_MULT, CHARM_FX, MAX_ARMOR, type CharmId, type Fx } from './tables';

export type Totals = Required<Fx>;

export const emptyTotals = (): Totals => ({
  attack: 0, maxHp: 0, armor: 0, crit: 0, critMult: 0, move: 0, swim: 0, breath: 0, dollars: 0,
  regenIdle: 0, regen: 0, dodge: 0, burnOnHit: 0, chainBonus: 0, shockPower: 0, shockResist: 0, rareBonus: 0,
});

function addFx(t: Totals, fx: Fx) {
  for (const k in fx) {
    const key = k as keyof Fx;
    t[key] += fx[key] ?? 0;
  }
}

/** Sum charm and buff effects into `out` (reset first). */
export function sumFx(out: Totals, charms: readonly (ItemId | null)[], buffFx: readonly Fx[]): Totals {
  for (const k in out) out[k as keyof Totals] = 0;
  for (const c of charms) {
    const fx = c ? CHARM_FX[c as CharmId] : undefined;
    if (fx) addFx(out, fx);
  }
  for (const fx of buffFx) addFx(out, fx);
  return out;
}

export const newSheet = (): PlayerSheet => ({
  level: 1, xp: 0, xpNext: xpToNext(1), hp: playerMaxHp(1), maxHp: playerMaxHp(1), attack: playerAttack(1),
  armor: 0, critChance: BASE_CRIT, critMult: BASE_CRIT_MULT, moveMult: 1, swimMult: 1, breathMax: BASE_BREATH, dollars: 0,
});

/** Recompute derived stats in place. Keeps the hp fraction when max hp changes. */
export function applySheet(s: PlayerSheet, t: Totals) {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(s.level)));
  s.level = level;
  s.xpNext = xpToNext(level);
  const oldMax = s.maxHp;
  s.maxHp = Math.round(playerMaxHp(level) * (1 + t.maxHp));
  if (oldMax > 0 && oldMax !== s.maxHp) s.hp = (s.hp * s.maxHp) / oldMax;
  s.hp = Math.max(0, Math.min(s.maxHp, s.hp));
  s.attack = Math.round(playerAttack(level) * (1 + t.attack) * 10) / 10;
  s.armor = Math.max(0, Math.min(MAX_ARMOR, t.armor));
  s.critChance = Math.max(0, Math.min(1, BASE_CRIT + t.crit));
  s.critMult = BASE_CRIT_MULT + t.critMult;
  s.moveMult = 1 + t.move;
  s.swimMult = 1 + t.swim;
  s.breathMax = Math.round(BASE_BREATH * (1 + t.breath) * 10) / 10;
}
