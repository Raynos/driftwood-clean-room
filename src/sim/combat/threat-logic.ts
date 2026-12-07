// When a foe's blow will land on the hero: for the red arc at the screen's edge (src/ui/threat.ts) and
// for the lead an off-screen quick blow waits out before its wind-up. Review M7: "no off-screen warning
// was seen". The rule (BORROW-R1 1, ported from mossgate's blowclock.ts): every blow from a foe off the
// screen is preceded by an edge arc for at least 0.6 s. Pure (tests/combat-threat.test.ts).

/** Seconds an edge arc shows before the blow it warns of lands: the 0.6 s asked, and a few frames to spare. */
export const EDGE_LEAD = 0.65;

/** What the clock needs of an attack (a subset of EAtk). */
export interface BlowSpec {
  windup: number;
  active: number;
  fx: string;
  dmg: number;
  next?: string;
  /** a dash's closing speed (m/s) */
  speed?: number;
  proj?: { speed: number; lob?: number; fuse?: number } | null;
}

/**
 * Seconds from now until a blow `t` seconds in (negative during a lead) does its harm to a hero `dist`
 * metres off, or null once it has (or it carries no harm). A swing lands as its active frames open; a
 * leap at the end of its flight; a dash on reaching the hero; a shot when it has flown the distance; a lobbed bomb when its fuse burns.
 */
export function landsIn(a: BlowSpec, t: number, dist: number): number | null {
  if (!(a.dmg > 0) && !a.next) return null;
  const toActive = a.windup - t;
  if (a.proj) {
    const fly = a.proj.lob ? a.proj.lob + Math.max(0, a.proj.fuse ?? 0) : Math.max(0, dist - 1) / Math.max(1, a.proj.speed);
    const left = Math.max(0, toActive) + fly;
    // once loosed, the shot is a projectile: the projectile's own clock (shotLeft) takes over
    return toActive > 0 ? left : null;
  }
  if (a.fx === 'leap') { const left = toActive + a.active; return left >= 0 ? left : null; }
  if (a.fx === 'dash') {
    // a dash lands on reaching the hero, at its own speed, any time in its active frames
    const run = Math.max(0, dist - 1) / Math.max(1, a.speed ?? 10);
    if (toActive >= 0) return toActive + Math.min(run, a.active);
    return toActive + a.active >= 0 ? Math.min(run, toActive + a.active) : null;
  }
  return toActive >= 0 ? toActive : null;
}

/** Seconds until a shot at `p` moving `v` reaches a hero at `h` (radius r), or null when it is going by. */
export function shotLeft(px: number, py: number, pz: number, vx: number, vy: number, vz: number, hx: number, hy: number, hz: number, pad = 0.6): number | null {
  const v = Math.hypot(vx, vy, vz);
  if (v < 0.1) return null;
  const dx = hx - px, dy = hy - py, dz = hz - pz;
  const along = (dx * vx + dy * vy + dz * vz) / v;
  if (along <= 0) return null;
  const off2 = dx * dx + dy * dy + dz * dz - along * along;
  if (off2 > 2.5 * 2.5) return null;
  return Math.max(0, along - pad) / v;
}

/** Should the edge show this blow now? Only for one off the screen, in its last EDGE_LEAD seconds. */
export function edgeWarn(lands: number, onScreen: boolean): boolean {
  return !onScreen && lands >= 0 && lands <= EDGE_LEAD;
}

/**
 * Seconds a quick blow from off the screen waits before its wind-up, so its edge arc shows for EDGE_LEAD
 * however short the wind-up is (0 for a foe in view or a blow slow enough already).
 */
export function leadFor(firstLands: number | null, offScreen: boolean): number {
  if (!offScreen || firstLands === null) return 0;
  return Math.max(0, EDGE_LEAD - firstLands);
}
