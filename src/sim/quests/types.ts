// Data shapes for the quest/NPC/world-content system. Content files fill these in;
// the engine (index.ts, dialog.ts, happenings.ts) runs them. No logic here.

import type { Line } from '../../story';
import type { CollectKind, InteractKind } from '../api';
import type { EnemyId } from '../../data/roster';
import type { ItemId } from '../../data/items';
import type { Layer, PlaceId } from '../../world/layout';

// ---- positions -----------------------------------------------------------------

/**
 * How an authored (x, z) spot is snapped and validated.
 *  - land:   upper world, dry ground above ~1.5 m (beaches, towns, peaks)
 *  - tidal:  upper world, ground between -3.2 and -1 (bared only at low tide)
 *  - shelf:  upper world under water, shelves between -3 and -60 (reached by swimming)
 *  - massif: the trench massif under water (lower heightfield, still in the sea)
 *  - deep:   the Dry Deep floor (lower heightfield, dry)
 */
export type SpotKind = 'land' | 'tidal' | 'shelf' | 'massif' | 'deep';

/** [x, z, kind] — y is always derived from the terrain. */
export type At = readonly [number, number, SpotKind];

/** Dialog: a few short pages, each at most ~140 characters. A Line is spoken by whoever it names, aloud. */
export type Page = string | Line;
export type Pages = readonly Page[];

export interface Grant { item: ItemId; count?: number }

// ---- conditions ----------------------------------------------------------------

/** All present fields must hold. */
export interface Cond {
  flag?: string;
  /** all of these flags */
  flags?: readonly string[];
  notFlag?: string;
  /** quest is done */
  done?: string;
  notDone?: string;
  /** quest is active (or ready) */
  active?: string;
  /** quest is active and on this step index or later */
  step?: readonly [string, number];
  /** the opposite of step: false while the quest is active and this far on */
  notStep?: readonly [string, number];
  night?: boolean;
  day?: boolean;
  /** the sea is out: the reefs lie bare */
  lowTide?: boolean;
  /** enemy type killed at least once */
  killed?: EnemyId;
  /** player owns all of these */
  items?: readonly ItemId[];
  minLevel?: number;
}

// ---- quests --------------------------------------------------------------------

export type MarkerRef =
  | { npc: string }
  | { place: PlaceId }
  | { ia: string }
  | { at: At; label?: string };

interface ObjBase { text: string; need?: number }

export interface KillObj extends ObjBase {
  kind: 'kill'; enemies: readonly EnemyId[]; place?: PlaceId; rare?: boolean; night?: boolean;
  /** a rare hunt never runs dry: after this many of the plain kind the rare one shows itself, with these words */
  shows?: { after: number; text: string };
  /** a kill made before the quest began counts (named elites and bosses: there is only one) */
  past?: boolean;
  /** where the mark stands when it is not the foe's own place (an echo haunts elsewhere); a kill counts anywhere */
  haunt?: PlaceId;
}
export interface CollectObj extends ObjBase { kind: 'collect'; item: ItemId; /** interactables the marker can point at */ hint?: readonly string[]; /** this flag says the thing was found and spent already */ or?: string }
export interface TalkObj extends ObjBase { kind: 'talk'; npc: string; lines: Pages }
/** past: one used before the quest was offered still counts (a view already taken in cannot be taken in again). A thing that can be used only once counts without it. */
export interface UseObj extends ObjBase { kind: 'use'; ids: readonly string[]; night?: boolean; past?: boolean }
export interface ReachObj extends ObjBase { kind: 'reach'; place?: PlaceId; point?: { at: At; r: number }; /** where the marker goes, when not to the middle of it */ mark?: MarkerRef }
export interface TriggerObj extends ObjBase {
  kind: 'trigger';
  id: string;
  /** where the marker points while waiting for the trigger */
  at?: MarkerRef;
  /** fallbacks the engine checks itself, so the quest never stalls on a missing set piece */
  alt?: {
    place?: PlaceId;
    layer?: Layer;
    lowTide?: boolean;
    mode?: 'sail' | 'ride' | 'swim';
    near?: { x: number; z: number; r: number; minY?: number; maxY?: number };
    away?: { x: number; z: number; r: number };
  };
}
export interface FlagObj extends ObjBase { kind: 'flag'; flag: string }

export type ObjDef = KillObj | CollectObj | TalkObj | UseObj | ReachObj | TriggerObj | FlagObj;

export interface StepDef {
  text: string;
  objectives: readonly ObjDef[];
  marker?: MarkerRef;
  /** fail conditions: the step's progress resets */
  limit?: { seconds?: number; tideHigh?: boolean; failText: string };
  /** applied when the step completes */
  done?: { give?: readonly Grant[]; take?: readonly Grant[]; flags?: readonly string[]; emit?: string; toast?: string };
}

export interface QuestDef {
  id: string;
  name: string;
  kind: 'main' | 'side';
  level: number;
  /** npc that offers it; null = starts by itself once the requirements are met */
  giver: string | null;
  /** npc to hand in to; undefined = the giver; null = completes when the last step is done */
  turnIn?: string | null;
  summary: string;
  /** where the marker points when nothing better is known */
  area: PlaceId;
  requires?: { quests?: readonly string[]; flags?: readonly string[]; level?: number };
  steps: readonly StepDef[];
  /** items taken at turn-in */
  take?: readonly Grant[];
  rewards: { xp?: number; dollars?: number; items?: readonly Grant[]; flags?: readonly string[] };
  onStart?: { flags?: readonly string[]; give?: readonly Grant[] };
  text: {
    offer?: Pages;
    /** said after accepting */
    accept?: Pages;
    remind?: Pages;
    /** the reminder in the turn-in's own voice, when the giver is someone else (Fitch for Nana's errand) */
    remindTurnIn?: Pages;
    turnin?: Pages;
  };
  /** toast on completion (auto-complete quests have no turn-in lines) */
  doneToast?: string;
}

// ---- npcs ----------------------------------------------------------------------

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  look: string;
  at: At;
  yaw: number;
  /** stands on a floor someone built, over the ground under it: the first floor under this height */
  raised?: number;
  shop?: string;
  /** greeting when the shop opens */
  shopLine?: string;
  /** idle chatter beats (day) */
  idle: readonly Pages[];
  /** idle chatter beats (night); falls back to idle */
  night?: readonly Pages[];
  /** news: said once each, before the chatter, when that quest is done (the latest one only) */
  after?: readonly { quest: string; lines: Pages }[];
  visibleWhen?: Cond;
  /** not on a build pad (a hermit on his own rock) */
  wild?: boolean;
  /** Pip: pays out bounties */
  bounties?: boolean;
}

// ---- interactables ---------------------------------------------------------------

export interface InteractDef {
  id: string;
  kind: InteractKind;
  at: At;
  radius?: number;
  prompt?: string;
  /** defaults per kind (chests, pickups, collectibles are one-shot) */
  oneShot?: boolean;
  visibleWhen?: Cond;
  enabledWhen?: Cond;
  /** toast when used while not enabled */
  deny?: string;
  give?: readonly Grant[];
  take?: readonly Grant[];
  dollars?: number;
  xp?: number;
  flags?: readonly string[];
  /** emit a `trigger` with this id */
  emit?: string;
  toast?: string;
  /** campfire: the safe place it belongs to */
  safe?: PlaceId;
  data?: Record<string, unknown>;
  /** set by collectible tables */
  collect?: CollectKind;
  /** camp/town furniture: must sit on or beside a build pad */
  onPad?: boolean;
  /** stands on a floor someone built (a deck, the palm of the Hand), not on the ground under it; a height, for a
   *  floor with a roof over it: the first floor under that height */
  raised?: true | number;
  /** shown and handled by the running happening (dig spots, the whale cache) */
  happening?: boolean;
}

// ---- bounties ------------------------------------------------------------------

export interface BountyDef { enemyId: EnemyId; title: string; reward: number }

// ---- happenings ------------------------------------------------------------------

export type HappeningType = 'storm' | 'ghosts' | 'raid' | 'dig' | 'race' | 'whale' | 'swarm';

export interface HappeningSite {
  id: string;
  name: string;
  /** where it happens; storms and whales are placed around the player instead */
  at?: At;
  /** enemy level band at this site (also decides who it suits) */
  band: [number, number];
  /** enemies to spawn (raid/ghosts/swarm) */
  enemies?: readonly EnemyId[];
  /** dig spots */
  spots?: readonly At[];
  /** race course: ring centres (x, z) on open water, in order */
  rings?: readonly (readonly [number, number])[];
}

export interface HappeningDef {
  id: string;
  type: HappeningType;
  name: string;
  /** HUD line; {site} is replaced with the site name */
  text: string;
  layer: Layer | 'any';
  /** seconds before it fails */
  duration: number;
  night?: boolean;
  needsLowTide?: boolean;
  /** player must own this (boat for races) */
  needsItem?: ItemId;
  minLevel?: number;
  sites: readonly HappeningSite[];
  /** waves of enemies (raid/ghosts/swarm) */
  waves?: number;
  perWave?: number;
  successText: string;
  failText: string;
}
