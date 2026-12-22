// Hints once (bible §10.14; review U11), ported from mossgate's src/ui/tips.ts: the logic half.
// Each tip shows once, when it first matters, then retires for good (hud.ts keeps the retired
// set on the device). A tip the player has already acted on retires without ever showing.

export type TipId = 'move' | 'look' | 'talk' | 'dodge' | 'ranged' | 'whistle' | 'swim';

export interface TipFacts {
  touch: boolean;
  /** seconds of play since the HUD came up (title and sail-in not counted) */
  since: number;
  /** metres walked since the HUD came up */
  walked: number;
  /** the camera has been turned by hand */
  looked: boolean;
  /** the kind of the prompt showing ('talk', 'board', ...), if any */
  prompt: string | null;
  fight: boolean;
  /** a dodge was pressed */
  dodged: boolean;
  /** the ranged weapon owned (its name), if any, and whether it is drawn */
  ranged: string | null;
  drawn: boolean;
  /** the hero owns the Sandpiper, is ashore, and she is far off */
  boatFar: boolean;
  /** the boat has come to a whistle, or the hero has sailed */
  sailed: boolean;
  /** swimming at the surface or under */
  swimming: boolean;
  /** has swum up or dived by hand */
  swum: boolean;
}

export interface Tip { title: string; text: string }

export const TIP_ORDER: TipId[] = ['move', 'look', 'talk', 'dodge', 'ranged', 'whistle', 'swim'];

/** Tips that may speak in a fight: the roll. */
export const FIGHT_TIPS: ReadonlySet<TipId> = new Set<TipId>(['dodge']);

export function tipText(id: TipId, f: Pick<TipFacts, 'touch' | 'ranged'>): Tip {
  const t = f.touch, w = f.ranged ?? 'harpoon';
  switch (id) {
    case 'move': return { title: 'Walk', text: t ? 'Put a thumb down on the left and drag to walk. Push all the way to run.' : '<b>W A S D</b> to walk, <b>Shift</b> to run.' };
    case 'look': return { title: 'Look', text: t ? 'Drag anywhere on the right to look round.' : 'Move the mouse to look round.' };
    case 'talk': return { title: 'Talk', text: t ? 'Tap the prompt to talk.' : 'Press <b>E</b> to talk.' };
    case 'dodge': return { title: 'Roll', text: t ? 'Tap the arrow to roll out of a blow: nothing touches you mid-roll.' : '<b>C</b> rolls you out of a blow: nothing touches you mid-roll.' };
    case 'ranged': return { title: 'Draw', text: t ? `Tap the button with your ${w} on it to draw it and look down its sights. Drag the fire button to aim.` : `<b>F</b> or the right button draws your ${w}: first person. Left button fires.` };
    case 'whistle': return { title: 'Whistle', text: t ? 'Tap the whistle and the Sandpiper sails to you.' : 'Press <b>X</b> and the Sandpiper sails to you.' };
    case 'swim': return { title: 'Swim', text: t ? 'Jump swims you up; the down button dives. The arrow is a quick dash.' : '<b>Space</b> swims up, <b>Z</b> dives, <b>C</b> is a quick dash.' };
  }
}

/** It is the moment this tip is for. */
export function tipDue(id: TipId, f: TipFacts): boolean {
  switch (id) {
    case 'move': return f.since > 2.5;
    // never over a prompt: the thing in front of you has the floor
    case 'look': return f.since > 9 && f.walked > 3 && !f.prompt;
    case 'talk': return f.prompt === 'talk';
    case 'dodge': return f.fight;
    case 'ranged': return !!f.ranged && !f.fight && !f.prompt;
    case 'whistle': return f.boatFar && !f.fight;
    case 'swim': return f.swimming && !f.fight;
  }
}

/** The player has already done what the tip would teach: it retires unseen. */
export function tipKnown(id: TipId, f: TipFacts): boolean {
  switch (id) {
    case 'move': return f.walked > 3;
    case 'look': return f.looked;
    case 'dodge': return f.dodged;
    case 'ranged': return f.drawn;
    case 'whistle': return f.sailed;
    case 'swim': return f.swum;
    default: return false;
  }
}

/**
 * Each frame: which tips retire unseen, and the one tip due now (the first in order), if any.
 * `done` holds the retired ones; the caller adds to it and keeps it.
 */
export function tipStep(done: ReadonlySet<TipId>, f: TipFacts): { retire: TipId[]; due: TipId | null } {
  const retire: TipId[] = [];
  let due: TipId | null = null;
  for (const id of TIP_ORDER) {
    if (done.has(id)) continue;
    if (tipKnown(id, f)) { retire.push(id); continue; }
    if (!due && tipDue(id, f) && (!f.fight || FIGHT_TIPS.has(id))) due = id;
  }
  return { retire, due };
}

export const TIPS_KEY = 'driftwood-tips-v1';

export function readTips(raw: string | null): Set<TipId> {
  try {
    const a = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set((Array.isArray(a) ? a : []).filter((x): x is TipId => TIP_ORDER.includes(x as TipId)));
  } catch { return new Set(); }
}
