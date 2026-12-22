// The quest engine: quest state machine, objectives, dialog, interactables, bounties,
// discovery, respawn, collectibles and save data. Content comes from ./content.

import { Vector3 } from 'three';
import type {
  BountyView, CollectKind, DialogOption, DialogView, HappeningView, Interactable, InteractKind, NpcMarker, NpcState,
  ObjectiveView, QuestApi, QuestOffer, QuestView, SfxName, SimContext, World,
} from '../api';
import { questXp } from '../../data/balance';
import { itemById, type ItemId } from '../../data/items';
import { bossById, rosterById, type EnemyId } from '../../data/roster';
import { CEIL, type PlaceDef, type PlaceId } from '../../world/layout';
import { BOUNTIES } from './content/bounties';
import { COLLECTIBLES, SET_REWARDS } from './content/collectibles';
import { INTERACTABLES } from './content/interactables';
import { MAIN_QUESTS } from './content/main';
import { NPCS } from './content/npcs';
import { SIDE_QUESTS } from './content/side';
import { DEFAULT_SAFE, RETRY, SAFE_SPOTS, discoverXp, placeById } from './content/world';
import { EncounterRunner } from './encounters';
import { WHO } from '../../story';
import { HappeningRunner, type RaceRing, type WhaleState } from './happenings';
import { hintFor, snap } from './positions';
import type { At, Cond, Grant, InteractDef, MarkerRef, NpcDef, ObjDef, Pages, QuestDef, StepDef } from './types';

/** view data for an interactable; things that hand over one item are labelled with that item's name */
function itemLabel(def: InteractDef): Record<string, unknown> | undefined {
  const data = def.data ? { ...def.data } : undefined;
  if ((def.kind !== 'pickup' && def.kind !== 'questItem') || data?.name || !def.give?.length) return data;
  const name = itemById(def.give[0].item)?.name;
  return name ? { ...data, name } : data;
}

/** what a thing with no name of its own is called on the tracker ("Walk to the tide bell"); its prompt is a verb, never a place */
const THING: Partial<Record<InteractDef['kind'], string>> = {
  chest: 'the chest', cache: 'the cache', bottle: 'the bottle', shell: 'the shell', vista: 'the lookout spot', tideBell: 'the tide bell', sign: 'the sign',
  bountyBoard: 'the bounty board', campfire: 'the campfire', lever: 'the lever', door: 'the door', throne: 'the Throne of Tides', forge: 'the forge', lamp: 'the lamp', net: 'the ghost net',
};

/** how far a view shows what is worth finding (m) */
const SPY_R = 95;
/** metres from a night quest's spot that count as waiting there */
const DARK_R = 12;

export const SAVE_VERSION = 1;

type Status = 'active' | 'ready' | 'done';
interface QState { s: Status; step: number; c: number[]; t: number; low: boolean }
interface IaRec { def: InteractDef; view: Interactable; oneShot: boolean }
interface NpcRec { def: NpcDef; view: NpcState; idle: number }
type Act = () => DialogView | null;
interface Beat { npcId: string; pages: Pages; i: number; options: DialogOption[]; actions: Act[]; onLast?: () => void; fired: boolean; shopId?: string; offer?: QuestOffer }

/** a wanted foe this near (m) is what the marker is on; farther off it marks the hunting ground */
const FOE_REACH = 45;
/** seconds on a hunt's empty ground before its foes come back */
const DRY_AFTER = 6;
type KillObj = Extract<ObjDef, { kind: 'kill' }>;

const ONE_SHOT: Partial<Record<InteractKind, boolean>> = {
  chest: true, cache: true, bottle: true, shell: true, vista: true, pickup: true, questItem: true,
  lamp: true, net: true, lever: true, door: true, throne: true, forge: true,
};
const PROMPT: Partial<Record<InteractKind, string>> = {
  chest: 'Open', cache: 'Open', bottle: 'Read', shell: 'Take', vista: 'Look', tideBell: 'Ring', sign: 'Read',
  bountyBoard: 'Bounties', campfire: 'Rest', lever: 'Pull', door: 'Open', pickup: 'Take', questItem: 'Take',
  throne: 'Use', forge: 'Use', lamp: 'Light', net: 'Cut',
};
const SFX: Partial<Record<InteractKind, SfxName>> = {
  chest: 'chest_open', cache: 'chest_open', bottle: 'pickup', shell: 'coin', vista: 'discover', tideBell: 'tide_bell',
  sign: 'ui_open', bountyBoard: 'ui_open', campfire: 'heal', lever: 'lever', door: 'door', pickup: 'pickup',
  questItem: 'pickup', throne: 'boss_phase', forge: 'explosion', lamp: 'discover', net: 'swing_light',
};

const MAIN_FIRST = (a: QuestDef, b: QuestDef) => (a.kind === b.kind ? 0 : a.kind === 'main' ? -1 : 1);

/** Things that stand on the ground themselves must not end up on a roof, a post or their own collider. */
const GROUND_KINDS = new Set(['sign', 'bountyBoard', 'tideBell', 'lamp', 'campfire', 'lever', 'door', 'chest']);
function snapInteractable(world: World, kind: string, at: At, raised?: true | number): Vector3 {
  const p = snap(world, at);
  if (typeof raised === 'number') { p.y = world.groundAt(at[0], at[1], raised); return p; }
  // a pickup may lie on a scaffold or a rock, but not on a rooftop
  const limit = raised ? Infinity : GROUND_KINDS.has(kind) ? 1.5 : kind === 'pickup' ? 4 : Infinity;
  if (limit < Infinity) {
    const t = world.terrain.groundAt(at[0], at[1], hintFor(at[2]));
    if (p.y - t > limit) p.y = t;
  }
  return p;
}

/** what a box held, in words: "80 sand dollars, Sea Pearl x2" */
export function spoils(d: { dollars?: number; give?: readonly { item: ItemId; count?: number }[] }): string {
  const out = d.dollars ? [`${d.dollars} sand dollars`] : [];
  for (const g of d.give ?? []) { const n = itemById(g.item)?.name ?? g.item; out.push((g.count ?? 1) > 1 ? `${n} ×${g.count}` : n); }
  return out.join(', ');
}

export class QuestSystem implements QuestApi {
  private readonly npcList: NpcState[] = [];
  private readonly iaList: Interactable[] = [];
  dialog: DialogView | null = null;

  /** built on first access once ctx.world exists; the array identity never changes */
  get npcs(): readonly NpcState[] { this.ensure(); return this.npcList; }
  get interactables(): readonly Interactable[] { this.ensure(); return this.iaList; }

  private built = false;
  private readonly defs: QuestDef[] = [...MAIN_QUESTS, ...SIDE_QUESTS];
  private readonly defMap = new Map(this.defs.map((d) => [d.id, d]));
  private readonly npcMap = new Map<string, NpcRec>();
  private readonly iaMap = new Map<string, IaRec>();
  private readonly st = new Map<string, QState>();
  private readonly flagSet = new Set<string>();
  private readonly disc = new Set<string>();
  private readonly used = new Set<string>();
  private readonly kills = new Set<string>();
  private readonly claimed = new Set<string>();
  private readonly setsPaid = new Set<CollectKind>();
  private readonly collectIds: Record<CollectKind, string[]> = { bottle: [], shell: [], vista: [], cache: [] };
  private respawnId: PlaceId = DEFAULT_SAFE;
  private trackedId: string | null = null;
  /** the story's next quest was taken on in the talk going on now */
  private storyTaken = false;
  private beat: Beat | null = null;
  private inEval = false;
  private evalAgain = false;
  private pollT = 0;
  private refreshT = 0;
  private viewsDirty = true;
  private views: QuestView[] = [];
  private readonly hap: HappeningRunner;
  /** the main quest's own fights: the nest, the eels, the lantern waves, the ghost tide */
  readonly enc: EncounterRunner;
  private readonly tmp = new Vector3();

  constructor(readonly ctx: SimContext) {
    for (const d of [...INTERACTABLES, ...COLLECTIBLES]) if (d.collect) this.collectIds[d.collect].push(d.id);
    this.hap = new HappeningRunner({
      ctx,
      toast: (text, kind) => this.toast(text, kind),
      grant: (xp, dollars, items) => this.grant(xp, dollars, items),
      place: (id, x, y, z) => { const r = this.iaMap.get(id); if (r) r.view.pos.set(x, y, z); },
      setUsed: (id, u) => { if (u) this.used.add(id); else this.used.delete(id); const r = this.iaMap.get(id); if (r) r.view.used = u; },
      wantsRider: () => this.st.get('sq_galerider')?.s === 'active',
      ready: () => this.st.get('mq01_ashore')?.s === 'done',
    });
    this.enc = new EncounterRunner({
      ctx,
      wants: (e) => {
        const def = this.defMap.get(e.quest), s = this.st.get(e.quest);
        if (!def || !s || s.s !== 'active' || s.step !== e.step || (e.after && !this.used.has(e.after))) return false;
        return def.steps[s.step].objectives.some((o, i) => o.kind === 'trigger' && o.id === `${e.id}:beaten` && (s.c[i] ?? 0) < 1);
      },
      questOn: (id) => this.isActive(id),
      at: (id) => this.iaMap.get(id)?.view.pos ?? null,
    });
    ctx.progress.holdFor?.((id) => this.owed(id));
    const bus = ctx.bus;
    bus.on('enemy:death', (e) => this.onKill(e.defId, e.pos, e.rare, e.id));
    bus.on('place:enter', (e) => this.onPlace(e.id));
    bus.on('trigger', (e) => this.onTrigger(e.id));
    bus.on('item:gain', () => this.evaluate());
    bus.on('item:lose', () => this.evaluate());
    bus.on('player:levelup', () => this.evaluate());
  }

  // ===========================================================================================
  // building
  // ===========================================================================================

  private ensure(): boolean {
    if (this.built) return true;
    if (!this.ctx.world) return false;
    this.build();
    return true;
  }

  private build(): void {
    const world = this.ctx.world;
    this.built = true;
    for (const def of NPCS) {
      const view: NpcState = { id: def.id, name: def.name, title: def.title, look: def.look, pos: def.raised === undefined ? snap(world, def.at) : new Vector3(def.at[0], world.groundAt(def.at[0], def.at[1], def.raised), def.at[1]), yaw: def.yaw, marker: null, visible: true };
      this.npcList.push(view);
      this.npcMap.set(def.id, { def, view, idle: 0 });
    }
    for (const def of [...INTERACTABLES, ...COLLECTIBLES, ...HappeningRunner.dynamicDefs()]) {
      const oneShot = def.oneShot ?? ONE_SHOT[def.kind] ?? false;
      const view: Interactable = {
        id: def.id, kind: def.kind, pos: snapInteractable(world, def.kind, def.at, def.raised), radius: def.radius ?? 1.8,
        prompt: def.prompt ?? PROMPT[def.kind] ?? 'Use', enabled: true, used: this.used.has(def.id), visible: !def.happening,
        data: itemLabel(def),
      };
      if (def.deny) view.tells = true;
      if (def.collect) view.data = { ...(view.data ?? {}), collect: def.collect };
      this.iaList.push(view);
      this.iaMap.set(def.id, { def, view, oneShot });
    }
    this.evaluate();
  }

  // ===========================================================================================
  // conditions and helpers
  // ===========================================================================================

  private get level(): number { return this.ctx.progress?.sheet.level ?? 1; }
  private get night(): boolean { return !!this.ctx.world?.env.isNight; }

  private cond(c: Cond | undefined): boolean {
    if (!c) return true;
    const st = (id: string) => this.st.get(id);
    if (c.flag && !this.flagSet.has(c.flag)) return false;
    if (c.flags && !c.flags.every((f) => this.flagSet.has(f))) return false;
    if (c.notFlag && this.flagSet.has(c.notFlag)) return false;
    if (c.done && st(c.done)?.s !== 'done') return false;
    if (c.notDone && st(c.notDone)?.s === 'done') return false;
    if (c.active && !this.isActive(c.active)) return false;
    if (c.step) { const s = st(c.step[0]); if (!s || s.s === 'done' || s.step < c.step[1]) return false; }
    if (c.notStep) { const s = st(c.notStep[0]); if (s && s.s !== 'done' && s.step >= c.notStep[1]) return false; }
    if (c.night && !this.night) return false;
    if (c.day && this.night) return false;
    if (c.lowTide && !((this.ctx.world?.env.lowness ?? 0) > 0.6)) return false;
    if (c.killed && !this.kills.has(c.killed)) return false;
    if (c.items && !c.items.every((i) => this.ctx.progress.has(i))) return false;
    if (c.minLevel && this.level < c.minLevel) return false;
    return true;
  }

  private isActive(id: string): boolean { const s = this.st.get(id)?.s; return s === 'active' || s === 'ready'; }

  private reqMet(def: QuestDef): boolean {
    const r = def.requires;
    if (!r) return true;
    if (r.quests && !r.quests.every((q) => this.st.get(q)?.s === 'done')) return false;
    if (r.flags && !r.flags.every((f) => this.flagSet.has(f))) return false;
    if (r.level && this.level < r.level) return false;
    return true;
  }

  private available(def: QuestDef): boolean { return !this.st.has(def.id) && def.giver !== null && this.reqMet(def); }
  private turnInOf(def: QuestDef): string | null { return def.turnIn === undefined ? def.giver : def.turnIn; }

  private need(o: ObjDef): number { return o.need ?? 1; }
  private have(o: ObjDef, st: QState, i: number): number {
    if (o.kind === 'collect') return o.or && this.flagSet.has(o.or) ? this.need(o) : Math.min(this.need(o), this.ctx.progress.count(o.item));
    if (o.kind === 'flag') return this.flagSet.has(o.flag) ? 1 : 0;
    // a one-of-a-kind foe beaten before the quest was offered still counts (no asking for a second kill)
    if (o.kind === 'kill' && o.past && o.enemies.some((id) => this.kills.has(id))) return this.need(o);
    if (o.kind === 'use' && !o.night) {
      // a chest opened or a forge fed ahead of its step cannot be done again: it counts whenever it was done, or the story would stop there
      const gone = o.ids.filter((id) => { const r = this.iaMap.get(id); return !!r && r.view.used && (o.past || r.oneShot); }).length;
      return Math.min(this.need(o), Math.max(gone, st.c[i] ?? 0));
    }
    return Math.min(this.need(o), st.c[i] ?? 0);
  }
  private stepDone(def: QuestDef, st: QState): boolean {
    const step = def.steps[st.step];
    return !!step && step.objectives.every((o, i) => this.have(o, st, i) >= this.need(o));
  }

  /** how many of a thing the quests in hand still ask for: the shops will not take those */
  private owed(id: ItemId): number {
    let n = 0;
    for (const def of this.defMap.values()) {
      const st = this.st.get(def.id);
      if (!st || st.s === 'done') continue;
      let need = 0;
      for (const g of def.take ?? []) if (g.item === id) need = Math.max(need, g.count ?? 1);
      if (st.s === 'active') for (const o of def.steps[st.step].objectives) if (o.kind === 'collect' && o.item === id) need = Math.max(need, this.need(o));
      n += need;
    }
    return n;
  }

  private inPlace(pos: { x: number; y: number; z: number }, id: PlaceId): boolean {
    const p = placeById(id);
    if (!p) return false;
    if (Math.hypot(pos.x - p.x, pos.z - p.z) > p.r) return false;
    return p.layer === 'deep' ? pos.y < CEIL : pos.y >= CEIL - 2;
  }

  private toast(text: string, kind: 'info' | 'good' | 'warn' | 'loot' | 'title' = 'info'): void { this.ctx.bus.emit('toast', { text, kind }); }
  private sfx(name: SfxName, pos?: Vector3): void { this.ctx.bus.emit('sfx', pos ? { name, pos } : { name }); }

  private give(items: readonly Grant[] | undefined): void {
    for (const g of items ?? []) this.ctx.progress.give(g.item, g.count ?? 1);
  }
  private take(items: readonly Grant[] | undefined): void {
    for (const g of items ?? []) this.ctx.progress.take(g.item, g.count ?? 1);
  }
  private grant(xp: number, dollars: number, items: readonly { item: ItemId; count?: number }[]): void {
    if (xp > 0) this.ctx.progress.addXp(xp);
    if (dollars > 0) this.ctx.progress.addDollars(dollars);
    this.give(items);
  }

  private dirty(): void { this.viewsDirty = true; }

  // ===========================================================================================
  // quest state machine
  // ===========================================================================================

  private zeros(step: StepDef | undefined): number[] { return step ? step.objectives.map(() => 0) : []; }

  private start(def: QuestDef): void {
    if (this.st.has(def.id)) return;
    this.st.set(def.id, { s: 'active', step: 0, c: this.zeros(def.steps[0]), t: 0, low: false });
    for (const f of def.onStart?.flags ?? []) this.flagSet.add(f);
    this.give(def.onStart?.give);
    this.ctx.bus.emit('quest:start', { id: def.id });
    this.sfx('quest_start');
    this.toast(`${def.kind === 'main' ? 'Main quest' : 'New quest'}: ${def.name}`, 'info');
    this.dirty();
  }

  private complete(def: QuestDef): void {
    const st = this.st.get(def.id);
    if (!st || st.s === 'done') return;
    st.s = 'done';
    this.take(def.take);
    const xp = def.rewards.xp ?? Math.round(questXp(def.level) * (def.kind === 'main' ? 1 : 0.5));
    // (what is really paid: a charm the hero has already comes as sand dollars)
    const swaps = (def.rewards.items ?? []).map((r) => this.ctx.progress.giftPay?.(r.item) ?? 0);
    const dollars = (def.rewards.dollars ?? 0) + swaps.reduce((a, b) => a + b, 0), items = (def.rewards.items ?? []).filter((_, i) => !swaps[i]);
    this.grant(xp, def.rewards.dollars ?? 0, def.rewards.items ?? []);
    for (const f of def.rewards.flags ?? []) this.flagSet.add(f);
    this.ctx.bus.emit('quest:complete', { id: def.id, xp, dollars, items });
    this.sfx('quest_done');
    this.toast(`Quest complete: ${def.name}`, 'good');
    if (def.doneToast) this.toast(def.doneToast, 'info');
    if (this.trackedId === def.id) this.trackedId = null;
    this.ctx.bus.emit('save', {});
    this.dirty();
  }

  private finishStep(def: QuestDef, st: QState): void {
    const step = def.steps[st.step];
    const d = step.done;
    if (d) {
      this.take(d.take);
      this.give(d.give);
      for (const f of d.flags ?? []) this.flagSet.add(f);
      if (d.toast) this.toast(d.toast, 'loot');
      if (d.emit) this.ctx.bus.emit('trigger', { id: d.emit });
    }
    if (st.step + 1 < def.steps.length) {
      st.step++;
      st.c = this.zeros(def.steps[st.step]);
      st.t = 0; st.low = false;
      this.ctx.bus.emit('quest:update', { id: def.id });
      this.sfx('quest_step');
      this.toast(`${def.name}: ${def.steps[st.step].text}`, 'info');
    } else if (this.turnInOf(def) === null) {
      this.complete(def);
    } else {
      st.s = 'ready';
      this.ctx.bus.emit('quest:update', { id: def.id });
      this.sfx('quest_step');
      const n = this.npcMap.get(this.turnInOf(def)!);
      this.toast(`${def.name}: return to ${n?.def.name ?? 'the quest giver'}`, 'info');
    }
    this.dirty();
  }

  /** Run the state machine until it settles. Safe to call from inside its own events. */
  private evaluate(): void {
    if (!this.built) return;
    if (this.inEval) { this.evalAgain = true; return; }
    this.inEval = true;
    try {
      for (let guard = 0; guard < 64; guard++) {
        this.evalAgain = false;
        let changed = false;
        for (const def of this.defs) {
          const st = this.st.get(def.id);
          if (!st) {
            if (def.giver === null && this.reqMet(def)) { this.start(def); changed = true; }
            continue;
          }
          if (st.s === 'done') continue;
          if (st.s === 'ready') {
            if (!this.stepDone(def, st)) { st.s = 'active'; changed = true; this.dirty(); }
            continue;
          }
          if (this.stepDone(def, st)) { this.finishStep(def, st); changed = true; }
        }
        if (!changed && !this.evalAgain) break;
      }
    } finally {
      this.inEval = false;
    }
    this.refresh();
    this.dirty();
  }

  private static waypoint(s: StepDef): boolean { return s.objectives.every((o) => o.kind === 'trigger' || o.kind === 'reach'); }

  /**
   * Bump one objective of every active quest that matches. With `skip`, a match in a later
   * step also counts when everything before it is only waypoints (set-piece triggers, places):
   * killing Scuttle proves you boarded his ship even if the boarding trigger never fired.
   */
  private credit(match: (o: ObjDef, def: QuestDef) => boolean, amount = 1, skip = false): void {
    for (const def of this.defs) {
      const st = this.st.get(def.id);
      if (!st || st.s !== 'active') continue;
      if (skip && QuestSystem.waypoint(def.steps[st.step])) {
        let s = st.step;
        while (s < def.steps.length && QuestSystem.waypoint(def.steps[s])) s++;
        if (s > st.step && s < def.steps.length && def.steps[s].objectives.some((o) => match(o, def))) {
          while (st.step < s && st.s === 'active') {
            st.c = def.steps[st.step].objectives.map((o) => this.need(o));
            this.finishStep(def, st);
          }
        }
      }
      if (st.s !== 'active') continue;
      const step = def.steps[st.step];
      let hit = false;
      step.objectives.forEach((o, i) => {
        if (o.kind === 'collect' || o.kind === 'flag') return;
        if ((st.c[i] ?? 0) >= this.need(o)) return;
        if (!match(o, def)) return;
        st.c[i] = Math.min(this.need(o), (st.c[i] ?? 0) + amount);
        hit = true;
      });
      if (hit) { this.ctx.bus.emit('quest:update', { id: def.id }); this.dirty(); }
    }
  }

  // ===========================================================================================
  // events
  // ===========================================================================================

  private onKill(defId: EnemyId, pos: Vector3, rare: boolean, id: number): void {
    this.ensure();
    if (!this.kills.has(defId)) {
      this.kills.add(defId);
      const b = BOUNTIES.find((x) => x.enemyId === defId);
      if (b) {
        this.ctx.bus.emit('bounty:claim', { enemyId: defId, title: b.title });
        this.toast(`Title earned: "${b.title}"`, 'title');
      }
    }
    const night = this.night;
    this.credit((o) => o.kind === 'kill' && o.enemies.includes(defId) && (!o.rare || rare) && (!o.night || night) && (!o.place || this.inPlace(pos, o.place)), 1, true);
    if (!rare) this.coaxRare(defId, pos);
    this.hap.onDeath(id);
    this.enc.onDeath(id);
    this.evaluate();
  }

  /** plain foes beaten while a rare one of their kind is wanted; not saved: a new visit starts the count again */
  private coaxed = new Map<string, number>();
  /** A quest that wants a rare foe is a hunt, not a lottery: enough of the plain ones, and the rare one comes. */
  private coaxRare(defId: EnemyId, pos: Vector3): void {
    for (const def of this.defs) {
      const st = this.st.get(def.id);
      if (!st || st.s !== 'active') continue;
      def.steps[st.step].objectives.forEach((o, i) => {
        if (o.kind !== 'kill' || !o.rare || !o.shows || !o.enemies.includes(defId) || (st.c[i] ?? 0) >= this.need(o)) return;
        const home = def.steps[st.step].marker;
        if (home && 'place' in home && !this.inPlace(pos, home.place)) return;
        const n = (this.coaxed.get(def.id) ?? 0) + 1;
        this.coaxed.set(def.id, n);
        if (n < o.shows.after) return;
        // one is about already: the marker is on it
        if (this.ctx.combat.enemies.some((e) => e.alive && e.rare && e.defId === defId)) return;
        this.coaxed.set(def.id, 0);
        const at = this.openGround(pos);
        this.ctx.combat.spawn(defId, at.x, at.y, at.z, { rare: true, level: Math.max(def.level, this.level - 1) });
        this.sfx('discover');
        this.toast(o.shows.text, 'good');
      });
    }
  }

  private dry = 0;
  /**
   * A hunt never runs dry: the quest in hand wants more of a kind, the hero stands on their ground and none is left
   * there. One beaten on the way in did not count, and the rest came back only to somebody who had gone away.
   */
  private refill(dt: number, p: Vector3): void {
    const v = this.trackedId ? this.st.get(this.trackedId) : undefined, def = this.trackedId ? this.defMap.get(this.trackedId) : undefined;
    const step = v?.s === 'active' ? def!.steps[v.step] : undefined;
    let dry = false;
    step?.objectives.forEach((o, i) => {
      if (o.kind !== 'kill' || this.need(o) < 2 || this.have(o, v!, i) >= this.need(o) || (o.night && !this.night)) return;
      const id = this.huntPlace(o, def!, step), pl = id ? placeById(id) : undefined;
      if (!id || !pl || !this.inPlace(p, id)) return;
      if (this.ctx.combat.enemies.some((e) => e.alive && o.enemies.includes(e.defId) && Math.hypot(e.pos.x - pl.x, e.pos.z - pl.z) < pl.r + 20)) return;
      dry = true;
      if (this.dry + dt >= DRY_AFTER) this.ctx.combat.restock?.(id, o.enemies);
    });
    this.dry = dry && this.dry + dt < DRY_AFTER ? this.dry + dt : 0;
  }

  /** level ground a few metres from a spot, on the same storey, away from the hero's feet; the spot itself if there is none */
  private openGround(c: Vector3): Vector3 {
    const W = this.ctx.world, P = this.ctx.player.pos, turn = this.ctx.rand() * Math.PI * 2;
    for (const r of [9, 7, 5]) for (let i = 0; i < 12; i++) {
      const a = turn + (i / 12) * Math.PI * 2, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, y = W.groundAt(x, z, c.y + 2);
      if (Math.abs(y - c.y) < 1.5 && Math.hypot(x - P.x, z - P.z) > 4) return new Vector3(x, y + 0.2, z);
    }
    return c.clone();
  }

  private onPlace(id: PlaceId): void {
    this.ensure();
    const p = placeById(id);
    if (!p) return;
    if (!this.disc.has(id)) {
      this.disc.add(id);
      this.ctx.bus.emit('place:discover', { id });
      this.ctx.progress.addXp(discoverXp(p));
      this.sfx('discover');
      this.toast(`Discovered: ${p.name}`, 'info');
    }
    if (p.safe && SAFE_SPOTS[id]) this.respawnId = id;
    this.credit((o) => o.kind === 'reach' && o.place === id);
    this.evaluate();
  }

  private onTrigger(id: string): void {
    this.ensure();
    this.credit((o) => o.kind === 'trigger' && o.id === id);
    this.evaluate();
  }

  // ===========================================================================================
  // per frame
  // ===========================================================================================

  step(dt: number): void {
    if (!this.ensure()) return;
    this.hap.step(dt);
    this.enc.step(dt);
    this.pollT += dt;
    if (this.pollT >= 0.25) {
      const pdt = this.pollT;
      this.pollT = 0;
      this.poll(pdt);
    }
    this.refreshT += dt;
    if (this.refreshT >= 0.5) { this.refreshT = 0; this.refresh(); this.dirty(); }
  }

  /**
   * The tracked quest wants the dark, and the hero stands where it wants them: the sun runs down (world/env.ts `dusk`)
   * instead of ten minutes on an empty beach. Not in a fight, and never when they are anywhere else.
   */
  private waitForDark(p: { x: number; y: number; z: number }): void {
    const env = this.ctx.world.env, was = env.dusk;
    const q = this.tracked(), m = q?.clock === 'night' ? q.marker : null;
    env.dusk = !!m && !this.ctx.combat?.inCombat && Math.hypot((m.at?.x ?? m.x) - p.x, (m.at?.z ?? m.z) - p.z) < Math.max(DARK_R, m.area ?? 0) && (m.y < CEIL) === (p.y < CEIL);
    if (env.dusk && !was && !this.toldDark) { this.toldDark = true; this.toast('You sit, and wait for the dark.', 'info'); }
    if (this.night) this.toldDark = false;
  }
  private toldDark = false;

  /** position checks, set-piece fallbacks and timed steps */
  private poll(dt: number): void {
    const ctx = this.ctx, p = ctx.player?.pos;
    if (!p) return;
    const env = ctx.world.env;
    this.waitForDark(p);
    this.refill(dt, p);
    let changed = false;
    for (const def of this.defs) {
      const st = this.st.get(def.id);
      if (!st || st.s !== 'active') continue;
      const step = def.steps[st.step];
      step.objectives.forEach((o, i) => {
        if ((st.c[i] ?? 0) >= this.need(o)) return;
        let ok = false;
        if (o.kind === 'reach') {
          if (o.place) {
            const pl = placeById(o.place);
            ok = !!pl && this.inPlace(p, o.place) && (pl.layer !== 'sea' || ctx.world.layerAt(p.x, p.y, p.z) === 'sea');
          } else if (o.point) {
            const q = snap(ctx.world, o.point.at, this.tmp);
            ok = q.distanceTo(p) < o.point.r;
          }
        } else if (o.kind === 'trigger' && o.alt) {
          const a = o.alt;
          if (a.lowTide && env.lowness > 0.85) ok = true;
          if (a.layer && ctx.world.layerAt(p.x, p.y, p.z) === a.layer) ok = true;
          if (a.place && this.inPlace(p, a.place)) {
            const pl = placeById(a.place)!;
            ok = pl.layer !== 'sea' || ctx.world.layerAt(p.x, p.y, p.z) === 'sea';
          }
          if (a.mode && ctx.player.mode === a.mode) ok = true;
          if (a.near && Math.hypot(p.x - a.near.x, p.z - a.near.z) < a.near.r && p.y >= (a.near.minY ?? -Infinity) && p.y <= (a.near.maxY ?? Infinity)) ok = true;
          if (a.away && Math.hypot(p.x - a.away.x, p.z - a.away.z) > a.away.r) ok = true;
        }
        if (ok) { st.c[i] = this.need(o); changed = true; ctx.bus.emit('quest:update', { id: def.id }); }
      });
      // timed and tide-bound steps
      const lim = step.limit;
      if (lim) {
        const started = st.c.some((c) => c > 0);
        let fail = false;
        if (lim.seconds && started) { st.t += dt; if (st.t > lim.seconds) fail = true; }
        if (lim.tideHigh) {
          if (env.lowness > 0.6) st.low = true;
          else if (st.low && env.lowness < 0.15) fail = true;
        }
        if (fail) { this.resetStep(def, st, lim.failText); changed = true; }
      }
    }
    if (changed) this.evaluate();
  }

  private resetStep(def: QuestDef, st: QState, text: string): void {
    const step = def.steps[st.step];
    st.c = this.zeros(step);
    st.t = 0; st.low = false;
    for (const o of step.objectives) {
      if (o.kind !== 'use') continue;
      for (const id of o.ids) { this.used.delete(id); const r = this.iaMap.get(id); if (r) r.view.used = false; }
    }
    this.sfx('ui_deny');
    this.toast(text, 'warn');
    this.ctx.bus.emit('quest:update', { id: def.id });
    this.dirty();
  }

  /** interactable visibility/enabled and npc markers */
  private refresh(): void {
    if (!this.built) return;
    for (const r of this.iaMap.values()) {
      const { def, view } = r;
      view.used = this.used.has(def.id);
      view.visible = def.happening ? this.hap.shows(def.id) : this.cond(def.visibleWhen);
      view.enabled = view.visible && !(r.oneShot && view.used) && (def.happening ? true : this.cond(def.enabledWhen));
    }
    for (const r of this.npcMap.values()) {
      r.view.visible = this.cond(r.def.visibleWhen);
      r.view.marker = this.npcMarker(r);
    }
  }

  private pendingTalk(def: QuestDef, npcId: string): number {
    const st = this.st.get(def.id);
    if (!st || st.s !== 'active') return -1;
    return def.steps[st.step].objectives.findIndex((o, i) => o.kind === 'talk' && o.npc === npcId && (st.c[i] ?? 0) < 1);
  }

  private npcMarker(r: NpcRec): NpcMarker {
    const id = r.def.id;
    let quest: NpcMarker = null;
    for (const kind of ['main', 'side'] as const) {
      for (const def of this.defs) {
        if (def.kind !== kind) continue;
        const st = this.st.get(def.id);
        if ((st?.s === 'ready' && this.turnInOf(def) === id) || this.pendingTalk(def, id) >= 0) return kind === 'main' ? 'main_turnin' : 'turnin';
        if (!quest && this.available(def) && def.giver === id) quest = kind === 'main' ? 'main' : 'quest';
      }
      if (quest === 'main') return quest;
    }
    if (r.def.bounties && this.unclaimed().length) return 'turnin';
    if (quest) return quest;
    return r.def.shop ? 'shop' : 'talk';
  }

  // ===========================================================================================
  // quest views
  // ===========================================================================================

  quests(): QuestView[] {
    if (!this.ensure()) return [];
    if (this.viewsDirty) this.rebuildViews();
    return this.views;
  }

  private rebuildViews(): void {
    this.viewsDirty = false;
    const out: QuestView[] = [];
    for (const def of this.defs) {
      const v = this.viewOf(def);
      if (v) out.push(v);
    }
    const h = this.hap.view;
    if (h) {
      out.push({
        id: `happening:${h.id}`, name: h.name, kind: 'happening', summary: h.text, step: h.text,
        objectives: [{ text: 'Progress', have: Math.round(h.progress * 100), need: 100, done: h.progress >= 1 }],
        marker: { x: h.x, y: this.groundY(h.x, h.z), z: h.z, label: h.name }, level: this.level, state: 'active',
      });
    }
    this.views = out;
  }

  private viewOf(def: QuestDef): QuestView | null {
    const st = this.st.get(def.id);
    const avail = !st && this.available(def);
    if (!st && !avail) return null;
    const state: QuestView['state'] = st ? st.s : 'available';
    let step = '';
    let objectives: ObjectiveView[] = [];
    if (state === 'available') step = `Talk to ${this.npcMap.get(def.giver!)?.def.name ?? 'someone'}`;
    else if (state === 'done') step = 'Complete';
    else {
      const sd = def.steps[st!.step];
      objectives = sd.objectives.map((o, i) => { const have = this.have(o, st!, i), need = this.need(o); return { text: o.text, have, need, done: have >= need }; });
      step = state === 'ready' ? `Return to ${this.npcMap.get(this.turnInOf(def)!)?.def.name ?? 'the quest giver'}` : sd.text;
    }
    const now = state === 'active' ? this.liveObjective(def, st!) : -1;
    const sd = state === 'active' ? def.steps[st!.step] : null, o = sd?.objectives[now];
    const clock = o && 'night' in o && o.night && !this.night ? 'night' : sd?.limit?.tideHigh ? 'race' : undefined;
    return { id: def.id, name: def.name, kind: def.kind, summary: def.summary, step, objectives, now: now < 0 ? undefined : now, clock, marker: this.markerFor(def, st, state, now), level: def.level, state };
  }

  private groundY(x: number, z: number): number {
    const p = this.ctx.player?.pos;
    if (p && p.y < CEIL) return this.ctx.world.groundAt(x, z, -100);
    const u = this.ctx.world.terrain.upperAt(x, z);
    return u > -Infinity ? u : 0;
  }

  private npcPos(id: string | null): QuestView['marker'] {
    const r = id ? this.npcMap.get(id) : undefined;
    return r ? { x: r.view.pos.x, y: r.view.pos.y, z: r.view.pos.z, label: r.def.name } : null;
  }

  private placeMarker(id: PlaceId): QuestView['marker'] {
    const p = placeById(id) as PlaceDef | undefined;
    if (!p) return null;
    const w = this.ctx.world;
    let y: number;
    if (p.layer === 'deep') y = w.groundAt(p.x, p.z, -100);
    else {
      const u = w.terrain.upperAt(p.x, p.z);
      y = u > -Infinity ? u : p.layer === 'surface' ? 0 : w.groundAt(p.x, p.z, 400);
    }
    // a place whose middle is no place to stand (Driftwood's is a bank) is marked where its work is
    const m = (p as { mark?: readonly [number, number] }).mark;
    if (m && p.layer === 'surface') { const u = w.terrain.upperAt(m[0], m[1]); if (u > -Infinity) return { x: m[0], y: u, z: m[1], label: p.name }; }
    return { x: p.x, y, z: p.z, label: p.name };
  }

  private iaMarker(id: string): QuestView['marker'] {
    const r = this.iaMap.get(id);
    if (!r) return null;
    return { x: r.view.pos.x, y: r.view.pos.y, z: r.view.pos.z, label: (r.view.data?.name as string | undefined) ?? THING[r.def.kind] ?? 'the marked spot' };
  }

  private resolve(m: MarkerRef): QuestView['marker'] {
    if ('npc' in m) return this.npcPos(m.npc);
    if ('place' in m) return this.placeMarker(m.place);
    if ('ia' in m) return this.iaMarker(m.ia);
    const v = snap(this.ctx.world, m.at, this.tmp);
    return { x: v.x, y: v.y, z: v.z, label: m.label };
  }

  /** the last thing each marker pointed at: it keeps to it until something else is clearly nearer */
  private readonly kept = new Map<string, string>();

  /** The nearest of these to the hero, but not flitting between two as they walk: the last choice holds until another is a third nearer. */
  private nearest<C extends { key: string; pos: { x: number; y: number; z: number } }>(slot: string, all: readonly C[]): C | null {
    const p = this.ctx.player?.pos;
    if (!p || all.length < 2) { if (all[0]) this.kept.set(slot, all[0].key); return all[0] ?? null; }
    // the other side of the world's floor is a long way round
    const far = (c: C) => Math.hypot(c.pos.x - p.x, c.pos.z - p.z) + Math.abs(c.pos.y - p.y) + ((c.pos.y < CEIL) !== (p.y < CEIL) ? 300 : 0);
    let best = all[0], bd = far(best);
    for (const c of all) { const d = far(c); if (d < bd) { bd = d; best = c; } }
    const last = all.find((c) => c.key === this.kept.get(slot));
    if (last && far(last) < bd * 1.5 + 3) best = last;
    this.kept.set(slot, best.key);
    return best;
  }

  /** of a set of things to use or pick up, the nearest one left */
  private nextIa(slot: string, ids: readonly string[]): QuestView['marker'] {
    const left = ids.map((id) => this.iaMap.get(id)).filter((r): r is IaRec => !!r && r.view.visible && !r.view.used).map((r) => ({ key: r.def.id, pos: r.view.pos }));
    const pick = this.nearest(slot, left)?.key ?? ids.find((id) => this.iaMap.get(id)?.view.visible) ?? ids[0];
    return pick ? this.iaMarker(pick) : null;
  }

  /** a hunt's ground: the place its foes keep to, ringed on the maps, or a boss's lair (a point) */
  private huntPlace(o: KillObj, def: QuestDef, step: StepDef): PlaceId | null {
    if (o.place ?? o.haunt) return (o.place ?? o.haunt)!;
    if (step.marker && 'place' in step.marker) return step.marker.place;
    const boss = bossById(o.enemies[0]);
    if (boss) return boss.place as PlaceId;
    const homes = (rosterById(o.enemies[0])?.places ?? []) as readonly PlaceId[];
    return homes.find((id) => id === def.area) ?? homes[0] ?? null;
  }

  /** the wanted foe nearest the hero, when one is in reach */
  private wantedFoe(slot: string, o: KillObj): { id: number; name: string; pos: Vector3 } | null {
    const p = this.ctx.player?.pos;
    if (!p) return null;
    const all = (this.ctx.combat?.enemies ?? []).filter((e) => e.alive && o.enemies.includes(e.defId as never) && (!o.rare || e.rare) && (e.pos.y < CEIL) === (p.y < CEIL)
      && Math.hypot(e.pos.x - p.x, e.pos.y - p.y, e.pos.z - p.z) < FOE_REACH && (!o.place || this.inPlace(e.pos, o.place)));
    const c = this.nearest(slot, all.map((e) => ({ key: String(e.id), pos: e.pos, e })));
    return c ? { id: c.e.id, name: c.e.name, pos: c.e.pos } : null;
  }

  private objMarker(o: ObjDef, def: QuestDef, step: StepDef, slot: string): QuestView['marker'] {
    switch (o.kind) {
      case 'talk': return this.npcPos(o.npc);
      case 'use': return this.nextIa(slot, o.ids);
      case 'collect': return o.hint ? this.nextIa(slot, o.hint) : null;
      case 'kill': {
        const foe = this.wantedFoe(slot, o), hunt = this.need(o) > 1 || !!o.rare;
        const id = this.huntPlace(o, def, step), pl = id ? placeById(id) : undefined;
        // a lone boss: its own spot, when the step names one
        const at = !hunt && step.marker ? this.resolve(step.marker) : id ? this.placeMarker(id) : null;
        const area = hunt && pl && at ? { area: pl.r, at: { x: pl.x, z: pl.z } } : null;
        // the Gale-Rider comes with her storm, wherever that is: the mark is on her, or on the storm
        const gale = o.enemies.includes('galeRider') && !foe && (p => !p || p.y > CEIL)(this.ctx.player?.pos) ? this.hap.storm() : null;
        if (gale) return { ...gale, label: this.enemyName('galeRider') };
        if (foe) return { x: foe.pos.x, y: foe.pos.y, z: foe.pos.z, label: foe.name, foe: foe.id, ...area };
        return at && { ...at, ...area };
      }
      case 'reach': return o.mark ? this.resolve(o.mark) : o.place ? this.placeMarker(o.place) : o.point ? this.resolve({ at: o.point.at }) : null;
      case 'trigger': return o.at ? this.resolve(o.at) : o.alt?.place ? this.placeMarker(o.alt.place) : null;
      default: return null;
    }
  }

  /** the objective the tracker is about: the first not done, or the nearest of several foes that can be met in any order */
  private liveObjective(def: QuestDef, st: QState): number {
    const step = def.steps[st.step], left = step.objectives.map((o, i) => ({ o, i })).filter(({ o, i }) => this.have(o, st, i) < this.need(o));
    if (left.length > 1 && left.every(({ o }) => o.kind === 'kill')) {
      const slot = `${def.id}#${st.step}`;
      const c = this.nearest(slot, left.map(({ o, i }) => ({ key: String(i), i, pos: this.objMarker(o, def, step, `${slot}.${i}`) ?? { x: 0, y: 0, z: 0 } })));
      if (c) return c.i;
    }
    return left[0]?.i ?? -1;
  }

  private markerFor(def: QuestDef, st: QState | undefined, state: QuestView['state'], now: number): QuestView['marker'] {
    if (state === 'done') return null;
    if (state === 'available') return this.npcPos(def.giver);
    if (state === 'ready') return this.npcPos(this.turnInOf(def));
    const step = def.steps[st!.step], o = step.objectives[now];
    const m = (o ? this.objMarker(o, def, step, `${def.id}#${st!.step}.${now}`) : null) ?? (step.marker ? this.resolve(step.marker) : null) ?? this.placeMarker(def.area) ?? this.npcPos(def.giver);
    // a fight is called by the foe, wherever its mark stands ("Sail to Bosun Rustjaw", not to the chest behind them)
    if (m && o?.kind === 'kill' && !m.foe && !m.area) m.label = this.enemyName(o.enemies[0]);
    // a bare point in the world has no name
    if (m && !m.label && o) m.label = 'the marker'; // (never the objective's sentence: "Walk to Board the Sandpiper")
    return m;
  }

  tracked(): QuestView | null {
    const all = this.quests();
    if (this.trackedId) {
      const v = all.find((q) => q.id === this.trackedId);
      if (v && v.state !== 'done') return v;
      this.trackedId = null;
    }
    for (const def of MAIN_QUESTS) {
      const v = all.find((q) => q.id === def.id);
      if (v && v.state !== 'done') return v;
    }
    return all.find((q) => q.kind === 'side' && (q.state === 'active' || q.state === 'ready')) ?? null;
  }

  track(id: string): void {
    const s = this.st.get(id);
    if (this.defMap.has(id) && s?.s !== 'done') { this.trackedId = id; this.dirty(); }
  }

  // ===========================================================================================
  // flags
  // ===========================================================================================

  flag(id: string): boolean { return this.flagSet.has(id); }
  setFlag(id: string, value = true): void {
    if (value) this.flagSet.add(id); else this.flagSet.delete(id);
    this.evaluate();
  }

  // ===========================================================================================
  // dialog
  // ===========================================================================================

  talk(npcId: string): DialogView | null {
    if (!this.ensure()) return null;
    const r = this.npcMap.get(npcId);
    if (!r || !r.view.visible) return null;
    this.close();
    this.storyTaken = false;
    this.ctx.bus.emit('dialog:open', { npcId });
    const v = this.root(npcId, false);
    if (!v) this.close();
    return v;
  }

  /** End any conversation at once (the hero died, a cutscene took over). */
  endTalk(): void { this.close(); }

  choose(option: number): DialogView | null {
    const b = this.beat;
    if (!b) { this.close(); return null; }
    if (b.i < b.pages.length - 1) { b.i++; return this.render(); }
    const act = b.actions[option] ?? b.actions[b.actions.length - 1];
    const next = act ? act() : null;
    if (!next) this.close();
    return next;
  }

  skipDialog(): DialogView | null {
    const b = this.beat;
    if (!b) return null;
    b.i = b.pages.length - 1;
    return this.render();
  }

  private close(): void {
    const was = this.dialog !== null || this.beat !== null;
    this.dialog = null;
    this.beat = null;
    if (was) this.ctx.bus.emit('dialog:close', {});
  }

  private show(npcId: string, pages: Pages, options: DialogOption[], actions: Act[], onLast?: () => void, shopId?: string): DialogView {
    this.beat = { npcId, pages: pages.length ? pages : ['...'], i: 0, options, actions, onLast, fired: false, shopId };
    return this.render();
  }

  private render(): DialogView {
    const b = this.beat!;
    const last = b.i >= b.pages.length - 1;
    if (last && !b.fired) { b.fired = true; b.onLast?.(); }
    const npc = this.npcMap.get(b.npcId)!;
    const pg = b.pages[b.i], line = typeof pg === 'string' ? null : pg;
    const view: DialogView = { npcId: b.npcId, speaker: line ? WHO[line.who]?.name ?? npc.def.name : npc.def.name, text: line ? line.say : pg as string, options: last ? b.options : [{ text: 'Next' }], page: { i: b.i, n: b.pages.length } };
    if (line) { view.who = line.who; view.voice = line.id; }
    if (b.shopId && last) view.shopId = b.shopId;
    if (b.offer) { view.offer = b.offer; view.final = b.options; if (b.shopId) view.shopId = b.shopId; }
    this.dialog = view;
    return view;
  }

  /** what a quest on offer is and pays: the same sums complete() grants */
  private offerOf(def: QuestDef): QuestOffer {
    const xp = def.rewards.xp ?? Math.round(questXp(def.level) * (def.kind === 'main' ? 1 : 0.5));
    // (a charm the hero wears already is paid for in sand dollars, and the card says so)
    const pay = (id: ItemId): number => this.ctx.progress.giftPay?.(id) ?? 0;
    const items = def.rewards.items ?? [], dollars = items.reduce((a, g) => a + pay(g.item), def.rewards.dollars ?? 0);
    return { id: def.id, name: def.name, kind: def.kind, level: def.level, summary: def.summary, xp, dollars, items: items.filter((g) => !pay(g.item)).map((g) => ({ item: g.item, count: g.count ?? 1 })) };
  }

  private shopOpt(npc: NpcDef): [DialogOption[], Act[]] {
    if (!npc.shop) return [[], []];
    // the view that offers the wares carries the shop id; choosing it closes the talk so the
    // shop panel can open straight away (a follow-up view would hold the dialog open and block it)
    return [[{ text: 'Let me see your wares', kind: 'shop' }], [() => null]];
  }

  private unclaimed() { return BOUNTIES.filter((b) => this.kills.has(b.enemyId) && !this.claimed.has(b.enemyId)); }

  /** the next thing an npc has to say; chained = we're continuing a conversation */
  private root(npcId: string, chained: boolean): DialogView | null {
    const r = this.npcMap.get(npcId)!;
    const npc = r.def;
    const cont: Act = () => this.root(npcId, true);
    const ordered = [...this.defs].sort(MAIN_FIRST);

    // 1. talk objectives
    for (const def of ordered) {
      const i = this.pendingTalk(def, npcId);
      if (i < 0) continue;
      const st = this.st.get(def.id)!;
      const o = def.steps[st.step].objectives[i] as Extract<ObjDef, { kind: 'talk' }>;
      return this.show(npcId, o.lines, [{ text: 'Okay' }], [cont], () => {
        st.c[i] = 1;
        this.ctx.bus.emit('quest:update', { id: def.id });
        this.evaluate();
      });
    }
    // 2. Pip pays out bounties
    if (npc.bounties) {
      const list = this.unclaimed();
      if (list.length) {
        const sum = list.reduce((a, b) => a + b.reward, 0);
        const text = list.length === 1
          ? `${this.enemyName(list[0].enemyId)}! That one's on the board. ${sum} sand dollars. Want them?`
          : `You've got ${list.length} bounties on the board! ${sum} sand dollars. Want them?`;
        return this.show(npcId, [text], [{ text: 'Pay up!', kind: 'turnin' }, { text: 'Later', kind: 'bye' }], [() => {
          for (const b of list) this.claimBounty(b.enemyId);
          return this.show(npcId, ['There you go. I only took a little bit. For the pen.'], [{ text: 'Thanks, Pip' }], [cont]);
        }, () => null]);
      }
    }
    // 3. turn-ins
    for (const def of ordered) {
      if (this.st.get(def.id)?.s !== 'ready' || this.turnInOf(def) !== npcId) continue;
      return this.show(npcId, def.text.turnin ?? ['Thank you!'], [{ text: 'Thanks!', kind: 'turnin' }], [() => {
        this.complete(def);
        this.evaluate();
        return this.root(npcId, true);
      }]);
    }
    // 4. offers (a vendor's wares stay one tap away while a quest is on offer)
    const [so, sa] = this.shopOpt(npc);
    for (const def of ordered) {
      if (def.giver !== npcId || !this.available(def)) continue;
      this.show(npcId, def.text.offer ?? [def.summary], [{ text: "I'll do it", kind: 'accept' }, ...so, { text: 'Not now', kind: 'bye' }], [() => {
        this.start(def);
        // the one just taken on is the one to show; when it is done the story comes back. (But a favour asked in the
        // same breath as the story's next step does not hide it: Fitch sent the hero to the manta and the tracker to his beach.)
        if (def.kind === 'main') this.storyTaken = true;
        if (def.kind === 'main' || !this.storyTaken) this.trackedId = def.id;
        this.evaluate();
        return def.text.accept ? this.show(npcId, def.text.accept, [{ text: 'On my way' }], [cont]) : cont();
      }, ...sa, () => null], undefined, so.length ? npc.shop : undefined);
      this.beat!.offer = this.offerOf(def);
      return this.render();
    }
    if (chained) return null;
    // 5. reminders
    for (const def of ordered) {
      const st = this.st.get(def.id);
      if (!st || st.s !== 'active' || (def.giver !== npcId && this.turnInOf(def) !== npcId)) continue;
      // a turn-in who did not give the quest does not speak the giver's reminder
      const own = def.giver === npcId || !def.giver;
      return this.show(npcId, (own ? def.text.remind : def.text.remindTurnIn) ?? [def.steps[st.step].text + '.'], [...so, { text: 'Okay', kind: 'bye' }], [...sa, () => null], undefined, npc.shop);
    }
    // 6. what has happened since: the latest news, once
    const news = npc.after?.filter((a) => this.st.get(a.quest)?.s === 'done').pop();
    if (news && !this.flagSet.has(`news:${npcId}:${news.quest}`)) {
      this.setFlag(`news:${npcId}:${news.quest}`);
      return this.show(npcId, news.lines, [...so, { text: 'See you', kind: 'bye' }], [...sa, () => null], undefined, npc.shop);
    }
    // 7. idle chatter
    const pool = this.night && npc.night?.length ? npc.night : npc.idle;
    const pages = pool[r.idle % pool.length];
    r.idle++;
    return this.show(npcId, pages, [...so, { text: 'See you', kind: 'bye' }], [...sa, () => null], undefined, npc.shop);
  }

  private enemyName(id: EnemyId): string { return rosterById(id)?.name ?? bossById(id)?.name ?? id; }

  // ===========================================================================================
  // interactables
  // ===========================================================================================

  use(id: string): void {
    if (!this.ensure()) return;
    const r = this.iaMap.get(id);
    if (!r) return;
    this.refresh();
    const { def, view } = r;
    if (!view.visible || (r.oneShot && view.used)) return;
    const ctx = this.ctx;
    if (!view.enabled) {
      this.toast(def.deny ?? 'Nothing happens.', 'warn');
      this.sfx('ui_deny');
      return;
    }
    if (def.happening) {
      if (this.hap.use(id)) {
        this.sfx('chest_open', view.pos);
        ctx.bus.emit('interact', { id });
        this.refresh(); this.dirty();
      }
      return;
    }
    if (def.take && !def.take.every((g) => ctx.progress.count(g.item) >= (g.count ?? 1))) {
      this.toast(def.deny ?? 'You are missing something.', 'warn');
      this.sfx('ui_deny');
      return;
    }
    this.take(def.take);
    this.grant(def.xp ?? 0, def.dollars ?? 0, def.give ?? []);
    for (const f of def.flags ?? []) this.flagSet.add(f);
    switch (def.kind) {
      case 'tideBell':
        ctx.world.env.callLowTide();
        if (!def.toast) this.toast('The bell tolls. Far above, the planet dips toward the sea...', 'info');
        break;
      case 'campfire':
        ctx.progress.restore();
        if (def.safe && SAFE_SPOTS[def.safe]) this.respawnId = def.safe;
        this.toast("You rest by the fire. Healed up, and this is where you'll wake if you fall.", 'good');
        break;
      case 'bottle':
        this.toast('A message in a bottle!', 'loot');
        break;
      case 'vista': {
        // a view is worth the climb: what lies about it goes on the map
        this.used.add(id);
        const n = this.spied().filter((s) => s.from === id).length;
        this.toast(`${(def.data?.name as string) ?? 'A fine view'}. ${n > 1 ? `You spot ${n} things worth finding: they are on your map.` : n ? 'You spot something worth finding: it is on your map.' : 'You have found all there is to find round here.'}`, 'good');
        break;
      }
      default: break;
    }
    if (def.toast) this.toast(def.toast, def.kind === 'chest' || def.kind === 'cache' ? 'loot' : 'info');
    this.sfx(SFX[def.kind] ?? 'ui_tap', view.pos);
    if (r.oneShot) { this.used.add(id); view.used = true; }
    ctx.bus.emit('interact', { id });
    if (def.collect) this.collected_(def.collect, id);
    if (def.kind === 'chest' || def.kind === 'cache') { const got = spoils(def); if (got) this.toast(`Inside: ${got}.`, 'loot'); }
    const night = this.night;
    this.credit((o) => o.kind === 'use' && o.ids.includes(id) && (!o.night || night), 1, true);
    if (def.emit) ctx.bus.emit('trigger', { id: def.emit });
    this.evaluate();
  }

  private collected_(kind: CollectKind, id: string): void {
    const c = this.collected(kind);
    this.ctx.bus.emit('collect', { kind, id, found: c.found, total: c.total });
    this.sfx('collect');
    if (c.found >= c.total && !this.setsPaid.has(kind)) {
      this.setsPaid.add(kind);
      const s = SET_REWARDS[kind];
      this.grant(0, s.dollars, s.items);
      this.toast(s.toast, 'good');
    }
  }

  /** What the views taken in so far have shown and nobody has picked up yet: chests, caches, bottles, shells. */
  spied(): { id: string; kind: InteractDef['kind']; pos: Vector3; from: string }[] {
    if (!this.ensure()) return [];
    const from = this.collectIds.vista.filter((v) => this.used.has(v)).map((v) => this.iaMap.get(v)).filter((v): v is IaRec => !!v);
    const out: { id: string; kind: InteractDef['kind']; pos: Vector3; from: string }[] = [];
    if (!from.length) return out;
    for (const r of this.iaMap.values()) {
      const k = r.def.kind, p = r.view.pos;
      if (r.def.happening || r.view.used || !r.view.visible || !(k === 'chest' || k === 'cache' || k === 'bottle' || k === 'shell')) continue;
      let best: IaRec | null = null, bd = SPY_R;
      for (const v of from) { const q = v.view.pos, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd && (q.y < CEIL) === (p.y < CEIL)) { bd = d; best = v; } }
      if (best) out.push({ id: r.def.id, kind: k, pos: p, from: best.def.id });
    }
    return out;
  }

  collected(kind: CollectKind): { found: number; total: number } {
    const ids = this.collectIds[kind] ?? [];
    let found = 0;
    for (let i = 0; i < ids.length; i++) if (this.used.has(ids[i])) found++;
    return { found, total: ids.length };
  }

  // ===========================================================================================
  // bounties, happenings, discovery, respawn
  // ===========================================================================================

  bounties(): BountyView[] {
    return BOUNTIES.map((b) => ({ enemyId: b.enemyId, enemyName: this.enemyName(b.enemyId), title: b.title, done: this.kills.has(b.enemyId), claimed: this.claimed.has(b.enemyId), reward: b.reward }));
  }

  claimBounty(enemyId: EnemyId): boolean {
    const b = BOUNTIES.find((x) => x.enemyId === enemyId);
    if (!b || !this.kills.has(enemyId) || this.claimed.has(enemyId)) return false;
    this.claimed.add(enemyId);
    this.ctx.progress.addDollars(b.reward);
    this.sfx('coin');
    this.toast(`Bounty paid: ${b.reward} sand dollars ("${b.title}")`, 'loot');
    this.refresh(); this.dirty();
    return true;
  }

  get happening(): HappeningView | null { return this.hap.view; }

  discovered(place: PlaceId): boolean { return this.disc.has(place); }

  respawnPoint(): { x: number; y: number; z: number; yaw: number } {
    // mid-finale the tide sets you down on the rim of the Throne, facing it, a short walk from the rematch
    const fin = this.questState('mq13_crown');
    if (fin.state === 'active' && fin.step === 3) return { x: 0, y: -204.4, z: 56, yaw: Math.PI };
    const p = this.ctx.player?.pos;
    if (p) for (const r of RETRY) {
      const q = this.questState(r.quest);
      if (q.state === 'active' && q.step === r.step && r.near.some((id) => this.inPlace(p, id))) return { ...r.at };
    }
    const s = SAFE_SPOTS[this.respawnId] ?? SAFE_SPOTS[DEFAULT_SAFE]!;
    return { x: s.x, y: s.y, z: s.z, yaw: s.yaw };
  }

  // ---- extras beyond QuestApi (renderer / debug) ------------------------------------------------

  /** race rings of the running flying-fish race (in order), or null */
  raceRings(): readonly RaceRing[] | null { return this.hap.raceRings(); }
  /** index of the next ring to sail through, -1 when no race */
  nextRing(): number { return this.hap.nextRing(); }
  /** the sky-whale of the running Whale Song happening, or null */
  whale(): WhaleState | null { return this.hap.whale(); }
  /** start a happening by id now (debug / set pieces); optional site id */
  startHappening(id: string, siteId?: string): boolean { if (!this.ensure()) return false; const ok = this.hap.start(id, siteId); this.refresh(); this.dirty(); return ok; }
  /** stop the running happening */
  stopHappening(success = false): void { this.hap.end(success); this.refresh(); this.dirty(); }
  /** titles earned from first kills, in bounty order */
  titles(): string[] { return BOUNTIES.filter((b) => this.kills.has(b.enemyId)).map((b) => b.title); }
  /** a main quest's step in hand is to beat this foe */
  hunts(id: EnemyId): boolean {
    for (const def of MAIN_QUESTS) {
      const st = this.st.get(def.id);
      if (st?.s === 'active' && def.steps[st.step].objectives.some((o, i) => o.kind === 'kill' && o.enemies.includes(id) && this.have(o, st, i) < this.need(o))) return true;
    }
    return false;
  }
  /** quest state for debugging */
  questState(id: string): { state: 'locked' | 'available' | Status; step: number } {
    const s = this.st.get(id);
    if (s) return { state: s.s, step: s.step };
    const d = this.defMap.get(id);
    return { state: d && this.available(d) ? 'available' : 'locked', step: 0 };
  }

  // ===========================================================================================
  // save
  // ===========================================================================================

  serialize(): unknown {
    const quests: Record<string, { s: Status; step: number; c: number[] }> = {};
    for (const [id, s] of this.st) quests[id] = { s: s.s, step: s.step, c: [...s.c] };
    return {
      v: SAVE_VERSION,
      quests,
      flags: [...this.flagSet],
      discovered: [...this.disc],
      used: [...this.used].filter((id) => !this.iaMap.get(id)?.def.happening),
      kills: [...this.kills],
      claimed: [...this.claimed],
      sets: [...this.setsPaid],
      respawn: this.respawnId,
      tracked: this.trackedId,
      happenings: this.hap.serialize(),
    };
  }

  deserialize(data: unknown): void {
    const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    this.close();
    this.st.clear();
    const qs = d.quests && typeof d.quests === 'object' ? d.quests as Record<string, unknown> : {};
    for (const [id, raw] of Object.entries(qs)) {
      const def = this.defMap.get(id);
      if (!def || !raw || typeof raw !== 'object') continue;
      const q = raw as { s?: unknown; step?: unknown; c?: unknown };
      const s: Status = q.s === 'done' || q.s === 'ready' ? q.s : 'active';
      const step = typeof q.step === 'number' ? Math.max(0, Math.min(def.steps.length - 1, Math.floor(q.step))) : 0;
      const n = def.steps[step].objectives.length;
      const c = Array.isArray(q.c) ? q.c.slice(0, n).map((x) => (typeof x === 'number' && isFinite(x) ? x : 0)) : [];
      while (c.length < n) c.push(0);
      this.st.set(id, { s, step, c, t: 0, low: false });
    }
    const reset = <T>(set: Set<T>, vals: T[]) => { set.clear(); for (const v of vals) set.add(v); };
    reset(this.flagSet, strs(d.flags));
    reset(this.disc, strs(d.discovered));
    reset(this.used, strs(d.used));
    reset(this.kills, strs(d.kills));
    reset(this.claimed, strs(d.claimed));
    reset(this.setsPaid, strs(d.sets).filter((k): k is CollectKind => k in this.collectIds));
    this.respawnId = typeof d.respawn === 'string' && SAFE_SPOTS[d.respawn as PlaceId] ? d.respawn as PlaceId : DEFAULT_SAFE;
    this.trackedId = typeof d.tracked === 'string' && this.defMap.has(d.tracked) ? d.tracked : null;
    this.hap.deserialize(d.happenings as { cooldown?: unknown } | undefined);
    for (const r of this.iaMap.values()) r.view.used = this.used.has(r.def.id);
    this.dirty();
    this.evaluate();
  }
}
