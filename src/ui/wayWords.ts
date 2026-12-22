// The tracker's way line where the route's own words are not enough: what to do next, true where the player stands
// (halfway review U9, U11, #14). The route (world/ways.ts) knows the legs; this knows the hero: in a vent, on Skimmer's
// back, on a reef the sea has left. Pure, so tests/way-words.test.ts can stand him anywhere. Null: the route's words do.
import type { PlayerMode } from '../sim/api';

export interface WayFacts {
  quest: string; step: number;
  mode: PlayerMode;
  /** thumbs on glass, not keys */
  touch?: boolean;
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
    if (f.step >= 1 && f.step <= 3 && f.low < 0.6) return f.near > 60 ? null : f.step === 1 || f.ebbing ? 'The sea is going out. Wait for it' : f.step === 3 ? 'He wakes at low tide. Ring a tide bell' : 'Ring a tide bell to send the sea out';
    // (she lies in a ring of reef with her back broken: the way in is through either side amidships, and nothing said so)
    if (f.step >= 2 && f.step <= 4 && f.near < 32 && f.near > 12) return 'In through the gap in her side';
    if (f.step === 5) return 'Run for the Stepping Sands!';
  }
  if (f.quest === 'mq07_below' && f.step === 0 && f.y <= SEA_FLOOR) return 'Glide down to the floor';
  if (f.quest === 'mq07_below' && f.step === 0) {
    if (f.mode === 'ride') return f.touch ? 'Hold the down button, right through the floor' : 'Hold Z to dive, right through the floor';
    // (one line for a head above water and a head below it: bobbing on the swell said each by turns, twice a second)
    if (f.mode === 'swim') return f.deep ? 'Dive and whistle for Skimmer' : 'Swim out to deeper water';
    if (f.near < 45) return f.mode === 'sail' ? 'Step off the boat here and dive' : null;
    if (f.leg?.kind === 'sail') return 'Sail out over deep water';
  }
  if (f.quest === 'mq05_lamp' && f.step === 2 && f.near < 22) return 'Hold the beach';
  // the Sandpiper at her dock, from the water: she is climbed into, not dived for
  if (f.quest === 'mq03_lighthouse' && f.step === 0 && f.mode === 'swim' && f.near < 40) return 'Swim over and climb aboard';
  if (f.quest === 'mq09_gull' && f.step <= 1) {
    if (f.mode === 'sail' && f.near < 60) return 'Sail alongside her and board';
    // (over the side in the fight: she has hove to. The route named whatever isle she was passing)
    if (f.mode === 'swim' && f.near < 130) return 'Swim to her side and climb the net';
    if (f.leg?.kind === 'sail') return f.mode === 'ride' ? 'Ride after the Grinning Gull' : 'Sail after the Grinning Gull';
  }
  if (f.quest === 'mq10_maelstrom' && f.step === 0 && f.mode === 'sail' && f.near < 110) return 'Sail right into the hole';
  // the sea has left the reef: nobody swims there
  if (f.leg?.kind === 'swim' && f.mode === 'ground' && f.low > 0.6) return `Walk to ${f.leg.to}`;
  return null;
}

/**
 * The route's own words, made plain: "Walk to Driftwood Isle" said to somebody standing on it meant its landing, and
 * "Walk to Forge Riser" did not say what a riser is for. `here`: the place the hero is in; `next`: the leg after this one.
 */
export function plainWay(label: string, o: { to: string; here: string | null; next: string | null; goal: string | null; mode?: string }): string {
  if (o.mode !== 'sail' && /^Sail to /.test(label)) return label.replace('Sail to', o.mode === 'ride' ? 'Ride to' : 'Take the boat to'); // (ashore, "Sail to" read as if the hero stood on deck)
  if (!/^(Walk|Climb|Swim) /.test(label)) return label;
  if (/ Riser$/.test(o.to) && o.next === 'riser') return `To the ${o.to}: its bubbles lift you up`;
  if (o.next === 'sail' && (o.to === o.here || /^Walk/.test(label))) return 'Walk down to your boat'; // (the metres beside it are to the shore; the line above says where to sail)
  if (o.to === o.here) return o.goal ? `On towards ${o.goal}` : label;
  return label;
}

/** The death card's promise: the place the tide really sets you down (it said "camp" and woke you at Stiltwick). */
export function deathWords(place: { id: string; name: string } | null, rematch: boolean): string {
  if (rematch) return 'The tide sets you down at the edge of the Throne.';
  if (!place) return 'The tide carries you to safety.';
  return place.id === 'camp' ? 'The tide carries you back to camp.' : `The tide carries you to ${place.name}.`;
}
