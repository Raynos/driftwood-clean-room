// Versioned, JSON-safe save format. Parsing tolerates missing and unknown fields.

import { MAX_LEVEL } from '../../data/balance';
import { MELEE_WEAPONS, RANGED_WEAPONS, type ItemId, type MeleeId, type RangedId } from '../../data/items';
import { isItemId, kindOf } from './tables';

export const SAVE_VERSION = 1;

export interface ProgressSave {
  v: number;
  level: number;
  xp: number;
  totalXp: number;
  /** fraction of max hp, 0..1 (max hp is derived) */
  hpFrac: number;
  dollars: number;
  items: Record<string, number>;
  melee: string;
  ranged: string | null;
  charms: [string | null, string | null];
  buffs: { id: string; remaining: number }[];
  /** bosses and elites whose first-kill drop has been given */
  firsts: string[];
}

export interface ParsedSave {
  level: number;
  xp: number;
  totalXp: number;
  hpFrac: number;
  dollars: number;
  items: Map<ItemId, number>;
  melee: MeleeId | null;
  ranged: RangedId | null;
  charms: [ItemId | null, ItemId | null];
  buffs: { id: string; remaining: number }[];
  firsts: string[];
}

const num = (v: unknown, def: number, min = -Infinity, max = Infinity) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;

const isMelee = (v: unknown): v is MeleeId => (MELEE_WEAPONS as readonly unknown[]).includes(v);
const isRanged = (v: unknown): v is RangedId => (RANGED_WEAPONS as readonly unknown[]).includes(v);
const charmOrNull = (v: unknown): ItemId | null => (isItemId(v) && kindOf(v) === 'charm' ? v : null);

export function parseSave(data: unknown): ParsedSave | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const items = new Map<ItemId, number>();
  if (d.items && typeof d.items === 'object') {
    for (const [id, c] of Object.entries(d.items as Record<string, unknown>)) {
      const n = Math.floor(num(c, 0, 0, 9999));
      if (isItemId(id) && n > 0) items.set(id, n);
    }
  }
  const charms = Array.isArray(d.charms) ? d.charms : [];
  const buffs: { id: string; remaining: number }[] = [];
  if (Array.isArray(d.buffs)) {
    for (const b of d.buffs) {
      if (b && typeof b === 'object' && typeof (b as any).id === 'string') {
        const remaining = num((b as any).remaining, 0, 0);
        if (remaining > 0) buffs.push({ id: (b as any).id, remaining });
      }
    }
  }
  return {
    level: Math.floor(num(d.level, 1, 1, MAX_LEVEL)),
    xp: Math.floor(num(d.xp, 0, 0)),
    totalXp: Math.floor(num(d.totalXp, 0, 0)),
    hpFrac: num(d.hpFrac, 1, 0, 1),
    dollars: Math.floor(num(d.dollars, 0, 0)),
    items,
    melee: isMelee(d.melee) ? d.melee : null,
    ranged: isRanged(d.ranged) ? d.ranged : null,
    charms: [charmOrNull(charms[0]), charmOrNull(charms[1])],
    buffs,
    firsts: Array.isArray(d.firsts) ? d.firsts.filter((f): f is string => typeof f === 'string') : [],
  };
}
