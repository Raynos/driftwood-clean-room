// The bag's side-by-side: what the hero wears now against what they are looking at, stat by stat,
// with the change between. Pure: panels.ts builds the two sheets (src/sim/progress/sheet.ts) and
// draws the rows.

import type { PlayerSheet } from '../sim/api';

export type Slot = 'melee' | 'ranged' | 'charm1' | 'charm2';
export interface Gear { melee: string; ranged: string | null; charms: readonly [string | null, string | null] }

/** Where an item goes when it is put on: a weapon to its hand, a charm to a free charm slot, else the first. */
export function slotFor(kind: string, melee: boolean, gear: Gear): Slot | null {
  if (kind === 'weapon') return melee ? 'melee' : 'ranged';
  if (kind === 'charm') return gear.charms[0] === null ? 'charm1' : gear.charms[1] === null ? 'charm2' : 'charm1';
  return null;
}
/** What is in a slot now. */
export function inSlot(slot: Slot, gear: Gear): string | null {
  return slot === 'melee' ? gear.melee : slot === 'ranged' ? gear.ranged : gear.charms[slot === 'charm1' ? 0 : 1];
}
/** The gear with `id` put in `slot`. */
export function withItem(gear: Gear, slot: Slot, id: string | null): Gear {
  const charms: [string | null, string | null] = [gear.charms[0], gear.charms[1]];
  if (slot === 'charm1') charms[0] = id; else if (slot === 'charm2') charms[1] = id;
  return { melee: slot === 'melee' && id ? id : gear.melee, ranged: slot === 'ranged' ? id : gear.ranged, charms };
}

export interface StatRow { key: string; name: string; from: string; to: string; delta: string; sign: -1 | 0 | 1 }
interface StatDef { key: string; name: string; /** what it does, in a line */ what: string; v(s: PlayerSheet, power: number): number; fmt(v: number): string; dfmt(d: number): string }
const pct = (v: number) => Math.round(v * 100) + '%';
const sgn = (d: number) => (d > 0 ? '+' : d < 0 ? '−' : '');
export const STATS: StatDef[] = [
  { key: 'attack', name: 'Attack', what: 'What one light blow deals to a foe of your level.', v: (s, p) => Math.round(s.attack * p), fmt: String, dfmt: (d) => sgn(d) + Math.abs(Math.round(d)) },
  { key: 'maxHp', name: 'Health', what: 'How much you can take before the tide carries you off.', v: (s) => s.maxHp, fmt: String, dfmt: (d) => sgn(d) + Math.abs(Math.round(d)) },
  { key: 'armor', name: 'Armour', what: 'The share of every blow that never reaches you.', v: (s) => s.armor, fmt: pct, dfmt: (d) => sgn(d) + pct(Math.abs(d)) },
  { key: 'crit', name: 'Critical chance', what: 'How often a blow lands as a critical, with a bigger number and an exclamation mark.', v: (s) => s.critChance, fmt: pct, dfmt: (d) => sgn(d) + pct(Math.abs(d)) },
  { key: 'critMult', name: 'Critical damage', what: 'How much harder a critical hits.', v: (s) => s.critMult, fmt: (v) => '×' + v.toFixed(1), dfmt: (d) => sgn(d) + Math.abs(d).toFixed(1) },
  { key: 'move', name: 'Run speed', what: 'Your pace on land, against a castaway with no charms.', v: (s) => s.moveMult, fmt: pct, dfmt: (d) => sgn(d) + pct(Math.abs(d)) },
  { key: 'swim', name: 'Swim speed', what: 'Your pace in the water, the same way.', v: (s) => s.swimMult, fmt: pct, dfmt: (d) => sgn(d) + pct(Math.abs(d)) },
  { key: 'breath', name: 'Breath', what: 'How long you can stay under before it starts to hurt.', v: (s) => s.breathMax, fmt: (v) => Math.round(v) + ' s', dfmt: (d) => sgn(d) + Math.abs(Math.round(d)) + ' s' },
];

/**
 * The rows that change between `a` (worn now, weapon power `pa`) and `b` (with the new thing,
 * power `pb`); with `all`, every row. Higher is better for every stat here.
 */
export function compareRows(a: PlayerSheet, pa: number, b: PlayerSheet, pb: number, all = false): StatRow[] {
  const out: StatRow[] = [];
  for (const d of STATS) {
    const va = d.v(a, pa), vb = d.v(b, pb), diff = vb - va, same = Math.abs(diff) < 1e-6 || d.fmt(va) === d.fmt(vb);
    if (same && !all) continue;
    out.push({ key: d.key, name: d.name, from: d.fmt(va), to: d.fmt(vb), delta: same ? '' : d.dfmt(diff), sign: same ? 0 : diff > 0 ? 1 : -1 });
  }
  return out;
}

/** One word for the whole change: an upgrade, a downgrade, a trade, or the same. */
export function verdict(rows: readonly StatRow[]): 'better' | 'worse' | 'mixed' | 'same' {
  const up = rows.some((r) => r.sign > 0), down = rows.some((r) => r.sign < 0);
  return up && down ? 'mixed' : up ? 'better' : down ? 'worse' : 'same';
}

/** Every stat the hero has, what it is now and what it does (the bag's "Your stats"). */
export const statSheet = (s: PlayerSheet, power: number): { key: string; name: string; value: string; what: string }[] =>
  STATS.map((d) => ({ key: d.key, name: d.name, value: d.fmt(d.v(s, power)), what: d.what }));
