// The simulation contract. Every system codes against these interfaces.
// The sim is headless: nothing under src/sim, src/world or src/data may touch the DOM or WebGL.
// three.js math classes (Vector3) are fine: they run in node.

import type { Vector3 } from 'three';
import type { BossEntry, EnemyId, RosterEntry } from '../data/roster';
import type { ItemId, MeleeId, RangedId, WeaponId } from '../data/items';
import type { Layer, PlaceDef, PlaceId } from '../world/layout';
import type { Env } from '../world/env';
import type { Sea } from '../world/sea';
import type { Terrain } from '../world/terrain';

// =============================================================================
// Events
// =============================================================================

export type DamageKind = 'slash' | 'blunt' | 'pierce' | 'shot' | 'bolt' | 'shock' | 'fire' | 'water' | 'poison' | 'fall' | 'drown' | 'crush';

/** Named one-shot sounds. The audio engine implements every one. */
export type SfxName =
  // player
  | 'step_sand' | 'step_grass' | 'step_wood' | 'step_stone' | 'step_water' | 'jump' | 'land' | 'roll'
  | 'swing_light' | 'swing_heavy' | 'swing_anchor' | 'thrust' | 'wave_cast' | 'lightning'
  | 'hit_flesh' | 'hit_shell' | 'hit_wood' | 'hit_ghost' | 'hit_crit' | 'kill' | 'block'
  | 'kill_body' | 'kill_shell' | 'kill_feather' | 'kill_pop' | 'kill_ghost' | 'kill_stone' | 'kill_bone' | 'kill_leaf' | 'kill_glass'
  | 'break' | 'counter' | 'swap_strike' | 'finisher'
  | 'hurt' | 'death' | 'heal' | 'levelup' | 'equip' | 'holster' | 'perfect_dodge' | 'ward_break'
  | 'harpoon_fire' | 'harpoon_hit' | 'harpoon_reel' | 'gun_fire' | 'bolt_fire' | 'blunderbuss_fire' | 'gun_dry' | 'bullet_hit'
  // water and travel
  | 'splash_small' | 'splash_big' | 'dive' | 'surface' | 'bubbles' | 'gasp' | 'swim_stroke'
  | 'sail_catch' | 'boat_creak' | 'boat_beach' | 'whistle' | 'manta_call' | 'zipline' | 'bell' | 'geyser'
  // world
  | 'chest_open' | 'pickup' | 'coin' | 'collect' | 'discover' | 'quest_start' | 'quest_step' | 'quest_done'
  | 'thunder' | 'tide_bell' | 'tide_rush' | 'door' | 'lever' | 'explosion' | 'cannon'
  // enemies
  | 'enemy_alert' | 'enemy_swing' | 'enemy_slam' | 'enemy_spit' | 'enemy_zap' | 'enemy_bite' | 'enemy_screech' | 'boss_roar' | 'boss_phase' | 'boss_down'
  // ui
  | 'ui_tap' | 'ui_open' | 'ui_close' | 'ui_deny' | 'ui_confirm' | 'dialog_blip';

export type TelegraphShape =
  | { kind: 'circle'; r: number }
  | { kind: 'cone'; r: number; angle: number }            // angle = full width in radians
  | { kind: 'line'; len: number; width: number }
  | { kind: 'ring'; r0: number; r1: number };              // expanding shockwave: jump it

export interface SimEvents {
  // ---- combat
  /** any damage dealt to an enemy */
  'hit': { targetId: number; amount: number; crit: boolean; kind: DamageKind; pos: Vector3; dir: Vector3; killed: boolean; weak: boolean; blocked: boolean };
  'enemy:spawn': { id: number };
  'enemy:aggro': { id: number };
  'enemy:telegraph': { id: number; attackId: string; shape: TelegraphShape; pos: Vector3; yaw: number; duration: number; follow: boolean };
  'enemy:attack': { id: number; attackId: string };
  'enemy:death': { id: number; defId: EnemyId; pos: Vector3; level: number; rare: boolean; elite: boolean; boss: boolean };
  'enemy:remove': { id: number };
  'boss:start': { id: number; defId: EnemyId };
  /** a boss's entrance: it holds still (and takes no damage) for `secs` while it shows itself */
  'boss:intro': { id: number; defId: EnemyId; name: string; title: string; secs: number };
  'boss:phase': { id: number; defId: EnemyId; phase: number };
  'boss:end': { defId: EnemyId; won: boolean };
  'projectile:spawn': { id: number };
  'projectile:hit': { id: number; pos: Vector3; kind: ProjectileKind; hitEnemy: boolean; hitWorld: boolean };
  /** area effect resolved at a point (explosion, slam, shockwave start) */
  'aoe': { pos: Vector3; r: number; kind: DamageKind; source: 'player' | 'enemy' };
  // ---- player
  /** an enemy blow met the hero's i-frames (`near`: it missed by a hair during a roll) */
  'player:evade': { fromId: number; pos: Vector3; near: boolean };
  /** a roll timed into a blow: the world slows and the next swing is a sure crit (a riposte) */
  'player:perfect': { fromId: number; pos: Vector3 };
  /** a foe did its trick, for the views to sell: an elite's ward broke or its frenzy began, a crab flipped, a jelly split */
  'enemy:trick': { id: number; what: 'ward_break' | 'frenzy' | 'flip' | 'split' | 'bat_back' | 'swat' | 'wall' | 'merge' | 'breach' | 'read' | 'break' | 'finish' | 'open'; pos: Vector3 };
  'player:damaged': { amount: number; kind: DamageKind; fromId: number | null; dir: Vector3 | null; hp: number };
  'player:death': { kind: DamageKind };
  'player:respawn': { pos: Vector3 };
  'player:heal': { amount: number };
  'player:levelup': { level: number };
  'player:xp': { amount: number; total: number };
  // ---- items
  'item:gain': { id: ItemId; count: number; silent?: boolean };
  'item:lose': { id: ItemId; count: number };
  'item:equip': { slot: 'melee' | 'ranged' | 'charm1' | 'charm2'; id: ItemId | null };
  'dollars': { amount: number; total: number };
  'loot:drop': { pos: Vector3; dollars: number; items: { id: ItemId; count: number }[] };
  // ---- world
  'place:enter': { id: PlaceId };
  'place:discover': { id: PlaceId };
  'layer:change': { from: Layer; to: Layer };
  /** set-piece and world milestones, e.g. 'tide:low', 'boat:launched', 'maelstrom:descended', 'deep:arrived' */
  'trigger': { id: string };
  'interact': { id: string };
  // ---- quests
  'quest:start': { id: string };
  'quest:update': { id: string };
  'quest:complete': { id: string; /** what it paid */ xp?: number; dollars?: number; items?: readonly { item: ItemId; count?: number }[] };
  'bounty:claim': { enemyId: EnemyId; title: string };
  'happening:start': { id: string };
  /** `joined`: the hero was there for it (a raid two islands off is nobody's loss) */
  'happening:end': { id: string; success: boolean; joined?: boolean; /** what a win paid */ dollars?: number; items?: readonly { item: ItemId; count?: number }[] };
  'collect': { kind: CollectKind; id: string; found: number; total: number };
  'dialog:open': { npcId: string };
  'dialog:close': {};
  // ---- presentation requests
  'sfx': { name: SfxName; pos?: Vector3; vol?: number; pitch?: number };
  'toast': { text: string; kind?: 'info' | 'good' | 'warn' | 'loot' | 'title' };
  'save': {};
}

export type EventName = keyof SimEvents;
export interface Bus {
  on<K extends EventName>(name: K, fn: (e: SimEvents[K]) => void): () => void;
  emit<K extends EventName>(name: K, e: SimEvents[K]): void;
}

// =============================================================================
// World (src/world/world.ts)
// =============================================================================

export interface RayHit {
  dist: number; x: number; y: number; z: number; nx: number; ny: number; nz: number;
  /** a sphere cast hit a solid primitive (a trunk, a post, a box), not a mesh (the ground, a site's walls) */
  prim?: boolean;
  /** a sphere cast hit the land itself, not something standing on it */
  land?: boolean;
}

export interface World {
  readonly env: Env;
  readonly sea: Sea;
  readonly terrain: Terrain;
  /** Highest walkable surface at or below y + 1.5 (terrain and solid structures). */
  groundAt(x: number, z: number, y: number): number;
  /** Ray against static solid geometry (terrain + structures). dir must be normalised. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number): RayHit | null;
  lineOfSight(a: Vector3, b: Vector3): boolean;
  inWater(x: number, y: number, z: number): boolean;
  /** Named place containing the point, picking the smallest match on the right layer. */
  placeAt(x: number, y: number, z: number): PlaceDef | null;
  layerAt(x: number, y: number, z: number): Layer;
}

// =============================================================================
// Player (src/game/player.ts)
// =============================================================================

export type PlayerMode = 'ground' | 'air' | 'swim' | 'sail' | 'ride' | 'grapple' | 'zip' | 'scripted' | 'dead';

export interface PlayerApi {
  /** feet position */
  readonly pos: Vector3;
  readonly vel: Vector3;
  yaw: number;
  readonly radius: number;
  readonly height: number;
  readonly mode: PlayerMode;
  readonly alive: boolean;
  /** true while dodging, in cutscenes, or just after respawn */
  readonly invulnerable: boolean;
  /** head under water */
  readonly submerged: boolean;
  /** aiming a ranged weapon (first person) */
  readonly aiming: boolean;
  /** chest-height point enemies aim at */
  aimPoint(out: Vector3): Vector3;
  /** Enemy damage enters here. Returns the amount actually dealt after mitigation (0 if dodged). */
  takeDamage(amount: number, kind: DamageKind, src?: { id?: number; pos?: Vector3; knockback?: number }): number;
  /** Shove the player (knockback, lure pulls). World-space velocity change. */
  push(vx: number, vy: number, vz: number): void;
  /** Root in place for a duration (webs, coils). */
  root(seconds: number): void;
  teleport(x: number, y: number, z: number, yaw?: number): void;
}

// =============================================================================
// Progression (src/sim/progress)
// =============================================================================

export interface PlayerSheet {
  level: number;        // 1..20
  xp: number;           // xp into the current level
  xpNext: number;       // xp needed for the next level (Infinity at 20)
  hp: number;
  maxHp: number;
  /** base attack power before weapon multipliers */
  attack: number;
  /** flat damage reduction fraction 0..0.8 */
  armor: number;
  critChance: number;   // 0..1
  critMult: number;     // e.g. 1.6
  moveMult: number;     // run-speed multiplier from charms/buffs
  swimMult: number;
  /** seconds of breath without the breather */
  breathMax: number;
  dollars: number;
}

export interface Buff { id: string; name: string; icon: string; remaining: number; duration: number }

export interface ProgressApi {
  readonly sheet: PlayerSheet;
  readonly buffs: readonly Buff[];
  step(dt: number): void;
  // inventory
  count(id: ItemId): number;
  has(id: ItemId): boolean;
  give(id: ItemId, count?: number, silent?: boolean): void;
  /** what a gift of `id` pays instead, when the hero has it already (0: it is simply given) */
  giftPay?(id: ItemId): number;
  take(id: ItemId, count?: number): boolean;
  addDollars(n: number): void;
  spend(n: number): boolean;
  addXp(n: number): void;
  /** all owned items with counts, for the bag UI */
  inventory(): { id: ItemId; count: number }[];
  // equipment
  readonly melee: MeleeId;
  readonly ranged: RangedId | null;
  readonly charms: readonly [ItemId | null, ItemId | null];
  equip(slot: 'melee' | 'ranged' | 'charm1' | 'charm2', id: ItemId | null): boolean;
  ownedWeapons(kind: 'melee' | 'ranged'): WeaponId[];
  /** current look tier of the driftwood sword, 0..4 */
  readonly swordTier: number;
  /** damage multiplier for a weapon at the player's current level (applied to sheet.attack) */
  weaponPower(id: WeaponId): number;
  // health
  /** apply incoming raw damage through armor/charms; returns dealt. Does not emit death. */
  mitigate(raw: number, kind: DamageKind): number;
  heal(n: number): void;
  /** use a consumable from the bag. false if none or not usable now */
  consume(id: ItemId): boolean;
  /** restore to full (respawn, rest) */
  restore(): void;
  // shops
  shop(shopId: string): ShopEntry[];
  buy(shopId: string, index: number): boolean;
  sellPrice(id: ItemId): number;
  sell(id: ItemId, count?: number): boolean;
  /** how many the shops may take: what the quests in hand still ask for is kept back */
  spare?(id: ItemId): number;
  /** the quests say how many of a thing they still need */
  holdFor?(owed: (id: ItemId) => number): void;
  // persistence
  serialize(): unknown;
  deserialize(data: unknown): void;
}

export interface ShopEntry { id: ItemId; price: number; stock: number; owned: boolean; canAfford: boolean; requires?: string; /** of no use to this hero: the shop does not show it */ useless?: boolean }

// =============================================================================
// Combat (src/sim/combat)
// =============================================================================

export type AiState = 'idle' | 'wander' | 'alert' | 'chase' | 'circle' | 'windup' | 'attack' | 'recover' | 'stagger' | 'flee' | 'return' | 'hidden' | 'special' | 'dead';

/** Animation tag the view switches on (per archetype). */
export type AttackAnim = 'quick' | 'heavy' | 'lunge' | 'ranged' | 'slam' | 'spin' | 'cast' | 'charge' | 'burst' | 'special1' | 'special2' | 'special3';

export interface AttackDef {
  id: string;
  anim: AttackAnim;
  /** seconds: telegraph, active hit window, recovery */
  windup: number;
  active: number;
  recover: number;
  /** distance at which the AI starts this attack */
  range: number;
  shape: TelegraphShape | null;
  kind: DamageKind;
}

export interface EnemyPart { id: string; pos: Vector3; radius: number; hp: number; maxHp: number; alive: boolean; weak: boolean }

/** what an elite carries on top of its kind (combat/affix.ts) */
export type Affix = 'swift' | 'molten' | 'warded' | 'frenzied';

export interface EnemyState {
  /** the group it was spawned with (`gull...`: aboard the Grinning Gull, and moving with her) */
  readonly tag?: string | null;
  readonly id: number;
  readonly defId: EnemyId;
  readonly roster: RosterEntry | BossEntry;
  readonly name: string;
  readonly level: number;
  readonly rare: boolean;
  readonly elite: boolean;
  readonly boss: boolean;
  /** an elite's affix (named elites and bosses have none) */
  readonly affix: Affix | null;
  /** visual and collision scale (rares and elites are bigger) */
  readonly scale: number;
  readonly radius: number;
  readonly height: number;
  /** feet (land) or body centre (swimmers, flyers) */
  readonly pos: Vector3;
  readonly vel: Vector3;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** seconds since death; the sim removes the enemy a few seconds after */
  deadT: number;
  ai: AiState;
  /** seconds in the current ai state */
  aiT: number;
  /** current attack while ai is windup / attack / recover */
  atk: AttackDef | null;
  /** where the current attack is aimed (world yaw); turns with the target while a tracking attack winds up */
  aimYaw: number;
  /** seconds into the current attack (0 at windup start) */
  atkT: number;
  aggro: boolean;
  /** seconds since last damaged (large if never) */
  hitT: number;
  readonly hitDir: Vector3;
  /** bosses */
  phase: number;
  parts: EnemyPart[];
  /** the special state by name ('dazed', 'tuck', 'flop', 'grounded' ...; '' when none) and seconds in it */
  readonly sp: string;
  readonly spT: number;
  /** free-form numbers the views read (bosses, documented per boss; any foe's `flip`, `ward`, `frenzy`) */
  readonly vars: Readonly<Record<string, number>>;
}

export type ProjectileKind = 'bolt' | 'waterbolt' | 'shell' | 'wave' | 'spit' | 'glob' | 'spine' | 'bomb' | 'bullet' | 'spear' | 'spark' | 'ember' | 'ink' | 'cannonball' | 'dust';

export interface ProjectileState {
  readonly id: number;
  readonly kind: ProjectileKind;
  readonly fromPlayer: boolean;
  readonly pos: Vector3;
  readonly vel: Vector3;
  readonly radius: number;
  alive: boolean;
  age: number;
}

export interface HitResult { enemy: EnemyState; amount: number; crit: boolean; killed: boolean; pos: Vector3 }

export interface MeleeSpec {
  origin: Vector3;       // player chest
  yaw: number;           // facing
  range: number;         // reach in metres
  arc: number;           // full arc in radians (Math.PI*2 = spin)
  /** vertical reach above/below origin */
  vertical?: number;
  weapon: WeaponId;
  /** move multiplier on top of weapon power */
  power: number;
  kind: DamageKind;
  /** impulse applied to enemies hit (m/s) */
  knock?: number;
  /** ids already hit by this swing (so a multi-frame window hits each enemy once) */
  already?: Set<number>;
  /**
   * foes this swing answers: a heavy started after their tell had begun, by a player who was not already
   * swinging (game/actions.ts readsTell). Caught still winding up or striking, they take the long stagger
   * (READ_STAGGER) at their ordinary poise. A swing that only happens to land on a wind-up gets nothing.
   */
  read?: ReadonlySet<number>;
  /** what it adds to the foe's break meter (sim/combat/breaks.ts; default: its power) */
  brk?: number;
  /** a blow landing at least `from` m off is worth this much more (the trident's reach) */
  tip?: { from: number; mult: number };
  /** the finisher on a broken foe: it ends the break */
  finisher?: boolean;
}

export interface ShotSpec {
  origin: Vector3;
  dir: Vector3;          // normalised
  range: number;
  weapon: WeaponId;
  power: number;
  kind: DamageKind;
  /** enemies the ray passes through before stopping (0 = stop at first) */
  pierce?: number;
  knock?: number;
  /** the break meter and the finisher, as in MeleeSpec */
  brk?: number;
  finisher?: boolean;
}

export interface PlayerProjectileSpec {
  kind: ProjectileKind;
  origin: Vector3;
  dir: Vector3;
  speed: number;
  radius: number;
  range: number;
  weapon: WeaponId;
  power: number;
  damageKind: DamageKind;
  pierce?: boolean;
  /** stays on the ground / water surface and travels along it (the breaking wave) */
  hugGround?: boolean;
  gravity?: number;
  /** explode on impact with this radius */
  blast?: number;
  /** what it adds to the break meter (default: its power) */
  brk?: number;
}

export interface RayEnemyHit { enemy: EnemyState; dist: number; point: Vector3 }

export interface SpawnOpts { level?: number; rare?: boolean; elite?: boolean; leash?: number; tag?: string; aggro?: boolean }

export interface CombatApi {
  /** the combat clock (s): an enemy's atkT counts on it */
  readonly time: number;
  readonly enemies: readonly EnemyState[];
  readonly projectiles: readonly ProjectileState[];
  /** true while any enemy is fighting the player */
  readonly inCombat: boolean;
  /** the boss currently engaged, if any (for the boss bar) */
  readonly activeBoss: EnemyState | null;
  step(dt: number): void;
  get(id: number): EnemyState | undefined;
  // ---- player attacks
  melee(spec: MeleeSpec): HitResult[];
  shoot(spec: ShotSpec): { hits: HitResult[]; end: Vector3; hitWorld: boolean };
  fire(spec: PlayerProjectileSpec): ProjectileState;
  /** direct damage (lightning chains, burns). power multiplies sheet.attack * weaponPower(weapon). */
  strike(enemyId: number, weapon: WeaponId, power: number, kind: DamageKind, dir?: Vector3): HitResult | null;
  /** lightning: chain from a first enemy through others within jump range; in water it reaches everything nearby */
  chain(fromEnemyId: number, weapon: WeaponId, power: number, maxJumps: number, jumpRange: number): HitResult[];
  // ---- queries
  near(x: number, y: number, z: number, radius: number): EnemyState[];
  /** soft lock-on: best live enemy inside a cone from origin along dir */
  bestTarget(origin: Vector3, dir: Vector3, range: number, coneCos: number): EnemyState | null;
  rayEnemies(origin: Vector3, dir: Vector3, range: number, fat?: number): RayEnemyHit | null;
  // ---- harpoon
  /** start reeling a light enemy toward the player; returns false if it is too heavy */
  reel(enemyId: number): boolean;
  // ---- spawning
  spawn(defId: EnemyId, x: number, y: number, z: number, opts?: SpawnOpts): EnemyState;
  /** the beaten foes of a kind come back to a place now, though the hero stands in it (a quest's hunt run dry); how many */
  restock?(place: string, defIds: readonly EnemyId[]): number;
  /** remove every enemy carrying a tag (dungeon resets) */
  clearTag(tag: string): void;
  /** Keep the wild camps off a story fight's ground (null: they may come back). */
  keepClear?(at: { x: number; z: number; r: number } | null): void;
  /** pause natural spawning and AI within a radius (cutscenes) */
  setPeace(seconds: number): void;
  // ---- persistence (first-kill list etc. lives in quests; combat keeps nothing)
}

// =============================================================================
// Quests, NPCs, interactables (src/sim/quests)
// =============================================================================

export type CollectKind = 'bottle' | 'shell' | 'vista' | 'cache';

export interface ObjectiveView { text: string; have: number; need: number; done: boolean }

export interface QuestMarker { x: number; y: number; z: number; label?: string; area?: number; at?: { x: number; z: number }; foe?: number }

export interface QuestView {
  id: string;
  name: string;
  kind: 'main' | 'side' | 'bounty' | 'happening';
  /** one-paragraph summary for the journal */
  summary: string;
  /** current step text */
  step: string;
  objectives: ObjectiveView[];
  /** the objective the marker and the tracker are about (index into objectives) */
  now?: number;
  /** what the step hangs on in the world's clock: the dark, or a race with the tide (the tracker says how long) */
  clock?: 'night' | 'race';
  /**
   * Where the HUD marker should point, if anywhere. `area`: the work is anywhere within this many metres of
   * `at` (a hunt), and the maps ring it. `foe`: the marker is on this foe, one of those wanted, in reach now.
   */
  marker: QuestMarker | null;
  /** recommended level */
  level: number;
  state: 'available' | 'active' | 'ready' | 'done';
}

export type NpcMarker = 'quest' | 'turnin' | 'main' | 'main_turnin' | 'shop' | 'talk' | null;

export interface NpcState {
  id: string;
  name: string;
  /** role line under the name, e.g. "Camp Keeper" */
  title: string;
  /** look key the renderer switches on */
  look: string;
  pos: Vector3;
  yaw: number;
  marker: NpcMarker;
  /** hidden until some quest state */
  visible: boolean;
}

export interface DialogOption { text: string; kind?: 'accept' | 'shop' | 'bye' | 'ask' | 'turnin' }
export interface DialogView {
  npcId: string;
  speaker: string;
  text: string;
  /** who says it (a key of story WHO) and the id of the recording, when the page is from the script */
  who?: string;
  voice?: string;
  options: DialogOption[];
  /** shop to open if the player picks a 'shop' option */
  shopId?: string;
  /** which page of this beat is showing (n pages in all) */
  page?: { i: number; n: number };
  /** a quest on offer: what it is and pays, so the card shows it from the first page */
  offer?: QuestOffer;
  /** an offer's own choices (accept, wares, not now), answerable from any page through skipDialog then choose */
  final?: DialogOption[];
}
export interface QuestOffer {
  id: string;
  name: string;
  kind: 'main' | 'side';
  level: number;
  summary: string;
  xp: number;
  dollars: number;
  items: readonly { item: ItemId; count: number }[];
}

export type InteractKind =
  | 'chest' | 'cache' | 'bottle' | 'shell' | 'vista' | 'tideBell' | 'sign' | 'bountyBoard' | 'campfire'
  | 'lever' | 'door' | 'pickup' | 'questItem' | 'riser' | 'rootLift' | 'zipline' | 'boatDock' | 'throne' | 'forge' | 'lamp' | 'net';

export interface Interactable {
  id: string;
  kind: InteractKind;
  pos: Vector3;
  radius: number;
  /** prompt verb shown on the HUD, e.g. "Open", "Ring", "Read" */
  prompt: string;
  /** can be used right now */
  enabled: boolean;
  /** not yet, but trying it says why ("The bell has no clapper...") */
  tells?: boolean;
  /** one-shot objects stay in the world as 'used' (open chest) */
  used: boolean;
  visible: boolean;
  /** free-form data for the view (e.g. zipline end point, sign text) */
  data?: Record<string, unknown>;
}

export interface BountyView { enemyId: EnemyId; enemyName: string; title: string; done: boolean; claimed: boolean; reward: number }

export interface HappeningView { id: string; name: string; text: string; x: number; z: number; r: number; remaining: number; progress: number; /** how it stands, in a few words ("3 of 8 rings") */ tally?: string }

export interface QuestApi {
  step(dt: number): void;
  // quests
  quests(): QuestView[];
  /** the quest the HUD tracker shows (main quest by default) */
  tracked(): QuestView | null;
  track(id: string): void;
  // flags: story state other systems may read, e.g. 'intro_done', 'boat_ready', 'lighthouse_lit'
  flag(id: string): boolean;
  setFlag(id: string, value?: boolean): void;
  // npcs and dialog
  readonly npcs: readonly NpcState[];
  talk(npcId: string): DialogView | null;
  choose(option: number): DialogView | null;
  /** jump to the last page of what is being said (the offer's choices), so a choice is one tap from any page */
  skipDialog(): DialogView | null;
  readonly dialog: DialogView | null;
  // interactables
  readonly interactables: readonly Interactable[];
  use(id: string): void;
  // bounties, happenings, collectibles
  bounties(): BountyView[];
  claimBounty(enemyId: EnemyId): boolean;
  readonly happening: HappeningView | null;
  /** chests, caches, bottles and shells the views taken in so far have shown, not picked up yet */
  spied(): { id: string; kind: string; pos: Vector3; from: string }[];
  collected(kind: CollectKind): { found: number; total: number };
  discovered(place: PlaceId): boolean;
  /** where the player respawns: last safe place visited */
  respawnPoint(): { x: number; y: number; z: number; yaw: number };
  serialize(): unknown;
  deserialize(data: unknown): void;
}

// =============================================================================
// Audio (src/audio)
// =============================================================================

export type MusicState = 'title' | 'explore_day' | 'explore_night' | 'sail' | 'underwater' | 'deep' | 'town' | 'combat' | 'boss' | 'finale' | 'victory' | 'silence';

export interface AmbienceParams {
  /** 0..1 each; the engine crossfades */
  surf: number;        // waves on a shore
  openSea: number;     // wind and rolling water
  wind: number;
  birds: number;
  jungle: number;
  night: number;       // crickets, low hum
  underwater: number;  // muffled, bubbles (also lowpasses the whole mix)
  deep: number;        // Dry Deep: drips, distant whale song, glow hum
  storm: number;       // rain and rumble
  fire: number;        // lava / forge
  maelstrom: number;   // roaring water
}

export interface AudioApi {
  /** must be called from a user gesture (iOS) */
  unlock(): Promise<void>;
  readonly unlocked: boolean;
  setListener(x: number, y: number, z: number, yaw: number): void;
  sfx(name: SfxName, opts?: { x?: number; y?: number; z?: number; vol?: number; pitch?: number }): void;
  music(state: MusicState): void;
  ambience(p: Partial<AmbienceParams>): void;
  /** looping sound tied to an id: 'sail', 'reel', 'charge', 'zipline', 'ride' — rate/vol 0..1 */
  loop(id: string, on: boolean, intensity?: number): void;
  setVolume(master: number, music: number, sfx: number): void;
  step(dt: number): void;
}

// =============================================================================
// The assembled game context handed to every system
// =============================================================================

export interface SimContext {
  bus: Bus;
  world: World;
  player: PlayerApi;
  progress: ProgressApi;
  combat: CombatApi;
  quests: QuestApi;
  /** deterministic rng for gameplay rolls */
  rand(): number;
}
