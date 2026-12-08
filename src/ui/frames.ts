// The MMO frames' rules (the desktop's full HUD; the phones show a slice): what the target's cast
// bar says, what sits in the buff row, who is in the crew frame, what the experience bar reads, and
// what Esc does. Pure: hud.ts and panels.ts draw the answers.

// ---------------------------------------------------------------- the target's cast bar
export interface CastFacts {
  ai: string;
  atk: { id: string; windup: number } | null;
  atkT: number;
  boss?: boolean;
}
export interface Cast { label: string; k: number; danger: boolean }
/** "claw_swipe" or "clawSwipe" read as "Claw Swipe". */
export function attackName(id: string): string {
  const words = id.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().split(/\s+/);
  return words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}
/**
 * What the death screen says felled the hero (playtest 2, #9): the foe and its move, else what the
 * world did. `kind` is the blow's DamageKind.
 */
export function killLine(foe: string | null, move: string | null, kind: string): string {
  if (foe) return move ? `${foe}'s ${attackName(move)} took you down.` : `${foe} took you down.`;
  const by: Record<string, string> = {
    fall: 'A long fall took you down.', drown: 'The sea took your last breath.', fire: 'The fire took you down.',
    crush: 'You were crushed.', poison: 'The poison took you down.', shock: 'A shock took you down.', water: 'The surf took you down.',
  };
  return by[kind] ?? 'Something took you down.';
}

/** While a foe winds up a blow, the bar fills to the moment it lands; otherwise there is no bar. */
export function castOf(e: CastFacts): Cast | null {
  if (e.ai !== 'windup' || !e.atk || e.atk.windup <= 0) return null;
  const k = Math.max(0, Math.min(1, e.atkT / e.atk.windup));
  return { label: attackName(e.atk.id), k, danger: k > 0.6 };
}

// ---------------------------------------------------------------- the buff row
export interface BuffFacts { id: string; name: string; icon: string; remaining: number; duration: number }
export interface StateFacts {
  /** inside a settlement: no foe follows the hero in */
  safe: boolean;
  /** breath left, 0..1, while it is being spent (null when not) */
  breath: number | null;
  /** health under 30% */
  low: boolean;
  night: boolean;
}
export interface BuffChip { id: string; name: string; icon: string; kind: 'buff' | 'debuff' | 'state'; k: number; time: string }
/** "12s", "3m", "1h" */
export function shortTime(s: number): string {
  if (!Number.isFinite(s)) return '';
  if (s < 60) return Math.ceil(s) + 's';
  if (s < 3600) return Math.ceil(s / 60) + 'm';
  return Math.ceil(s / 3600) + 'h';
}
/** Timed boons first (soonest to end first), then the hero's states: harm before comfort. */
export function buffRow(buffs: readonly BuffFacts[], st: StateFacts): BuffChip[] {
  const out: BuffChip[] = [...buffs]
    .sort((a, b) => a.remaining - b.remaining)
    .map((b) => ({ id: b.id, name: b.name, icon: b.icon, kind: 'buff' as const, k: b.duration > 0 ? b.remaining / b.duration : 1, time: shortTime(b.remaining) }));
  if (st.breath !== null) out.push({ id: 'breath', name: 'Holding breath', icon: 'ui-breath', kind: 'debuff', k: Math.max(0, st.breath), time: '' });
  if (st.low) out.push({ id: 'low', name: 'Badly hurt', icon: 'ui-heart', kind: 'debuff', k: 1, time: '' });
  if (st.safe) out.push({ id: 'safe', name: 'Safe haven: no foe follows you in', icon: 'ui-home', kind: 'state', k: 1, time: '' });
  return out;
}

// ---------------------------------------------------------------- the crew frame
export interface PartyMember { id: string; name: string; level: number; cls: string; hp: number; dist: number; doing?: string }
/** Who shows in the crew frame: the nearest few within reach, nearest first. */
export function partyRows(all: readonly PartyMember[], reach = 40, max = 4): PartyMember[] {
  return all.filter((m) => m.dist <= reach).sort((a, b) => a.dist - b.dist).slice(0, max);
}

/** The affix an elite wears, as the target frame names it (src/sim/combat/affix.ts). */
export const AFFIX_NAME = { swift: 'Swift', molten: 'Molten', warded: 'Warded', frenzied: 'Frenzied' } as const;

/** How big a damage number reads: a blow the size of the hero's attack at 1, twice it bigger, a scratch smaller (0.8..1.7). */
export function dmgScale(amount: number, attack: number): number {
  const r = amount / Math.max(1, attack);
  return Math.max(0.8, Math.min(1.7, 0.65 + 0.35 * Math.sqrt(r) + (r > 1 ? 0.15 * Math.log2(r) : 0)));
}

// ---------------------------------------------------------------- the kit's roles (lane F2's src/game/combat/kit.ts)
export interface KitLike { name: string; role: string; tip: string }
/** The hero's abilities now, each with its one job: the attack string, the heavy, the roll and its strike, the weapon's skill, the gun. */
export function kitRows(kit: Readonly<Record<string, KitLike>>, skillId: string, rangedId: string | null): KitLike[] {
  return ['light', 'heavy', 'roll', 'rollStrike', skillId, rangedId ?? ''].map((k) => kit[k]).filter((x): x is KitLike => !!x);
}
/** Which kit entry a button fires (the aim and fire buttons are the gun's). */
export function kitFor(btn: string, skillId: string, rangedId: string | null): string | null {
  switch (btn) {
    case 'attack': return 'light';
    case 'heavy': return 'heavy';
    case 'dodge': return 'roll';
    case 'skill': return skillId;
    case 'ranged': case 'fire': case 'fire2': return rangedId;
    default: return null;
  }
}

// ---------------------------------------------------------------- experience
export function xpLine(level: number, xp: number, next: number): { k: number; text: string } {
  if (!Number.isFinite(next)) return { k: 1, text: `Level ${level} · the most there is` };
  return { k: next > 0 ? Math.max(0, Math.min(1, xp / next)) : 0, text: `Level ${level} · ${xp} / ${next} XP` };
}

// ---------------------------------------------------------------- Esc does one thing
export interface EscFacts {
  /** a sign or a bottle's note is up */
  note: boolean;
  /** a panel (bag, map, journal, shop, board, menu) is open */
  panel: boolean;
  /** a conversation is up (Esc says goodbye) */
  dialog: boolean;
  /** the desktop chat has the keys (Esc lets it go) */
  chat: boolean;
  /** the hero is down (the death card owns the screen) */
  dead: boolean;
  /** the title, the sail-in or a cinematic */
  cine: boolean;
}
export type EscTop = 'note' | 'panel' | 'dialog' | 'chat' | 'none' | 'menu';
/** What Esc closes: the top thing that is up; with nothing up, it opens the menu. */
export function escTop(f: EscFacts): EscTop {
  if (f.note) return 'note';
  if (f.panel) return 'panel';
  if (f.dialog) return 'dialog';
  if (f.chat) return 'chat';
  if (f.dead || f.cine) return 'none';
  return 'menu';
}

// ---------------------------------------------------------------- the journal's happenings

export interface HapRow { id: string; name: string; won: boolean; lost: boolean }
/**
 * What the hero has made of the happenings, from the flags lane L's calls leave (src/game/life/calls.ts):
 * hap_won_1, hap_won_2, ... count the wins; hap_won:<id> and hap_lost:<id> mark each kind.
 */
export function hapRecord(defs: readonly { id: string; name: string }[], flag: (f: string) => boolean): { wins: number; any: boolean; rows: HapRow[] } {
  let wins = 0;
  while (flag(`hap_won_${wins + 1}`)) wins++;
  const rows = defs.map((d) => ({ id: d.id, name: d.name, won: flag(`hap_won:${d.id}`), lost: flag(`hap_lost:${d.id}`) }));
  return { wins, any: wins > 0 || flag('hap_lost') || rows.some((r) => r.won || r.lost), rows };
}

// ---------------------------------------------------------------- the crew: lane L's sailors who come to your side
/** What the crew frame needs of a sailor (src/game/life/sailors.ts SailorState, read only). */
export interface CrewSailor {
  readonly def: { id: string; name: string; cls: string };
  level: number; x: number; z: number;
  called: { name: string } | null;
  foe: { name: string } | null;
  /** caught by a happening (the Ghost Tide holds one in the surf) */
  held?: boolean;
}
/**
 * Who stands with the hero: the sailors a happening called (at most two, from wherever they are,
 * so you see them coming), then any sailor in a fight within reach. Sailors take no harm: full health.
 */
export function crewOf(list: readonly CrewSailor[], hx: number, hz: number, reach = 40): PartyMember[] {
  const out: PartyMember[] = [];
  for (const s of list) {
    const dist = Math.hypot(s.x - hx, s.z - hz);
    if (s.called) out.push({ id: s.def.id, name: s.def.name, level: s.level, cls: s.def.cls, hp: 1, dist, doing: s.held ? 'caught: free them!' : dist > 25 ? `on the way to ${s.called.name}` : s.foe ? `fighting ${s.foe.name}` : 'beside you' });
    else if (s.foe && dist <= reach) out.push({ id: s.def.id, name: s.def.name, level: s.level, cls: s.def.cls, hp: 1, dist, doing: `fighting ${s.foe.name}` });
  }
  return out.sort((a, b) => a.dist - b.dist);
}
