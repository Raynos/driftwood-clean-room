// The tracker's way line where the route's own words are not enough: what to do next, true where the player stands
// (halfway review U9, U11, #14). The route (world/ways.ts) knows the legs; this knows the hero: in a vent, on Skimmer's
// back, on a reef the sea has left. Pure, so tests/way-words.test.ts can stand him anywhere. Null: the route's words do.
import type { PlayerMode } from '../sim/api';

export interface WayFacts {
  quest: string; step: number;
  mode: PlayerMode;
  /** the hero's feet */
  y: number;
  gliding: boolean;
  /** the water here is deep enough for Skimmer to come to a whistle */
  deep: boolean;
  /** in a hot vent: still being carried up, or high enough to steer out */
  vent: 'up' | 'top' | null;
  /** in a pit of the Deep the sea has opened a riser in (game/wayOut.ts): by it, in it, or off the top of it */
  pit?: 'by' | 'up' | 'top' | null;
  /** 0 the sea is in, 1 it is out; and it is on its way out */
  low: number; ebbing: boolean;
  /** metres to where the quest points, on the flat */
  near: number;
  /** the next leg of the route and where it ends */
  leg: { kind: string; to: string } | null;
}

/** the floor of the open sea: below it is the Dry Deep */
const SEA_FLOOR = -80;

export function wayWords(f: WayFacts): string | null {
  const next = f.leg?.kind === 'vent' ? f.leg.to : null;
  if (f.pit) return f.pit === 'by' ? 'Step into the bubbles, up and out' : f.pit === 'up' ? 'Let the bubbles carry you up' : 'Steer out and glide to firm ground';
  if (f.vent === 'up') return 'Let the vent carry you up';
  if (f.vent === 'top') return `Steer out and glide to ${next ?? 'the ledge'}`;
  if (f.gliding && next && f.y > 20) return `Glide to ${next}`;
  if (f.quest === 'mq04_wreck') {
    if (f.step >= 1 && f.step <= 3 && f.low < 0.6) return f.near > 60 ? null : f.step === 1 || f.ebbing ? 'The sea is going out. Wait for it' : 'Low tide opens his shell. Wait for it';
    if (f.step === 5) return 'Run for the Stepping Sands!';
  }
  if (f.quest === 'mq07_below' && f.step === 0 && f.y <= SEA_FLOOR) return 'Glide down to the floor';
  if (f.quest === 'mq07_below' && f.step === 0) {
    if (f.mode === 'ride') return 'Look down and ride, right through the floor';
    // (one line for a head above water and a head below it: bobbing on the swell said each by turns, twice a second)
    if (f.mode === 'swim') return f.deep ? 'Dive and whistle for Skimmer' : 'Swim out to deeper water';
    if (f.near < 45) return f.mode === 'sail' ? 'Step off the boat here and dive' : null;
    if (f.leg?.kind === 'sail') return 'Sail out over deep water';
  }
  if (f.quest === 'mq05_lamp' && f.step === 2 && f.near < 22) return 'Hold the beach';
  if (f.quest === 'mq09_gull' && f.step <= 1) {
    if (f.mode === 'sail' && f.near < 60) return 'Sail alongside her and board';
    // (over the side in the fight: she has hove to. The route named whatever isle she was passing)
    if (f.mode === 'swim' && f.near < 130) return 'Swim to her side and climb the net';
    if (f.leg?.kind === 'sail') return 'Sail after the Grinning Gull';
  }
  if (f.quest === 'mq10_maelstrom' && f.step === 0 && f.mode === 'sail' && f.near < 110) return 'Sail right into the hole';
  // the sea has left the reef: nobody swims there
  if (f.leg?.kind === 'swim' && f.mode === 'ground' && f.low > 0.6) return `Walk to ${f.leg.to}`;
  return null;
}

/** The death card's promise: the place the tide really sets you down (it said "camp" and woke you at Stiltwick). */
export function deathWords(place: { id: string; name: string } | null, rematch: boolean): string {
  if (rematch) return 'The tide sets you down at the edge of the Throne.';
  if (!place) return 'The tide carries you to safety.';
  return place.id === 'camp' ? 'The tide carries you back to camp.' : `The tide carries you to ${place.name}.`;
}
