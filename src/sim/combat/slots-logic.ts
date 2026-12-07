// Fair fights (review M7): who may swing at the hero right now. Ported from brasscap's
// src/game/mobs/slots-logic.ts. However many are roused, at most two hold an attack slot at a time
// (one while the hero is level 1-3); adds and elites count like anyone. The rest circle 6-10 m off,
// facing the hero, and step in when a slot frees (a holder falls, gives up the chase, drifts too far
// off, or stops swinging while someone waits).
//
// Bosses never wait. One in the fight (within BOSS_ENGAGE) takes one of the slots for itself, so its
// crew come one at a time beside it.
//
// Also here: the rouse cap (a pull in bands 1-6 wakes at most three) and the 25 m leash.
// Pure, so every rule is pinned by tests (tests/combat-slots.test.ts).

/** Attackers on the hero at once. */
export const ATTACKERS = 2;
/** ...while the hero is still learning (levels 1-3). */
export const ATTACKERS_NEW = 1;
export const NEW_LEVEL = 3;
/** Where those without a slot circle, metres from the hero. */
export const HOLD_NEAR = 6;
export const HOLD_FAR = 10;
/** A boss this near takes one of the slots. */
export const BOSS_ENGAGE = 30;
/** A holder this far off gives its slot up to someone nearer. */
export const SLOT_DROP = 30;
/** A holder that has not begun an attack for this long gives its slot up when someone waits. */
export const SLOT_IDLE = 6;
/** A waiting one the hero has hit this recently is first in line for a free slot. */
export const HIT_FIRST = 3;
/** At most this many wild foes of bands 1-6 roused by one pull (the rest of the camp sleeps on). */
export const ROUSE_CAP = 3;
/** The rouse cap applies to foes of this level and below (bands 1-3 and 4-6). */
export const ROUSE_MAX_LEVEL = 6;
/** A wild foe gives up the chase this far (m) from home. */
export const LEASH = 25;

export interface SlotCandidate {
  uid: number;
  /** horizontal metres to the hero */
  dist: number;
  boss: boolean;
  /** held a slot last time */
  held: boolean;
  /** seconds since it last began an attack, or took its slot, whichever is later (holders) */
  idle?: number;
  /** seconds since the hero last hit it */
  hitAgo?: number;
}

/** How many may attack at once for a hero of this level. */
export function slotCap(heroLevel: number): number {
  return heroLevel <= NEW_LEVEL ? ATTACKERS_NEW : ATTACKERS;
}

/**
 * The uids that may attack. Bosses always may (and use up a slot when near); then whoever held one
 * already, is still close and still at work (an idle holder keeps it only while nobody waits); then
 * whoever the hero has just hit; then the nearest.
 */
export function assignSlots(cands: readonly SlotCandidate[], cap = ATTACKERS): Set<number> {
  const out = new Set<number>();
  let used = 0;
  for (const c of cands) {
    if (!c.boss) continue;
    out.add(c.uid);
    if (c.dist < BOSS_ENGAGE) used++;
  }
  const rest = cands.filter((c) => !c.boss).sort((a, b) => a.dist - b.dist);
  const waiting = rest.some((c) => !c.held);
  for (const c of rest) {
    if (used >= cap) break;
    if (c.held && c.dist < SLOT_DROP && (!waiting || (c.idle ?? 0) < SLOT_IDLE)) { out.add(c.uid); used++; }
  }
  for (const c of rest) {
    if (used >= cap) break;
    if (out.has(c.uid) || c.held || (c.hitAgo ?? Infinity) > HIT_FIRST) continue;
    out.add(c.uid); used++;
  }
  // (an idle holder steps back behind the others who wait, not in front of them)
  const order = [...rest.filter((c) => !c.held), ...rest.filter((c) => c.held)];
  for (const c of order) {
    if (used >= cap) break;
    if (out.has(c.uid)) continue;
    out.add(c.uid); used++;
  }
  return out;
}

/** The ring radius (m) a waiting foe circles at: spread over HOLD_NEAR..HOLD_FAR by a stable 0..1 key. */
export function holdRadius(key01: number): number {
  const k = key01 < 0 ? 0 : key01 > 1 ? 1 : key01;
  return HOLD_NEAR + (HOLD_FAR - HOLD_NEAR) * k;
}

/** May one more wild foe of this level rouse, with `roused` wild foes of bands 1-6 already in the fight? */
export function mayRouse(level: number, roused: number): boolean {
  return level > ROUSE_MAX_LEVEL || roused < ROUSE_CAP;
}

/** The chase radius from home: never past LEASH for a wild foe. */
export function leashOf(defLeash: number, wild: boolean): number {
  return wild ? Math.min(defLeash, LEASH) : defLeash;
}
