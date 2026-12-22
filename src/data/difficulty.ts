// How hard the fights are, as data. `screen` draws the choice; combat reads it (Combat.setDifficulty) and it may
// change at any moment, even in the middle of a boss. Normal is every number in the tables as written: the fair-fight
// bot tunes it (a fair player beats a boss within three tries, in two to four minutes).

export type DifficultyId = 'easy' | 'normal' | 'hard';

export interface Difficulty {
  id: DifficultyId;
  /** what the menu calls it, and one line saying what it changes */
  name: string;
  blurb: string;
  /** damage the hero takes */
  hurt: number;
  /** length of every foe's wind-up (never under WINDUP_MIN) */
  windup: number;
  /** damage the hero deals (a foe's health bar keeps its size, so this may change mid-fight) */
  deal: number;
  /** what a heal gives back, and how long until the next */
  heal: number;
  healWait: number;
  /** foes that may attack at once (one at levels 1-3 whatever this says) */
  attackers: 1 | 2;
}

/** no wind-up is ever shorter than this (s): every blow can be seen coming */
export const WINDUP_MIN = 0.45;

export const DIFFICULTY: Record<DifficultyId, Difficulty> = {
  easy: { id: 'easy', name: 'Calm seas', blurb: 'Foes hit softer and show their blows for longer. Heals go further.', hurt: 0.6, windup: 1.25, deal: 1.25, heal: 1.4, healWait: 0.6, attackers: 1 },
  normal: { id: 'normal', name: 'Fair wind', blurb: 'The way the island was meant to be played.', hurt: 1, windup: 1, deal: 1, heal: 1, healWait: 1, attackers: 2 },
  hard: { id: 'hard', name: 'Rough water', blurb: 'Foes hit harder and faster. Heals give less and take longer.', hurt: 1.35, windup: 0.82, deal: 0.9, heal: 0.75, healWait: 1.5, attackers: 2 },
};
export const DIFFICULTIES: readonly DifficultyId[] = ['easy', 'normal', 'hard'];
