// Hints once (bible §10.14; review U11), ported from mossgate's src/ui/tips.ts: the logic half.
// Each tip shows once, when it first matters, then retires for good (hud.ts keeps the retired
// set on the device). A tip the player has already acted on retires without ever showing.

export type TipId = 'move' | 'look' | 'talk' | 'attack' | 'dodge' | 'eat' | 'sail' | 'swim' | 'ride' | 'ranged' | 'swap' | 'skill' | 'heavy' | 'whistle' | 'map';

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
  /** a foe stands near and has not come for the hero yet: the moment to be told how to fight */
  foe: boolean;
  /** a blow of the hero's has landed */
  hit: boolean;
  /** seconds since the last fight ended (0 in one, Infinity before the first) */
  sinceFight: number;
  /** buttons pressed by hand so far ('heavy', 'skill', 'potion', 'swap', 'whistle') */
  pressed: ReadonlySet<string>;
  level: number;
  /** well short of full health, with something to eat */
  hurt: boolean;
  /** a second weapon of a kind is owned */
  spare: boolean;
  sailing: boolean; riding: boolean;
  /** the marker stands 200 m off or more */
  farGoal: boolean;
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

/** The first that is due speaks: what the hero is in the middle of comes before what can wait. */
export const TIP_ORDER: TipId[] = ['move', 'look', 'talk', 'attack', 'dodge', 'eat', 'sail', 'swim', 'ride', 'ranged', 'swap', 'skill', 'heavy', 'whistle', 'map'];
/** seconds a tip must have been up to count as read, and between one tip and the next */
export const TIP_READ = 2.5, TIP_GAP = 9;
/** seconds after a fight in which what it lacked is still fresh */
const AFTER = 12;

export function tipText(id: TipId, f: Pick<TipFacts, 'touch' | 'ranged'>): Tip {
  const t = f.touch, w = f.ranged ?? 'harpoon';
  switch (id) {
    case 'move': return { title: 'Walk', text: t ? 'Put a thumb down on the left and drag to walk. Push all the way to run.' : '<b>W A S D</b> to walk, <b>Shift</b> to run.' };
    case 'look': return { title: 'Look', text: t ? 'Drag anywhere on the right to look round.' : 'Move the mouse to look round.' };
    case 'talk': return { title: 'Talk', text: t ? 'Tap the prompt to talk.' : 'Press <b>E</b> to talk.' };
    case 'attack': return { title: 'Strike', text: t ? 'Tap the big button to swing. Keep tapping for a string of blows.' : '<b>Left button</b> to swing. Keep clicking for a string of blows.' };
    case 'eat': return { title: 'Eat', text: t ? 'Tap the food to get your health back.' : '<b>R</b> eats something and gets your health back.' };
    case 'sail': return { title: 'Sail', text: t ? 'Push the way you want to go. Hold the sail button for speed.' : '<b>W A S D</b> to steer. Hold <b>Shift</b> for full sail.' };
    case 'ride': return { title: 'Ride', text: t ? 'She goes where you look. Hold the down button to dive.' : 'She goes where you look. <b>W</b> to go, <b>Shift</b> to surge, <b>Z</b> to dive.' };
    case 'swap': return { title: 'Change weapon', text: t ? 'Tap the two arrows for your other weapon.' : '<b>Tab</b> takes your other weapon.' };
    case 'skill': return { title: 'Skill', text: t ? 'The button with the ring is your weapon’s skill. It fills again after a while.' : '<b>Q</b> is your weapon’s skill. It fills again after a while.' };
    case 'heavy': return { title: 'Heavy blow', text: t ? 'Hold the big button on the last blow of a string to end it hard.' : '<b>V</b> is a slow, heavy blow. It breaks a guard.' };
    case 'map': return { title: 'Map', text: t ? 'A long way to go. Tap the small map to open the chart.' : 'A long way to go. <b>M</b> opens the chart.' };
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
    case 'attack': return f.foe;
    case 'dodge': return f.foe || f.sinceFight < AFTER;
    case 'eat': return f.hurt;
    case 'sail': return f.sailing;
    case 'ride': return f.riding;
    case 'swap': return f.spare && f.foe;
    case 'skill': return f.level >= 2 && (f.foe || f.sinceFight < AFTER);
    case 'heavy': return f.level >= 3 && (f.foe || f.sinceFight < AFTER);
    case 'map': return f.farGoal && f.since > 60 && !f.prompt;
    case 'ranged': return !!f.ranged && !f.prompt;
    case 'whistle': return f.boatFar;
    case 'swim': return f.swimming;
  }
}

/** The player has already done what the tip would teach: it retires unseen. */
export function tipKnown(id: TipId, f: TipFacts): boolean {
  switch (id) {
    case 'move': return f.walked > 3;
    case 'look': return f.looked;
    case 'dodge': return f.dodged;
    case 'ranged': return f.drawn;
    case 'attack': return f.hit;
    case 'eat': return f.pressed.has('potion');
    case 'heavy': case 'skill': case 'swap': return f.pressed.has(id);
    case 'whistle': return f.pressed.has('whistle');
    case 'swim': return f.swum;
    default: return false;
  }
}

/**
 * Each frame: which tips retire unseen, and the one tip due now (the first in order), if any. None in a fight.
 * `done` holds the retired ones; the caller adds to it and keeps it.
 */
export function tipStep(done: ReadonlySet<TipId>, f: TipFacts): { retire: TipId[]; due: TipId | null } {
  const retire: TipId[] = [];
  let due: TipId | null = null;
  for (const id of TIP_ORDER) {
    if (done.has(id)) continue;
    if (tipKnown(id, f)) { retire.push(id); continue; }
    if (!due && !f.fight && tipDue(id, f)) due = id;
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
