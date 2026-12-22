// Progression: sheet, xp, inventory, gear, charms, consumables, shops, loot, save.

import { MAX_LEVEL, killXp, xpToNext } from '../../data/balance';
import { ITEMS, MELEE_WEAPONS, RANGED_WEAPONS, SWORD_TIERS, itemById, type ItemId, type MeleeId, type RangedId, type WeaponId } from '../../data/items';
import { bossById } from '../../data/roster';
import type { Buff, DamageKind, PlayerSheet, ProgressApi, ShopEntry, SimContext, SimEvents } from '../api';
import { rollLoot } from './loot';
import { parseSave, SAVE_VERSION, type ProgressSave } from './save';
import { applySheet, emptyTotals, newSheet, sumFx, type Totals } from './sheet';
import {
  BAG_CAP, BURN_SECONDS, CHARM_SELL, CHARM_TEXT, CONSUMABLE_SELL, CONSUMABLE_TEXT, CONSUMABLES, CONSUME_COOLDOWN, HEAL_COOLDOWN,
  MATERIAL_PRICE, SHOPS, SWORD_TIER_BONUS, VALUE, WEAPON_POWER, XP_MULT, giftDollars, kindOf,
  type CharmId, type ConsumableId, type Fx,
} from './tables';

export { LOOT, rollLoot, dollarCurve } from './loot';
export { CHARM_FX, CHARM_TEXT, CONSUMABLES, SHOPS, VALUE, MATERIAL_PRICE, WEAPON_POWER, XP_MULT } from './tables';

/** Charm hooks other systems read (combat for burn/chain, spawner for rares). */
export interface ProgressMods {
  /** fraction of each player hit's damage dealt again as 'fire' over burnSeconds (Ember Coal: 0.3) */
  readonly burnOnHit: number;
  readonly burnSeconds: number;
  /** extra jumps for CombatApi.chain (Stormglass Bead: +2) */
  readonly chainBonus: number;
  /** multiplier on 'shock'/'bolt' damage the player deals (Stormglass Bead: 1.25) */
  readonly shockPower: number;
  /** rare spawn chance = RARE_CHANCE * (1 + rareBonus) (Abyss Lure: 1.5, i.e. 2.5x) */
  readonly rareBonus: number;
  /** multiplier on loot sand dollars (applied here already; for display) */
  readonly dollarMult: number;
}

export interface ProgressExtras {
  readonly mods: ProgressMods;
  /** seconds left before the next consumable (healing waits longer), and that wait's length */
  readonly consumeCooldown: number;
  readonly consumeCooldownMax: number;
  /** 0..1 of the wait left before this consumable can be used (quick-slot ring) */
  cooldownOf(id: ItemId): number;
  /** lifetime xp */
  readonly totalXp: number;
  /** effect line for charms and consumables (bag / shop UI), '' otherwise */
  effectText(id: ItemId): string;
  /** what a gift of `id` pays instead, when the hero has it already (0: it is simply given) */
  giftPay(id: ItemId): number;
  /** how many the shops may take: what the quests in hand still ask for is kept back */
  spare(id: ItemId): number;
  /** true if this boss/elite already gave its first-kill drop */
  firstKilled(defId: string): boolean;
  /** XP a kill of this level/kind is worth to the player right now */
  killReward(level: number, flags: { rare: boolean; elite: boolean; boss: boolean }): number;
}

export type Progress = ProgressApi & ProgressExtras;

interface ActiveBuff extends Buff { fx: Fx }

const swordTierFor = (level: number) => {
  let t = 0;
  for (let i = 0; i < SWORD_TIERS.length; i++) if (level >= SWORD_TIERS[i].level) t = i;
  return t;
};
const isMelee = (id: string): id is MeleeId => (MELEE_WEAPONS as readonly string[]).includes(id);
const isRanged = (id: string): id is RangedId => (RANGED_WEAPONS as readonly string[]).includes(id);
const nameOf = (id: ItemId) => itemById(id)?.name ?? id;
const UNIQUE_KINDS = new Set(['weapon', 'key', 'charm', 'boat']);

class ProgressImpl implements Progress {
  readonly sheet: PlayerSheet = newSheet();
  readonly buffs: ActiveBuff[] = [];
  private items = new Map<ItemId, number>();
  private _melee: MeleeId = 'driftSword';
  private _ranged: RangedId | null = null;
  private _charms: [ItemId | null, ItemId | null] = [null, null];
  private totals: Totals = emptyTotals();
  private firsts = new Set<string>();
  private cooldown = 0;
  /** healing has its own, longer wait: a fight is won by dodging, not by out-drinking the boss */
  private healCd = 0;
  /** the difficulty's hand on healing (sim/combat setDifficulty): what a heal gives back, and the wait after it */
  healMul = 1; healWaitMul = 1;
  private _totalXp = 0;
  private subscribed = false;
  private readonly _mods = { burnOnHit: 0, burnSeconds: BURN_SECONDS, chainBonus: 0, shockPower: 1, rareBonus: 0, dollarMult: 1 };

  constructor(private ctx: SimContext) {
    this.newGame();
    this.subscribe();
  }

  // ---------------------------------------------------------------------------
  // plumbing

  private subscribe() {
    if (this.subscribed || !this.ctx.bus) return;
    this.subscribed = true;
    this.ctx.bus.on('enemy:death', (e) => this.onDeath(e));
  }
  private emit<K extends keyof SimEvents>(name: K, e: SimEvents[K]) {
    this.ctx.bus?.emit(name, e);
  }
  private rand() {
    return this.ctx.rand ? this.ctx.rand() : Math.random();
  }

  private newGame() {
    this.items.clear();
    this.items.set('driftSword', 1);
    this.items.set('coconut', 3);
    this._melee = 'driftSword';
    this._ranged = null;
    this._charms = [null, null];
    this.buffs.length = 0;
    this.firsts.clear();
    this.cooldown = 0; this.healCd = 0;
    this._totalXp = 0;
    Object.assign(this.sheet, newSheet());
    this.recompute();
  }

  private recompute() {
    const t = sumFx(this.totals, this._charms, this.buffs.map((b) => b.fx));
    applySheet(this.sheet, t);
    const m = this._mods;
    m.burnOnHit = t.burnOnHit;
    m.chainBonus = t.chainBonus;
    m.shockPower = 1 + t.shockPower;
    m.rareBonus = t.rareBonus;
    m.dollarMult = 1 + t.dollars;
  }

  // ---------------------------------------------------------------------------
  // extras

  get mods(): ProgressMods { return this._mods; }
  get consumeCooldown() { return Math.max(this.cooldown, this.healCd); }
  get consumeCooldownMax() { return this.healCd > this.cooldown ? HEAL_COOLDOWN * this.healWaitMul : CONSUME_COOLDOWN; }
  cooldownOf(id: ItemId): number {
    const def = CONSUMABLES[id as ConsumableId];
    const heals = !!def && (!!def.heal || !!def.buff?.fx.regen);
    return heals && this.healCd > this.cooldown ? this.healCd / (HEAL_COOLDOWN * this.healWaitMul) : this.cooldown / CONSUME_COOLDOWN;
  }
  get totalXp() { return this._totalXp; }
  effectText(id: ItemId): string {
    const k = kindOf(id);
    if (k === 'charm') return CHARM_TEXT[id as CharmId] ?? '';
    if (k === 'consumable') return CONSUMABLE_TEXT[id as ConsumableId] ?? '';
    return '';
  }
  firstKilled(defId: string) { return this.firsts.has(defId); }

  // ---------------------------------------------------------------------------
  // tick

  step(dt: number): void {
    this.subscribe();
    if (dt <= 0) return;
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.healCd > 0) this.healCd = Math.max(0, this.healCd - dt);

    const s = this.sheet;
    if (s.hp > 0 && s.hp < s.maxHp) {
      let rate = this.totals.regen;
      if (this.totals.regenIdle > 0 && !this.ctx.combat?.inCombat) rate += this.totals.regenIdle;
      if (rate > 0) s.hp = Math.min(s.maxHp, s.hp + rate * s.maxHp * dt);
    }

    let expired = false;
    for (let i = this.buffs.length - 1; i >= 0; i--) {
      const b = this.buffs[i];
      b.remaining -= dt;
      if (b.remaining <= 0) {
        this.buffs.splice(i, 1);
        expired = true;
      }
    }
    if (expired) this.recompute();

  }

  // ---------------------------------------------------------------------------
  // xp and levels

  get swordTier() { return swordTierFor(this.sheet.level); }

  addXp(n: number): void {
    n = Math.round(n);
    if (!(n > 0)) return;
    this._totalXp += n;
    const s = this.sheet;
    if (s.level < MAX_LEVEL) {
      s.xp += n;
      while (s.level < MAX_LEVEL && s.xp >= xpToNext(s.level)) {
        s.xp -= xpToNext(s.level);
        const tierBefore = swordTierFor(s.level);
        s.level++;
        this.recompute();
        s.hp = s.maxHp;
        this.emit('player:levelup', { level: s.level });
        this.emit('sfx', { name: 'levelup' });
        this.emit('toast', { text: `Level ${s.level}!`, kind: 'title' });
        const tier = swordTierFor(s.level);
        if (tier !== tierBefore) this.emit('toast', { text: `Your sword grows: ${SWORD_TIERS[tier].name}`, kind: 'loot' });
      }
      if (s.level >= MAX_LEVEL) s.xp = 0;
      s.xpNext = xpToNext(s.level);
    }
    this.emit('player:xp', { amount: n, total: this._totalXp });
  }

  /** XP a kill is worth to the player right now. */
  killReward(level: number, flags: { rare: boolean; elite: boolean; boss: boolean }): number {
    let mult: number = flags.boss ? XP_MULT.boss : flags.elite ? XP_MULT.elite : flags.rare ? XP_MULT.rare : 1;
    if (level <= this.sheet.level - XP_MULT.lowLevelGap) mult *= XP_MULT.lowLevel;
    return Math.round(killXp(level) * mult);
  }

  private onDeath(e: SimEvents['enemy:death']) {
    this.addXp(this.killReward(e.level, e));
    const named = !!bossById(e.defId);
    const first = named && !this.firsts.has(e.defId);
    if (named) this.firsts.add(e.defId);
    const drop = rollLoot(e, first, () => this.rand(), (id) => this.has(id), this._mods.dollarMult);
    this.emit('loot:drop', { pos: e.pos, dollars: drop.dollars, items: drop.items });
    for (const it of drop.items) {
      const k = kindOf(it.id);
      this.give(it.id, it.count, k === 'material' || k === 'consumable');
    }
    if (drop.dollars > 0) this.addDollars(drop.dollars);
  }

  // ---------------------------------------------------------------------------
  // inventory

  count(id: ItemId): number { return this.items.get(id) ?? 0; }
  has(id: ItemId): boolean { return this.count(id) > 0; }

  give(id: ItemId, count = 1, silent = false): void {
    const kind = kindOf(id);
    if (!kind || !(count > 0)) return;
    count = Math.floor(count);
    const had = this.count(id);
    const unique = UNIQUE_KINDS.has(kind);
    const cap = unique ? 1 : kind === 'consumable' ? BAG_CAP : 9999;
    const next = Math.min(cap, had + count);
    if (next === had) {
      // a gift the hero has already is paid for, never swallowed
      const pay = kind === 'charm' || kind === 'boat' ? giftDollars(id) : 0;
      if (pay > 0) { this.addDollars(pay); this.emit('toast', { text: `You have a ${nameOf(id)} already: ${pay} sand dollars for this one.`, kind: 'loot' }); }
      return;
    }
    this.items.set(id, next);
    this.emit('item:gain', { id, count: next - had, silent });

    if (had === 0 && kind === 'weapon') {
      this.emit('toast', { text: `New weapon: ${nameOf(id)}`, kind: 'loot' });
      if (isRanged(id) && this._ranged === null) this.equip('ranged', id);
    } else if (had === 0 && kind === 'charm') {
      this.emit('toast', { text: `New charm: ${nameOf(id)}`, kind: 'loot' });
      if (this._charms[0] === null) this.equip('charm1', id);
      else if (this._charms[1] === null) this.equip('charm2', id);
    }
  }

  take(id: ItemId, count = 1): boolean {
    count = Math.floor(count);
    if (!(count > 0)) return false;
    const had = this.count(id);
    if (had < count) return false;
    const left = had - count;
    if (left > 0) this.items.set(id, left);
    else this.items.delete(id);
    this.emit('item:lose', { id, count });
    if (left === 0) {
      if (this._melee === id) this.setSlot('melee', 'driftSword');
      if (this._ranged === id) this.setSlot('ranged', null);
      if (this._charms[0] === id) this.setSlot('charm1', null);
      if (this._charms[1] === id) this.setSlot('charm2', null);
    }
    return true;
  }

  addDollars(n: number): void {
    n = Math.round(n);
    if (!(n > 0)) return;
    this.sheet.dollars += n;
    this.emit('dollars', { amount: n, total: this.sheet.dollars });
  }

  spend(n: number): boolean {
    n = Math.round(n);
    if (!(n >= 0) || this.sheet.dollars < n) return false;
    if (n === 0) return true;
    this.sheet.dollars -= n;
    this.emit('dollars', { amount: -n, total: this.sheet.dollars });
    return true;
  }

  inventory(): { id: ItemId; count: number }[] {
    const out: { id: ItemId; count: number }[] = [];
    for (const it of ITEMS) {
      const c = this.count(it.id);
      if (c > 0) out.push({ id: it.id, count: c });
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // equipment

  get melee() { return this._melee; }
  get ranged() { return this._ranged; }
  get charms(): readonly [ItemId | null, ItemId | null] { return this._charms; }

  equip(slot: 'melee' | 'ranged' | 'charm1' | 'charm2', id: ItemId | null): boolean {
    if (slot === 'melee') {
      if (id === null || !isMelee(id) || !this.has(id)) return false;
    } else if (slot === 'ranged') {
      if (id !== null && (!isRanged(id) || !this.has(id))) return false;
    } else if (slot === 'charm1' || slot === 'charm2') {
      if (id !== null) {
        if (kindOf(id) !== 'charm' || !this.has(id)) return false;
        const other = this._charms[slot === 'charm1' ? 1 : 0];
        if (other === id) return false;
      }
    } else return false;
    this.setSlot(slot, id);
    return true;
  }

  private setSlot(slot: 'melee' | 'ranged' | 'charm1' | 'charm2', id: ItemId | null) {
    const cur = slot === 'melee' ? this._melee : slot === 'ranged' ? this._ranged : this._charms[slot === 'charm1' ? 0 : 1];
    if (cur === id) return;
    if (slot === 'melee') this._melee = id as MeleeId;
    else if (slot === 'ranged') this._ranged = id as RangedId | null;
    else this._charms[slot === 'charm1' ? 0 : 1] = id;
    if (slot === 'charm1' || slot === 'charm2') this.recompute();
    this.emit('item:equip', { slot, id });
    this.emit('sfx', { name: 'equip' });
  }

  ownedWeapons(kind: 'melee' | 'ranged'): WeaponId[] {
    const list: readonly WeaponId[] = kind === 'melee' ? MELEE_WEAPONS : RANGED_WEAPONS;
    return list.filter((w) => this.has(w));
  }

  weaponPower(id: WeaponId): number {
    const base = WEAPON_POWER[id] ?? 1;
    return id === 'driftSword' ? base * (1 + SWORD_TIER_BONUS * this.swordTier) : base;
  }

  // ---------------------------------------------------------------------------
  // health

  mitigate(raw: number, kind: DamageKind): number {
    if (!(raw > 0)) return 0;
    const t = this.totals;
    const env = kind === 'fall' || kind === 'drown';
    if (!env && t.dodge > 0 && this.rand() < t.dodge) return 0;
    let dmg = raw;
    if (!env) dmg *= 1 - this.sheet.armor;
    if ((kind === 'shock' || kind === 'bolt') && t.shockResist > 0) dmg *= 1 - Math.min(0.9, t.shockResist);
    this.sheet.hp = Math.max(0, this.sheet.hp - dmg);
    return dmg;
  }

  heal(n: number): void {
    const s = this.sheet;
    if (!(n > 0) || s.hp >= s.maxHp) return;
    const amount = Math.min(n, s.maxHp - s.hp);
    s.hp += amount;
    this.emit('player:heal', { amount });
  }

  restore(): void {
    this.sheet.hp = this.sheet.maxHp;
  }

  consume(id: ItemId): boolean {
    if (kindOf(id) !== 'consumable' || !this.has(id) || this.cooldown > 0) return false;
    const def = CONSUMABLES[id as ConsumableId];
    const s = this.sheet;
    if (!def || s.hp <= 0) return false;
    const heals = !!def.heal || !!def.buff?.fx.regen;
    if (heals && (s.hp >= s.maxHp || this.healCd > 0)) return false;
    if (def.breath && this.ctx.player && !this.ctx.player.submerged) return false;

    this.take(id, 1);
    this.cooldown = CONSUME_COOLDOWN;
    if (heals) this.healCd = HEAL_COOLDOWN * this.healWaitMul;
    if (def.heal) {
      this.heal(def.heal * s.maxHp * this.healMul);
      this.emit('sfx', { name: 'heal' });
    }
    if (def.buff) {
      const b = this.buffs.find((x) => x.id === def.buff!.id);
      if (b) b.remaining = b.duration;
      else {
        const { id: bid, name, icon, duration, fx } = def.buff;
        this.buffs.push({ id: bid, name, icon, duration, remaining: duration, fx });
      }
      this.recompute();
      this.emit('sfx', { name: def.buff.fx.regen ? 'heal' : 'collect' });
    }
    if (def.breath) {
      this.emit('trigger', { id: 'breath:refill' });
      this.emit('sfx', { name: 'bubbles' });
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // shops

  private price(id: ItemId, override?: number) {
    return override ?? VALUE[id] ?? 0;
  }

  shop(shopId: string): ShopEntry[] {
    const list = SHOPS[shopId];
    if (!list) return [];
    return list.map((it) => {
      const price = this.price(it.id, it.price);
      const unique = UNIQUE_KINDS.has(kindOf(it.id) ?? '');
      const owned = this.has(it.id);
      const stock = unique ? (owned ? 0 : 1) : Math.max(0, BAG_CAP - this.count(it.id));
      const e: ShopEntry = { id: it.id, price, stock, owned, canAfford: this.sheet.dollars >= price };
      if (it.requires && !this.has(it.requires)) e.requires = it.requires;
      // breath is no use to somebody who never needs one
      if (it.id === 'bubbleweed' && this.has('breather')) e.useless = true;
      return e;
    });
  }

  buy(shopId: string, index: number): boolean {
    const it = SHOPS[shopId]?.[index];
    if (!it) return false;
    const entry = this.shop(shopId)[index];
    if (entry.requires || entry.stock <= 0 || !this.spend(entry.price)) {
      this.emit('sfx', { name: 'ui_deny' });
      return false;
    }
    this.give(it.id, 1);
    this.emit('sfx', { name: 'coin' });
    return true;
  }

  /** what a gift of `id` pays instead, when the hero has it already (0: it is simply given) */
  giftPay(id: ItemId): number {
    const k = kindOf(id);
    return (k === 'charm' || k === 'boat') && this.has(id) ? giftDollars(id) : 0;
  }

  private owed: (id: ItemId) => number = () => 0;
  holdFor(owed: (id: ItemId) => number): void { this.owed = owed; }
  spare(id: ItemId): number { return Math.max(0, this.count(id) - this.owed(id)); }

  sellPrice(id: ItemId): number {
    const k = kindOf(id);
    if (k === 'material') return MATERIAL_PRICE[id] ?? 1;
    if (k === 'consumable') return Math.max(1, Math.floor((VALUE[id] ?? 0) * CONSUMABLE_SELL));
    if (k === 'charm' && id !== 'charmCrown') return Math.floor((VALUE[id] ?? 0) * CHARM_SELL);
    return 0;
  }

  sell(id: ItemId, count = 1): boolean {
    const price = this.sellPrice(id);
    count = Math.floor(count);
    if (price <= 0 || count > this.spare(id) || !(count > 0) || !this.take(id, count)) return false;
    this.addDollars(price * count);
    this.emit('sfx', { name: 'coin' });
    return true;
  }

  // ---------------------------------------------------------------------------
  // persistence

  serialize(): ProgressSave {
    const items: Record<string, number> = {};
    for (const [id, c] of this.items) items[id] = c;
    const s = this.sheet;
    return {
      v: SAVE_VERSION,
      level: s.level,
      xp: s.xp,
      totalXp: this._totalXp,
      hpFrac: s.maxHp > 0 ? s.hp / s.maxHp : 1,
      dollars: s.dollars,
      items,
      melee: this._melee,
      ranged: this._ranged,
      charms: [this._charms[0], this._charms[1]],
      buffs: this.buffs.map((b) => ({ id: b.id, remaining: b.remaining })),
      firsts: [...this.firsts],
    };
  }

  deserialize(data: unknown): void {
    const p = parseSave(data);
    if (!p) return;
    this.items = p.items;
    if (!this.has('driftSword')) this.items.set('driftSword', 1);
    // caps
    for (const [id, c] of this.items) {
      const k = kindOf(id)!;
      if (UNIQUE_KINDS.has(k) && c > 1) this.items.set(id, 1);
    }
    const s = this.sheet;
    s.level = p.level;
    s.xp = p.level >= MAX_LEVEL ? 0 : Math.min(p.xp, xpToNext(p.level) - 1);
    s.dollars = p.dollars;
    this._totalXp = Math.max(p.totalXp, s.xp);
    this._melee = p.melee && this.has(p.melee) ? p.melee : 'driftSword';
    this._ranged = p.ranged && this.has(p.ranged) ? p.ranged : null;
    const c0 = p.charms[0] && this.has(p.charms[0]) ? p.charms[0] : null;
    const c1 = p.charms[1] && this.has(p.charms[1]) && p.charms[1] !== c0 ? p.charms[1] : null;
    this._charms = [c0, c1];
    this.buffs.length = 0;
    for (const b of p.buffs) {
      const def = Object.values(CONSUMABLES).find((c) => c.buff?.id === b.id)?.buff;
      if (def) this.buffs.push({ id: def.id, name: def.name, icon: def.icon, duration: def.duration, remaining: Math.min(b.remaining, def.duration), fx: def.fx });
    }
    this.firsts = new Set(p.firsts);
    this.cooldown = 0; this.healCd = 0;
    s.maxHp = 0; // skip hp-fraction carry-over in applySheet
    this.recompute();
    s.hp = p.hpFrac > 0 ? s.maxHp * p.hpFrac : s.maxHp;
  }
}

export function createProgress(ctx: SimContext): Progress {
  return new ProgressImpl(ctx);
}
