// The Throne of Tides as the story sees it: six plain states, and which one the save asks for.
// No three.js here: the state rules are tested by themselves (tests/deep-throne.test.ts).
import { THRONE } from '../../world/layout';

/**
 * dark    a standing ring of murk, floor to ceiling: a shape in it at most
 * lit     the ring is lamplit from within: a small person, seated, holding a crown on her head
 * open    the foot of the ring has lifted: anyone can walk in under it, and she is seen plainly
 * broken  the ring has fallen; the crown is off her head and she sits bowed
 * held    she stands on her own legs with the mended crown over her head in both hands
 * quiet   nobody: flowers on the seat, and the mended crown, which holds by itself
 */
export type ThroneState = 'dark' | 'lit' | 'open' | 'broken' | 'held' | 'quiet';
export const THRONE_STATES: readonly ThroneState[] = ['dark', 'lit', 'open', 'broken', 'held', 'quiet'];

export type SitterPose = 'crown' | 'bowed' | 'hold' | 'none';

export interface ThroneLook {
  /** the ring stops a body */
  solid: boolean;
  /** how much of the ring stands (0: fallen) */
  ring: number;
  /** its foot, metres off the floor */
  lift: number;
  /** 1: nothing shows through it */
  murk: number;
  /** light within, 0..1 */
  glow: number;
  /** 0: she is a dark shape against the light, 1: in her own colours */
  plain: number;
  sitter: SitterPose;
  crown: 'old' | 'mended' | 'none';
  flowers: boolean;
}

export const THRONE_LOOK: Readonly<Record<ThroneState, ThroneLook>> = {
  dark: { solid: true, ring: 1, lift: 0, murk: 1, glow: 0.12, plain: 0, sitter: 'crown', crown: 'old', flowers: false },
  lit: { solid: true, ring: 1, lift: 0, murk: 0, glow: 1, plain: 0.12, sitter: 'crown', crown: 'old', flowers: false },
  open: { solid: false, ring: 1, lift: 12, murk: 0, glow: 0.85, plain: 1, sitter: 'crown', crown: 'old', flowers: false },
  broken: { solid: false, ring: 0, lift: 0, murk: 0, glow: 0.3, plain: 1, sitter: 'bowed', crown: 'none', flowers: false },
  held: { solid: false, ring: 0, lift: 0, murk: 0, glow: 1, plain: 1, sitter: 'hold', crown: 'mended', flowers: false },
  quiet: { solid: false, ring: 0, lift: 0, murk: 0, glow: 0.55, plain: 1, sitter: 'none', crown: 'mended', flowers: true },
};

/** the ring's radius at the floor: outside the dais (8.75 m), inside the runes (15 m) */
export const RING_R = 10.5;
export const RING_FLOOR = THRONE.floorY;

export const LANTERNS = ['falls', 'kelp', 'dunes'] as const;

/** What the state is read from: the quest engine, or a test's stand-in. */
export interface ThroneFacts {
  flag(id: string): boolean;
  quest(id: string): { state: string; step: number };
  /** the last boss: its phase (0..2) while it lives, else -1 */
  hunger: number;
}

export function throneStateFor(f: ThroneFacts): ThroneState {
  const fin = f.quest('mq13_crown');
  if (fin.state === 'done' || fin.state === 'ready' || f.flag('ending_seen')) return 'quiet';
  if (fin.state === 'active') {
    if (fin.step >= 3 || f.flag('crown_set')) return f.hunger === 2 ? 'held' : 'broken';
    if (fin.step >= 1) return 'open';
  }
  return LANTERNS.every((l) => f.flag('beacon_' + l)) || f.flag('beacons_lit') ? 'lit' : 'dark';
}
