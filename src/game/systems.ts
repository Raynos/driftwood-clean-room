// Gameplay glue: places and layers, world milestones, breath and the Trench's pressure,
// out-of-combat regen, death and respawn, the interaction prompt, the boat, the quick
// potion, and save / load. Headless (only an optional localStorage). Fixed 60 Hz.
//
// Order per fixed step (see game.ts):
//   env.step -> physics.update -> systems.preStep (boat) -> player.step -> progress.step
//   -> combat.step -> quests.step -> systems.step
// The boat must move BEFORE the player: PlayerController.tickMounted copies the mount's
// seat, so stepping the boat afterwards would leave the rider one step behind the hull.
//
// Yaw convention: forward = (sin yaw, 0, cos yaw).

import { Vector3 } from 'three';
import type { Bus, CombatApi, Interactable, InteractKind, ProgressApi, QuestApi } from '../sim/api';
import type { ItemId } from '../data/items';
import { SAFE_SPOTS } from '../sim/quests/content/world';
import { CEIL, HALF, ISLE_LIST, moveOf, onIsle, TRENCH, type Layer, type PlaceDef, type PlaceId } from '../world/layout';
import { inTrenchMassif } from '../world/terrain';
import type { GameWorld } from '../world/world';
import { Boat, type BoatInput } from './boat';
import { findSafeFloor } from './safe-floor';
import type { Physics } from './physics';
import type { PlayerController } from './player';
import { G_CHAR, G_STRUCT, G_TERRAIN } from './physics';
import { worldStamp, type StampCollider } from './world-stamp';

/**
 * The hero's and the crabs' controller colliders have no body (they are moved by hand): not the world.
 * Asked as "a character and no world group": a collider left on default groups (a member of every
 * group) still counts as world, so a new solid can never slip out of the stamp.
 */
export const notWorld = (c: StampCollider): boolean => {
  const m = c.collisionGroups() >>> 16;
  return (m & G_CHAR) !== 0 && (m & (G_TERRAIN | G_STRUCT)) === 0;
};

// The save (docs/SAVES.md). It carries the world stamp: a position saved in another world (a remaster grew a rock
// where the hero stood: Jake's iPhone, 2026-12-08) is never trusted; the hero wakes on the nearest safe floor to it.
export const SAVE_KEY = 'driftwood-save-v3';
/** the save's schema: bump it when the blob's shape or meaning changes, and migrate or drop the old one in load() */
export const SAVE_VERSION = 3;
/**
 * Keys the older builds wrote. v1 came from before the world stamp; v2 from the isle before V3 (its story,
 * its map and its islands are gone), so every one is forgotten on boot, once and for all, and the title says so.
 * Preferences (settings, tips seen, the skip-run best) are kept.
 */
export const LEGACY_KEYS = ['driftwood-save-v1', 'driftwood-fog-v1', 'driftwood-front-v1', 'driftwood-save-v2', 'driftwood-fog-v2', 'driftwood-front-v2'] as const;

/** Forget every save from an older game (LEGACY_KEYS). True when there was one to forget: the player is told. */
export function forgetOldSaves(storage: SaveStorage | null): boolean {
  if (!storage) return false;
  let had = false;
  for (const k of LEGACY_KEYS) { try { had ||= k.includes('-save-') && !!storage.getItem(k); storage.removeItem(k); } catch { /* storage blocked */ } }
  return had;
}

export const SYSTEMS_TUNING = {
  /** a place stays current until you are this far past its radius (border hysteresis) */
  placeMargin: 4,
  /** a new layer must hold this long before layer:change fires */
  layerHold: 0.3,
  /** seconds to refill an empty lung at the surface */
  breathRefill: 1.6,
  lowBreath: 0.25,
  drownEvery: 1,
  /** fraction of max hp per drowning tick */
  drownDamage: 0.12,
  /** without the Pressure Lamp the Trench crushes you below this height */
  crushY: CEIL - 10,
  crushEvery: 1,
  crushDamage: 0.15,
  regenDelay: 6,
  /** fraction of max hp per second */
  regenRate: 0.02,
  fireRate: 0.15,
  fireRange: 5,
  autoRespawn: 6,
  respawnPeace: 3,
  talkRange: 3,
  /** cos of the half-angle that counts as "facing" a prompt target */
  faceCos: 0.5,
  autosave: 30,
  /** the whistle only works if the boat can come within this distance */
  whistleRange: 18,
  /** ... and from this far over the sea at most (a quay at low water stands 5.4 m over it: STORYRUN finding 2) */
  whistleHigh: 7,
  /** steerToward pivots on the spot past this angle off the bow, until back within pivotEnd */
  pivotStart: 1.75,
  pivotEnd: 0.7,
  /** where the Sandpiper first floats: the end of the Castaway Camp dock */
  boatHome: onIsle('driftwood', { x: -49, z: 121 }),
  summit: onIsle('ember', { x: 212, z: 5, r: 34, minY: 195 }),
  wreck: onIsle('wreck', { x: -172, z: 52, rIn: 11, maxY: 2, rOut: 42 }),
  trenchR: 46,
} as const;
const K = SYSTEMS_TUNING;

export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SystemsDeps {
  world: GameWorld;
  physics: Physics;
  bus: Bus;
  player: PlayerController;
  progress: ProgressApi;
  combat: CombatApi;
  quests: QuestApi;
  /** defaults to globalThis.localStorage when available; null disables saving */
  storage?: SaveStorage | null;
  /** the world stamp (world-stamp.ts), taken once the world's solids are all placed; computed here when left out */
  stamp?: string;
}

export type PromptKind = 'talk' | 'use' | 'board' | 'disembark';
export interface Prompt { kind: PromptKind; id: string; verb: string; label: string; pos: { x: number; y: number; z: number } }

interface SaveBlob {
  v: number;
  /** the world stamp this save's positions belong to */
  world: string;
  savedAt: number;
  progress: unknown;
  quests: unknown;
  player: { x: number; y: number; z: number; yaw: number };
  /** the island the hero stood on and where it lay then (world/moves.ts): a moved island takes its sleeper along */
  isle?: { id: string; move: readonly [number, number] };
  env: { time: number; dayPhase: number; tidePhase: number };
  /** where the Sandpiper floats; `mounted` is written for the record but never restored (the hero loads on foot) */
  boat: { x: number; z: number; yaw: number; mounted: boolean } | null;
  milestones: { tideLow: boolean };
}

const KIND_LABEL: Record<InteractKind, string> = {
  chest: 'Chest', cache: 'Cache', bottle: 'Bottle', shell: 'Shell', vista: 'Vista', tideBell: 'Tide Bell', sign: 'Sign',
  bountyBoard: 'Bounty Board', campfire: 'Campfire', lever: 'Lever', door: 'Door', pickup: 'Item', questItem: 'Item',
  riser: 'Bubble Riser', rootLift: 'Root Lift', zipline: 'Zipline', boatDock: 'Dock', throne: 'Throne of Tides',
  forge: 'Forge', lamp: 'Lamp', net: 'Ghost Net',
};
const BOAT_NAME = 'The Sandpiper';
const NO_INPUT: BoatInput = { throttle: 0, steer: 0, boost: false, pivot: false };

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function defaultStorage(): SaveStorage | null {
  try {
    const ls = (globalThis as { localStorage?: SaveStorage }).localStorage;
    return ls && typeof ls.getItem === 'function' ? ls : null;
  } catch { return null; }
}

/** Same layer test World.placeAt uses: may a place of `pl` layer count for a point on `layer` at height y? */
function layerFits(pl: Layer, layer: Layer, y: number): boolean {
  return pl === layer || (layer === 'sea' && pl === 'surface' && y > -6) || (layer === 'sea' && pl === 'deep' && y < CEIL);
}

export class Systems {
  // ---- state the HUD / game read
  /** the place under the player (with border hysteresis) */
  place: PlaceDef | null = null;
  layer: Layer = 'surface';
  /** seconds of air left */
  breath: number;
  /** the Trench is crushing the player right now */
  crushing = false;
  /** sitting by a campfire (fast regen) */
  resting = false;
  dead = false;
  /** seconds since death */
  deathT = 0;
  prompt: Prompt | null = null;
  boat: Boat | null = null;
  /** written by game.ts each step while sailing */
  readonly boatInput: BoatInput = { throttle: 0, steer: 0, boost: false, pivot: false };
  /** what the quick-potion button would use, and how many are left */
  potionId: ItemId | null = null;
  potionCount = 0;
  /** something keeps the player's head dry under water (the diving bell): no breath loss */
  dry = false;

  private readonly world: GameWorld;
  private readonly physics: Physics;
  private readonly bus: Bus;
  private readonly player: PlayerController;
  private readonly progress: ProgressApi;
  private readonly combat: CombatApi;
  private readonly quests: QuestApi;
  private dodgeTipped = false;
  private bossLossT = -99;
  private fellToBoss = false;
  private readonly storage: SaveStorage | null;
  /** the world stamp of the world just built (SAVE_KEY's positions are trusted only under the same one) */
  readonly stamp: string;
  /**
   * how the last load() placed the hero: the saved spot, open ground near it, the nearest safe floor in a world
   * that has changed since ('moved'), or the quest's respawn
   */
  loadedAt: 'saved' | 'near' | 'moved' | 'respawn' | null = null;
  /** a save from an older game was found on this boot and forgotten: the title says so */
  readonly oldSaveGone: boolean;
  /** what to tell the player once the game is running (step) */
  private wakeNote: string | null = null;
  private readonly offs: (() => void)[] = [];

  private sailing_ = false;
  private pivoting = false;
  private stuckT = 0;
  private diedSailing = false;
  private boatStepped = false;
  private layerInit = false;
  private layerRaw: Layer = 'surface';
  private layerHoldT = 0;
  private placeTick = 0;
  private lowWarned = false;
  private drownT = K.drownEvery;
  private crushT = 0;
  private crushWarned = false;
  private calmT = 0;
  private autosaveT = 0;
  private pendingSave = false;
  private campfires: Interactable[] | null = null;
  // milestone edges
  private tideLow = false;
  private inDeep = false;
  private atSummit = false;
  private inTrench = false;
  private inWreck = false;
  private wreckArmed = false;

  private pfx = 0;
  private pfz = 1;
  private pBest = Infinity;
  private readonly promptObj: Prompt = { kind: 'talk', id: '', verb: '', label: '', pos: { x: 0, y: 0, z: 0 } };
  private readonly tmp = new Vector3();

  constructor(deps: SystemsDeps) {
    this.world = deps.world;
    this.physics = deps.physics;
    this.bus = deps.bus;
    this.player = deps.player;
    this.progress = deps.progress;
    this.combat = deps.combat;
    this.quests = deps.quests;
    this.storage = deps.storage === undefined ? defaultStorage() : deps.storage;
    this.oldSaveGone = forgetOldSaves(this.storage);
    this.stamp = deps.stamp ?? worldStamp(deps.physics.world, { skip: notWorld });
    // with no open ground in reach and no safe spot, UNSTICK sends the hero to the quest's respawn
    this.player.home = () => this.quests.respawnPoint();
    this.breath = this.breathMax;
    const bus = this.bus;
    this.offs.push(
      bus.on('player:death', () => this.onDeath()),
      bus.on('boss:end', (e) => { if (!e.won) this.bossLossT = this.world.env.time; }),
      // the first big wind-up aimed at a new hero: say what the glowing shape means, once
      bus.on('enemy:telegraph', (t) => {
        if (this.dodgeTipped || t.duration < 0.5 || this.dead || this.progress.sheet.level > 8) return;
        if (Math.hypot(t.pos.x - this.player.pos.x, t.pos.z - this.player.pos.z) > 7) return;
        if (this.quests.flag('tip_dodge')) { this.dodgeTipped = true; return; }
        this.dodgeTipped = true;
        this.quests.setFlag('tip_dodge');
        bus.emit('toast', { text: 'A glowing shape on the ground is a hit coming. Roll clear of it!', kind: 'info' });
      }),
      bus.on('player:damaged', () => { this.calmT = 0; }),
      bus.on('trigger', (e) => { if (e.id === 'breath:refill') { this.breath = this.breathMax; this.lowWarned = false; this.drownT = K.drownEvery; } }),
      bus.on('save', () => { this.pendingSave = true; }),
    );
  }

  dispose(): void { for (const f of this.offs) f(); this.offs.length = 0; }

  // ===========================================================================================
  // getters
  // ===========================================================================================

  get breathMax(): number { return this.progress.sheet.breathMax; }
  /** riding the Sandpiper */
  get sailing(): boolean { return this.sailing_; }
  /** seconds until the automatic respawn (0 when alive) */
  get respawnIn(): number { return this.dead ? Math.max(0, K.autoRespawn - this.deathT) : 0; }

  /** Sailing with the Diving Bell over open sea that has the Dry Deep beneath it. */
  get canDive(): boolean {
    const b = this.boat;
    if (!b || !this.sailing_ || !this.progress.has('divingBell')) return false;
    const x = b.pos.x, z = b.pos.z;
    if (Math.abs(x) > HALF - 10 || Math.abs(z) > HALF - 10) return false;
    if (this.world.sea.inHole(x, z) || inTrenchMassif(x, z)) return false;
    if (this.world.terrain.upperAt(x, z) > -Infinity) return false; // shelf or island rock below
    return this.world.terrain.lowerAt(x, z) < CEIL - 20;
  }

  // ===========================================================================================
  // stepping
  // ===========================================================================================

  /** Before player.step: moves the boat so the rider's seat is current. */
  preStep(dt: number): void {
    this.ensureBoat();
    this.stepBoat(dt);
  }

  /** After quests.step. */
  step(dt: number): void {
    if (!(dt > 0)) return;
    if (this.wakeNote) { this.bus.emit('toast', { text: this.wakeNote, kind: 'info' }); this.wakeNote = null; }
    this.ensureBoat();
    if (!this.boatStepped) this.stepBoat(dt); // game forgot preStep: still float the boat
    this.boatStepped = false;
    const P = this.player;
    this.sailing_ = !!this.boat && P.mounted === this.boat;

    this.updateLayer(dt);
    if (++this.placeTick >= 4 || !this.layerInit) { this.placeTick = 0; this.updatePlace(); }
    this.layerInit = true;

    if (this.dead) {
      this.deathT += dt;
      this.prompt = null;
      this.crushing = this.resting = false;
      if (this.deathT >= K.autoRespawn) this.respawn();
    } else {
      this.milestones();
      this.updateBreath(dt);
      this.updateRegen(dt);
      this.prompt = this.computePrompt();
    }
    this.updatePotion();

    // autosave
    this.autosaveT += dt;
    if (!this.dead && P.alive && P.mode !== 'scripted') {
      if (this.pendingSave || (this.autosaveT >= K.autosave && !this.combat.inCombat)) {
        this.pendingSave = false;
        this.autosaveT = 0;
        this.save();
      }
    }
  }

  private stepBoat(dt: number): void {
    const b = this.boat;
    if (!b) return;
    b.bigSail = this.progress.has('bigSail');
    const mounted = this.player.mounted === b && this.player.alive;
    b.step(dt, mounted ? this.boatInput : NO_INPUT);
    this.boatStepped = true;
  }

  private ensureBoat(): void {
    if (this.boat || !(this.progress.has('boat') || this.quests.flag('boat_ready'))) return;
    const h = K.boatHome;
    // bow pointing away from the camp, out to sea
    const boat = new Boat({ world: this.world, physics: this.physics, bus: this.bus }, h.x, h.z, Math.atan2(h.x - SAFE_SPOTS.camp!.x, h.z - SAFE_SPOTS.camp!.z));
    if (boat.depthAt(h.x, h.z) < 1.5) boat.summonNear(this.tmp.set(h.x, 0, h.z));
    this.boat = boat;
  }

  // ===========================================================================================
  // places, layers, milestones
  // ===========================================================================================

  private updateLayer(dt: number): void {
    const p = this.player.pos;
    const raw = this.world.layerAt(p.x, p.y, p.z);
    this.layerRaw = raw;
    if (!this.layerInit) { this.layer = raw; return; }
    if (raw === this.layer) { this.layerHoldT = 0; return; }
    this.layerHoldT += dt;
    if (this.layerHoldT >= K.layerHold) {
      const from = this.layer;
      this.layer = raw;
      this.layerHoldT = 0;
      this.bus.emit('layer:change', { from, to: raw });
    }
  }

  private updatePlace(): void {
    const p = this.player.pos;
    const cand = this.world.placeAt(p.x, p.y, p.z);
    const cur = this.place;
    if (cand === cur) return;
    // keep the current place until we are well past its border, unless we stepped into a smaller one inside it
    if (cur && !(cand && cand.r < cur.r) && layerFits(cur.layer, this.layerRaw, p.y) && Math.hypot(p.x - cur.x, p.z - cur.z) <= cur.r + K.placeMargin) return;
    this.place = cand;
    if (cand) this.bus.emit('place:enter', { id: cand.id as PlaceId });
  }

  private trigger(id: string): void { this.bus.emit('trigger', { id }); }

  private milestones(): void {
    const P = this.player, p = P.pos, env = this.world.env;
    const ground = P.mode === 'ground';
    // low water
    const low = env.lowness;
    if (!this.tideLow && low > 0.85) {
      this.tideLow = true;
      this.trigger('tide:low');
      this.bus.emit('toast', { text: 'Low tide. The reefs lie bare.', kind: 'info' });
    } else if (this.tideLow && low < 0.15) this.tideLow = false;
    // first footstep on the floor of the Dry Deep
    if (!this.inDeep && ground && p.y < CEIL - 2 && this.layerRaw === 'deep') { this.inDeep = true; this.trigger('deep:arrived'); }
    else if (this.inDeep && this.layerRaw !== 'deep' && p.y > CEIL - 2) this.inDeep = false;
    // Emberpeak's caldera
    const S = K.summit;
    const ds = Math.hypot(p.x - S.x, p.z - S.z);
    if (!this.atSummit && ground && p.y >= S.minY && ds < S.r) { this.atSummit = true; this.trigger('summit:reached'); }
    else if (this.atSummit && (ds > S.r + 6 || p.y < S.minY - 10)) this.atSummit = false;
    // diving into the Trench
    const dt_ = Math.hypot(p.x - TRENCH.x, p.z - TRENCH.z);
    const massif = inTrenchMassif(p.x, p.z);
    if (!this.inTrench && P.submerged && this.layerRaw === 'sea' && (dt_ < K.trenchR || (massif && p.y < TRENCH.topY))) { this.inTrench = true; this.trigger('trench:entered'); }
    else if (this.inTrench && dt_ > K.trenchR + 6 && !massif) this.inTrench = false;
    // walking into the Marigold dry, and getting out again
    const W = K.wreck;
    const dw = Math.hypot(p.x - W.x, p.z - W.z);
    if (!this.inWreck && ground && dw < W.rIn && p.y <= W.maxY) { this.inWreck = true; this.wreckArmed = true; this.trigger('wreck:entered'); }
    else if (this.inWreck && dw > W.rIn + 3) this.inWreck = false;
    if (this.wreckArmed && dw > W.rOut) { this.wreckArmed = false; this.trigger('wreck:escaped'); }
  }

  // ===========================================================================================
  // breath, pressure, regen
  // ===========================================================================================

  private updateBreath(dt: number): void {
    const P = this.player, max = this.breathMax, sheet = this.progress.sheet;
    const sub = P.submerged && P.alive && P.mode !== 'scripted' && !this.dry;
    if (this.progress.has('breather')) {
      this.breath = max;
    } else if (sub) {
      this.breath = Math.max(0, Math.min(this.breath, max) - dt);
      if (!this.lowWarned && this.breath <= max * K.lowBreath) {
        this.lowWarned = true;
        this.bus.emit('toast', { text: 'Running out of air! Swim up!', kind: 'warn' });
      }
      if (this.breath <= 0) {
        this.drownT -= dt;
        if (this.drownT <= 0) {
          this.drownT = K.drownEvery;
          this.bus.emit('sfx', { name: 'gasp' });
          P.takeDamage(sheet.maxHp * K.drownDamage, 'drown');
        }
      }
    } else {
      this.breath = Math.min(max, this.breath + (max / K.breathRefill) * dt);
      this.drownT = K.drownEvery;
    }
    if (this.breath > max * 0.5) this.lowWarned = false;

    // the Trench: crushed below crushY without the Pressure Lamp
    const p = P.pos;
    this.crushing = sub && p.y < K.crushY && !this.progress.has('pressureLamp') && inTrenchMassif(p.x, p.z);
    if (this.crushing) {
      if (!this.crushWarned) {
        this.crushWarned = true;
        this.bus.emit('toast', { text: 'The pressure is crushing you! You need a Pressure Lamp to go deeper.', kind: 'warn' });
      }
      this.crushT -= dt;
      if (this.crushT <= 0) {
        this.crushT = K.crushEvery;
        P.takeDamage(sheet.maxHp * K.crushDamage, 'crush');
      }
    } else {
      this.crushT = 0.5;
      if (p.y > K.crushY + 8 || !inTrenchMassif(p.x, p.z)) this.crushWarned = false;
    }
  }

  private nearCampfire(): boolean {
    if (!this.campfires) {
      const all = this.quests.interactables;
      if (!all.length) return false;
      this.campfires = all.filter((ia) => ia.kind === 'campfire');
    }
    const p = this.player.pos, r2 = K.fireRange * K.fireRange;
    for (const f of this.campfires) {
      if (!f.visible) continue;
      const dx = f.pos.x - p.x, dz = f.pos.z - p.z;
      if (dx * dx + dz * dz <= r2 && Math.abs(f.pos.y - p.y) < 3) return true;
    }
    return false;
  }

  private updateRegen(dt: number): void {
    const s = this.progress.sheet;
    const drowning = this.breath <= 0 && this.player.submerged && !this.progress.has('breather');
    if (this.combat.inCombat || drowning || this.crushing) this.calmT = 0;
    else this.calmT += dt;
    this.resting = !this.combat.inCombat && this.player.mode === 'ground' && this.nearCampfire();
    if (!this.player.alive || !(s.hp > 0) || s.hp >= s.maxHp) return;
    const rate = this.resting ? K.fireRate : this.calmT >= K.regenDelay ? K.regenRate : 0;
    if (rate > 0) s.hp = Math.min(s.maxHp, s.hp + rate * s.maxHp * dt);
  }

  // ===========================================================================================
  // death and respawn
  // ===========================================================================================

  private onDeath(): void {
    if (this.dead) return;
    this.dead = true;
    this.fellToBoss = !!this.combat.activeBoss || this.world.env.time - this.bossLossT < 1;
    this.deathT = 0;
    this.diedSailing = this.sailing_;
    this.sailing_ = false;
    this.prompt = null;
    // death closes any open talk (review P5: a conversation outlived death and blocked movement)
    (this.quests as QuestApi & { endTalk?(): void }).endTalk?.();
  }

  /** Get up at the last safe place. Called by the HUD button, or by itself after 6 s. */
  respawn(): boolean {
    const P = this.player;
    if (!this.dead && P.alive) return false;
    const sp = this.quests.respawnPoint();
    this.progress.restore();
    P.respawn(sp.x, sp.y, sp.z, sp.yaw);
    this.combat.setPeace(K.respawnPeace);
    this.dead = false;
    this.deathT = 0;
    this.breath = this.breathMax;
    this.drownT = K.drownEvery;
    this.crushing = false;
    this.calmT = 0;
    if (this.diedSailing && this.boat) this.boat.summonNear(this.tmp.set(sp.x, sp.y, sp.z));
    this.diedSailing = false;
    this.bus.emit('toast', { text: this.fellToBoss ? 'Tip: roll through the big swings. Mid-roll, nothing can touch you.' : 'You wake up, a little sore. Nothing lost but some pride.', kind: 'info' });
    this.fellToBoss = false;
    return true;
  }

  // ===========================================================================================
  // interaction
  // ===========================================================================================

  private computePrompt(): Prompt | null {
    const P = this.player;
    if (this.dead || !P.alive || this.quests.dialog) return null;
    const out = this.promptObj;
    if (this.sailing_ && this.boat) {
      out.kind = 'disembark'; out.id = 'boat'; out.verb = 'Disembark'; out.label = BOAT_NAME;
      out.pos.x = this.boat.pos.x; out.pos.y = this.boat.deckY; out.pos.z = this.boat.pos.z;
      return out;
    }
    const mode = P.mode;
    if (mode !== 'ground' && mode !== 'air' && mode !== 'swim') return null;
    const p = P.pos;
    this.pfx = Math.sin(P.yaw); this.pfz = Math.cos(P.yaw);
    this.pBest = Infinity;
    const tr2 = K.talkRange * K.talkRange;
    for (const n of this.quests.npcs) {
      if (!n.visible) continue;
      const dx = n.pos.x - p.x, dz = n.pos.z - p.z;
      if (dx * dx + dz * dz > tr2 || Math.abs(n.pos.y - p.y) > 2.5) continue;
      this.offer('talk', n.id, 'Talk', n.name, n.pos.x, n.pos.y, n.pos.z);
    }
    for (const ia of this.quests.interactables) {
      // (what cannot be used yet is still tried, and says why; never in the middle of a fight)
      if (!ia.visible || ia.used || (!ia.enabled && (!ia.tells || this.combat.inCombat))) continue;
      const dx = ia.pos.x - p.x, dz = ia.pos.z - p.z, r = ia.radius;
      if (dx * dx + dz * dz > r * r || Math.abs(ia.pos.y - p.y) > Math.max(2.5, r)) continue;
      const name = ia.data?.name;
      this.offer('use', ia.id, ia.prompt || 'Use', typeof name === 'string' ? name : KIND_LABEL[ia.kind] ?? '', ia.pos.x, ia.pos.y, ia.pos.z);
    }
    const b = this.boat;
    if (b && b.canBoardFrom(p)) this.offer('board', 'boat', 'Board', BOAT_NAME, b.pos.x, b.deckY, b.pos.z);
    return this.pBest < Infinity ? out : null;
  }

  /** prompt candidate: what the player faces wins, then the nearest */
  private offer(kind: PromptKind, id: string, verb: string, label: string, x: number, y: number, z: number): void {
    const p = this.player.pos;
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    const facing = d < 0.6 || (dx * this.pfx + dz * this.pfz) / d > K.faceCos;
    const s = (facing ? 0 : 1000) + d;
    if (s >= this.pBest) return;
    this.pBest = s;
    const out = this.promptObj;
    out.kind = kind; out.id = id; out.verb = verb; out.label = label;
    out.pos.x = x; out.pos.y = y; out.pos.z = z;
  }

  /** Do whatever the prompt offers. */
  interact(): boolean {
    if (!this.dead) this.prompt = this.computePrompt();
    const pr = this.prompt;
    if (!pr) return false;
    switch (pr.kind) {
      case 'talk': return this.quests.talk(pr.id) !== null;
      case 'use': this.quests.use(pr.id); return true;
      case 'board': return this.board();
      case 'disembark': return this.disembark();
    }
  }

  private board(): boolean {
    const b = this.boat, P = this.player;
    if (!b || !P.alive || this.dead) return false;
    P.mount(b);
    this.sailing_ = P.mounted === b;
    if (this.sailing_) this.trigger('boat:launched');
    return this.sailing_;
  }

  /**
   * The menu's Unstuck (docs/SAVES.md): off the boat if aboard, then the nearest open ground; pressed again
   * soon after, or with none in reach, the quest's respawn. Null while dead (the respawn is coming anyway).
   */
  unstuck(): 'near' | 'respawn' | null {
    if (this.dead || !this.player.alive) return null;
    if (this.sailing_) {
      this.sailing_ = false;
      this.boatInput.throttle = 0; this.boatInput.steer = 0; this.boatInput.boost = false; this.boatInput.pivot = false; this.boatInput.wantX = this.boatInput.wantZ = 0;
      this.pivoting = false; this.stuckT = 0;
    }
    return this.player.unstuckNow(this.quests.respawnPoint());
  }

  private disembark(): boolean {
    const b = this.boat, P = this.player;
    if (!b || P.mounted !== b) return false;
    P.dismount(b.exitPoint(this.tmp));
    this.sailing_ = false;
    this.boatInput.throttle = 0; this.boatInput.steer = 0; this.boatInput.boost = false; this.boatInput.pivot = false; this.boatInput.wantX = this.boatInput.wantZ = 0;
    this.pivoting = false; this.stuckT = 0;
    return true;
  }

  // ===========================================================================================
  // the boat
  // ===========================================================================================

  /**
   * Helper for game.ts: turn a camera-relative WORLD move direction (|m| <= 1) into boatInput.
   * The bow turns toward the stick; full stick sails, a little stick drifts.
   */
  steerToward(moveX: number, moveZ: number, boost: boolean): void {
    const I = this.boatInput, b = this.boat;
    const mag = Math.min(1, Math.hypot(moveX, moveZ));
    I.wantX = moveX; I.wantZ = moveZ;
    if (!b || mag < 0.08) { I.throttle = 0; I.steer = 0; I.boost = false; I.pivot = false; this.pivoting = false; this.stuckT = 0; return; }
    const d = wrapPi(Math.atan2(moveX, moveZ) - b.yaw), ad = Math.abs(d);
    // blocked (pier, rocks, shallows) while pushing: count it up; a clear run resets it
    if (b.grounded && b.speed > 0) this.stuckT += 1 / 60; else this.stuckT = Math.max(0, this.stuckT - 2 / 60);
    // pivot on the spot when the stick is far off the bow, or when pinned and wanting to turn;
    // hysteresis: keep pivoting until the bow is within 40 degrees
    const far = ad > K.pivotStart || (this.stuckT > 0.35 && ad > 0.5);
    this.pivoting = this.pivoting ? ad > K.pivotEnd : far;
    if (this.pivoting) {
      I.pivot = true;
      I.steer = d > 0 ? -1 : 1; // steer > 0 turns right (yaw decreases)
      // aground she is poled off (boat.ts SHOVE); else spin, and start sailing once the bow comes round
      I.throttle = b.grounded ? 0 : ad < K.pivotStart ? 0.7 * mag : 0;
      I.boost = false;
      return;
    }
    I.pivot = false;
    I.steer = clamp(-d * 1.6, -1, 1);
    I.throttle = mag * clamp(0.5 + 0.5 * Math.cos(d), 0.25, 1);
    I.boost = boost;
  }

  /** Call the Sandpiper to you. Works swimming, or standing by the water up to whistleHigh over it (a quay at any tide). */
  whistle(): boolean {
    this.ensureBoat();
    const b = this.boat, P = this.player;
    if (!b) { this.deny("You don't have a boat yet."); return false; }
    if (this.dead || !P.alive || this.sailing_) return false;
    const p = P.pos, S = this.world.sea;
    const atWater = p.y > CEIL && !P.submerged && (P.mode === 'swim' || p.y - S.level < K.whistleHigh);
    if (atWater) {
      const ox = b.pos.x, oz = b.pos.z, oyaw = b.yaw;
      if (b.summonNear(p)) {
        if (Math.hypot(b.pos.x - p.x, b.pos.z - p.z) <= K.whistleRange) {
          this.bus.emit('sfx', { name: 'whistle', pos: p.clone() });
          return true;
        }
        b.place(ox, oz, oyaw);
      }
    }
    this.bus.emit('sfx', { name: 'whistle', pos: p.clone() });
    this.deny(!atWater && P.mode !== 'swim' && p.y > CEIL && p.y - S.level >= K.whistleHigh ? 'Too high over the water for the Sandpiper. Go down to the water\'s edge.' : 'The Sandpiper can\'t reach you here. Find open water.');
    return false;
  }

  private deny(text: string): void {
    this.bus.emit('toast', { text, kind: 'warn' });
    this.bus.emit('sfx', { name: 'ui_deny' });
  }

  // ===========================================================================================
  // quick potion
  // ===========================================================================================

  private pickPotion(): ItemId | null {
    const pr = this.progress, s = pr.sheet;
    if (this.player.submerged && !pr.has('breather') && this.breath < this.breathMax * 0.35 && pr.has('bubbleweed')) return 'bubbleweed';
    if (!(s.hp > 0) || s.hp >= s.maxHp) return null;
    const urgent = s.hp < s.maxHp * 0.5 || this.combat.inCombat;
    const a: ItemId = urgent ? 'coconut' : 'grilledFish', b: ItemId = urgent ? 'grilledFish' : 'coconut';
    return pr.has(a) ? a : pr.has(b) ? b : null;
  }

  private updatePotion(): void {
    const pr = this.progress;
    const id = this.pickPotion() ?? (pr.has('coconut') ? 'coconut' : pr.has('grilledFish') ? 'grilledFish' : null);
    this.potionId = id;
    this.potionCount = id ? pr.count(id) : 0;
  }

  /** Use the most sensible consumable. Never wastes one at full health. */
  potion(): boolean {
    if (this.dead || !this.player.alive) return false;
    const id = this.pickPotion();
    if (!id || !this.progress.consume(id)) { this.bus.emit('sfx', { name: 'ui_deny' }); return false; }
    this.updatePotion();
    return true;
  }

  // ===========================================================================================
  // save / load
  // ===========================================================================================

  save(): boolean {
    if (!this.storage) return false;
    try {
      const P = this.player, env = this.world.env, b = this.boat;
      const sp = this.quests.respawnPoint();
      let x = sp.x, y = sp.y, z = sp.z, yaw = sp.yaw;
      // only ever open ground: the spot itself, else the last safe one, else the respawn
      const open = (q: { x: number; y: number; z: number }) => {
        const o = P.findOpenGround(q.x, q.y, q.z);
        return o !== null && Math.hypot(o.x - q.x, o.z - q.z) < 0.05 && Math.abs(o.y - q.y) < 0.7;
      };
      // a save from a newer build is left alone (several builds share one origin): this one never writes over it
      if (this.newerSave()) return false;
      if (!this.dead && P.alive) {
        // (never a spot the hero is going nowhere on, or has its feet in a solid: unstuck.ts)
        if (P.mode === 'ground' && !P.platform && !P.suspect && open(P.pos)) { x = P.pos.x; y = P.pos.y; z = P.pos.z; yaw = P.yaw; }
        else if (P.safeSpot && open(P.safeSpot)) { x = P.safeSpot.x; y = P.safeSpot.y; z = P.safeSpot.z; yaw = P.yaw; }
      }
      const blob: SaveBlob = {
        v: SAVE_VERSION,
        world: this.stamp,
        savedAt: Date.now(),
        progress: this.progress.serialize(),
        quests: this.quests.serialize(),
        player: { x, y, z, yaw },
        ...(y > CEIL ? this.isleUnder(x, z) : null),
        env: { time: env.time, dayPhase: env.dayPhase, tidePhase: env.tidePhase },
        boat: b ? { x: b.pos.x, z: b.pos.z, yaw: b.yaw, mounted: this.sailing_ && !this.dead } : null,
        milestones: { tideLow: this.tideLow },
      };
      this.storage.setItem(SAVE_KEY, JSON.stringify(blob));
      return true;
    } catch { return false; }
  }

  /**
   * Restore the saved game. False when there is no usable save (missing, corrupt, another schema: those
   * are dropped). The progress always loads. In the same world (its stamp) the hero is back on the saved spot, or the
   * nearest open ground to it. In a world that has changed since, on the nearest safe floor to that spot
   * (safe-floor.ts). With neither, at the quest's respawn. The boat goes back to its spot if it still floats
   * there, and the hero always loads on foot.
   */
  load(): boolean {
    this.loadedAt = null; this.wakeNote = null;
    if (!this.storage) return false;
    let d: Partial<SaveBlob>;
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return false;
      d = JSON.parse(raw) as Partial<SaveBlob>;
    } catch { this.reset(); return false; }
    // a newer build's save: left alone, untouched (an older build cached on the shared origin must not eat it)
    if (d && typeof d === 'object' && typeof d.v === 'number' && d.v > SAVE_VERSION) return false;
    // no migrations yet: an older schema is dropped whole, never half-loaded
    if (!d || typeof d !== 'object' || d.v !== SAVE_VERSION || !d.progress || typeof d.progress !== 'object' || !d.quests || typeof d.quests !== 'object') { this.reset(); return false; }
    const stamped = typeof d.world === 'string', sameWorld = d.world === this.stamp;
    try {
      this.progress.deserialize(d.progress);
      this.quests.deserialize(d.quests);
      const env = this.world.env, e = d.env;
      if (e && typeof e === 'object') {
        if (fin(e.time) && e.time >= 0) env.time = e.time;
        if (fin(e.dayPhase)) env.dayPhase = ((e.dayPhase % 1) + 1) % 1;
        if (fin(e.tidePhase)) env.tidePhase = ((e.tidePhase % 1) + 1) % 1;
      }
      this.tideLow = !!d.milestones?.tideLow && env.lowness > 0.15;
      if (this.boat && !(this.progress.has('boat') || this.quests.flag('boat_ready'))) this.boat = null;
      this.ensureBoat();
      const bs = d.boat, b = this.boat as Boat | null;
      if (stamped && b && bs && fin(bs.x) && fin(bs.z) && fin(bs.yaw) && Math.abs(bs.x) < HALF && Math.abs(bs.z) < HALF && (sameWorld || b.fits(bs.x, bs.z, bs.yaw))) b.place(bs.x, bs.z, bs.yaw);
      const P = this.player, sp = this.quests.respawnPoint(), pp = d.player;
      const ok = stamped && pp && fin(pp.x) && fin(pp.y) && fin(pp.z) && Math.abs(pp.x) < HALF + 30 && Math.abs(pp.z) < HALF + 30 && Math.abs(pp.y) < HALF;
      if (P.mounted) P.dismount();
      // the saved spot, checked: open ground there, else the nearest; in a changed world the nearest floor that is
      // dry and leads somewhere; else the quest's respawn
      let at = ok && sameWorld ? P.findOpenGround(pp.x, pp.y, pp.z) : null;
      const near = at !== null && ok && Math.hypot(at.x - pp.x, at.z - pp.z) > 0.05;
      let moved = false;
      if (!at && ok) {
        const i = d.isle, [mx, mz] = i && Array.isArray(i.move) && ISLE_LIST.some((l) => l.id === i.id) ? moveOf(i.id as Parameters<typeof moveOf>[0]) : [0, 0];
        const sx = i && fin(i.move?.[0]) ? mx - i.move[0] : 0, sz = i && fin(i.move?.[1]) ? mz - i.move[1] : 0;
        at = findSafeFloor(P, this.physics, this.world, pp.x + sx, pp.y, pp.z + sz);
        moved = at !== null;
      }
      if (stamped && !sameWorld) this.wakeNote = `The islands have changed since you were last here. ${moved ? 'You wake on the nearest safe ground.' : 'You wake where it is safe.'}`;
      const x = at ? at.x : sp.x, y = at ? at.y : sp.y, z = at ? at.z : sp.z, yaw = at && ok && fin(pp.yaw) ? pp.yaw : sp.yaw;
      this.loadedAt = at ? (moved ? 'moved' : near ? 'near' : 'saved') : 'respawn';
      if (P.alive) P.teleport(x, y, z, yaw);
      else { const frac = this.progress.sheet.hp / this.progress.sheet.maxHp; P.respawn(x, y, z, yaw); this.progress.sheet.hp = this.progress.sheet.maxHp * (frac > 0 ? frac : 1); }
      this.sailing_ = false;
      // fresh trackers: the place re-announces itself, breath is full, nobody is dead
      this.dead = false; this.deathT = 0; this.diedSailing = false;
      this.place = null; this.layerInit = false; this.layerHoldT = 0; this.placeTick = 0;
      this.breath = this.breathMax; this.drownT = K.drownEvery; this.lowWarned = false; this.crushing = false;
      this.calmT = 0; this.autosaveT = 0; this.pendingSave = false;
      this.inDeep = this.atSummit = this.inTrench = this.inWreck = this.wreckArmed = false;
      this.prompt = null;
      return true;
    } catch { return false; }
  }

  /** the island under a spot, and where it lies now */
  private isleUnder(x: number, z: number): Pick<SaveBlob, 'isle'> | null {
    const k = this.world.terrain.isleAt(x, z), i = k >= 0 ? ISLE_LIST[k] : undefined;
    return i ? { isle: { id: i.id, move: moveOf(i.id as Parameters<typeof moveOf>[0]) } } : null;
  }

  /** Forget the save (never a newer build's: that one is left alone). */
  reset(): void {
    try { if (!this.newerSave()) this.storage?.removeItem(SAVE_KEY); } catch { /* storage blocked */ }
    this.pendingSave = false;
    this.autosaveT = 0;
  }

  /** a save this build can load exists (for a "Continue" button): a newer build's does not count */
  hasSave(): boolean {
    try { return !!this.storage?.getItem(SAVE_KEY) && !this.newerSave(); } catch { return false; }
  }

  /** The save under SAVE_KEY was written by a newer build (a higher SAVE_VERSION). */
  private newerSave(): boolean {
    try {
      const raw = this.storage?.getItem(SAVE_KEY);
      if (!raw) return false;
      const v = (JSON.parse(raw) as { v?: unknown })?.v;
      return typeof v === 'number' && v > SAVE_VERSION;
    } catch { return false; }
  }
}
