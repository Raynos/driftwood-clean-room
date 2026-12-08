// How a blow feels, as numbers: hit-stop and shake scaled by what the blow did, and the perfect-dodge rule.
// Pure; actions.ts applies them. Values from the bible §8.3 / §9.7: hit-stop light 50 ms, heavy 90, kill 80,
// boss kill 260; a crit adds 30.

export interface BlowIn {
  /** damage dealt */
  amount: number;
  /** the target's full health */
  maxHp: number;
  crit: boolean;
  killed: boolean;
  /** the target is a boss */
  boss: boolean;
  /** a melee blow (slash, blunt, pierce) rather than a shot or a spell */
  melee: boolean;
  /** the swing was a heavy, a finisher or a skill */
  heavy: boolean;
}

const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

export const STOP = { light: 0.05, lightCap: 0.07, heavy: 0.09, crit: 0.03, kill: 0.08, bossKill: 0.26, cap: 0.15 } as const;

/** Seconds the world holds on a blow. A scratch holds 50 ms, a light blow at most 70; a heavy 80-90. */
export function hitStop(b: BlowIn): number {
  if (b.killed && b.boss) return STOP.bossKill;
  const share = b.amount / Math.max(1, b.maxHp);
  if (!b.melee) {
    // shots barely hold: the gun keeps its rhythm; a kill or a crit still lands
    return b.killed ? 0.06 : b.crit ? 0.035 : 0.012;
  }
  // the light string stays quick (50-70 ms) so a combo flows; a heavy or a big share of the bar holds to 90
  let s = STOP.light + (STOP.heavy - STOP.light) * smooth(share / 0.5);
  if (!b.heavy) s = Math.min(s, STOP.lightCap);
  else s = Math.max(s, STOP.heavy - 0.01);
  if (b.crit) s += STOP.crit;
  if (b.killed) s = Math.max(s + 0.015, STOP.kill);
  return Math.min(STOP.cap, s);
}

/** Camera shake (the camera's 0..1 trauma) for the same blow. */
export function blowShake(b: BlowIn, moveShake: number): number {
  if (b.killed && b.boss) return 0.9;
  const share = Math.min(1, b.amount / Math.max(1, b.maxHp));
  const base = b.melee ? moveShake : 0.06;
  return Math.min(0.75, base + share * 0.35 + (b.crit ? 0.14 : 0) + (b.killed ? 0.1 : 0));
}

/** A roll counts as perfect when the blow it met came this soon after the roll began. */
export const PERFECT_WINDOW = 0.22;
/** real seconds the world runs slow after a perfect dodge, and how slow */
export const PERFECT_SLOW = { secs: 0.55, scale: 0.28 } as const;
/** a second perfect dodge needs this many real seconds after the last (no chaining slow-mo off one flurry) */
export const PERFECT_COOLDOWN = 1.2;

export function isPerfect(rollAge: number, sinceLast: number): boolean {
  return rollAge >= 0 && rollAge <= PERFECT_WINDOW && sinceLast >= PERFECT_COOLDOWN;
}
