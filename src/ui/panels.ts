// Full-screen panels: bag, journal (quests, bounties, collection), map, shop, menu, notes.

import './panels.css';
import type { Game } from '../game/game';
import type { Progress } from '../sim/progress';
import { itemById, type ItemId } from '../data/items';
import { RARITY_CSS, rarityOf } from '../sim/progress/rarity';
import { PLACES as PLACE_LIST, CEIL, ISLES, type PlaceDef } from '../world/layout';

type PlaceId = (typeof PLACE_LIST)[number]['id'];
const PLACES = PLACE_LIST as readonly (PlaceDef & { id: PlaceId })[];
import { SKILLS } from '../game/actions';
import { drawBell, drawCross } from './chart';
import { icon } from './icons';
import { h, onTap, questMarker, type Hud } from './hud';
import { worldPaused } from '../game/pause-logic';
import { escTop, hapRecord, kitRows, type EscTop } from './frames';
import { KIT } from '../game/combat/kit';
import { HAPPENINGS } from '../sim/quests/content/happenings';
import { livePortrait } from './portrait';
import type { Box } from './layout';
import { Fog, FOG_KEY, FOG_N, HALF, SIGHT, clampView, drawArea, drawHeight, heightOf, fitScale, openView, declutter, drawBoat, heard, legendFor, whereLine, type MapLabel, pan, placeLabel, realmAt, toScreen, zoomAt, type Realm, type View } from './mapLogic';
import { aimPort, difficultyPort, storage } from './ports';
import { DEFAULTS, SECTIONS, SETTINGS_KEY, SUB_SCALE, TEXT_SCALE, rangeText, readSettings, stepRange, type AimPort, type DifficultyPort, type Settings } from './settings';
import { CON_HEX, conColor } from '../data/balance';
import { compareRows, inSlot, slotFor, verdict, withItem, type Gear, statSheet } from './compare';
import { applySheet, emptyTotals, sumFx } from '../sim/progress/sheet';
import type { Fx } from '../sim/progress/tables';
import type { PlayerSheet, QuestView, ShopEntry } from '../sim/api';
import { WISHABLE, pickWish, wishFlag } from '../sim/progress/wish';
import { FITTINGS, fittingById } from '../data/fittings';
import { fittingDelta } from '../sim/progress/economy';
import { BOAT_TUNING } from '../game/boat';

type Kind = 'bag' | 'journal' | 'map' | 'menu' | 'shop' | 'board';
const esc = (s: string) => s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));

export class Panels {
  private back: HTMLElement | null = null;
  private kind: Kind | null = null;
  private tab = 0;
  private selItem: ItemId | null = null;
  private selQuest: string | null = null;
  private shopId = '';
  private sig = '';
  private note: HTMLElement | null = null;
  settings: Settings = { ...DEFAULTS };
  /** how hard the fights are, and how aiming answers: each section shows once its system hands its port over */
  difficulty: DifficultyPort | null = null; aim: AimPort | null = null;
  /** Save & Quit to the title (src/front/front.ts sets it) */
  onQuit: (() => void) | null = null;

  constructor(private g: Game, private hud: Hud) {
    try { this.settings = readSettings(localStorage.getItem(SETTINGS_KEY)); } catch { /* storage blocked */ }
    this.aim = aimPort(g); this.difficulty = difficultyPort(g.combat, storage());
    this.applySettings();
    hud.onMenu = (k) => this.toggle(k);
    hud.onShop = (id) => { this.shopId = id; this.shopSel = -1; this.open('shop'); };
    g.bus.on('interact', (e) => {
      const it = g.quests.interactables.find((i) => i.id === e.id);
      if (!it) return;
      if (it.kind === 'bountyBoard') this.open('board');
      else if ((it.kind === 'sign' || it.kind === 'bottle') && typeof it.data?.text === 'string') this.showNote(it.kind === 'sign' ? 'It reads' : 'A letter in a bottle', it.data.text as string, (it.data.voice as string | undefined) ?? null);
    });
    addEventListener('keydown', (e) => { if (this.note && !e.repeat && (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) { this.closeNote(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    // Esc does one thing: what is on top as the key goes down, before the talk box or the chat dock take it
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat) this.escAt = this.escNow(); }, true);
  }

  private escAt: EscTop | null = null;
  private escNow(): EscTop {
    const g = this.g, ui = g.ui;
    return escTop({ note: !!this.note, panel: !!this.kind, dialog: !!g.quests.dialog, chat: !!ui.querySelector('.chat.focus'), dead: g.systems.dead, cine: this.hud.cine && !this.kind });
  }
  /** Esc (or the pad's menu button): close the top panel, else open the menu (src/ui/frames.ts escTop). */
  private esc(): void {
    const top = this.escAt ?? this.escNow();
    this.escAt = null;
    if (top === 'note') this.closeNote();
    else if (top === 'panel') this.close();
    else if (top === 'menu') this.open('menu');
    // a conversation, the chat dock and the death card answer Esc themselves
  }

  get isOpen(): boolean { return this.kind !== null || this.note !== null; }

  /** the recorded voices (src/audio/speech.ts), once the story is attached */
  voices: { volume: number } | null = null;
  applySettings(): void {
    const s = this.settings, g = this.g;
    g.audio?.setVolume(s.master / 5, s.music / 5, s.sfx / 5);
    if (this.voices) this.voices.volume = s.voice / 5;
    g.input.sens = 0.55 + s.sens * 0.15;
    this.hud.lefty = s.lefty === 1;
    g.cam.shakeK = s.shake / 5;
    g.ui.style.setProperty('--t', String(TEXT_SCALE[s.text]));
    g.ui.style.setProperty('--sub', String(SUB_SCALE[s.subs]));
    g.ui.classList.toggle('nosubs', s.subs === 0);
    const rs = s.quality >= 3 ? 1 : s.quality === 2 ? 0.85 : 0.68;
    if (g.gfx.resScale !== rs) { g.gfx.resScale = rs; g.gfx.resize(); }
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* private mode */ }
  }

  toggle(k: 'bag' | 'map' | 'journal' | 'menu'): void {
    if (this.note) { this.closeNote(); return; }
    if (this.kind === k || (k === 'menu' && this.kind)) this.close(); else this.open(k);
  }

  open(k: Kind): void {
    // (nor while a scene has the hero: its skip button lies over the close button)
    if (this.g.quests.dialog || this.g.systems.dead || this.g.director.holds) return;
    this.close(true);
    this.kind = k; this.tab = 0; this.sig = '';
    this.back = h('h pn-back', '', this.g.ui); this.back.dataset.ui = '';
    this.g.input.releasePointer();
    this.g.bus.emit('sfx', { name: 'ui_open' });
    this.hud.menuOpen = true;
    this.g.paused = true;
    this.render();
  }
  close(silent = false): void {
    if (!this.kind) return;
    this.back?.remove(); this.back = null; this.kind = null;
    this.hud.menuOpen = false; this.g.paused = false;
    if (!silent) this.g.bus.emit('sfx', { name: 'ui_close' });
  }

  /** the voice of the letter being read (src/game/story/story.ts reads it aloud) */
  noteVoice: string | null = null;

  showNote(kicker: string, text: string, voice: string | null = null): void {
    this.closeNote();
    this.noteVoice = voice;
    this.note = h('h pn-back', `<div class="note"><div class="k">${esc(kicker)}</div><div class="t">${esc(text)}</div><div class="c">${this.touchy() ? 'tap to close' : 'E to close'}</div></div>`, this.g.ui); this.note.dataset.ui = '';
    this.hud.menuOpen = true;
    this.g.input.releasePointer();
    onTap(this.note, () => this.closeNote());
  }
  private closeNote(): void { this.note?.remove(); this.note = null; this.noteVoice = null; if (!this.kind) this.hud.menuOpen = false; }

  /** Called every frame: handles hotkeys and live refresh. */
  update(): void {
    const I = this.g.input;
    // every panel, note and conversation holds the world still (lane F, P5)
    this.g.paused = worldPaused({ panel: this.kind, note: this.note !== null, talking: this.g.quests.dialog !== null });
    // no panel hotkeys over the title, the sail-in or a cinematic
    const cine = this.hud.cine && !this.kind;
    if (!cine && I.pressedUi('bag')) this.toggle('bag');
    if (!cine && I.pressedUi('journal')) this.toggle('journal');
    if (!cine && I.pressedUi('map')) this.toggle('map');
    if (!cine && I.pressedUi('menu')) this.esc();
    this.escAt = null;
    if (this.kind === 'map') this.drawMap();
    this.keepFog(this.g.paused ? 0.016 : 1 / 60);
    if (this.kind === 'shop' || this.kind === 'bag') { const s = String(this.g.progress.sheet.dollars) + this.g.progress.inventory().length; if (s !== this.sig && this.sig) this.render(); this.sig = s; }
  }

  // ---- rendering ----------------------------------------------------------------------
  private frame(title: string, tabs: [string, string][], cash = false): { body: HTMLElement } {
    const b = this.back!; b.innerHTML = '';
    const p = h('pnl', '', b);
    const head = h('pn-h', '', p);
    if (tabs.length) {
      const t = h('tabs', '', head);
      tabs.forEach(([name, ic], i) => { const e = h('tab' + (i === this.tab ? ' sel' : ''), icon(ic) + `<span>${name}</span>`, t); onTap(e, () => { this.tab = i; this.g.bus.emit('sfx', { name: 'ui_tap' }); this.render(); }); });
    } else h('ttl', esc(title), head);
    if (cash) h('cash', icon('ui-dollar') + `<span>${this.g.progress.sheet.dollars}</span>`, head);
    const x = h('xbtn', icon('ui-close'), head); onTap(x, () => this.close());
    return { body: h('pn-b', '', p) };
  }

  private render(): void {
    if (!this.back) return;
    switch (this.kind) {
      case 'bag': this.renderBag(); break;
      case 'journal': this.renderJournal(); break;
      case 'board': this.renderBounties(this.frame('Bounty Board', []).body, true); break;
      case 'map': this.renderMap(); break;
      case 'shop': this.renderShop(); break;
      case 'menu': this.renderMenu(); break;
      default: break;
    }
  }

  private tile(id: ItemId | null, count: number, sel: boolean, equipped: boolean, parent: HTMLElement, onPick: (() => void) | null): HTMLElement {
    const it = id ? itemById(id) : null;
    const t = h(`tile ${it ? it.kind + ' rar' : 'empty'}${sel ? ' sel' : ''}`, it ? icon(it.icon) + (count > 1 ? `<div class="n">${count}</div>` : '') + (equipped ? `<div class="e">${icon('ui-check')}</div>` : '') : '', parent);
    if (it) t.style.setProperty('--rar', RARITY_CSS[rarityOf(it.id)]);
    if (onPick) onTap(t, onPick);
    return t;
  }

  private renderBag(): void {
    const g = this.g, P = g.progress as Progress, S = P.sheet;
    const { body } = this.frame('', [['Bag', 'ui-bag'], ['Hero', 'ui-star']], true);
    if (this.tab === 1) {
      const sc = h('scroll', '', body); sc.dataset.scroll = '';
      const c = h('card', '', sc);
      const stat = (k: string, v: string) => h('stat', `<span>${k}</span><b>${v}</b>`, c);
      stat('Level', String(S.level)); stat('Experience', S.xpNext === Infinity ? 'MAX' : `${S.xp} / ${S.xpNext}`); stat('Health', `${Math.ceil(S.hp)} / ${S.maxHp}`);
      stat('Attack', String(Math.round(S.attack * P.weaponPower(P.melee)))); stat('Armour', Math.round(S.armor * 100) + '%'); stat('Critical hits', Math.round(S.critChance * 100) + '% for ×' + S.critMult.toFixed(1));
      stat('Breath', P.has('breather') ? 'Unlimited' : Math.round(S.breathMax) + ' s'); stat('Sand dollars', String(S.dollars));
      const sk = SKILLS[g.actions.skillId]; stat('Weapon skill', `${sk.name} (${sk.cd}s)`);
      // the kit: every ability, its one job in a fight, and how to use it (lane F2's src/game/combat/kit.ts)
      h('sub', 'Your kit', sc);
      const kc = h('card kit', '', sc);
      for (const k of kitRows(KIT, g.actions.skillId, P.ranged)) h('kr', `<div><b>${esc(k.name)}</b><i class="role">${esc(k.role)}</i></div>${k.tip ? `<span>${esc(k.tip)}</span>` : ''}`, kc);
      const t = g.quests.titles();
      h('sub', `Titles earned · ${t.length}`, sc);
      h('card muted', t.length ? t.map(esc).join(' · ') : 'Beat something new to earn your first title.', sc);
      return;
    }
    body.classList.add('bagb');
    const inv = P.inventory();
    if (!this.selItem || !P.has(this.selItem)) this.selItem = P.melee;
    // the hero as they stand, with the four slots round them (src/ui/portrait.ts)
    const doll = h('doll card', '', body);
    const cv = h('pv', '', doll, 'canvas') as HTMLCanvasElement;
    livePortrait(g, cv);
    const slot = (cls: string, label: string, id: ItemId | null) => {
      const s = h('dsl ' + cls, '', doll);
      this.tile(id, 1, id !== null && id === this.selItem, false, s, id ? () => { this.selItem = id; this.g.bus.emit('sfx', { name: 'ui_tap' }); this.render(); } : null);
      h('dl', label, s);
    };
    slot('s1', 'Melee', P.melee); slot('s2', 'Ranged', P.ranged); slot('s3', 'Charm', P.charms[0]); slot('s4', 'Charm', P.charms[1]);
    // tap the numbers for all of them, each with what it does
    const nums = h('dst sh' + (this.statsOpen ? ' sel' : ''), `<span>Lv <b>${S.level}</b></span><span>${icon('ui-heart')}<b>${S.maxHp}</b></span><span>${icon('slash')}<b>${Math.round(S.attack * P.weaponPower(P.melee))}</b></span><span>${icon('ui-target')}<b>${Math.round(S.armor * 100)}%</b></span><span class="q">?</span>`, doll);
    nums.title = 'What these mean';
    onTap(nums, () => { this.statsOpen = !this.statsOpen; g.bus.emit('sfx', { name: 'ui_tap' }); this.render(); });
    h('dhint', 'Drag to turn', doll);
    // everything carried
    const mid = h('bagc', '', body);
    h('sub', `Everything you carry · ${this.touchy() ? 'tap a chosen thing again' : 'right-click'} to wear it`, mid);
    const sc = h('scroll', '', mid); sc.dataset.scroll = '';
    const grid = h('grid', '', sc);
    const order = ['weapon', 'charm', 'consumable', 'key', 'boat', 'material'];
    inv.sort((a, b) => order.indexOf(itemById(a.id)?.kind ?? '') - order.indexOf(itemById(b.id)?.kind ?? ''));
    for (const it of inv) {
      const equipped = it.id === P.melee || it.id === P.ranged || P.charms.includes(it.id);
      const t = this.tile(it.id, it.count, it.id === this.selItem, equipped, grid, () => {
        // a second tap on the chosen thing puts it on: equip in one tap from the comparison
        if (this.selItem === it.id && !equipped && this.quickEquip(it.id)) { this.render(); return; }
        this.selItem = it.id; this.statsOpen = false; this.g.bus.emit('sfx', { name: 'ui_tap' }); this.render();
      });
      t.addEventListener('contextmenu', (e) => { e.preventDefault(); if (this.quickEquip(it.id)) { this.selItem = it.id; this.render(); } });
      // its name under it: no tap to find out what a shell is (playtest 2, #9)
      h('nm', esc(itemById(it.id)?.name ?? ''), t);
    }
    const side = h('cmp card', '', body); side.dataset.scroll = '';
    if (this.statsOpen) this.renderStats(side); else this.renderCompare(side, this.selItem);
  }

  /** the bag's side card shows the hero's numbers, not the chosen thing */
  private statsOpen = false;
  private renderStats(det: HTMLElement): void {
    const P = this.g.progress as Progress, S = P.sheet;
    h('nm', 'Your stats', det);
    for (const r of statSheet(S, P.weaponPower(P.melee))) h('srow', `<div><span>${r.name}</span><b>${r.value}</b></div><small>${r.what}</small>`, det);
    h('srow', `<div><span>Level ${S.level}</span><b>${S.xpNext === Infinity ? 'as high as it goes' : `${S.xp} / ${S.xpNext} XP`}</b></div><small>Quests give the most. Foes far below you give less, and hit you less hard.</small>`, det);
    onTap(h('sbtn alt', 'Back', h('acts', '', det)), () => { this.statsOpen = false; this.render(); });
  }

  private touchy(): boolean { return this.g.ui.classList.contains('touch'); }

  /** Put a weapon or charm on in one go (a free charm slot first). True if it was put on. */
  private quickEquip(id: ItemId): boolean {
    const P = this.g.progress as Progress, def = itemById(id);
    if (!def) return false;
    const slot = slotFor(def.kind, P.ownedWeapons('melee').includes(id as never), this.gear());
    return slot !== null && P.equip(slot, id);
  }
  private gear(): Gear { const P = this.g.progress as Progress; return { melee: P.melee, ranged: P.ranged, charms: P.charms }; }

  /** The sheet the hero would have wearing `gear` (src/sim/progress/sheet.ts, the game's own sums). */
  private sheetWith(gear: Gear): PlayerSheet {
    const P = this.g.progress as Progress, s = { ...P.sheet };
    const fx = (P.buffs as readonly { fx?: Fx }[]).map((b) => b.fx).filter((f): f is Fx => !!f);
    applySheet(s, sumFx(emptyTotals(), [...gear.charms] as (ItemId | null)[], fx));
    return s;
  }

  /** The side-by-side: what is worn now against the chosen thing, the change stat by stat, and one tap to put it on. */
  private renderCompare(det: HTMLElement, id: ItemId, shop: { e: ShopEntry; i: number } | null = null): void {
    const P = this.g.progress as Progress, def = itemById(id)!, gear = this.gear();
    const melee = P.ownedWeapons('melee').includes(id as never);
    const slot = slotFor(def.kind, melee, gear), cur = slot ? (inSlot(slot, gear) as ItemId | null) : null;
    const worn = cur === id || P.charms.includes(id);
    const name = (x: ItemId) => esc(itemById(x)!.name) + (x === 'driftSword' && P.swordTier > 0 ? ` <small>form ${P.swordTier + 1}</small>` : '');
    const acts = () => h('acts', '', det);
    const btn = (parent: HTMLElement, label: string, fn: () => void, alt = false) => { const b = h('sbtn' + (alt ? ' alt' : ''), label, parent); onTap(b, () => { fn(); this.render(); }); };
    const sellRow = (a: HTMLElement) => {
      const sp = P.sellPrice(id);
      const spare = P.spare(id);
      if (sp > 0 && !P.charms.includes(id) && spare > 0) {
        btn(a, `Sell +${sp}`, () => { P.sell(id, 1); }, true);
        if (spare > 1) btn(a, `Sell ${spare < P.count(id) ? spare : 'all'} +${sp * spare}`, () => { P.sell(id, spare); }, true);
      }
    };
    if (!slot || worn || !(def.kind === 'weapon' || def.kind === 'charm')) {
      // one thing: worn gear, something to eat, a key item or a material
      const top = h('one', '', det);
      this.tile(id, 1, false, false, top, null);
      h('', `<div class="nm">${name(id)}</div><div class="tag">${worn ? 'Worn' : shop && def.kind === 'boat' ? 'For the Sandpiper' : def.kind === 'consumable' ? `${P.count(id)} in the bag` : def.kind === 'key' || def.kind === 'boat' ? 'Kept forever' : def.kind}</div>`, top);
      h('muted', esc(def.desc), det);
      const fx = P.effectText(id);
      if (fx) h('fx', esc(fx), det);
      if (worn && def.kind === 'weapon' && melee) { const sk = SKILLS[this.g.actions.skillId]; h('fx', `Skill: ${esc(sk.name)}, every ${sk.cd} s`, det); }
      if (shop) { this.shopActs(det, shop); return; }
      const a = acts();
      if (def.kind === 'charm' && worn) { const at = P.charms.indexOf(id); btn(a, 'Take off', () => P.equip(at === 0 ? 'charm1' : 'charm2', null), true); }
      else if (def.kind === 'consumable') btn(a, P.effectText(id) ? 'Use' : 'Eat', () => { P.consume(id); });
      sellRow(a);
      return;
    }
    // two things side by side
    const pa = def.kind === 'weapon' ? (cur ? P.weaponPower(cur as never) : 0) : P.weaponPower(P.melee);
    const pb = def.kind === 'weapon' ? P.weaponPower(id as never) : P.weaponPower(P.melee);
    const after = withItem(gear, slot, id);
    const rows = compareRows(this.sheetWith(gear), pa, this.sheetWith(after), pb);
    const v = verdict(rows);
    const two = h('two', '', det);
    const side = (x: ItemId | null, k: string) => { const c = h('side', '', two); this.tile(x, 1, false, false, c, null); h('', `<div class="k">${k}</div><div class="nm">${x ? name(x) : 'Nothing'}</div>${x && P.effectText(x) ? `<div class="fx">${esc(P.effectText(x))}</div>` : ''}`, c); };
    side(cur, slot === 'melee' ? 'In hand' : slot === 'ranged' ? 'At the hip' : 'Worn');
    h('arr', icon('ui-chevron'), two);
    side(id, v === 'better' ? 'Upgrade' : v === 'worse' ? 'Downgrade' : v === 'mixed' ? 'A trade' : 'This');
    two.dataset.v = v;
    const tb = h('rows', '', det);
    if (!rows.length) h('muted', def.kind === 'weapon' ? 'The same strength: it fights differently.' : 'No change to the numbers.', tb);
    for (const r of rows) h(`crow ${r.sign > 0 ? 'up' : r.sign < 0 ? 'down' : ''}`, `<span>${r.name}</span><i>${r.from}</i><i>${icon('ui-chevron')}</i><b>${r.to}</b><em>${r.delta}</em>`, tb);
    if (def.kind === 'weapon' && melee) {
      const was = SKILLS[this.g.actions.skillId], next = SKILLS[id === 'driftSword' ? (P.swordTier >= 2 ? 'wave' : 'whirl') : id === 'anchor' ? 'drop' : 'storm'];
      if (next && was && next !== was) h(`crow`, `<span>Skill</span><i>${esc(was.name)}</i><i>${icon('ui-chevron')}</i><b>${esc(next.name)}</b><em></em>`, tb);
    }
    h('muted', esc(def.desc), det);
    if (shop) { this.shopActs(det, shop); return; }
    const a = acts();
    if (def.kind === 'charm' && P.charms[0] && P.charms[1]) {
      for (const [k, s] of [[0, 'charm1'], [1, 'charm2']] as const) btn(a, `Swap for ${esc(itemById(P.charms[k]!)!.name)}`, () => P.equip(s, id));
    } else btn(a, def.kind === 'charm' ? 'Wear' : 'Equip', () => P.equip(slot, id));
    sellRow(a);
  }

  private renderJournal(): void {
    const g = this.g;
    const { body } = this.frame('', [['Quests', 'ui-quest'], ['Bounties', 'ui-skull'], ['Finds', 'ui-compass']]);
    if (this.tab === 1) return this.renderBounties(body, false);
    if (this.tab === 2) {
      const sc = h('scroll', '', body); sc.dataset.scroll = '';
      h('sub', 'Collections', sc);
      const c = h('card', '', sc);
      for (const [k, name] of [['bottle', 'Messages in bottles'], ['shell', 'Golden shells'], ['vista', 'Vistas'], ['cache', 'Hidden caches']] as const) { const r = g.quests.collected(k); h('stat', `<span>${name}</span><b>${r.found} / ${r.total}</b>`, c); }
      h('sub', 'Places discovered', sc);
      const pl = h('card muted', '', sc);
      const seen = PLACES.filter((p) => g.quests.discovered(p.id));
      pl.innerHTML = `<b style="color:#fff">${seen.length} / ${PLACES.length}</b><br>` + seen.map((p) => esc(p.name)).join(' · ');
      this.journalHappenings(sc);
      return;
    }
    const all = g.quests.quests().filter((q) => q.kind !== 'bounty' && (q.state === 'active' || q.state === 'ready' || q.state === 'done'));
    const live = all.filter((q) => q.state !== 'done'), done = all.filter((q) => q.state === 'done');
    const tracked = g.quests.tracked()?.id;
    if (!this.selQuest || !all.some((q) => q.id === this.selQuest)) this.selQuest = tracked ?? live[0]?.id ?? null;
    const list = h('scroll', '', body); list.dataset.scroll = '';
    const row = (q: (typeof all)[number]) => {
      const r = h(`row ${q.state === 'done' ? 'done dim' : q.kind}${q.id === this.selQuest ? ' sel' : ''}`, `<div class="ri">${icon(q.state === 'done' ? 'ui-check' : q.state === 'ready' ? 'ui-quest-done' : 'ui-quest')}</div><div class="rt"><b>${esc(q.name)}</b><span>${q.state === 'done' ? 'Complete' : esc(q.step)}</span></div><div class="rr">${q.id === tracked ? icon('ui-target') : ''}Lv ${q.level}</div>`, list);
      onTap(r, () => { this.selQuest = q.id; this.render(); });
    };
    if (!live.length) h('muted', 'No quests under way. Talk to people with a mark over their head.', list);
    live.forEach(row);
    if (done.length) { h('sub', 'Finished', list); done.forEach(row); }
    const q = all.find((x) => x.id === this.selQuest);
    if (q) {
      const d = h('qd card scroll', `<h3>${esc(q.name)}</h3><p>${esc(q.summary)}</p>` + (q.state !== 'done' ? `<div class="sub">Now</div><p>${esc(q.step)}</p>` + this.questWhere(q) + (q.objectives.length < 2 && !((q.objectives[0]?.need ?? 0) > 1) ? [] : q.objectives).map((o) => `<div class="ob${o.done ? ' done' : ''}">${o.done ? '✓' : '•'} ${esc(o.text)}${o.need > 1 ? ` ${Math.min(o.have, o.need)}/${o.need}` : ''}</div>`).join('') : ''), body); d.dataset.scroll = '';
      if (q.state !== 'done' && q.id !== tracked) { const b = h('sbtn', 'Track this quest', d); b.style.marginTop = '10px'; b.style.display = 'inline-block'; onTap(b, () => { g.quests.track(q.id); this.render(); }); }
    }
  }

  /** Where a quest under way points, from the hero: the place, how far, which way, and the route's next leg if it is the tracked one. */
  private questWhere(q: QuestView): string {
    const g = this.g, tracked = q.id === g.quests.tracked()?.id, m = tracked ? questMarker(g, q) : q.marker;
    if (!m) return '';
    const p = g.player.pos, at = g.world.placeAt(m.x, m.y, m.z);
    let near: (typeof PLACES)[number] | null = null, nd = Infinity;
    for (const x of PLACES) { const d = Math.hypot(x.x - m.x, x.z - m.z); if (d < nd && (x.layer === 'deep') === (m.y < CEIL - 2)) { nd = d; near = x; } }
    const name = at ? at.name : near && nd < near.r * 1.6 ? `near ${near.name}` : null;
    const way = tracked ? this.hud.wayNow : null;
    return `<div class="sub">Where</div><p class="where">${icon('ui-compass')}<span>${esc(whereLine(name, m.x - p.x, m.z - p.z))}${way ? `<br><b>${esc(way)}</b>` : ''}</span></p>`;
  }

  /** The journal's happenings: wins counted, and each kind met, won or lost (flags from src/game/life/calls.ts). */
  private journalHappenings(sc: HTMLElement): void {
    const r = hapRecord(HAPPENINGS, (f) => this.g.quests.flag(f));
    h('sub', 'Happenings', sc);
    const c = h('card', '', sc);
    if (!r.any) { h('muted', 'Nothing has happened to you yet. When a pillar of light goes up, go and see.', c); return; }
    h('stat', `<span>Happenings won</span><b>${r.wins}</b>`, c);
    for (const x of r.rows) {
      const met = x.won || x.lost;
      h(`stat hap${met ? '' : ' dim'}`, `<span>${met ? esc(x.name) : '???'}</span><b class="${x.won ? 'won' : x.lost ? 'lost' : ''}">${x.won && x.lost ? 'Won, and lost once' : x.won ? 'Won' : x.lost ? 'Lost' : 'Not yet met'}</b>`, c);
    }
  }

  private renderBounties(body: HTMLElement, atBoard: boolean): void {
    const g = this.g, list = g.quests.bounties();
    const sc = h('scroll', '', body); sc.dataset.scroll = '';
    const done = list.filter((b) => b.done).length;
    h('muted', `${done} of ${list.length} creatures bested. ${atBoard ? 'Claim your rewards, and your titles.' : 'Claim rewards at the bounty board in Castaway Camp.'}`, sc).style.marginBottom = '8px';
    const sorted = [...list].sort((a, b) => Number(b.done && !b.claimed) - Number(a.done && !a.claimed) || Number(a.claimed) - Number(b.claimed));
    for (const b of sorted) {
      const r = h(`row${b.claimed ? ' dim done' : ''}`, `<div class="ri">${icon(b.claimed ? 'ui-check' : 'ui-skull')}</div><div class="rt"><b>${b.done ? esc(b.title) : '???'}</b><span>First ${esc(b.enemyName)} beaten</span></div><div class="rr"></div>`, sc);
      const rr = r.querySelector('.rr') as HTMLElement;
      if (b.done && !b.claimed && atBoard) { const c = h('sbtn', `${icon('ui-dollar')}`.replace('<svg', '<svg style="width:1em;height:1em;vertical-align:-0.12em"') + ' ' + b.reward, rr); onTap(c, () => { g.quests.claimBounty(b.enemyId); this.render(); }); }
      else rr.innerHTML = b.claimed ? 'Claimed' : icon('ui-dollar') + b.reward;
    }
  }

  /** the shelf's chosen thing, by its place in the shop's list */
  private shopSel = -1;

  /** Buy it, or save up for it: the foot of the shop's side card. */
  private shopActs(det: HTMLElement, { e, i }: { e: ShopEntry; i: number }): void {
    const g = this.g, P = g.progress as Progress, it = itemById(e.id)!, a = h('acts', '', det);
    if (e.stock <= 0) { h('muted', e.owned ? (it.kind === 'boat' ? 'Fitted.' : 'Yours already.') : 'Your bag is full of these.', a); return; }
    if (e.requires) { h('nd', `Needs ${esc(itemById(e.requires as ItemId)?.name ?? '')} first`, a); return; }
    const short = e.price - P.sheet.dollars;
    if (short <= 0) onTap(h('sbtn', `Buy for ${e.price}`, a), () => { if (P.buy(this.shopId, i)) this.render(); });
    else h('nd', `${short} sand dollars short`, a);
    if (!WISHABLE.includes(e.id) || short <= 0) return;
    const w = pickWish((x) => P.has(x), P.sheet.level, (f) => g.quests.flag(f)), on = w?.id === e.id;
    if (on) h('muted', 'You are saving for this.', a);
    else onTap(h('sbtn alt', 'Save up for this', a), () => {
      for (const id of WISHABLE) if (g.quests.flag(wishFlag(id))) g.quests.setFlag(wishFlag(id), false);
      g.quests.setFlag(wishFlag(e.id)); g.bus.emit('sfx', { name: 'ui_tap' }); this.render();
    });
  }

  private renderShop(): void {
    const g = this.g, P = g.progress as Progress;
    // Buy, then Fittings for the Sandpiper, then Sell; what is chosen stands beside the shelf with what it would change
    const all = P.shop(this.shopId), isFit = (id: ItemId) => itemById(id)?.kind === 'boat';
    const tabs: [string, string][] = [];
    if (!all.length || all.some((e) => !isFit(e.id))) tabs.push(['Buy', 'ui-dollar']);
    if (all.some((e) => isFit(e.id))) tabs.push(['Fittings', 'ui-sail']);
    tabs.push(['Sell', 'ui-bag']);
    if (this.tab >= tabs.length) this.tab = 0;
    const tab = tabs[this.tab][0];
    const { body } = this.frame('', tabs, true);
    if (tab !== 'Sell') {
      body.classList.add('shopb');
      const shelf = all.map((e, i) => ({ e, i })).filter(({ e }) => isFit(e.id) === (tab === 'Fittings') && !e.useless);
      const sc = h('scroll', '', body); sc.dataset.scroll = '';
      if (!shelf.length) { h('muted', 'Nothing for sale today.', sc); return; }
      const wish = pickWish((x) => P.has(x), P.sheet.level, (f) => g.quests.flag(f));
      const pick = shelf.find((s) => s.i === this.shopSel) ?? shelf.find((s) => s.e.id === wish?.id) ?? shelf.find((s) => s.e.stock > 0 && !s.e.requires) ?? shelf[0];
      for (const s of shelf) {
        const { e, i } = s, it = itemById(e.id)!, sold = e.stock <= 0, need = e.requires ? itemById(e.requires as ItemId)?.name ?? '' : '';
        const n = it.kind === 'consumable' && P.count(e.id) > 0 ? `You have ${P.count(e.id)}` : '';
        const line = sold ? (e.owned ? (it.kind === 'boat' ? 'Fitted' : 'Yours') : 'Bag full') : need ? `Needs ${need}` : wish?.id === e.id ? 'Saving for this' : n || P.effectText(e.id) || fittingDelta(e.id, (id) => P.has(id as ItemId), BOAT_TUNING.top)[0] || '';
        const r = h(`row shelf${sold ? ' dim' : ''}${s === pick ? ' sel' : ''}`, `<div class="tile ${it.kind}">${icon(it.icon)}</div><div class="rt"><b>${esc(it.name)}</b><span>${esc(line)}</span></div><div class="rr">${sold ? icon('ui-check') : `<span class="pr${e.canAfford && !need ? '' : ' far'}">${icon('ui-dollar')}${e.price}</span>`}</div>`, sc);
        onTap(r, () => { this.shopSel = i; g.bus.emit('sfx', { name: 'ui_tap' }); this.render(); });
      }
      const side = h('cmp card', '', body); side.dataset.scroll = '';
      if (isFit(pick.e.id)) this.renderFitting(side, pick); else this.renderCompare(side, pick.e.id, pick);
      return;
    }
    const sc = h('scroll', '', body); sc.dataset.scroll = '';
    const inv = P.inventory().filter((it) => P.sellPrice(it.id) > 0 && P.spare(it.id) > 0 && it.id !== P.charms[0] && it.id !== P.charms[1]);
    if (!inv.length) h('muted', 'Nothing in your bag that a trader wants.', sc);
    for (const e of inv) {
      const it = itemById(e.id)!;
      const r = h('row', `<div class="tile ${it.kind}" style="width:calc(var(--s)*40px);height:calc(var(--s)*40px);padding:calc(var(--s)*4px)">${icon(it.icon)}</div><div class="rt"><b>${esc(it.name)} ×${e.count}</b><span>${esc(it.desc)}</span></div><div class="rr"></div>`, sc);
      const rr = r.querySelector('.rr') as HTMLElement;
      const b = h('sbtn alt', `+${P.sellPrice(e.id)}`, rr); onTap(b, () => { if (P.sell(e.id, 1)) this.render(); });
      const spare = P.spare(e.id);
      if (spare > 1) { const every = h('sbtn alt', spare < e.count ? String(spare) : 'All', rr); onTap(every, () => { if (P.sell(e.id, spare)) this.render(); }); }
    }
  }

  /** A fitting beside the one in its place now, and what the Sandpiper would do with it. */
  private renderFitting(det: HTMLElement, shop: { e: ShopEntry; i: number }): void {
    const P = this.g.progress as Progress, id = shop.e.id, def = fittingById(id)!, it = itemById(id)!;
    if (shop.e.owned) { this.renderCompare(det, id, shop); return; }
    const now = [...FITTINGS].filter((f) => f.slot === def.slot && f.slot !== 'first' && P.has(f.id as ItemId)).sort((a, b) => b.level - a.level)[0];
    const two = h('two', '', det);
    const side = (x: ItemId | null, k: string) => { const c = h('side', '', two); this.tile(x, 1, false, false, c, null); h('', `<div class="k">${k}</div><div class="nm">${x ? esc(itemById(x)!.name) : def.slot === 'first' ? 'As she is' : 'Nothing'}</div>`, c); };
    side((now?.id as ItemId | undefined) ?? null, 'Fitted'); h('arr', icon('ui-chevron'), two); side(id, 'Upgrade');
    two.dataset.v = 'better';
    const rows = h('rows', '', det);
    for (const l of fittingDelta(id, (x) => P.has(x as ItemId), BOAT_TUNING.top)) {
      const m = /^(.*?) (\S+) → (.+)$/.exec(l);
      if (m) h('crow up', `<span>${esc(m[1])}</span><i>${esc(m[2])}</i><i>${icon('ui-chevron')}</i><b>${esc(m[3])}</b><em></em>`, rows);
      else h('fx', esc(l), rows);
    }
    h('muted', esc(it.desc), det);
    this.shopActs(det, shop);
  }

  // ---- the map: realm tabs, the fog of discovery, pins, a legend, pan and pinch (src/ui/mapLogic.ts)
  private mapCanvas: HTMLCanvasElement | null = null;
  private mapInfo: HTMLElement | null = null;
  private mapView: View = { cx: 0, cz: 0, zoom: 1 };
  private mapPick: { x: number; z: number; title: string; sub: string; text: string } | null = null;
  /** on opening: fit what has been explored (and the hero) to the pane, once its size is known */
  private mapFit = false;
  private realm(): Realm { return (['surface', 'sea', 'deep'] as const)[this.tab] ?? 'surface'; }

  private renderMap(): void {
    const g = this.g, p = g.player.pos;
    if (this.sig !== 'map') {
      // open on the realm the hero is in, centred on them
      const r = realmAt(p.y, CEIL, p.y < -3 ? 'sea' : undefined);
      this.tab = r === 'deep' ? 2 : r === 'sea' ? 1 : 0; this.sig = 'map';
      this.mapView = { cx: p.x, cz: p.z, zoom: 1.6 }; this.mapPick = null; this.mapFit = true;
    }
    const { body } = this.frame('', [['Surface', 'ui-map'], ['Sea', 'ui-dive'], ['Dry Deep', 'ui-down']]);
    body.classList.add('mapb');
    const w = h('mapw', '<canvas></canvas>', body); w.dataset.scroll = '';
    this.mapCanvas = w.querySelector('canvas');
    const tools = h('mtools', '', w);
    const tool = (ic: string, title: string, fn: () => void) => { const b = h('mt', icon(ic), tools); b.title = title; onTap(b, fn); };
    const zoomBy = (f: number) => { const c = this.mapCanvas!; this.mapView = zoomAt(this.mapView, c.clientWidth, c.clientHeight, f, c.clientWidth / 2, c.clientHeight / 2); };
    tool('ui-plus', 'Zoom in', () => zoomBy(1.5));
    tool('ui-minus', 'Zoom out', () => zoomBy(1 / 1.5));
    tool('ui-target', 'Find me', () => { const q = g.player.pos, c = this.mapCanvas!; this.mapView = clampView({ cx: q.x, cz: q.z, zoom: Math.max(1.6, this.mapView.zoom) }, c.clientWidth, c.clientHeight); });
    this.mapInfo = h('minfo hide', '', w);
    // the legend: beside the map on a desk and a landscape phone, under it upright
    const fogN = Math.round(this.fog.charted(this.realm()) * 100);
    const lg = h('mlegend card', `<div class="sub">Legend</div><div class="lpc">${fogN}% of ${this.realm() === 'deep' ? 'the Dry Deep' : 'the isles'} explored</div>`, body);
    for (const r of legendFor(this.realm())) h('lr', `<i class="lm ${r.mark}"></i><span>${esc(r.text)}</span>`, lg);
    h('lfoot muted', this.touchy() ? 'Drag to pan, pinch to zoom, tap a place to read it' : 'Drag to pan, scroll to zoom, click a place to read it', lg);
    this.mapInput(w);
    this.drawMap();
  }

  /** One finger or the mouse pans; two fingers pinch; the wheel zooms about the pointer; a tap reads what is under it. */
  private mapInput(w: HTMLElement): void {
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0, pinch = 0;
    const local = (e: PointerEvent) => { const r = w.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    w.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('.mt')) return; w.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); moved = 0; pinch = 0; });
    w.addEventListener('pointermove', (e) => {
      const was = pts.get(e.pointerId);
      if (!was) return;
      const now = local(e), c = this.mapCanvas!, W = c.clientWidth, H = c.clientHeight;
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y);
        pts.set(e.pointerId, now);
        const [a2, b2] = [...pts.values()], d1 = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        if (d0 > 4) this.mapView = zoomAt(this.mapView, W, H, d1 / d0, (a2.x + b2.x) / 2, (a2.y + b2.y) / 2);
        pinch = 1; moved += 99;
      } else {
        this.mapView = pan(this.mapView, W, H, now.x - was.x, now.y - was.y);
        moved += Math.abs(now.x - was.x) + Math.abs(now.y - was.y);
        pts.set(e.pointerId, now);
      }
    });
    const end = (e: PointerEvent) => {
      const at = pts.get(e.pointerId);
      pts.delete(e.pointerId);
      if (at && moved < 10 && !pinch && pts.size === 0) this.mapTap(at.x, at.y);
    };
    w.addEventListener('pointerup', end); w.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
    w.addEventListener('wheel', (e) => { e.preventDefault(); const c = this.mapCanvas!, r = w.getBoundingClientRect(); this.mapView = zoomAt(this.mapView, c.clientWidth, c.clientHeight, Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  }

  /** What is under a tap: the nearest pin or place name within reach, read out in the info card. */
  private mapTap(sx: number, sy: number): void {
    const g = this.g, c = this.mapCanvas!, W = c.clientWidth, H = c.clientHeight, realm = this.realm(), v = this.mapView;
    let best: typeof this.mapPick = null, bd = 30;
    const near = (x: number, z: number, pick: NonNullable<typeof this.mapPick>) => { const [px, py] = toScreen(v, W, H, x, z), d = Math.hypot(px - sx, py - sy); if (d < bd) { bd = d; best = pick; } };
    for (const pl of this.placesIn(realm)) {
      const found = g.quests.discovered(pl.id), L = placeLabel({ ...pl, discovered: found }, g.progress.sheet.level, conColor);
      if (!found && !heard(pl, g.progress.sheet.level)) continue;
      near(pl.x, pl.z, { x: pl.x, z: pl.z, title: found ? pl.name : `“${pl.name}”`, sub: found ? L.sub || 'discovered' : 'a rumour: nobody you know has been', text: found ? pl.blurb : 'Sailors talk of it. Go and see.' });
    }
    for (const q of g.quests.quests()) {
      const m = q.state === 'active' || q.state === 'ready' ? (q.id === g.quests.tracked()?.id ? questMarker(g, q) : q.marker) : null;
      if (m && this.inRealm(m.y, realm)) near(m.x, m.z, { x: m.x, z: m.z, title: q.name, sub: q.id === g.quests.tracked()?.id ? 'tracked quest' : `quest · Lv ${q.level}`, text: q.step });
    }
    this.mapPick = best;
    g.bus.emit('sfx', { name: 'ui_tap' });
  }

  private placesIn(realm: Realm): readonly (PlaceDef & { id: PlaceId })[] {
    return PLACES.filter((p) => (realm === 'deep' ? p.layer === 'deep' : realm === 'sea' ? p.layer === 'sea' || p.layer === 'surface' : p.layer === 'surface'));
  }
  private inRealm(y: number, realm: Realm): boolean { return (y < CEIL - 2) === (realm === 'deep'); }

  /** The drawn chart under the pins, kept until the view, the size or the fog moves. */
  private chartPic: { key: string; c: HTMLCanvasElement } | null = null;
  private chartAt(realm: Realm, v: View, k: number, w: number, h: number, dpr: number): HTMLCanvasElement {
    const key = [realm, v.cx, v.cz, k, w, h, dpr, this.fog.rev].join();
    if (this.chartPic?.key === key) return this.chartPic.c;
    const c = this.chartPic?.c ?? document.createElement('canvas'), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d')!, [ox, oy] = toScreen(v, w, h, 0, 0);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.hud.chart.draw(x, realm, k, ox, oy, w, h, { rev: this.fog.rev, n: FOG_N, half: HALF, cells: this.fog.sheet(realm) });
    this.chartPic = { key, c };
    return c;
  }

  /**
   * The ways on the chart where the fog is off (playtest 2, #6: the blurred terrain hid the stairs): trails
   * as a pale path, stairs as a path with rungs, ziplines as a fine line with a bead at each end. The
   * lifts and risers stand where they are on the ground; they are not drawn.
   */
  private drawWays(x: CanvasRenderingContext2D, realm: Realm, P: (wx: number, wz: number) => [number, number], k: number): void {
    const W = this.hud.ways?.ways;
    if (!W || realm === 'sea') return;
    const layer = realm === 'deep' ? 'deep' : 'surface', wide = Math.max(1.6, Math.min(4, k * 1.6));
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const w of W.ways) {
      if (w.kind !== 'trail' && w.kind !== 'stair' && w.kind !== 'zip') continue;
      if (w.from.layer !== layer || !w.path.some((p) => this.fog.open(realm, p.x, p.z))) continue;
      const pts = w.path.map((p) => P(p.x, p.z));
      const line = (width: number, col: string) => { x.lineWidth = width; x.strokeStyle = col; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
      if (w.kind === 'zip') {
        line(3.8, 'rgba(20,24,54,0.85)'); x.setLineDash([7, 4]); line(2, '#ffe07a'); x.setLineDash([]);
        {
          // a post where you take it, an arrowhead where it sets you down
          const [a, b] = pts[0], [c, d] = pts[pts.length - 1], [e, f] = pts[pts.length - 2], t = Math.atan2(d - f, c - e);
          x.fillStyle = '#ffe07a'; x.strokeStyle = '#141a36'; x.lineWidth = 1.6;
          x.beginPath(); x.arc(a, b, 4, 0, 6.283); x.fill(); x.stroke();
          x.beginPath(); for (const [i, r, q] of [[0, 7, 0], [1, 6, 2.45], [2, 6, -2.45]]) { const X = c + Math.cos(t + q) * r, Y = d + Math.sin(t + q) * r; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); } x.closePath(); x.fill(); x.stroke();
        }
        continue;
      }
      line(wide + 2.2, 'rgba(20,24,54,0.75)'); line(wide, w.kind === 'stair' ? '#f0d29a' : '#e8dcc0');
      if (w.kind === 'stair') {
        // rungs across the flight, one every ~6 px of screen
        x.strokeStyle = 'rgba(70,44,24,0.95)'; x.lineWidth = 1.2; x.beginPath();
        for (let i = 0; i + 1 < pts.length; i++) {
          const [a, b] = pts[i], [c, d] = pts[i + 1], len = Math.hypot(c - a, d - b), n = Math.floor(len / 6);
          if (len < 1e-3) continue;
          const nx = -(d - b) / len * (wide * 0.9 + 1), ny = (c - a) / len * (wide * 0.9 + 1);
          for (let j = 1; j <= n; j++) { const t = j / (n + 1), px = a + (c - a) * t, py = b + (d - b) * t; x.moveTo(px - nx, py - ny); x.lineTo(px + nx, py + ny); }
        }
        x.stroke();
      }
    }
  }

  private drawMap(): void {
    const c = this.mapCanvas, g = this.g;
    if (!c || !c.isConnected) return;
    const realm = this.realm(), deep = realm === 'deep';
    const known = deep ? g.quests.flag('deep_found') : true;
    const dpr = Math.min(2, devicePixelRatio || 1), CW = c.clientWidth, CH = c.clientHeight, W = Math.round(CW * dpr), H = Math.round(CH * dpr);
    if (!W || !H) return;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d')!;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = deep ? '#0e0c22' : '#1e54b4'; x.fillRect(0, 0, CW, CH);
    const font = (px: number, w = 800) => `${w} ${px}px ${getComputedStyle(g.ui).getPropertyValue('--font') || 'system-ui'}`;
    if (!known) { x.fillStyle = '#8a94c8'; x.font = font(15); x.textAlign = 'center'; x.fillText('Nobody has charted what lies under the sea.', CW / 2, CH / 2); this.mapInfo?.classList.add('hide'); return; }
    if (this.mapFit) {
      this.mapFit = false;
      const b = this.fog.bounds(realm === 'deep' ? 'deep' : 'surface'), pp = g.player.pos, here = this.inRealm(pp.y, realm);
      const box: [number, number, number, number] = b ? [b[0], b[1], b[2], b[3]] : [pp.x - 60, pp.z - 60, pp.x + 60, pp.z + 60];
      if (b && here) { box[0] = Math.min(box[0], pp.x); box[1] = Math.min(box[1], pp.z); box[2] = Math.max(box[2], pp.x); box[3] = Math.max(box[3], pp.z); }
      // and where the tracked quest goes: the map is opened to find that
      const goal = here ? questMarker(g, g.quests.tracked()) : null, to = goal && this.inRealm(goal.y, realm) ? goal : pp;
      const must: [number, number, number, number] = here ? [Math.min(pp.x, to.x), Math.min(pp.z, to.z), Math.max(pp.x, to.x), Math.max(pp.z, to.z)] : box;
      for (const k of [0, 1] as const) { box[k] = Math.min(box[k], must[k]); box[k + 2] = Math.max(box[k + 2], must[k + 2]); }
      this.mapView = openView(box, must, CW, CH);
    }
    const v = this.mapView = clampView(this.mapView, CW, CH), k = fitScale(CW, CH) * v.zoom;
    x.drawImage(this.chartAt(realm, v, k, CW, CH, dpr), 0, 0, CW, CH);
    const P = (wx: number, wz: number) => toScreen(v, CW, CH, wx, wz);
    this.drawWays(x, realm, P, k);
    const lvl = g.progress.sheet.level;
    // places: names and level bands in con colours where found, rumours where not; when they crowd
    // (zoomed out), the more important keep their room: what is found, havens and big isles first,
    // and nothing writes over the hero, the tracked pin or the boat
    x.textAlign = 'center'; x.lineJoin = 'round';
    const keep: Box[] = [];
    const pinBox = (wx: number, wz: number, w: number, h: number, dy = 0): Box => { const [px, py] = P(wx, wz); return { left: px - w / 2, top: py - h / 2 + dy, right: px + w / 2, bottom: py + h / 2 + dy }; };
    { const pp = g.player.pos; if (this.inRealm(pp.y, realm)) keep.push(pinBox(pp.x, pp.z, 24, 24)); }
    { const qm0 = questMarker(g, g.quests.tracked()), t0 = g.quests.tracked(); if (qm0 && t0 && this.inRealm(qm0.y, realm)) { x.font = font(10.5); keep.push(pinBox(qm0.x, qm0.z, 22, 26), pinBox(qm0.x, qm0.z, x.measureText(t0.name).width + 6, 14, -18)); } }
    { const bt = g.systems.boat; if (bt && !deep) { x.font = font(10.5); keep.push(pinBox(bt.pos.x, bt.pos.z, 20, 20), pinBox(bt.pos.x, bt.pos.z, x.measureText('Your boat').width + 6, 14, 16)); } }
    // nor under the zoom buttons or the read-out card that sit over the chart
    { const cr = c.getBoundingClientRect(); for (const el of c.parentElement?.querySelectorAll<HTMLElement>('.mtools, .minfo:not(.hide)') ?? []) { const r = el.getBoundingClientRect(); keep.push({ left: r.left - cr.left, top: r.top - cr.top, right: r.right - cr.left, bottom: r.bottom - cr.top }); } }
    const cands: MapLabel[] = [];
    for (const pl of this.placesIn(realm)) {
      if (pl.r < 14 && !(realm === 'sea' && pl.layer === 'sea')) continue;
      const found = g.quests.discovered(pl.id), L = placeLabel({ ...pl, discovered: found }, lvl, conColor);
      if ((realm === 'sea' && pl.layer === 'surface' && !found) || (!found && !heard(pl, lvl))) continue;
      const [px, py] = P(pl.x, pl.z), big = pl.r > 45 ? 1 : 0, dim = realm === 'sea' && pl.layer === 'surface';
      const nf = L.rumour ? `italic ${font(11 + big)}` : font(12 + big * 1.5);
      x.font = nf; let w = x.measureText(L.name).width;
      if (L.sub) { x.font = font(9.5); w = Math.max(w, x.measureText(L.sub).width); }
      const pri = (found ? 4 : 0) + (pl.safe ? 2 : 0) + big + (dim ? -3 : 0) + pl.r / 100;
      const tall = L.sub ? 29 : 18, lx = Math.max(w / 2 + 4, Math.min(CW - w / 2 - 4, px)), ly = Math.max(19, Math.min(CH - tall + 15, py)); // names stay whole inside the pane
      cands.push({ box: { left: lx - w / 2 - 2, top: ly - 17, right: lx + w / 2 + 2, bottom: ly - 17 + tall }, pri, alts: [-tall, tall], draw: (dy) => {
        x.globalAlpha = dim ? 0.55 : 1;
        x.font = nf;
        x.lineWidth = 3.5; x.strokeStyle = L.rumour ? (deep ? 'rgba(14,12,34,0.8)' : 'rgba(243,230,196,0.9)') : 'rgba(14,18,42,0.88)'; x.fillStyle = L.rumour ? (deep ? '#cfc6f2' : '#5c3e22') : pl.safe ? '#ffe07a' : '#ffffff';
        x.strokeText(L.name, lx, ly - 4 + dy); x.fillText(L.name, lx, ly - 4 + dy);
        if (L.sub) { x.font = font(9.5); x.fillStyle = L.con ? CON_HEX[L.con as keyof typeof CON_HEX] : L.rumour ? (deep ? '#a79ad8' : '#7a5836') : '#ffe07a'; x.strokeText(L.sub, lx, ly + 8 + dy); x.fillText(L.sub, lx, ly + 8 + dy); }
        x.globalAlpha = 1;
      } });
    }
    // Quill put a name on the bay where Greatmaw fell: "It is small. But it is in ink." (sq_greatmaw's last words)
    if (realm === 'surface' && g.quests.quests().some((q) => q.id === 'sq_greatmaw' && q.state === 'done')) {
      const [bx, by] = P(ISLES.mossback.x + 12, ISLES.mossback.z - 50), nf = `italic ${font(11.5)}`;
      x.font = nf; const w = x.measureText('Kit’s Landing').width;
      cands.push({ box: { left: bx - w / 2 - 2, top: by - 10, right: bx + w / 2 + 2, bottom: by + 5 }, pri: 6, alts: [-15, 15], draw: (dy) => { x.font = nf; x.lineWidth = 3; x.strokeStyle = 'rgba(243,230,196,0.95)'; x.fillStyle = '#2b2347'; x.strokeText('Kit’s Landing', bx, by + dy); x.fillText('Kit’s Landing', bx, by + dy); } });
    }
    declutter(cands, keep).forEach((c) => c.label.draw(c.dy));
    const diamond = (wx: number, wz: number, col: string, r: number) => { const [px, py] = P(wx, wz); x.fillStyle = col; x.strokeStyle = '#141a36'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py - r * 1.3); x.lineTo(px + r, py); x.lineTo(px, py + r * 1.3); x.lineTo(px - r, py); x.closePath(); x.stroke(); x.fill(); };
    const badge = (wx: number, wz: number, col: string, glyph: string) => {
      const [px, py] = P(wx, wz);
      x.fillStyle = col; x.strokeStyle = '#141a36'; x.lineWidth = 2.5; x.beginPath(); x.arc(px, py, 7.5, 0, 6.283); x.stroke(); x.fill();
      x.fillStyle = '#141a36'; x.font = font(11, 900); x.textBaseline = 'middle';
      if (glyph === 'o') { x.beginPath(); x.arc(px, py, 3.6, 0, 6.283); x.lineWidth = 2; x.stroke(); } else x.fillText(glyph, px, py + 0.5);
      x.textBaseline = 'alphabetic';
    };
    // what the views have shown: a cross to dig at
    for (const s of g.quests.spied()) if (this.inRealm(s.pos.y, realm)) { const [px, py] = P(s.pos.x, s.pos.z); drawCross(x, px, py, 5.5); }
    // the tide bells found so far
    for (const b of g.quests.interactables) if (b.kind === 'tideBell' && this.inRealm(b.pos.y, realm) && this.fog.open(realm, b.pos.x, b.pos.z)) { const [px, py] = P(b.pos.x, b.pos.z); drawBell(x, px, py, 9); }
    // folk with something for you, and traders
    for (const n of g.quests.npcs) {
      if (!n.visible || !this.inRealm(n.pos.y, realm) || !n.marker || n.marker === 'talk' || !this.fog.open(realm, n.pos.x, n.pos.z)) continue;
      const m = n.marker, main = m === 'main' || m === 'main_turnin';
      badge(n.pos.x, n.pos.z, m === 'shop' ? '#3fd0c9' : main ? '#ffc83a' : '#9fe8ff', m === 'shop' ? 'o' : m === 'turnin' || m === 'main_turnin' ? '?' : '!');
    }
    // every quest under way, the tracked one biggest
    const tr = g.quests.tracked();
    for (const q of g.quests.quests()) {
      if (q.id === tr?.id || !(q.state === 'active' || q.state === 'ready') || !q.marker || !this.inRealm(q.marker.y, realm)) continue;
      diamond(q.marker.x, q.marker.z, '#9fe8ff', 5);
    }
    const tag = (wx: number, wz: number, text: string, col: string, dy: number) => { const [px, py] = P(wx, wz); x.font = font(10.5); x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(14,18,42,0.9)'; x.fillStyle = col; x.strokeText(text, px, py + dy); x.fillText(text, px, py + dy); };
    const qm = questMarker(g, tr);
    if (qm && this.inRealm(qm.y, realm)) {
      // the route to the tracked quest: the legs lane C's tracker keeps (stairs, lifts, the sail), else a straight line
      const pp = g.player.pos, legs = this.hud.ways?.legs;
      if (this.inRealm(pp.y, realm)) {
        x.setLineDash([4, 5]); x.strokeStyle = 'rgba(255,200,58,0.9)'; x.lineWidth = 2.5; x.beginPath();
        const [a, b] = P(pp.x, pp.z); x.moveTo(a, b);
        if (legs?.length) for (const l of legs) for (const q of l.path) { const [c2, d] = P(q.x, q.z); x.lineTo(c2, d); }
        const [c2, d] = P(qm.x, qm.z); x.lineTo(c2, d);
        x.stroke(); x.setLineDash([]);
      }
      if (qm.area) { const [cx, cy] = P(qm.at?.x ?? qm.x, qm.at?.z ?? qm.z); drawArea(x, cx, cy, qm.area * k); }
      diamond(qm.x, qm.z, '#ffc83a', 8);
      const up = this.inRealm(pp.y, realm) ? heightOf(qm.under?.y ?? qm.y, pp.y) : null;
      if (up) { const [cx, cy] = P(qm.x, qm.z); drawHeight(x, cx + 16, cy, 5.5, up); }
      if (tr) tag(qm.x, qm.z, tr.name, '#ffc83a', -14);
    }
    const boat = g.systems.boat;
    if (boat && !deep) { const [bx, by] = P(boat.pos.x, boat.pos.z); drawBoat(x, bx, by, 7); tag(boat.pos.x, boat.pos.z, 'Your boat', '#ffffff', 20); }
    const pp = g.player.pos;
    if (this.inRealm(pp.y, realm)) {
      const [px, py] = P(pp.x, pp.z);
      x.save(); x.translate(px, py); x.rotate(Math.PI - g.player.yaw);
      x.fillStyle = '#fff'; x.strokeStyle = '#141a36'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.stroke(); x.fill();
      x.restore();
    }
    // the picked place or pin, ringed, and read out
    const pick = this.mapPick, info = this.mapInfo;
    if (pick) { const [px, py] = P(pick.x, pick.z); x.strokeStyle = '#ffc83a'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 14, 0, 6.283); x.stroke(); }
    if (info) {
      const s = pick ? pick.title + pick.sub + pick.text : '';
      if (info.dataset.s !== s) { info.dataset.s = s; info.classList.toggle('hide', !pick); if (pick) info.innerHTML = `<b>${esc(pick.title)}</b><small>${esc(pick.sub)}</small><span>${esc(pick.text)}</span>`; }
    }
  }

  // ---- the fog of discovery lifts round the hero wherever they go, and over every place they discover
  private fog = new Fog();
  private viewsOn = false;
  private fogT = 0; private fogSaveT = 0; private fogDirty = false; private fogReady = false;
  private keepFog(dt: number): void {
    const g = this.g;
    if (!this.viewsOn) { this.viewsOn = true; g.bus.on('collect', (e) => { const v = e.kind === 'vista' ? g.quests.interactables.find((i) => i.id === e.id) : null; if (v) this.fogDirty = this.fog.reveal(v.pos.y < CEIL - 2 ? 'deep' : 'surface', v.pos.x, v.pos.z, 95) || this.fogDirty; }); }
    if (!this.fogReady) {
      this.fogReady = true;
      try { this.fog.load(localStorage.getItem(FOG_KEY)); } catch { /* storage blocked */ }
      for (const p of PLACES) if (g.quests.discovered(p.id)) this.fogDirty = this.fog.reveal(p.layer === 'deep' ? 'deep' : 'surface', p.x, p.z, p.r) || this.fogDirty;
    }
    if ((this.fogT -= dt) <= 0) {
      this.fogT = 0.5;
      const p = g.player.pos;
      if (Math.abs(p.x) < HALF + SIGHT && Math.abs(p.z) < HALF + SIGHT) this.fogDirty = this.fog.reveal(p.y < CEIL - 2 ? 'deep' : 'surface', p.x, p.z, SIGHT) || this.fogDirty;
    }
    if ((this.fogSaveT -= dt) <= 0 && this.fogDirty) {
      this.fogSaveT = 8; this.fogDirty = false;
      try { localStorage.setItem(FOG_KEY, this.fog.save()); } catch { /* storage blocked */ }
    }
  }

  // ---- settings (src/ui/settings.ts)
  private pickRow(parent: HTMLElement, label: string, choices: readonly { text: string; on: boolean; tap(): void }[], about = ''): void {
    const o = h('opt', `<span>${esc(label)}</span><div class="seg"></div>`, parent), seg = o.querySelector('.seg') as HTMLElement;
    for (const c of choices) onTap(h('sbtn' + (c.on ? '' : ' alt'), esc(c.text), seg), () => { c.tap(); this.render(); });
    if (about) h('about', esc(about), parent);
  }
  private settingRows(parent: HTMLElement): void {
    const s = this.settings, D = this.difficulty, A = this.aim;
    if (D) {
      h('sub', 'Fights', parent);
      const now = D.choices.find((c) => c.id === D.get());
      this.pickRow(parent, 'How hard', D.choices.map((c) => ({ text: c.name, on: c === now, tap: () => D.set(c.id) })), now?.blurb);
    }
    for (const sec of SECTIONS) {
      h('sub', sec.title, parent);
      for (const r of sec.rows) {
        if (r.kind === 'pick') { this.pickRow(parent, r.label, r.choices.map((c) => ({ text: c.text, on: s[r.key] === c.v, tap: () => { s[r.key] = c.v; this.applySettings(); } }))); continue; }
        const o = h('opt', `<span>${r.label}</span><div class="pips"></div>`, parent), p = o.querySelector('.pips') as HTMLElement;
        for (let i = 1; i <= r.max; i++) { const e = h(i <= s[r.key] ? 'f' : '', '', p, 'i'); onTap(e, () => { s[r.key] = s[r.key] === i && i === 1 ? 0 : i; this.applySettings(); this.render(); }); }
      }
      if (sec.title === 'Looking round' && A) this.aimRows(parent, A);
    }
  }
  private aimRows(parent: HTMLElement, A: AimPort): void {
    for (const f of A.fields) {
      if (f.touchOnly && !this.touchy()) continue;
      const v = A.get(f.key);
      if (f.kind === 'switch') this.pickRow(parent, f.label, [false, true].map((on) => ({ text: on ? 'On' : 'Off', on: v === on, tap: () => A.set(f.key, on) })));
      else if (f.kind === 'choice') this.pickRow(parent, f.label, f.options.map((c) => ({ text: c.label, on: v === c.value, tap: () => A.set(f.key, c.value) })), f.options.find((c) => c.value === v)?.about);
      else {
        const o = h('opt', `<span>${esc(f.label)}</span><div class="seg"><div class="sbtn alt">−</div><b class="num">${rangeText(f, Number(v))}</b><div class="sbtn alt">+</div></div>`, parent);
        o.querySelectorAll<HTMLElement>('.sbtn').forEach((e, i) => onTap(e, () => { A.set(f.key, stepRange(f, Number(v), i ? 1 : -1)); this.render(); }));
      }
    }
  }

  private renderMenu(): void {
    const g = this.g;
    const { body } = this.frame('Driftwood Isle', []);
    const sc = h('scroll', '', body); sc.dataset.scroll = '';
    const acts = h('acts', '', sc); acts.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:14px 0';
    const b = (label: string, fn: () => void, alt = true) => { const e = h('sbtn' + (alt ? ' alt' : ''), label, acts); onTap(e, fn); };
    b('Back to the game', () => this.close(), false);
    b('Save now', () => { g.systems.save(); g.bus.emit('toast', { text: 'Saved.', kind: 'good' }); this.close(); });
    // stuck in the terrain: the nearest open ground; pressed again soon after, the quest's respawn (docs/SAVES.md)
    b('Unstuck', () => {
      const how = g.systems.unstuck();
      if (how) g.bus.emit('toast', { text: how === 'near' ? 'Back on open ground. Still stuck? Unstuck again takes you to camp.' : 'Back to camp.', kind: 'good' });
      this.close();
    });
    // New game lives on the title now, behind a question
    if (this.onQuit) b('Save and quit to title', () => { this.close(true); this.onQuit?.(); });
    this.settingRows(sc);
    h('sub', 'How to play', sc);
    const touch = g.ui.classList.contains('touch');
    const k = h('keys card', '', sc);
    const rows: [string, string][] = touch
      ? [['Left thumb', 'Move. Push all the way to sprint.'], ['Right thumb', 'Drag anywhere to look.'], ['Sword button', 'Combo. Hold on the last hit for a heavy finisher.'], ['Crosshair button', 'Draw your gun: first person. Drag on the fire button to aim while shooting.'], ['Arrow', 'Dodge roll. You cannot be hit mid-roll.'], ['Chevrons', 'Jump, double jump. Swim up when in the water.'], ['Down arrow', 'Dive, in the water. It works with your gun drawn too.']]
      : [['WASD', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump / double jump / swim up'], ['C or Ctrl', 'Dodge roll; a dash in the water'], ['Z', 'Dive (hold), in the water'], ['Mouse left', 'Attack combo; hold on the last hit for a heavy finisher'], ['V', 'Heavy attack'], ['Mouse right or F', 'Aim, in first person: tap to draw or holster, or hold to aim and let go to stop'], ['Q', 'Weapon skill'], ['G', 'Flintlock: switch barrel'], ['Tab', 'Next weapon'], ['E', 'Talk, use, board'], ['R', 'Eat or drink'], ['X', 'Whistle for your boat'], ['M  B  J', 'Map, bag, journal']];
    k.innerHTML = rows.map(([a, t]) => `<b>${a}</b><span>${t}</span>`).join('');
  }
}
