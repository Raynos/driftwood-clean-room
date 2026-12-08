// Happenings that call: the rules between the happening runner (src/sim/quests/happenings.ts)
// and the living world. Who comes, who gets caught, what is said, and the flags a win or a
// loss leaves behind for quests to count. Pure: life.ts does the wiring.

import { HAPPENINGS } from '../../sim/quests/content/happenings';

/** how many sailors a happening calls to it */
export const SUMMON = 2;
/** a happening's signal reads from this far (the pillar and its flares) */
export const SIGNAL_RANGE = 150;

export interface HapSite { id: string; kind: string; name: string; site: string; x: number; z: number; deep: boolean; at: boolean }

/** the happening and the site it runs at (the nearest of its sites to where it is) */
export function siteOf(id: string, x: number, z: number): HapSite | null {
  const def = HAPPENINGS.find((h) => h.id === id);
  if (!def) return null;
  let best = def.sites[0], bd = Infinity;
  for (const s of def.sites) {
    const p = s.at ?? s.rings?.[0];
    if (!p) continue;
    const d = Math.hypot(p[0] - x, p[1] - z);
    if (d < bd) { bd = d; best = s; }
  }
  return { id, kind: def.type, name: def.name, site: best.name, x, z, deep: best.at?.[2] === 'deep' || def.layer === 'deep', at: !!best.at };
}

/** Sailors come to happenings that stand on a shore (fights and digs), not to storms, races or the whale. */
export function callsSailors(kind: string): boolean {
  return kind === 'ghosts' || kind === 'raid' || kind === 'swarm' || kind === 'dig';
}
/** The Ghost Tide is a rescue: it holds a sailor in the surf. */
export function holdsSailor(kind: string): boolean { return kind === 'ghosts'; }

/**
 * The flags a happening leaves (saved with the quests, so quests can count them):
 * a win sets hap_won, hap_won:<id> and the next of hap_won_1, hap_won_2, ... (a quest that wants
 * three wins asks for hap_won_3); a loss sets hap_lost and hap_lost:<id>.
 */
export function flagsFor(id: string, success: boolean, has: (flag: string) => boolean): string[] {
  if (!success) return ['hap_lost', `hap_lost:${id}`];
  let n = 1;
  while (has(`hap_won_${n}`)) n++;
  return ['hap_won', `hap_won:${id}`, `hap_won_${n}`];
}

/** the line on screen when it ends */
export function endBanner(name: string, success: boolean): { k: string; t: string } {
  return success ? { k: 'Happening won', t: name } : { k: 'Happening lost', t: name };
}
