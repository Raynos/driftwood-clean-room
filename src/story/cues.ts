// When each line spoken in the middle of play is said. Pure: facts in, lines out (tests/story-cues.test.ts).
//
// A cue fires once per save. `on` is something that has just happened; `at` is where the quests stand; `if`
// is anything else that must hold. The words are in script/main.txt.

import type { BlockId } from './index';

/** Things that have just happened, as one word each:
 *  trigger:<id>  use:<interactable>  boss:<id>  phase:<id>:<n>  dead:<foe>  aggro:<foe>  hurt  place:<id>  done:<quest> */
export type Happened = string;

export interface CueFacts {
  /** a quest's step while it is active, 'ready', 'done', or null when it has not begun */
  quest(id: string): number | 'ready' | 'done' | null;
  flag(id: string): boolean;
  /** metres from the hero to an interactable */
  near(id: string): number;
  /** how many of these interactables have been used */
  used(ids: readonly string[]): number;
  mode: string;
  y: number;
  /** metres from the hero to the Grinning Gull */
  gull: number;
}

export interface Cue {
  block: BlockId;
  /** the first and last line of the block to say (1 is the first); all of it when left out */
  lines?: readonly [number, number];
  on?: Happened;
  at?: readonly [quest: string, step: number | 'ready' | 'done'];
  if?: (f: CueFacts) => boolean;
  /** seconds to wait before saying it */
  wait?: number;
  /** a cutscene's words: said over play until its cutscene is there to say them */
  scene?: boolean;
}

const vistas = (f: CueFacts) => f.quest('sq_vistas') === 0 || f.quest('sq_vistas') === 'ready';
const LANTERNS = ['beacon_falls', 'beacon_kelp', 'beacon_dunes'];
const NETS = ['net_1', 'net_2', 'net_3', 'net_4'];

export const CUES: readonly Cue[] = [
  // 1. Washed Ashore
  { block: 'mq01.bark.wake', at: ['mq01_ashore', 0], wait: 1.5 },
  { block: 'mq01.bark.crabs', lines: [1, 1], on: 'aggro:sandCrab', at: ['mq01_ashore', 1] },
  { block: 'mq01.bark.crabs', lines: [2, 2], on: 'hurt', at: ['mq01_ashore', 1] },
  { block: 'mq01.bark.crabs', lines: [3, 3], at: ['mq01_ashore', 'ready'], wait: 0.5 },
  { block: 'mq01.bark.ambush', if: (f) => f.flag('setpiece_meadow_ambush') },
  // 2. A Boat of Your Own
  { block: 'mq02.bark.nest', lines: [1, 1], at: ['mq02_boat', 0], if: (f) => f.near('sailcloth_nest') < 14 },
  { block: 'mq02.bark.nest', lines: [2, 2], at: ['mq02_boat', 0], if: (f) => f.near('sailcloth_nest') < 5 },
  { block: 'mq02.bark.nest', lines: [3, 3], on: 'trigger:nest:beaten' },
  { block: 'mq02.scene', on: 'trigger:boat:launched', scene: true },
  // 3. The Dark Lamp
  { block: 'mq03.bark.sail', at: ['mq03_lighthouse', 1], wait: 6 },
  { block: 'mq03.bark.raid', at: ['mq03_lighthouse', 2], wait: 0.5 },
  // 4. Low Tide at the Marigold
  { block: 'mq04.scene', lines: [1, 2], at: ['mq04_wreck', 2], scene: true },
  { block: 'mq04.scene', lines: [3, 3], on: 'boss:rustjaw', scene: true },
  { block: 'mq04.bark.rustjaw', lines: [1, 2], on: 'boss:rustjaw', wait: 3 },
  { block: 'mq04.bark.rustjaw', lines: [3, 4], on: 'dead:rustjaw' },
  { block: 'mq04.bark.cabin', lines: [1, 2], at: ['mq04_wreck', 4], wait: 2 },
  { block: 'mq04.bark.cabin', lines: [3, 3], on: 'use:chest_marigold' },
  { block: 'mq04.bark.flood', lines: [1, 2], at: ['mq04_wreck', 5], wait: 1 },
  { block: 'mq04.bark.flood', lines: [3, 3], on: 'done:mq04_wreck' },
  // 5. Light the Lamp
  { block: 'mq05.scene', on: 'use:lighthouse_lamp', scene: true },
  { block: 'mq05.bark.ghosts', on: 'trigger:ghosts:start' },
  // 6. The Ray in the Net
  { block: 'mq06.bark.first', at: ['mq06_skimmer', 1], if: (f) => Math.min(...NETS.map((n) => f.near(n))) < 12 },
  { block: 'mq06.bark.eels', on: 'trigger:eels:start' },
  { block: 'mq06.scene', lines: [1, 1], at: ['mq06_skimmer', 1], if: (f) => f.used(NETS) === 3 },
  { block: 'mq06.scene', lines: [2, 2], on: 'trigger:skimmer:freed', scene: true },
  // 7. The Floor of the Sea
  { block: 'mq07.bark.dive', lines: [1, 1], at: ['mq07_below', 0], if: (f) => f.mode === 'ride' },
  { block: 'mq07.bark.dive', lines: [2, 2], at: ['mq07_below', 0], if: (f) => f.mode === 'ride' && f.y < -60 },
  { block: 'mq07.scene', on: 'trigger:deep:arrived', scene: true },
  // 8. Three Lanterns
  { block: 'mq08.bark.lantern1', at: ['mq08_beacons', 0], if: (f) => f.used(LANTERNS) === 1 },
  { block: 'mq08.bark.lantern2', at: ['mq08_beacons', 0], if: (f) => f.used(LANTERNS) === 2 },
  { block: 'mq08.scene', at: ['mq08_beacons', 1], scene: true },
  // 9. The Grinning Gull
  { block: 'mq09.scene', at: ['mq09_gull', 0], if: (f) => f.mode === 'sail' && f.gull < 85, scene: true },
  { block: 'mq09.bark.fight', on: 'boss:captainScuttle', wait: 2 },
  { block: 'mq09.talk', on: 'dead:captainScuttle', wait: 1 },
  // 10. Into the Maelstrom
  { block: 'mq10.bark.ride', at: ['mq10_maelstrom', 0], on: 'place:maelstrom' },
  { block: 'mq10.scene', on: 'boss:admiralMaw', scene: true },
  { block: 'mq10.bark.fight', lines: [1, 2], on: 'phase:admiralMaw:1' },
  { block: 'mq10.bark.fight', lines: [3, 3], on: 'dead:admiralMaw' },
  { block: 'mq10.done', on: 'done:mq10_maelstrom', wait: 3 },
  // 11. The Mountain's Heart
  { block: 'mq11.bark.climb', at: ['mq11_ember', 0], on: 'place:ember', wait: 2 },
  { block: 'mq11.bark.fight', lines: [1, 1], on: 'boss:emberTyrant' },
  { block: 'mq11.bark.fight', lines: [2, 2], on: 'use:ember_heart' },
  { block: 'mq11.bark.escape', on: 'use:ember_heart', wait: 4 },
  // 12. The Drowned Court
  { block: 'mq12.bark.dark', on: 'trigger:trench:entered', wait: 2 },
  { block: 'mq12.scene', on: 'boss:pearlWarden', scene: true },
  { block: 'mq12.bark.fight', on: 'phase:pearlWarden:1' },
  { block: 'mq12.done', on: 'dead:pearlWarden', wait: 1 },
  // 13. The Light Left On
  { block: 'mq13.scene', on: 'trigger:crown:set', scene: true },
  { block: 'mq13.bark.alone', on: 'boss:oldHunger', wait: 2 },
  { block: 'mq13.bark.wall', on: 'phase:oldHunger:1' },
  { block: 'mq13.bark.minute', on: 'phase:oldHunger:2' },
  { block: 'mq13.done', on: 'dead:oldHunger', wait: 1 },
  // the side quests
  { block: 'sq_pincer.bark', lines: [1, 1], on: 'aggro:oldPincer', at: ['sq_pincer', 0] },
  { block: 'sq_pincer.bark', lines: [2, 2], on: 'dead:oldPincer', at: ['sq_pincer', 'ready'], wait: 1 },
  { block: 'sq_vistas.bark', lines: [1, 1], on: 'use:vista_lookout', if: vistas, wait: 1 },
  { block: 'sq_vistas.bark', lines: [2, 2], on: 'use:vista_lighthouse', if: vistas, wait: 1 },
  { block: 'sq_vistas.bark', lines: [3, 3], on: 'use:vista_portgate', if: vistas, wait: 1 },
  { block: 'sq_tide_race.bark', at: ['sq_tide_race', 1] },
  { block: 'sq_ghost.bark', on: 'use:amos_lantern', wait: 1 },
  { block: 'sq_greatmaw.bark', lines: [1, 1], on: 'aggro:mossKing' },
  { block: 'sq_greatmaw.bark', lines: [2, 2], on: 'dead:mossKing', at: ['sq_greatmaw', 'ready'], wait: 1 },
  { block: 'sq_skull.bark', on: 'use:door_skull', wait: 0.5 },
  { block: 'sq_dim.bark', lines: [1, 1], on: 'use:clue_dim_2', wait: 1 },
  { block: 'sq_dim.bark', lines: [2, 2], on: 'aggro:coralGolem', at: ['sq_dim', 2] },
  { block: 'sq_lastlight.bark', at: ['sq_lastlight', 1], wait: 1.5 },
  { block: 'sq_mother.bark', on: 'aggro:hollowMother', if: (f) => f.quest('sq_mother') === 0 },
  { block: 'sq_galerider.bark', on: 'aggro:galeRider' },
];

/** a cue's own name, kept in the save once it has been said */
export const cueId = (c: Cue): string => `said:${c.block}${c.lines ? `:${c.lines[0]}` : ''}`;

/** The cues that are due now, in the table's order. */
export function dueCues(f: CueFacts, happened: ReadonlySet<Happened>, cues: readonly Cue[] = CUES): Cue[] {
  return cues.filter((c) => {
    if (c.on && !happened.has(c.on)) return false;
    if (c.at && f.quest(c.at[0]) !== c.at[1]) return false;
    return !f.flag(cueId(c)) && (!c.if || c.if(f));
  });
}
