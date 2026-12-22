// Shared balance curves. Combat and progression both read these so their numbers agree.

export const MAX_LEVEL = 20;

/** Sand dollars a normal enemy of a level drops before multipliers (about 2 at L2, 12 at L18). */
export const dollarCurve = (level: number) => 1 + 0.6 * level;

/** Player max health before charms. 100 at level 1, 518 at level 20. */
export const playerMaxHp = (level: number) => 100 + 22 * (level - 1);
/** Player base attack before weapon multipliers. 10 at level 1, 67 at level 20. */
export const playerAttack = (level: number) => 10 + 3 * (level - 1);

/**
 * Enemy health: a same-level normal enemy with hpMul 1 dies to about 5.6 plain light hits, or to three and a finisher.
 * Multiply by the type's hpMul (0.6 fragile .. 2.5 tanky), rare x2, elite x5.
 * Bosses use bossHp.
 */
export const enemyHp = (level: number) => Math.round(playerAttack(level) * 5.6);
/** Boss health in the same units: two to four minutes for a fair player who counters, breaks and finishes (tools/bots/duel.ts). */
export const bossHp = (level: number) => Math.round(playerAttack(level) * 540);
/** Damage of a normal enemy hit before the type's dmgMul. About 12 hits kill a same-level player. */
export const enemyDamage = (level: number) => 6 + 2.2 * (level - 1);

/** Damage multiplier the player deals to an enemy `delta` levels above (+) or below (-) them. */
export function dealtMod(delta: number): number {
  return delta > 0 ? Math.max(0.4, 1 - 0.08 * delta) : Math.min(1.5, 1 - 0.05 * delta);
}
/** Damage multiplier the player takes from an enemy `delta` levels above (+) or below (-) them. */
export function takenMod(delta: number): number {
  return delta > 0 ? Math.min(2.5, 1 + 0.1 * delta) : Math.max(0.5, 1 + 0.06 * delta);
}

/** XP needed to go from `level` to `level + 1`. About 20,600 in total to reach 20. */
export const xpToNext = (level: number) => (level >= MAX_LEVEL ? Infinity : 60 + 40 * (level - 1) + 6 * (level - 1) * (level - 1));
/** XP for killing a normal enemy of a level. Rare x3, elite x3, boss x8. Quarter if 5+ levels below the player. */
export const killXp = (level: number) => 12 + 5 * level;
/** Suggested XP for finishing a quest recommended at a level (main quests: use x1; side quests: x0.5). */
export const questXp = (level: number) => Math.round(xpToNext(Math.min(level, MAX_LEVEL - 1)) * 0.6);

export const RARE_CHANCE = 1 / 16;

/** An enemy's "con" colour by level against the hero's (brasscap leveling.ts levelColor; review M7). */
export type ConColor = 'grey' | 'green' | 'yellow' | 'orange' | 'red';
export function conColor(enemyLevel: number, heroLevel: number): ConColor {
  const d = enemyLevel - heroLevel;
  if (d <= -5) return 'grey';
  if (d <= -3) return 'green';
  if (d <= 2) return 'yellow';
  if (d <= 4) return 'orange';
  return 'red';
}
/** The hue each con colour is drawn in (level text on the target frame, the boss bar). */
export const CON_HEX: Record<ConColor, string> = { grey: '#a3a3a3', green: '#62d65a', yellow: '#ffd94a', orange: '#ff9b3d', red: '#ff4b3e' };
