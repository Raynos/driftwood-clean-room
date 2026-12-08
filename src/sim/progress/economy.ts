// The economy in minutes of play. Every fitting's price is set from what a player earns at the
// level it is meant for, so the shop asks for about the same effort all game long:
// - a player earns earnPerMin(level) sand dollars a minute while out (kills plus quest purses and
//   sold materials, averaged);
// - a run is RUN_MIN minutes out from port and back;
// - a fitting costs FIT_RUNS runs at its level;
// - the two first fittings cost a tenth of what a player has when they first sail;
// - no reward purse is bigger than half a gear piece of its level band (purseCap).
// tests/economy.test.ts pins each rule.

import { FITTINGS, NO_FIT, type Fit, type FittingDef } from '../../data/fittings';
import { dollarCurve } from '../../data/balance';

/** kills a minute while out, travel and healing included */
export const KILLS_PER_MIN = 2;
/** sand dollars a minute at a level: kills (2 a minute on the dollar curve) plus quest purses and
 *  sold materials (about as much again, rising a little faster) */
export const earnPerMin = (level: number): number => KILLS_PER_MIN * dollarCurve(level) + (2 + 1.8 * level);
/** a run out and back */
export const RUN_MIN = 10;
export const runEarnings = (level: number): number => RUN_MIN * earnPerMin(level);
/** a fitting costs this many runs at its level */
export const FIT_RUNS = 1.3;

/** the first sail: about ten minutes in, at level one to two */
export const FIRST_SAIL_MIN = 10;
export const purseAtFirstSail = (): number => Math.round(FIRST_SAIL_MIN * earnPerMin(1.5));
/** the first fittings cost this share of it */
export const FIRST_SHARE = 0.1;

const round5 = (n: number) => Math.round(n / 5) * 5;

/** what a fitting costs */
export function fittingPrice(def: FittingDef): number {
  if (def.slot === 'first') return Math.round(FIRST_SHARE * purseAtFirstSail());
  return round5(FIT_RUNS * runEarnings(def.level));
}
/** how many minutes of play at its level a price is */
export const minutesOfPlay = (price: number, level: number): number => price / earnPerMin(level);

// ------------------------------------------------------------------------------- purses

/** the level bands: 1-5, 6-10, 11-15, 16-20 */
export const bandOf = (level: number): [number, number] => {
  const lo = Math.floor((Math.max(1, Math.min(20, level)) - 1) / 5) * 5 + 1;
  return [lo, lo + 4];
};
/** a gear piece of a band: what a fitting meant for the top of the band costs */
export const gearPiece = (level: number): number => round5(FIT_RUNS * runEarnings(bandOf(level)[1]));
/** the most a single reward purse may hold at a level */
export const purseCap = (level: number): number => Math.floor(gearPiece(level) / 2);

// ------------------------------------------------------------------------------- handling

/** the boat's handling with the fittings owned */
export function fitOf(has: (id: string) => boolean, extra?: string): Fit {
  const f: Fit = { ...NO_FIT };
  for (const d of FITTINGS) {
    if (!has(d.id) && d.id !== extra) continue;
    for (const k of Object.keys(d.fit) as (keyof Fit)[]) f[k] *= d.fit[k]!;
  }
  return f;
}

const LABEL: Record<keyof Fit, string> = { speed: 'Top speed', turn: 'Turning', grip: 'Grip in turns', accel: 'Pickup', boost: 'Boost' };
const pct = (x: number) => `${x >= 1 ? '+' : ''}${Math.round((x - 1) * 100)}%`;

/** what buying `id` changes, line by line ("Top speed 13.0 → 15.0 m/s", "Turning +0% → +12%") */
export function fittingDelta(id: string, has: (id: string) => boolean, top: number): string[] {
  const def = FITTINGS.find((d) => d.id === id);
  if (!def) return [];
  const now = fitOf(has), then = fitOf(has, id), out: string[] = [];
  for (const k of Object.keys(LABEL) as (keyof Fit)[]) {
    if (Math.abs(then[k] - now[k]) < 1e-6) continue;
    out.push(k === 'speed' ? `${LABEL[k]} ${(top * now[k]).toFixed(1)} → ${(top * then[k]).toFixed(1)} m/s` : `${LABEL[k]} ${pct(now[k])} → ${pct(then[k])}`);
  }
  if (def.does) out.push(def.does);
  return out;
}
