// How a blow feels, as numbers: hit-stop and shake scaled by what the blow did, and the perfect-dodge rule.
// Pure; actions.ts applies them. A light blow freezes both bodies 60 ms, a heavy 120 (plan 5.3); a kill at least 130,
// a boss's last blow 300; a crit adds 20. The freeze is seen: hero and foe hold the contact pose (game.ts, actors.ts).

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

export const STOP = { light: 0.06, lightCap: 0.07, heavy: 0.12, crit: 0.02, kill: 0.13, bossKill: 0.3, cap: 0.18 } as const;

/** Seconds the world holds on a blow. A light blow holds 60-70 ms, a heavy 120. */
export function hitStop(b: BlowIn): number {
  if (b.killed && b.boss) return STOP.bossKill;
  const share = b.amount / Math.max(1, b.maxHp);
  if (!b.melee) {
    // shots barely hold: the gun keeps its rhythm; a kill or a crit still lands, and its finisher holds like a blade's
    if (b.heavy) return STOP.heavy;
    return b.killed ? 0.08 : b.crit ? 0.035 : 0.012;
  }
  // the light string stays quick so a combo flows; a heavy holds long whatever it did
  let s = STOP.light + (STOP.heavy - STOP.light) * smooth(share / 0.5);
  if (!b.heavy) s = Math.min(s, STOP.lightCap);
  else s = STOP.heavy;
  if (b.crit) s += STOP.crit;
  if (b.killed) s = Math.max(s + 0.03, STOP.kill);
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
export const PERFECT_WINDOW = 0.17;
/** real seconds the world runs slow after a perfect dodge, and how slow */
export const PERFECT_SLOW = { secs: 0.55, scale: 0.28 } as const;
/** a second perfect dodge needs this many real seconds after the last (no chaining slow-mo off one flurry) */
export const PERFECT_COOLDOWN = 1.2;

export function isPerfect(rollAge: number, sinceLast: number): boolean {
  return rollAge >= 0 && rollAge <= PERFECT_WINDOW && sinceLast >= PERFECT_COOLDOWN;
}
