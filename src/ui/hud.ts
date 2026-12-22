// In-play HUD: one DOM tree, three layouts (touch portrait, touch landscape, desktop).
// Pure presentation: reads the game every frame, listens to the bus for one-shot feedback.

import { deathWords, plainWay, wayWords } from './wayWords';
import './theme.css';
import './hud.css';
import * as THREE from 'three';
import type { Game } from '../game/game';
import type { DialogView, EnemyState, QuestMarker, QuestView } from '../sim/api';
import { itemById } from '../data/items';
import { Chart, chartPicture, drawCross } from './chart';
import { KEEPER, pickWish } from '../sim/progress/wish';
import { discoverXp } from '../sim/quests/content/world';
import { RARITY_CSS, rarityOf } from '../sim/progress/rarity';
import { CON_HEX, conColor } from '../data/balance';
import { FINISH_REACH } from '../data/moves';
import { PLACES, CEIL } from '../world/layout';
import { inTrenchMassif } from '../world/terrain';
import { SKILLS } from '../game/actions';
import { icon } from './icons';
import { NoticeQueue, type Notice, type NoticeKind } from './notice-logic';
import { HAPPENINGS } from '../sim/quests/content/happenings';
import { chipLine, clockWords, paidWords, restShow, tidePill, tideState, tideWords } from './quiet';
import { readTips, tipStep, tipText, TIP_GAP, TIP_READ, TIPS_KEY, type TipId } from './tips';
import { AFFIX_NAME, buffRow, castOf, dmgScale, killLine, kitFor, partyRows, xpLine, type PartyMember } from './frames';
import { buildWays, WayTracker } from '../world/ways';
import { KIT, type KitEntry } from '../game/combat/kit';
import { drawBoat, DIVE_NEAR, drawArea, drawHeight, fromAbove, heightOf } from './mapLogic';
import { inView } from './threat';
import { offThumbs, type Box } from './layout';
import { talkShot } from '../game/shots/talk';
import { DESK_BAR, SLOTS, barGone, barPick, canLeave, formFor, hudScale, mirror, seatsFor, slotStyle, stanceFor, type BtnId, type Form, type SlotId, type Stance } from './layout';

export interface SystemsLike {
  prompt: { kind: string; id: string; verb: string; label: string; pos: { x: number; y: number; z: number } } | null;
  breath: number; breathMax: number;
  dead: boolean; deathT: number; respawn(): void;
  potionId: string | null; potionCount: number;
  boat: { pos: { x: number; z: number } } | null;
  /** aboard the boat now */
  readonly sailing?: boolean;
}

export function h(cls: string, html = '', parent?: HTMLElement, tag = 'div'): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (html) e.innerHTML = html;
  parent?.appendChild(e);
  return e;
}
/** Tap that works with the game's global touch handling (no reliance on click events). */
export function onTap(el: HTMLElement, fn: (e: PointerEvent) => void): void {
  let id = -1, sx = 0, sy = 0;
  el.addEventListener('pointerdown', (e) => { id = e.pointerId; sx = e.clientX; sy = e.clientY; el.classList.add('on'); });
  el.addEventListener('pointerup', (e) => { el.classList.remove('on'); if (e.pointerId === id && Math.hypot(e.clientX - sx, e.clientY - sy) < 16) fn(e); id = -1; });
  el.addEventListener('pointercancel', () => { el.classList.remove('on'); id = -1; });
  el.addEventListener('pointerleave', () => el.classList.remove('on'));
}
const FORCE_TOUCH = new URLSearchParams(location.search).has('touch');
const esc = (s: string) => s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));

interface Num { el: HTMLElement; x: number; y: number; z: number; t: number; life: number; jx: number; up: number; on: boolean; k: number }
interface Btn { el: HTMLElement; ic: HTMLElement; cd: HTMLElement | null; n: HTMLElement | null; key: string }

/** way lines that are about where the hero is, not about somewhere to go */
const HERE = /^(Hold|Step|Dive|Whistle|Let|Steer|Wait|He wakes|Ring|The sea|Swim out|Swim up)/;
/** astride Skimmer the prompt is the way off her: a phone had none */
const DISMOUNT = { kind: 'disembark', id: 'skimmer', verb: 'Dismount', label: 'Skimmer' };
/** how long (s) a happening's chip shows to somebody who is not there, and how near (m) is there */
const HAP_NEWS = 8, HAP_NEAR = 90;
/** px a metre of the minimap's picture of the chart */
const MINI_RES = 2.4;
/** the roofs the chart draws where people live */
const TOWN_ROOFS = PLACES.filter((p) => p.safe).flatMap((p) => [[0, 0], [-0.42, 0.24], [0.4, 0.3]].map(([a, b]) => ({ x: p.x + a * Math.max(24, p.r), z: p.z + b * Math.max(24, p.r), deep: p.layer === 'deep' })));

export class Hud {
  readonly root: HTMLElement;
  private pf: HTMLElement; private lv: HTMLElement; private hpB: HTMLElement; private hpU: HTMLElement; private hpT: HTMLElement; private brBar: HTMLElement; private brB: HTMLElement; private money: HTMLElement;
  private tr: HTMLElement; private trSig = '';
  /** "84 m" to where the marker stands ('' within reach of it, or with no marker), and where the tracker writes it */
  private far = ''; private farS = ''; private trFar: HTMLElement | null = null;
  private chatHad = false;
  /** the way line as the tracker has it now: the log says the same */
  wayNow = '';
  private buffs: HTMLElement; private party: HTMLElement; private xpb: HTMLElement;
  // ---- the slot tables (src/ui/layout.ts)
  private slotEl: Partial<Record<SlotId, HTMLElement>>;
  /** lane C's route to the tracked quest (src/world/ways.ts): the leg's words under the objective, the arrow at its end; the map draws its legs */
  ways: WayTracker | null = null; private readonly wayTo = new THREE.Vector3();
  private form: Form = 'portrait'; private slotSig = ''; private seatSig = '';
  /** the left-handed mirror (Settings) */
  lefty = false;
  /** the stance the thumbs are seated for */
  stance: Stance = 'explore';
  private mm: HTMLElement; private mmC: HTMLCanvasElement; private mmX: CanvasRenderingContext2D; private pn: HTMLElement; private tide: HTMLElement; private mmT = 0;
  private tg: HTMLElement; private tgN: HTMLElement; private tgB: HTMLElement; private tgU: HTMLElement; private tgE: EnemyState | null = null; private tgLv = -1;
  private boss: HTMLElement; private bossN: HTMLElement; private bossB: HTMLElement; private bossU: HTMLElement; private bossK: HTMLElement; private bossO = false;
  private stick: HTMLElement; private pad: HTMLElement;
  private btn: Record<string, Btn> = {};
  private prompt: HTMLElement; private promptSig = '';
  private toasts: HTMLElement; private loot: HTMLElement; private layer: HTMLElement;
  /** the one notice lane: every toast, banner, card, hint and tip (src/ui/notice-logic.ts) */
  readonly lane = new NoticeQueue();
  private laneRev = -1; private laneCur: Notice | null = null; private laneEl: HTMLElement | null = null;
  /** the media kit's hideClutter() empties the old banner queue: here that clears the lane */
  get bannerQ(): { length: number } { const lane = this.lane; return { get length() { return 0; }, set length(_n: number) { lane.clear(); } }; }
  bannerT = 0;
  // ---- the quiet HUD's clock (src/ui/quiet.ts): seconds since each thing last changed
  private tHp = Infinity; private tXp = Infinity; private tMoney = Infinity; private tQuest = Infinity; private tPlace = Infinity;
  private tideI!: HTMLElement; private tw!: HTMLElement; private tideS = ''; private tTide = Infinity; private twSig = '';
  private fightT = Infinity; private placeName = ''; private trMode = '';
  // ---- tips once (src/ui/tips.ts)
  /** first-time tips speak (off for `?nt`: the media kit and the bots) */
  tipsOn = true;
  private tipsDone: Set<TipId> = new Set(); private tipT = 1; private playT = 0; private walked = 0; private lastX = NaN; private lastZ = 0;
  private tipUp: TipId | null = null; private tipSeen = 0; private tipGap = 0; private sinceFight = Infinity; private hitOne = false; private readonly pressed = new Set<string>();
  private looked = false; private dodged = false; private swum = false; private sailed = false;
  private nums: Num[] = []; private wm: HTMLElement; private wmD: HTMLElement;
  private xh: HTMLElement; private hm: HTMLElement; private ammo: HTMLElement;
  private vg: HTMLElement; private vgK = 0; readonly fade: HTMLElement; private click: HTMLElement;
  private dlg: HTMLElement | null = null; private dlgView: DialogView | null = null; private dlgChars = 0; private dlgTx: HTMLElement | null = null; private dlgOps: HTMLElement | null = null; private dlgMore: HTMLElement | null = null;
  private dead: HTMLElement | null = null;
  private maps: Record<string, HTMLCanvasElement> = {};
  private v = new THREE.Vector3();
  private bigNow = ''; private skillIc = ''; private potIc = ''; private rangedIc = ''; private pips = -1; private ammoSig = '';
  private lastHp = -1; private lastLv = -1; private lastMoney = -1;
  /** set by the panel layer: a menu covers the screen */
  menuOpen = false;
  /** hide everything for cinematics */
  cine = false;
  /** a cinematic that lets the lines of play go on over it (the climb out of the Throne) */
  spoken = false;
  private hintT = 3; private readonly hinted = new Set<string>();
  /**
   * A line for somebody plainly stuck: each once, whatever its metres and its compass say by now ("To get back up, find a
   * bubble riser" came again with every ten metres walked), into a quiet lane, and not while the tracker knows the way.
   */
  private hint(): void {
    const g = this.g, hint = g.traversal.hint();
    if (!hint || g.combat.enemies.some((e) => e.aggro) || g.director.holds || g.quests.dialog || !this.lane.quiet) return;
    const id = hint.split(/[:,]/)[0];
    if (this.hinted.has(id) || (id === 'To get back up' && (this.ways?.label || this.far))) return;
    this.hinted.add(id); this.toast(hint, 'info');
  }
  onShop: ((shopId: string) => void) | null = null;
  /** is this line recorded? Then the letters come up without their blips */
  voiced: ((id: string | undefined) => boolean) | null = null;
  /** the crew frame's source: sailors or companions near the hero (lane L's src/game/life may set it) */
  partyOf: (() => PartyMember[]) | null = null;
  private tgP!: HTMLElement; private tgC!: HTMLElement; private castSig = '';
  private frameT = 0; private buffSig = ''; private partySig = ''; private xpSig = '';
  onMenu: ((which: 'bag' | 'map' | 'journal' | 'menu') => void) | null = null;

  constructor(private g: Game, private sys: SystemsLike) {
    const ui = g.ui;
    this.root = ui;
    try { this.tipsDone = readTips(localStorage.getItem(TIPS_KEY)); } catch { /* storage blocked */ }
    g.player.onEvent.push((e) => { if (e.type === 'dodge' || e.type === 'airDash') this.dodged = true; if (e.type === 'dive' || e.type === 'swimDash') this.swum = true; });
    // ---- player frame
    this.pf = h('h pf', `<div class="lv sh"><i></i><span></span></div><div class="bars"><div class="who sh">Castaway</div><div class="bar"><u></u><b></b><span class="sh"></span></div><div class="bar breath hide"><b></b></div><div class="money sh">${icon('ui-dollar')}<span></span><i class="wish"></i></div></div>`, ui);
    this.lv = this.pf.querySelector('.lv') as HTMLElement;
    this.hpB = this.pf.querySelector('.bar b') as HTMLElement; this.hpU = this.pf.querySelector('.bar u') as HTMLElement; this.hpT = this.pf.querySelector('.bar span') as HTMLElement;
    this.brBar = this.pf.querySelector('.breath') as HTMLElement; this.brB = this.brBar.querySelector('b') as HTMLElement;
    this.money = this.pf.querySelector('.money span') as HTMLElement;
    this.wishEl = this.pf.querySelector('.money .wish') as HTMLElement;
    // ---- buffs, the crew, experience (src/ui/frames.ts)
    this.buffs = h('h buffs', '', ui);
    this.party = h('h party', '', ui);
    this.xpb = h('h xpb', '<b></b><span class="sh"></span>', ui);
    // ---- tracker
    this.tr = h('h tr sh', '', ui); this.tr.dataset.ui = '';
    onTap(this.tr, () => this.onMenu?.('journal'));
    // ---- minimap
    this.mm = h('h mm', `<canvas width="192" height="192"></canvas><div class="tide"><b></b><i></i></div><div class="pn sh"></div><div class="tw sh"></div>`, ui); this.mm.dataset.ui = '';
    this.mmC = this.mm.querySelector('canvas') as HTMLCanvasElement; this.mmX = this.mmC.getContext('2d')!;
    this.pn = this.mm.querySelector('.pn') as HTMLElement; this.tide = this.mm.querySelector('.tide b') as HTMLElement;
    this.tideI = this.mm.querySelector('.tide i') as HTMLElement; this.tw = this.mm.querySelector('.tw') as HTMLElement;
    onTap(this.mm, () => this.onMenu?.('map'));
    const mb = h('h mb', '', ui); mb.dataset.ui = '';
    for (const [k, ic, key] of [['bag', 'ui-bag', 'B'], ['journal', 'ui-journal', 'J'], ['menu', 'ui-settings', 'Esc']] as const) {
      const b = h('rb', icon(ic), mb); b.dataset.key = key;
      onTap(b, () => this.onMenu?.(k));
    }
    // ---- target + boss
    this.tg = h('h tg hide', `<div class="nm sh"></div><div class="bar"><u></u><b></b><span class="sh"></span></div><div class="cast hide"><b></b><span class="sh"></span></div>`, ui);
    this.tgN = this.tg.querySelector('.nm') as HTMLElement; this.tgB = this.tg.querySelector('b') as HTMLElement; this.tgU = this.tg.querySelector('u') as HTMLElement;
    this.tgP = this.tg.querySelector('.bar span') as HTMLElement; this.tgC = this.tg.querySelector('.cast') as HTMLElement;
    this.boss = h('h boss hide', `<div class="sub sh"></div><div class="nm sh"></div><div class="bar"><u></u><b></b></div><div class="brk"><b></b></div>`, ui);
    this.bossK = this.boss.querySelector('.brk') as HTMLElement;
    this.bossN = this.boss.querySelector('.nm') as HTMLElement; this.bossB = this.boss.querySelector('b') as HTMLElement; this.bossU = this.boss.querySelector('u') as HTMLElement;
    // ---- world layer: markers and numbers
    this.layer = h('h', '', ui); this.layer.style.inset = '0';
    this.hurt = h('h hurtdir hide', '<svg viewBox="0 0 40 40"><path d="M6 3 L36 20 L6 37 L15 20 Z"/></svg>', this.layer);
    this.wm = h('h wm hide', `${icon('ui-quest')}<div class="arr"></div><span class="sh"></span>`, this.layer); this.wmD = this.wm.querySelector('span') as HTMLElement;
    for (let i = 0; i < 28; i++) this.nums.push({ el: h('h dn hide', '', this.layer), x: 0, y: 0, z: 0, t: 0, life: 1, jx: 0, up: 58, on: false, k: 1 });
    // ---- crosshair
    this.xh = h('h xh', '<i></i><i></i><i></i><i></i><i></i><div class="hm"></div>', ui); this.hm = this.xh.querySelector('.hm') as HTMLElement;
    this.ammo = h('h ammo', '', ui);
    this.vg = h('h vg', '', ui);
    // ---- feedback layers
    this.toasts = h('h toasts', '', ui);
    this.loot = h('h loot', '', ui);
    // ---- controls
    this.stick = h('h stick', '<div class="knob"></div>', ui);
    g.input.setStick(this.stick, this.stick.firstElementChild as HTMLElement);
    this.pad = h('h pad', '', ui);
    const B = (name: string, btn: string, ic: string, cls = '', key = '', look = false, cd = false, n = false) => {
      const e = h(`ab b-${name} ${cls}`, `<div class="bi">${icon(ic)}</div>${cd ? '<div class="cd"></div>' : ''}${n ? '<div class="n"></div>' : ''}<div class="key">${key}</div>`, this.pad);
      e.dataset.btn = btn; if (look) e.dataset.look = '';
      this.btn[name] = { el: e, ic: e.querySelector('.bi') as HTMLElement, cd: e.querySelector('.cd'), n: e.querySelector('.n'), key };
      this.roleTip(e, name);
      return e;
    };
    B('attack', 'attack', 'slash', 'big', 'LMB');
    B('fire', 'fire', 'ui-fire', 'fire', 'LMB', true);
    B('dodge', 'dodge', 'ui-dodge');
    B('jump', 'jump', 'ui-jump');
    B('skill', 'skill', 'whirl', '', 'Q', false, true);
    B('ranged', 'ranged', 'ui-aim', '', 'F');
    B('potion', 'potion', 'coconut', '', 'R', false, true, true);
    B('swap', 'swap', 'ui-swap', '', 'Tab');
    B('whistle', 'whistle', 'ui-whistle', '', 'X');
    B('dive', 'dive', 'ui-dive', '', 'Z');
    B('down', 'down', 'ui-down', '', 'Z');
    B('barrel', 'barrel', 'ui-barrel-air', '', 'G');
    B('boost', 'sprint', 'ui-sail');
    B('heavy', 'heavy', 'heavy', '', 'V');
    B('fire2', 'fire', 'ui-fire', 'fire', '', true);
    this.btn.skill.el.insertAdjacentHTML('beforeend', '<div class="pips"></div>');
    this.prompt = h('h prompt hide', '', ui); this.prompt.dataset.btn = 'interact';
    // upright, the notices hang under the chip, however many lines it has (watched: no layout is forced)
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { this.root.style.setProperty('--chip-h', this.tr.offsetHeight + 'px'); }).observe(this.tr);
    this.slotEl = { pf: this.pf, buffs: this.buffs, party: this.party, tr: this.tr, mm: this.mm, mb, tg: this.tg, boss: this.boss, lane: this.toasts, loot: this.loot, prompt: this.prompt, xpb: this.xpb, bar: this.pad };
    this.click = h('h click sh hide', 'Click to play', ui);
    this.fade = h('h fade', '', ui);

    this.bind();
    addEventListener('keydown', (e) => this.key(e));
    addEventListener('resize', () => this.layout());
    this.layout();
  }

  // ---- layout ------------------------------------------------------------------------
  /** thumbs on the glass: the buttons sit in seats; a mouse has the bar and the keys */
  private get touchy(): boolean { return this.form === 'portrait' || this.form === 'landscape'; }
  private mode = '';
  private layout(): void {
    const w = innerWidth, hh = innerHeight, touch = this.g.input.device === 'touch' || FORCE_TOUCH;
    const port = hh > w;
    this.form = formFor(w, hh, touch);
    this.root.style.setProperty('--s', hudScale(w, hh, this.form).toFixed(3));
    // `slim`: too little room for the desk's frames (a phone, or a mouse in a small window), so the phone's
    const m = (touch ? 'touch ' : 'desk ') + (port ? 'port' : 'land') + (this.form === 'desktop' ? ' wide' : ' slim');
    if (m !== this.mode) { for (const c of ['touch', 'desk', 'port', 'land', 'wide', 'slim']) this.root.classList.toggle(c, m.includes(c)); this.mode = m; }
    const sig = this.form + (this.lefty ? ' lefty' : '');
    if (sig !== this.slotSig) {
      this.slotSig = sig; this.seatSig = '';
      this.root.classList.toggle('lefty', this.lefty);
      this.g.input.stickRight = this.lefty;
      const table = SLOTS[this.form];
      for (const [id, el] of Object.entries(this.slotEl) as [SlotId, HTMLElement][]) {
        const p = mirror(table[id], this.lefty);
        Object.assign(el.style, slotStyle(p));
        el.dataset.at = p.at;
        el.classList.remove(...[...el.classList].filter((c) => c.startsWith('sl-')));
        if (p.cls) el.classList.add(...p.cls.split(' ').map((c) => 'sl-' + c));
      }
      // the bar is the pad on a desk; on a phone the pad spans the bottom edge and seats its buttons
      if (this.touchy) Object.assign(this.pad.style, { left: 'var(--sl)', right: 'var(--sr)', top: 'auto', bottom: 'var(--sb)', translate: 'none', width: '', display: '' });
    }
  }

  /**
   * Lane L's pieces join the layout once they exist: the chat dock takes its slot (docked bottom
   * left on a desk; the phone's sheet places itself), and a happening's countdown heads the notice
   * lane in every form, so it never meets the tracker, the target or the lane's notices.
   */
  private adopt(): void {
    if (!this.slotEl.chat) {
      const c = this.root.querySelector<HTMLElement>(':scope > .chat');
      if (c) { this.slotEl.chat = c; this.slotSig = ''; }
    }
    const k = this.root.querySelector<HTMLElement>(':scope > .hapclk');
    if (k) this.toasts.prepend(k);
  }

  /**
   * A happening's chip is news for a few seconds; after that it stays only for who is there, or has begun it
   * (a raid two isles off kept its countdown on the glass for minutes). The maps go on marking it.
   */
  private hapId = ''; private hapT = 0;
  private hapNear(): void {
    const v = this.g.quests.happening, p = this.g.player.pos, el = this.toasts.querySelector<HTMLElement>(':scope > .hapclk');
    if (!el) return;
    const id = v ? v.id : '';
    if (id !== this.hapId) { this.hapId = id; this.hapT = 0; }
    this.hapT += 0.2;
    if (!v) { el.classList.remove('far'); return; }
    // (a storm on the sea overhead is no news in the Dry Deep; one walked away from is let go of further off than one not begun)
    const layer = HAPPENINGS.find((h) => h.id === v.id)?.layer, other = layer === 'surface' ? p.y < CEIL : layer === 'deep' && p.y >= CEIL;
    el.classList.toggle('far', other || (this.hapT > HAP_NEWS && Math.hypot(v.x - p.x, v.z - p.z) > (v.progress > 0 ? 2 : 1) * HAP_NEAR));
  }

  /** "Heavy: finisher. Heavy (or hold Attack): ..." for a button, from lane F2's kit */
  private roleText(id: string): string | null {
    const e = this.kitOf(id);
    return e ? `${e.name}: ${e.role}${e.tip ? '. ' + e.tip : ''}` : null;
  }
  /** the kit entry a button fires now: afloat or riding, the buttons are the boat's and the mount's */
  private kitOf(id: string): KitEntry | null {
    if (this.stance === 'sail' || this.stance === 'ride') return null;
    const k = kitFor(id, this.g.actions.skillId, this.g.progress.ranged);
    return k ? KIT[k] ?? null : null;
  }
  /** touch: hold a button half a second and its role shows over it (the press still does what it does) */
  private roleTip(el: HTMLElement, id: string): void {
    let t = 0;
    const clear = () => { clearTimeout(t); };
    el.addEventListener('pointerdown', () => {
      clear();
      if (!this.touchy) return;
      t = window.setTimeout(() => {
        const e = this.kitOf(id);
        if (!e) return;
        this.root.querySelector('.rolebub')?.remove();
        const r = el.getBoundingClientRect(), b = h('rolebub sh', `<b>${esc(e.name)}</b><span>${esc(e.role)}</span>`, this.layer);
        b.style.left = `${Math.min(innerWidth - 90, Math.max(90, r.left + r.width / 2))}px`; b.style.top = `${r.top - 8}px`;
        setTimeout(() => b.remove(), 1600);
      }, 500);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, clear);
  }

  /** Seat the thumbs for the stance (touch), or fill the action bar (desktop): src/ui/layout.ts. */
  /** buttons for what the hero has not got yet (a weapon, the boat, the bell) */
  /** the last blow the hero took: the death screen names it */
  private lastHit: { foe: string | null; move: string | null; kind: string } | null = null;
  private locked = new Set<BtnId>();
  private boostIc = 'ui-sail';
  private seat(avail: Set<BtnId>, promptUp: boolean): void {
    const sig = this.form + this.stance + [...avail].join() + promptUp + this.g.actions.skillId + this.g.progress.ranged + [...this.locked].join();
    if (sig === this.seatSig) return;
    this.seatSig = sig;
    for (const b of Object.values(this.btn)) { b.el.classList.add('unseat'); b.el.classList.remove('off', 'lock'); }
    if (this.form === 'desktop' || this.form === 'compact') {
      DESK_BAR.forEach((slot, i) => {
        const id = barPick(slot, this.stance, this.g.player.mode === 'swim'), b = this.btn[id];
        if (!b) return;
        b.el.classList.remove('unseat');
        b.el.style.order = String(i);
        const lock = this.locked.has(id);
        (b.el.querySelector(".key") as HTMLElement).textContent = id === 'boost' ? 'Shift' : slot.key; b.el.title = (this.roleText(id) ?? slot.name) + (lock ? ' (not yet)' : '');
        if (!lock && barGone(id, this.stance, avail)) b.el.classList.add('unseat');
        b.el.classList.toggle('off', !avail.has(id));
        b.el.classList.toggle('lock', lock);
        b.el.style.width = b.el.style.height = b.el.style.left = b.el.style.right = b.el.style.bottom = '';
      });
      return;
    }
    const thumbSide = this.lefty ? 'left' : 'right', farSide = this.lefty ? 'right' : 'left';
    for (const p of seatsFor(this.form, this.stance, avail, promptUp)) {
      const b = this.btn[p.id];
      if (!b) continue;
      const side = p.far ? farSide : thumbSide, other = p.far ? thumbSide : farSide;
      b.el.classList.remove('unseat');
      b.el.style.width = b.el.style.height = `max(44px, calc(var(--s) * ${p.d}px))`;
      b.el.style.setProperty(side, `calc(var(--s) * ${p.x}px)`);
      b.el.style.setProperty(other, 'auto');
      b.el.style.bottom = `calc(var(--s) * ${p.y}px)`;
      b.el.style.order = '';
    }
  }

  // ---- bus -----------------------------------------------------------------------------
  private bind(): void {
    const g = this.g, bus = g.bus;
    bus.on('hit', (e) => {
      this.hitOne = true;
      if (e.kind === 'fire' || e.kind === 'poison') { if (e.amount >= 1) this.num(e.pos.x, e.pos.y + 0.3, e.pos.z, String(Math.round(e.amount)), 'weak', 0.6); return; }
      if (e.blocked) return this.num(e.pos.x, e.pos.y + 0.5, e.pos.z, 'Blocked', 'block', 0.7);
      // the pellets of one shot add up to one number
      const L = this.lastNum, one = L.id === e.targetId && L.at === g.vfx.now && L.n !== null;
      L.sum = e.amount + (one ? L.sum : 0); L.crit = e.crit || (one && L.crit); L.id = e.targetId; L.at = g.vfx.now;
      if (one) L.n!.on = false;
      L.n = this.num(e.pos.x, e.pos.y + 0.5, e.pos.z, Math.round(L.sum) + (L.crit ? '!' : ''), L.crit ? 'crit' : e.weak ? 'weak' : '', L.crit ? 1 : 0.8, dmgScale(L.sum, g.progress.sheet.attack));
    });
    // lane F2's moments: a perfect dodge says so over the hero; a boss's entrance gets its name card
    bus.on('player:perfect', () => { const p = g.player.pos; this.num(p.x, p.y + 2.4, p.z, 'Perfect!', 'perfect', 1.1, 1.15); });
    bus.on('boss:intro', (b) => { if (!g.director.holds) this.bossCard(b.name, b.title, b.secs); }); // (a first meeting has its name in the scene)
    bus.on('player:damaged', (e) => { if (e.dir) { const q = g.player.pos; this.hurtAt.set(q.x - e.dir.x * 3, q.y + 1, q.z - e.dir.z * 3); this.hurtT = 1; } });
    bus.on('player:damaged', (e) => {
      // the blow that fells the hero is named on the death screen
      const f = e.fromId === null ? null : g.combat.enemies.find((x) => x.id === e.fromId) ?? null;
      this.lastHit = { foe: f ? f.name : null, move: f && f.atk ? f.atk.id : null, kind: e.kind };
    });
    bus.on('player:damaged', (e) => { const p = g.player.pos; this.num(p.x, p.y + 2, p.z, '-' + Math.round(e.amount), 'hurt', 0.9); this.vgK = Math.min(1, this.vgK + 0.45 + e.amount / g.progress.sheet.maxHp); });
    bus.on('player:heal', (e) => { if (e.amount >= 4) { const p = g.player.pos; this.num(p.x, p.y + 2, p.z, '+' + Math.round(e.amount), 'heal', 0.9); } });
    bus.on('player:xp', () => { this.tXp = 0; });
    bus.on('player:xp', (e) => this.feed(`<span class="xp">+${e.amount} XP</span>`, 'ui-star'));
    bus.on('dollars', (e) => { if (e.amount > 0) this.feed(`<span class="gold">+${e.amount}</span>`, 'ui-dollar'); });
    bus.on('item:gain', (e) => { if (e.silent) return; const it = itemById(e.id); if (it) this.feed(`<span style="color:${RARITY_CSS[rarityOf(e.id)]}">${esc(it.name)}</span>${e.count > 1 ? ' ×' + e.count : ''}`, it.icon); });
    bus.on('toast', (e) => {
      // quest step changes are already shown by the tracker; keep the centre of the screen clear
      const q = g.quests.tracked();
      if ((e.kind ?? 'info') === 'info' && q && e.text.startsWith(q.name + ':')) return;
      if (/^Level \d+!?$/.test(e.text) || e.text.startsWith('Discovered:') || e.text.startsWith('Title earned:')) return; // these get a banner
      // a fight's own title ("Ambush!", "The Golden Scuttler!", the Maelstrom): a headline that shows in the fight, queued with the rest
      if (e.kind === 'title') { this.lane.head('', esc(e.text), '', { fight: true, secs: 2.4 }); return; }
      this.toast(e.text, e.kind ?? 'info');
    });
    bus.on('player:levelup', () => { this.tXp = 0; });
    bus.on('player:levelup', (e) => { this.banner('lvl', 'Level Up', 'Level ' + e.level, 'Stronger, tougher, saltier.', 2.4); g.vfx.levelUp(g.player.pos as THREE.Vector3); g.cam.kick(-4); });
    bus.on('place:discover', (e) => { const p = PLACES.find((q) => q.id === e.id); if (p && discoverXp(p) > 0) this.banner('', 'Discovered', p.name, p.blurb, 3.2); });
    bus.on('quest:start', (e) => { const q = g.quests.quests().find((x) => x.id === e.id); if (q && q.kind !== 'bounty') this.banner('', q.kind === 'main' ? 'Main Quest' : q.kind === 'happening' ? 'Happening' : 'New Quest', q.name, '', 2.2); });
    bus.on('quest:complete', (e) => { const q = g.quests.quests().find((x) => x.id === e.id); if (q && q.kind !== 'bounty') this.banner('', 'Quest Complete', q.name, paidWords(e), 3.2); });
    bus.on('quest:update', () => { this.tr.classList.remove('flash'); void this.tr.offsetWidth; this.tr.classList.add('flash'); });
    bus.on('bounty:claim', (e) => { const b = g.quests.bounties().find((x) => x.enemyId === e.enemyId); this.banner('', 'Title Earned', e.title, b ? `${b.reward} sand dollars wait at the board in Castaway Camp` : '', 2.8); });
    bus.on('boss:end', (e) => { if (e.won) this.banner('lvl', 'Victory', 'Boss Defeated', '', 3); });
    bus.on('collect', (e) => this.toast(`${e.kind[0].toUpperCase() + e.kind.slice(1)} found · ${e.found}/${e.total}`, 'loot'));
  }

  private key(e: KeyboardEvent): void {
    if (this.dlgView) {
      const ops = this.dlgView.final ?? this.dlgView.options;
      if (e.code.startsWith('Digit')) { const i = Number(e.code.slice(5)) - 1; if (i >= 0 && i < ops.length) this.choose(i); }
      else if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { if (this.dlgChars < this.dlgView.text.length) this.dlgChars = 1e9; else if (this.midOffer()) this.g.quests.choose(0); else this.choose(0); e.preventDefault(); }
      else if (e.code === 'Escape') { const i = ops.findIndex((o) => o.kind === 'bye'); if (i >= 0) this.choose(i); }
    } else if (this.dead && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && this.sys.deathT > 1.2) this.sys.respawn();
  }

  // ---- feedback primitives ---------------------------------------------------------------
  /** Combat text over a spot; `k` sizes it (a big blow reads big). */
  private numSide = 1;
  num(x: number, y: number, z: number, text: string, cls: string, life: number, k = 1): Num {
    let n = this.nums.find((q) => !q.on);
    if (!n) n = this.nums.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
    n.on = true; n.x = x; n.y = y; n.z = z; n.t = 0; n.life = life; n.k = k;
    // damage springs off the blow to one side and the next to the other, clear of the bar and of each other; words rise
    const hit = /^\d/.test(text); n.jx = hit ? (this.numSide = -this.numSide) * (44 + Math.random() * 16) : (Math.random() - 0.5) * 30; n.up = hit ? 0 : 58;
    n.el.className = 'h dn sh ' + cls; n.el.textContent = text;
    return n;
  }
  private readonly lastNum: { id: number; at: number; sum: number; crit: boolean; n: Num | null } = { id: -1, at: -1, sum: 0, crit: false, n: null };
  /** A line in the one notice lane (2.5 s, repeats folded with a count). */
  toast(text: string, kind = 'info'): void {
    const k: NoticeKind = kind === 'good' || kind === 'warn' || kind === 'loot' || kind === 'quest' ? kind : kind === 'title' ? 'good' : 'info';
    this.lane.toast(esc(text), k);
  }
  feed(html: string, ic: string, cls = ''): void {
    const d = h('sh ' + cls, icon(ic) + html, this.loot);
    setTimeout(() => d.remove(), 3800);
    while (this.loot.childElementCount > 5) this.loot.firstElementChild!.remove();
  }
  /** A boss's name card, at the head of the notice lane (where the countdown sits), for its entrance. */
  /** while a boss's card is up the lane holds: one big title at a time, and what was showing waits its turn */
  private cardT = 0;
  private bossCard(name: string, title: string, secs: number): void {
    this.root.querySelector('.bosscard')?.remove();
    const c = h('bosscard', `<div class="k">${esc(title)}</div><div class="t">${esc(name)}</div>`);
    this.toasts.prepend(c);
    const life = Math.max(2.2, secs + 0.8);
    this.cardT = life;
    setTimeout(() => c.remove(), life * 1000);
  }
  /** A headline in the one notice lane: small caps, a big line, a line under it. Small on repeat. */
  banner(cls: string, k: string, t: string, d: string, life = 2.6): void {
    this.lane.head(esc(k), esc(t), esc(d), { gold: cls === 'lvl', secs: Math.max(2.4, life) });
  }

  /** what the hero is saving for (src/sim/progress/wish.ts), beside the purse; a word when they can have it */
  private pillSig = '';
  private wishEl!: HTMLElement; private wishT = 0; private wishSig = ''; private wishReady = '';
  private wish(dollars: number, dt: number): void {
    if ((this.wishT -= dt) > 0) return;
    this.wishT = 0.5;
    const g = this.g, P = g.progress, w = pickWish((id) => P.has(id), P.sheet.level, (f) => g.quests.flag(f));
    const name = w ? itemById(w.id)?.name ?? '' : '', can = !!w && dollars >= w.price;
    const sig = w ? `${w.id}|${can}|${w.price}` : '';
    if (sig !== this.wishSig) { this.wishSig = sig; this.wishEl.textContent = w ? (can ? `✓ ${name}` : `/ ${w.price} ${name}`) : ''; this.wishEl.classList.toggle('on', can); }
    // once a thing: the news that it can be had, and where
    if (w && can && this.wishReady !== w.id && !g.quests.flag(`wishtold:${w.id}`)) {
      const k = KEEPER[w.shop];
      this.wishReady = w.id; g.quests.setFlag(`wishtold:${w.id}`);
      if (k) this.toast(`You can afford the ${name}. ${k.name} sells it at ${k.at}.`, 'good');
    }
  }

  /** the line under a headline: what came with it, or its own words */
  private under(n: Notice): string {
    return n.also.length ? `<div class="d">${n.also.join(' · ')}</div>` : n.em && !n.minor ? `<div class="d">${n.em}</div>` : '';
  }
  /** what the lane had no room or no time for goes down the side with the loot */
  private drawFeed(): void {
    for (const l of this.lane.takeFeed()) this.feed(`<span>${l.text}${l.count > 1 ? ` ×${l.count}` : ''}</span>`, l.kind === 'quest' ? 'ui-quest' : l.kind === 'head' ? 'ui-star' : 'ui-compass', 'say');
  }

  /** Draw what the lane holds: a banner, a toast (with its count) or a tip, one at a time. */
  private drawLane(): void {
    const n = this.lane.cur;
    if (this.lane.rev === this.laneRev) return;
    this.laneRev = this.lane.rev;
    if (n && n === this.laneCur && this.laneEl) {
      // the same line again: its count, or new words, in place
      const c = this.laneEl.querySelector('.c');
      if (n.kind === 'head') { this.laneEl.querySelector('.d')?.remove(); this.laneEl.insertAdjacentHTML('beforeend', this.under(n)); }
      if (c) c.innerHTML = n.text + (n.count > 1 ? ` <em>×${n.count}</em>` : '');
      this.laneEl.style.animation = 'none'; void this.laneEl.offsetWidth; this.laneEl.style.animation = '';
      return;
    }
    const old = this.laneEl;
    if (old) { old.classList.add('gone'); setTimeout(() => old.remove(), 350); }
    this.laneCur = n; this.laneEl = null;
    if (!n) return;
    let e: HTMLElement;
    if (n.kind === 'head') {
      e = h('banner sh' + (n.gold ? ' lvl' : '') + (n.minor ? ' minor' : ''), `<div class="k">${n.small}</div><div class="t c">${n.text}</div>${this.under(n)}`, this.toasts);
    } else if (n.kind === 'tip') {
      e = h('toast tip sh', `<b>${n.small}</b><span class="c">${n.text}</span>`, this.toasts);
    } else {
      e = h('toast sh ' + n.kind, `<span class="c">${n.text}${n.count > 1 ? ` <em>×${n.count}</em>` : ''}</span>`, this.toasts);
    }
    e.style.setProperty('--life', Math.max(0.6, n.secs - 0.45) + 's');
    this.laneEl = e;
  }

  /** First-time tips: each once, when it first matters; retired unseen when already done. */
  private tips(dt: number, fight: boolean, busy: boolean): void {
    const g = this.g, pl = g.player, P = g.progress;
    if (!this.tipsOn || busy) { if (busy) this.tipUp = null; return; }
    this.playT += dt; this.tipGap -= dt;
    // what the hands have done already needs no teaching
    const I = g.input;
    for (const b of ['heavy', 'skill', 'potion', 'swap', 'whistle'] as const) if (I.pressed(b)) this.pressed.add(b);
    this.sinceFight = fight ? 0 : this.sinceFight + dt;
    // a tip is taught once it has been up long enough to read: one that a fight or a talk cut short comes again
    if (this.tipUp) {
      if (this.lane.cur?.kind === 'tip') { if ((this.tipSeen += dt) > TIP_READ) { this.tipsDone.add(this.tipUp); this.keepTips(); this.tipUp = null; } }
      else this.tipUp = null;
    }
    if (Number.isFinite(this.lastX)) this.walked += Math.min(2, Math.hypot(pl.pos.x - this.lastX, pl.pos.z - this.lastZ));
    this.lastX = pl.pos.x; this.lastZ = pl.pos.z;
    if (g.input.lookIdle < 0.2) this.looked = true;
    if (pl.mode === 'sail') this.sailed = true;
    if ((this.tipT -= dt) > 0) return;
    this.tipT = 0.5;
    const boat = this.sys.boat, touch = this.mode.startsWith('touch');
    const prompt = this.sys.prompt ? this.sys.prompt.kind : null;
    const ranged = P.ranged ? (itemById(P.ranged)?.name ?? P.ranged).toLowerCase() : null;
    const r = tipStep(this.tipsDone, {
      touch, since: this.playT, walked: this.walked, looked: this.looked, prompt, fight, dodged: this.dodged,
      ranged, drawn: g.actions.aimMode, sailed: this.sailed, swimming: pl.mode === 'swim', swum: this.swum,
      foe: !fight && g.combat.enemies.some((e) => e.alive && e.ai !== 'hidden' && Math.abs(e.pos.y - pl.pos.y) < 5 && e.pos.distanceTo(pl.pos) < 18),
      hit: this.hitOne, sinceFight: this.sinceFight, pressed: this.pressed, level: P.sheet.level,
      hurt: P.sheet.hp < P.sheet.maxHp * 0.6 && this.sys.potionCount > 0, spare: P.ownedWeapons('melee').length > 1 || P.ownedWeapons('ranged').length > 1,
      sailing: pl.mode === 'sail', riding: pl.mode === 'ride', farGoal: /km$|[2-9]\d\d m$/.test(this.far),
      boatFar: !!boat && P.has('boat') && pl.mode === 'ground' && Math.hypot(boat.pos.x - pl.pos.x, boat.pos.z - pl.pos.z) > 45,
    });
    let changed = r.retire.length > 0;
    for (const id of r.retire) this.tipsDone.add(id);
    if (r.due && !this.tipUp && this.tipGap <= 0) {
      const t = tipText(r.due, { touch, ranged });
      if (this.lane.tip(t.title, t.text)) { this.tipUp = r.due; this.tipSeen = 0; this.tipGap = TIP_GAP; }
    }
    if (changed) this.keepTips();
  }
  private keepTips(): void { try { localStorage.setItem(TIPS_KEY, JSON.stringify([...this.tipsDone])); } catch { /* storage blocked */ } }

  // ---- dialog ----------------------------------------------------------------------------
  /** an offer still has pages to read: its choices are up already, and a tap on the words turns the page */
  private midOffer(): boolean { const v = this.dlgView; return !!v?.final && !!v.page && v.page.i < v.page.n - 1; }
  /** Pick a shown choice. An offer's choices answer from any page (the rest of its words are skipped). */
  private choose(i: number): void {
    const g = this.g, v = this.dlgView;
    if (!v) return;
    const o = (v.final ?? v.options)[i];
    g.bus.emit('sfx', { name: o?.kind === 'accept' || o?.kind === 'turnin' ? 'ui_confirm' : 'ui_tap' });
    const shop = o?.kind === 'shop' ? v.shopId : undefined;
    if (this.midOffer()) g.quests.skipDialog();
    g.quests.choose(i);
    if (shop) this.onShop?.(shop);
  }
  private syncDialog(dt: number): void {
    const g = this.g, v = g.quests.dialog;
    if (v !== this.dlgView) {
      this.dlgView = v;
      if (!v) {
        this.dlg?.remove(); this.dlg = null; g.director.hide('talk'); g.heroHidden = false;
        return;
      }
      if (!this.dlg) {
        this.dlg = h('h dlg', '<div class="in"><div class="who"></div><div class="tx"></div><div class="more"></div><div class="ops"></div></div>', this.root); this.dlg.dataset.ui = '';
        this.dlgTx = this.dlg.querySelector('.tx'); this.dlgOps = this.dlg.querySelector('.ops'); this.dlgMore = this.dlg.querySelector('.more');
        onTap(this.dlgTx!.parentElement!, (e) => { if ((e.target as HTMLElement).closest('.op, .offer')) return; if (this.dlgView && this.dlgChars < this.dlgView.text.length) this.dlgChars = 1e9; else if (this.midOffer()) g.quests.choose(0); else if (this.dlgView && this.dlgView.options.length <= 1) this.choose(0); });
        g.input.releasePointer();
      }
      const npc = g.quests.npcs.find((n) => n.id === v.npcId);
      (this.dlg.querySelector('.who') as HTMLElement).innerHTML = esc(v.speaker) + (npc && npc.title && npc.name === v.speaker ? `<small>${esc(npc.title)}</small>` : '');
      this.dlgChars = 0;
      this.dlgOps!.innerHTML = '';
      this.offerCard(v);
      (v.final ?? v.options).forEach((o, i) => {
        const ic = o.kind === 'accept' ? 'ui-quest' : o.kind === 'turnin' ? 'ui-check' : o.kind === 'shop' ? 'ui-dollar' : o.kind === 'bye' ? 'ui-close' : o.kind === 'ask' ? 'ui-talk' : 'ui-chevron';
        const b = h('op ' + (o.kind ?? ''), icon(ic) + `<span>${esc(o.text)}</span>`, this.dlgOps!);
        onTap(b, () => this.choose(i));
      });
      // frame the speaker
      talkShot(g, v); // (shots/talk.ts)
    }
    if (v && this.dlgTx) {
      const before = Math.floor(this.dlgChars);
      this.dlgChars += dt * 55;
      const n = Math.min(v.text.length, Math.floor(this.dlgChars));
      if (n !== before || n === v.text.length) {
        if (this.dlgTx.dataset.n !== String(n) || this.dlgTx.dataset.t !== v.text) {
          this.dlgTx.textContent = v.text.slice(0, n); this.dlgTx.dataset.n = String(n); this.dlgTx.dataset.t = v.text;
          if (n < v.text.length && n % 3 === 0 && !this.voiced?.(v.voice)) g.bus.emit('sfx', { name: 'dialog_blip', vol: 0.35 });
        }
      }
      const done = n >= v.text.length;
      // an offer's choices are up from the first word: Talk, then Accept, is two taps
      this.dlgOps!.style.visibility = done || v.final ? 'visible' : 'hidden';
      this.dlgMore!.style.display = (done && !this.midOffer()) || (!done && v.final) ? 'none' : '';
      if (v.final) this.dlgMore!.textContent = this.touchy ? 'tap the words to read on ▸' : 'E to read on ▸';
    }
  }

  /** A quest on offer as a card: its name, kind and level in con colour, what it is, and what it pays. */
  private offerCard(v: DialogView): void {
    const inner = this.dlg!.querySelector('.in') as HTMLElement;
    inner.querySelector('.offer')?.remove();
    inner.classList.toggle('of', !!v.offer);
    const o = v.offer;
    if (!o) { this.dlgMore!.textContent = this.touchy ? 'tap ▸' : 'E ▸'; return; }
    const con = CON_HEX[conColor(o.level, this.g.progress.sheet.level)];
    const items = o.items.map((r) => { const it = itemById(r.item); return it ? `<span class="r it">${icon(it.icon)}${esc(it.name)}${r.count > 1 ? ` ×${r.count}` : ''}</span>` : ''; }).join('');
    const card = h('offer', `<div class="oh"><span class="ok ${o.kind}">${o.kind === 'main' ? 'Main quest' : 'Side quest'}</span><span class="ol" style="color:${con}">Lv ${o.level}</span></div>`
      + `<b class="on">${esc(o.name)}</b><p>${esc(o.summary)}</p>`
      + `<div class="rw"><span class="r xp"><i>XP</i>${o.xp}</span>${o.dollars ? `<span class="r gold">${icon('ui-dollar')}${o.dollars}</span>` : ''}${items}</div>`, inner);
    inner.insertBefore(card, this.dlgOps);
  }

  // ---- minimap -----------------------------------------------------------------------------
  /** The zone's chart (src/ui/chart.ts): the map draws it at any zoom, the minimap turns a picture of it. */
  private chart_: Chart | null = null;
  get chart(): Chart {
    return (this.chart_ ??= new Chart(this.g.world.terrain, TOWN_ROOFS));
  }
  mapImage(layer: 'upper' | 'lower'): HTMLCanvasElement {
    return (this.maps[layer] ??= chartPicture(this.chart, this.g.world.terrain, layer === 'upper' ? 'surface' : 'deep', MINI_RES));
  }

  private drawMini(): void {
    const g = this.g, x = this.mmX, W = 192, p = g.player.pos, T = g.world.terrain;
    const lower = p.y < CEIL - 2;
    const img = this.mapImage(lower ? 'lower' : 'upper');
    const R = g.player.mode === 'sail' ? 110 : 62; // metres from centre to edge
    const px = (p.x - T.origin) * MINI_RES, pz = (p.z - T.origin) * MINI_RES, r = R * MINI_RES;
    x.imageSmoothingEnabled = true;
    x.fillStyle = lower ? '#0e0c22' : '#1e54b4'; x.fillRect(0, 0, W, W);
    x.drawImage(img, px - r, pz - r, r * 2, r * 2, 0, 0, W, W);
    const k = W / (R * 2);
    const dot = (wx: number, wz: number, col: string, rad: number, clamp = false, shape = 0) => {
      let dx = (wx - p.x) * k, dz = (wz - p.z) * k;
      const d = Math.hypot(dx, dz), lim = W / 2 - 9;
      if (d > lim) { if (!clamp) return; dx *= lim / d; dz *= lim / d; }
      if (shape === 2) { drawBoat(x, W / 2 + dx, W / 2 + dz, rad); return; }
      x.fillStyle = col; x.strokeStyle = '#141a36'; x.lineWidth = 2.5;
      x.beginPath();
      if (shape === 1) { x.moveTo(W / 2 + dx, W / 2 + dz - rad * 1.3); x.lineTo(W / 2 + dx + rad, W / 2 + dz); x.lineTo(W / 2 + dx, W / 2 + dz + rad * 1.3); x.lineTo(W / 2 + dx - rad, W / 2 + dz); x.closePath(); }
      else x.arc(W / 2 + dx, W / 2 + dz, rad, 0, 6.283);
      x.stroke(); x.fill();
    };
    for (const s of g.quests.spied()) { const a = W / 2 + (s.pos.x - p.x) * k, b = W / 2 + (s.pos.z - p.z) * k; if (Math.hypot(a - W / 2, b - W / 2) < W / 2 - 10 && (s.pos.y < CEIL) === lower) drawCross(x, a, b, 6); }
    for (const e of g.combat.enemies) if (e.alive && e.ai !== 'hidden' && Math.abs(e.pos.y - p.y) < 30) dot(e.pos.x, e.pos.z, e.aggro ? '#ff4a3a' : '#e88a6a', e.boss ? 8 : e.elite ? 5.5 : 3.6);
    // folk: a plain dot to talk to; a badge with a glyph for quests (! to take, ? to hand in; gold for the main quest) and shops (a coin)
    for (const n of g.quests.npcs) {
      if (!n.visible || Math.abs(n.pos.y - p.y) >= 40) continue;
      const m = n.marker;
      if (!m || m === 'talk') { dot(n.pos.x, n.pos.z, '#ffffff', 3.4); continue; }
      const dx = (n.pos.x - p.x) * k, dz = (n.pos.z - p.z) * k;
      if (Math.hypot(dx, dz) > W / 2 - 12) continue;
      const cx = W / 2 + dx, cy = W / 2 + dz, main = m === 'main' || m === 'main_turnin', shop = m === 'shop';
      x.fillStyle = shop ? '#3fd0c9' : main ? '#ffc83a' : '#9fe8ff'; x.strokeStyle = '#141a36'; x.lineWidth = 3;
      x.beginPath(); x.arc(cx, cy, 10, 0, 6.283); x.stroke(); x.fill();
      x.fillStyle = '#141a36'; x.font = '900 15px ui-rounded, system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
      if (shop) { x.beginPath(); x.arc(cx, cy, 5, 0, 6.283); x.lineWidth = 2.4; x.stroke(); }
      else x.fillText(m === 'turnin' || m === 'main_turnin' ? '?' : '!', cx, cy + 1);
      x.textBaseline = 'alphabetic';
    }
    if (this.sys.boat && g.player.mode !== 'sail') dot(this.sys.boat.pos.x, this.sys.boat.pos.z, '#ffffff', 7, true, 2);
    const q = g.quests.tracked();
    const qm = questMarker(g, q);
    if (qm) {
      if (qm.area) drawArea(x, W / 2 + ((qm.at?.x ?? qm.x) - p.x) * k, W / 2 + ((qm.at?.z ?? qm.z) - p.z) * k, qm.area * k);
      dot(qm.x, qm.z, '#ffc83a', 7.5, true, 1);
      const up = heightOf(qm.under?.y ?? qm.y, p.y);
      if (up) {
        const dx = (qm.x - p.x) * k, dz = (qm.z - p.z) * k, d = Math.hypot(dx, dz), f = Math.min(1, (W / 2 - 9) / Math.max(1, d));
        // on the inner side of the pin, so the rim never cuts it
        drawHeight(x, W / 2 + dx * f + (dx > 0 ? -16 : 16), W / 2 + dz * f, 6, up);
      }
    }
    // the hero
    x.save(); x.translate(W / 2, W / 2); x.rotate(Math.PI - g.player.yaw);
    x.fillStyle = '#fff'; x.strokeStyle = '#141a36'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.stroke(); x.fill();
    x.restore();
    // camera heading tick
    x.save(); x.translate(W / 2, W / 2); x.rotate(Math.PI - g.cam.yaw);
    x.fillStyle = 'rgba(255,255,255,0.16)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, W * 0.42, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); x.closePath(); x.fill();
    x.restore();
    // rim ticks: the four quarters, north named
    x.strokeStyle = 'rgba(255, 244, 214, 0.85)'; x.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r0 = W / 2 - (i % 4 === 0 ? 11 : 6), r1 = W / 2 - 1.5;
      if (i === 0) continue;
      x.globalAlpha = i % 4 === 0 ? 0.9 : 0.45;
      x.beginPath(); x.moveTo(W / 2 + Math.sin(a) * r0, W / 2 - Math.cos(a) * r0); x.lineTo(W / 2 + Math.sin(a) * r1, W / 2 - Math.cos(a) * r1); x.stroke();
    }
    x.globalAlpha = 1;
    x.fillStyle = '#fff4d6'; x.font = 'bold 20px ui-rounded, system-ui'; x.textAlign = 'center'; x.fillText('N', W / 2, 22);
  }

  /** from the last blow to the end card's "Keep exploring" (ending.ts): no side quest steps in over the last words */
  theEnd = false;

  // ---- per frame -----------------------------------------------------------------------------
  update(dt: number): void {
    const g = this.g, P = g.progress, S = P.sheet, A = g.actions, pl = g.player, sys = this.sys, root = this.root;
    this.layout();
    const talking = !!g.quests.dialog;
    root.classList.toggle('aim', A.aimMode);
    root.classList.toggle('swim', pl.mode === 'swim');
    root.classList.toggle('sail', pl.mode === 'sail' || pl.mode === 'ride');
    root.classList.toggle('talk', talking);
    root.classList.toggle('menu', this.menuOpen);
    const cine = this.cine || g.setpieceFx.cine || g.director.holds;
    root.classList.toggle('cine', cine || sys.dead);
    const wasBlocked = g.input.blocked;
    g.input.blocked = talking || this.menuOpen || sys.dead || cine;
    // the chat dock borrows the mouse too, while it has the keys: closing it gives the view back
    const chatting = !!this.slotEl.chat?.classList.contains('focus');
    if ((wasBlocked || (this.chatHad && !chatting)) && !g.input.blocked) g.input.takePointer();
    this.chatHad = chatting;
    this.lane.tick(dt, { fight: g.combat.enemies.some((e) => e.aggro && e.alive) || !!g.combat.activeBoss, busy: talking || this.menuOpen || cine || sys.dead || this.cardT > 0 });
    this.cardT = Math.max(0, this.cardT - dt);
    while (g.setpieceFx.cards.length) { const c = g.setpieceFx.cards.shift()!; this.banner('', c[0], c[1], c[2], 3); }
    // traversal hints (lost in the Dry Deep, vents, the manta whistle)
    if ((this.hintT -= dt) < 0) { this.hintT = 2; this.hint(); }
    A.locked = g.input.blocked;

    // ---- player frame
    const hp = Math.max(0, S.hp), f = hp / S.maxHp;
    if (hp !== this.lastHp) { if (this.lastHp >= 0) this.tHp = 0; }
    if (hp !== this.lastHp) { this.hpB.style.transform = this.hpU.style.transform = `scaleX(${f})`; this.hpT.textContent = `${Math.ceil(hp)} / ${S.maxHp}`; this.lastHp = hp; }
    if (S.level !== this.lastLv) { (this.lv.lastElementChild as HTMLElement).textContent = String(S.level); this.lastLv = S.level; }
    this.lv.style.setProperty('--xp', String(S.xpNext === Infinity ? 1 : S.xp / S.xpNext));
    if (S.dollars !== this.lastMoney && this.lastMoney >= 0) this.tMoney = 0;
    this.wish(S.dollars, dt);
    if (S.dollars !== this.lastMoney) { this.money.textContent = String(S.dollars); this.lastMoney = S.dollars; }
    const showBr = sys.breath < sys.breathMax - 0.05;
    this.brBar.classList.toggle('hide', !showBr);
    if (showBr) this.brB.style.transform = `scaleX(${Math.max(0, sys.breath / sys.breathMax)})`;
    // low health + hurt vignette
    this.vgK = Math.max(0, this.vgK - dt * 1.6);
    const low = f < 0.3 && pl.alive ? (0.3 - f) / 0.3 * (0.45 + 0.2 * Math.sin(performance.now() / 180)) : 0;
    this.vg.style.opacity = String(Math.min(1, this.vgK + low));

    // ---- tracker
    const q = this.theEnd ? null : g.quests.tracked();
    const qsig = q ? q.id + q.step + q.objectives.map((o) => o.have + (o.done ? 'd' : '')).join() : '';
    if (qsig !== this.trSig.split('|')[0] && this.trSig) this.tQuest = 0;
    // ---- what rests (src/ui/quiet.ts)
    const fightNow = !!g.combat.activeBoss || g.combat.enemies.some((e) => e.aggro && e.alive);
    if (fightNow) this.fightT = 0;
    const fight = this.fightT < 1.5;
    const desk = this.form === 'desktop';
    const rs = restShow({ fight, hp, hpMax: S.maxHp, sinceHp: this.tHp, sinceXp: this.tXp, sinceMoney: this.tMoney, sinceQuest: this.tQuest, sincePlace: this.tPlace, breath: showBr, desktop: desk });
    this.pf.classList.toggle('qz', !rs.plate && !rs.money);
    this.pf.classList.toggle('qz-bar', !rs.plate);
    // the tide's words: always on a desk; on a phone they take the place name's line for 6 s when the tide turns
    const twOn = desk || (this.tTide < 6 && !rs.place);
    this.pn.classList.toggle('qz', !rs.place || (twOn && !desk));
    this.tw.classList.toggle('qz', !twOn);
    this.tTide += dt;
    for (const k of ['tHp', 'tXp', 'tMoney', 'tQuest', 'tPlace', 'fightT'] as const) this[k] += dt;
    // a phone upright has room for the chip only; on any phone the target frame takes the chip's place in a fight
    // (and a step with one thing to do is that one line: the card would only say it twice)
    const trMode = this.form === 'portrait' || this.form === 'compact' || (q && q.objectives.length < 2) ? 'line' : rs.tracker;
    this.tr.classList.toggle('qz-tg', this.form !== 'desktop' && (!!g.combat.activeBoss || !!g.actors.focus));
    this.route(q, dt);
    this.marker(q);
    const clock = clockWords(q?.clock, g.world.env), way = this.wayLine(q) || (q && this.far ? questMarker(g, q)?.label ?? '' : '');
    this.wayNow = way;
    const sig = qsig + '|' + trMode + '|' + way + '|' + clock;
    if (sig !== this.trSig) {
      this.trSig = sig;
      this.trMode = trMode;
      this.tr.classList.toggle('side', !!q && q.kind !== 'main');
      const foot = (way ? `<div class="qw">${icon('ui-compass')}<span>${esc(way)}</span><em></em></div>` : '') + (clock ? `<div class="qw qk">${icon('ui-clock')}<span>${esc(clock)}</span></div>` : '');
      if (q && trMode === 'line') {
        const line = chipLine(q);
        this.tr.innerHTML = `<div class="qn">${icon(q.state === 'ready' ? 'ui-quest-done' : 'ui-quest')}<span>${esc(q.name)}</span></div>` + (line ? `<div class="qs">${esc(line)}</div>` : '') + foot;
      } else this.tr.innerHTML = q ? `<div class="qn">${icon(q.state === 'ready' ? 'ui-quest-done' : 'ui-quest')}<span>${esc(q.name)}</span></div>` + (q.step ? `<div class="qs">${esc(q.step)}</div>` : '') + q.objectives.map((o) => `<div class="qo${o.done ? ' done' : ''}">${o.done ? '✓' : '•'} ${esc(o.text)}${o.need > 1 ? ` ${Math.min(o.have, o.need)}/${o.need}` : ''}</div>`).join('') + foot : '';
      this.trFar = this.tr.querySelector('.qw:not(.qk) em'); this.farS = '';
    }
    // how far, beside the way: the number over the marker, so the two never disagree
    // (and none beside a line about here and now: "Hold Z to dive 38 m")
    const far = HERE.test(way) ? '' : this.far;
    if (this.trFar && this.farS !== far) { this.farS = far; this.trFar.textContent = far; }
    this.hurtDir(dt);

    // ---- minimap
    this.mmT -= dt;
    if (this.mmT <= 0) {
      this.mmT = 0.1; this.drawMini();
      const place = g.world.placeAt(pl.pos.x, pl.pos.y, pl.pos.z);
      const name = place?.name ?? (pl.pos.y < CEIL ? 'The Dry Deep' : 'Open Sea');
      if (this.pn.textContent !== name) { this.pn.textContent = name; if (this.placeName) this.tPlace = 0; this.placeName = name; }
      this.tide.style.height = Math.round((1 - g.world.env.lowness) * 78 + 12) + '%';
      const env = g.world.env, ts = tideState(env.tidePhase), tw = tideWords(env.tidePhase, env.secondsToLow);
      if (ts !== this.tideS) { if (this.tideS) this.tTide = 0; this.tideS = ts; this.mm.dataset.tide = ts; }
      const pill = tidePill(env.tidePhase, env.secondsToLow, env.lowRemaining), ps = pill.arrow + pill.clock;
      if (ps !== this.pillSig) { this.pillSig = ps; this.tideI.innerHTML = `<em>${pill.arrow}</em>${pill.clock}`; }
      const twSig = tw.word + (tw.eta ? ' · ' + tw.eta : '');
      if (twSig !== this.twSig) { this.twSig = twSig; this.tw.textContent = twSig; }
    }

    // ---- target frame / boss bar
    const boss = g.combat.activeBoss;
    this.boss.classList.toggle('hide', !boss);
    if (boss) {
      const bf = Math.max(0, boss.hp / boss.maxHp);
      this.bossB.style.transform = this.bossU.style.transform = `scaleX(${bf})`;
      // the break meter under it: it fills gold, then runs out while the boss hangs open, and the line above says so
      const bk = boss.vars.finished ? 0 : boss.vars.broken ?? 0, open = bk > 0;
      (this.bossK.firstElementChild as HTMLElement).style.transform = `scaleX(${(open ? bk : boss.vars.brk ?? 0).toFixed(3)})`;
      if (open !== this.bossO) { this.bossO = open; this.boss.classList.toggle('open', open); this.bossN.textContent = ''; }
      if (this.bossN.textContent !== boss.name) { this.bossN.textContent = boss.name; const sub = this.boss.querySelector('.sub') as HTMLElement; sub.textContent = open ? 'Broken! Finish it' : `Level ${boss.level} · Boss`; sub.style.color = open ? '' : CON_HEX[conColor(boss.level, g.progress.sheet.level)]; }
    }
    const te = boss ? null : g.actors.focus;
    this.tg.classList.toggle('hide', !te);
    if (te) {
      if (te !== this.tgE || g.progress.sheet.level !== this.tgLv) { this.tgE = te; this.tgLv = g.progress.sheet.level; this.tgN.innerHTML = `<em style="color:${CON_HEX[conColor(te.level, this.tgLv)]}">Lv ${te.level}</em>${esc(te.name)}${te.affix ? `<i class="afx ${te.affix}">${AFFIX_NAME[te.affix]}</i>` : te.elite ? '<i class="afx elite">Elite</i>' : ''}`; this.tg.classList.toggle('rare', te.rare); this.tg.classList.toggle('elite', te.elite); }
      this.tgB.style.transform = this.tgU.style.transform = `scaleX(${Math.max(0, te.hp / te.maxHp)})`;
      const pct = Math.ceil((Math.max(0, te.hp) / te.maxHp) * 100) + '%';
      if (this.tgP.textContent !== pct) this.tgP.textContent = pct;
      // the cast bar: a foe winding up a blow fills it to the moment it lands
      const c = castOf(te), cs = c ? c.label + (c.danger ? '!' : '') : '';
      this.tgC.classList.toggle('hide', !c);
      if (c) {
        (this.tgC.firstElementChild as HTMLElement).style.transform = `scaleX(${c.k.toFixed(3)})`;
        if (cs !== this.castSig) { (this.tgC.lastElementChild as HTMLElement).textContent = c.label; this.tgC.classList.toggle('danger', c.danger); }
      }
      this.castSig = cs;
    } else this.tgE = null;
    if ((this.frameT -= dt) <= 0) { this.frameT = 0.2; this.frames(); }

    // ---- prompt
    const pr = talking || sys.dead || this.menuOpen || cine ? null : g.setPieces.prompt ?? (g.setPieces.maelstrom.phase !== 'idle' ? null : sys.prompt ?? (pl.mode === 'ride' && g.traversal.manta.active ? DISMOUNT : null));
    const ps = pr ? pr.kind + pr.id + pr.verb + pr.label : '';
    if (ps !== this.promptSig) {
      this.promptSig = ps;
      this.prompt.classList.toggle('hide', !pr);
      if (pr) {
        const ic = pr.kind === 'talk' ? 'ui-talk' : pr.kind === 'board' ? 'ui-sail' : pr.kind === 'disembark' ? 'ui-anchor' : 'ui-interact';
        this.prompt.innerHTML = `<div class="pi">${this.mode.startsWith('touch') ? icon(ic) : 'E'}</div><div>${esc(pr.verb)}${pr.label ? `<small>${esc(pr.label)}</small>` : ''}</div>`;
        this.prompt.style.animation = 'none'; void this.prompt.offsetWidth; this.prompt.style.animation = '';
      }
    }

    // ---- buttons
    const sk = A.skillId;
    if (sk !== this.skillIc) { this.skillIc = sk; this.btn.skill.ic.innerHTML = icon(sk === 'drop' ? 'anchordrop' : sk === 'storm' ? 'bolt' : sk); }
    this.btn.skill.el.style.setProperty('--cd', String(A.skillCd / Math.max(0.01, A.skillCdMax)));
    const pips = P.melee === 'trident' ? A.charge : -1;
    if (pips !== this.pips) { this.pips = pips; (this.btn.skill.el.querySelector('.pips') as HTMLElement).innerHTML = pips < 0 ? '' : Array.from({ length: 6 }, (_, i) => `<i class="${i < pips ? 'f' : ''}"></i>`).join(''); this.btn.skill.el.classList.toggle('dim', pips === 0); }
    const pid = sys.potionId ?? 'coconut', pic = itemById(pid)?.icon ?? 'coconut';
    if (pic !== this.potIc) { this.potIc = pic; this.btn.potion.ic.innerHTML = icon(pic); }
    this.btn.potion.n!.textContent = String(sys.potionCount);
    this.btn.potion.el.classList.toggle('dim', sys.potionCount <= 0);
    this.btn.potion.el.style.setProperty('--cd', String((P as unknown as { cooldownOf(id: string): number }).cooldownOf(pid)));
    const ric = A.aimMode ? 'ui-holster' : P.ranged ?? 'ui-aim';
    if (ric !== this.rangedIc) { this.rangedIc = ric; this.btn.ranged.ic.innerHTML = icon(ric); }
    // ---- the stance and what can be pressed in it: the slot tables seat the rest (src/ui/layout.ts)
    const aboard = pl.mode === 'sail' || pl.mode === 'ride';
    this.stance = stanceFor({ mode: pl.mode, aim: A.aimMode, fight: fightNow || this.fightT < 1.5 });
    // (Shift rides the ray's surge with the ray's own mark, not a sail)
    const surge = this.stance === 'ride' ? 'manta' : 'ui-sail';
    if (surge !== this.boostIc) { this.boostIc = surge; this.btn.boost.ic.innerHTML = icon(surge); }
    const st = this.stance, onFoot = st === 'explore' || st === 'fight', av = new Set<BtnId>();
    if (st === 'aim') av.add('fire').add('fire2');
    else if (st === 'sail' || st === 'ride') av.add('boost');
    else av.add('attack');
    if (pl.mode === 'ride') av.add('down');
    if (!aboard) av.add('dodge').add('jump').add(pl.mode === 'swim' ? 'down' : 'skill');
    if (onFoot) av.add('heavy');
    if (P.ranged) av.add('ranged');
    if (st === 'aim' && P.ranged === 'flintlock') av.add('barrel');
    const hurt = S.hp < S.maxHp;
    if (sys.potionCount > 0 ? st === 'fight' || st === 'swim' || hurt || !this.touchy : st === 'fight') av.add('potion');
    if (!(aboard && st !== 'aim') && P.ownedWeapons(A.aimMode ? 'ranged' : 'melee').length >= 2) av.add('swap');
    if (!(st === 'sail' || st === 'ride' || st === 'fight' || st === 'aim') && (P.has('boat') || (pl.mode === 'swim' && P.has('mantaWhistle')))) av.add('whistle');
    // (a foe that cannot be got at keeps a fight going for ever: at the water's edge, with nobody in reach, the boat can be
    // whistled for. On a phone the hero stood on Turtle Rock, told to sail, with no whistle to press)
    else if (st === 'fight' && P.has('boat') && canLeave({ boss: !!g.combat.activeBoss, over: pl.pos.y - g.world.sea.level, foes: g.combat.enemies, at: pl.pos, boat: sys.boat?.pos ?? null })) av.add('whistle');
    if (g.traversal.canBell) av.add('dive');
    // what the hero has not got yet: on the desktop bar these shrink to a stub (playtest 2, #5)
    const lk = new Set<BtnId>();
    if (!P.ranged && !P.ownedWeapons('ranged').length) lk.add('ranged');
    if (!P.ownedWeapons('ranged').includes('flintlock')) lk.add('barrel');
    if (P.ownedWeapons('melee').length < 2 && P.ownedWeapons('ranged').length < 2) lk.add('swap');
    if (!P.has('boat') && !P.has('mantaWhistle')) lk.add('whistle');
    if (!P.has('divingBell')) lk.add('dive');
    this.locked = lk;
    this.seat(av, !!pr && this.touchy);
    // the attack button says when the next press is a finisher (gold) or a counter (cold blue)
    const near = (e: (typeof g.combat.enemies)[number]) => e.alive && !!e.vars.broken && !e.vars.finished && e.pos.distanceTo(pl.pos) < FINISH_REACH + e.radius * e.scale;
    const big = g.combat.enemies.some(near) ? 'fin' : A.fighter.counterT > 0 ? 'ctr' : '';
    if (big !== this.bigNow) { this.bigNow = big; for (const n of ['attack', 'fire', 'fire2']) { const c = this.btn[n].el.classList; c.toggle('fin', big === 'fin'); c.toggle('ctr', big === 'ctr' && n === 'attack'); } }
    if (A.aimMode) {
      const bic = A.barrel === 'air' ? 'ui-barrel-air' : 'ui-barrel-water';
      if (this.btn.barrel.el.dataset.ic !== bic) { this.btn.barrel.el.dataset.ic = bic; this.btn.barrel.ic.innerHTML = icon(bic); }
      this.xh.classList.toggle('t', A.onTarget);
      this.xh.style.setProperty('--sp', String(Math.min(14, pl.anim.speed * 0.9 + A.rangedCd * 10)));
      this.hm.style.opacity = String(Math.max(0, 1 - A.hitMarkT / 0.25));
      this.hm.style.transform = `scale(${1 + Math.max(0, 1 - A.hitMarkT / 0.12) * 0.5})`;
      this.hm.classList.toggle('k', A.killMarkT < 0.35);
      const as = P.ranged === 'flintlock' ? 'f' + A.clip + (A.aim.gun.inWindow ? 'n' : A.aim.gun.hot ? 'h' : '') : '';
      if (as !== this.ammoSig) { this.ammoSig = as; this.ammo.innerHTML = as ? [0, 1].map((i) => `<i class="${i < A.clip ? (A.aim.gun.hot ? 'hot' : '') : A.aim.gun.inWindow ? 'now' : 'e'}"></i>`).join('') : ''; }
    }
    // (never in a capture: the media kit and the bots run without tips, or under automation)
    this.click.classList.toggle('hide', !(this.mode.startsWith('desk') && !g.input.pointerLocked && !g.input.blocked) || !this.tipsOn || navigator.webdriver);

    // ---- the one notice lane, and first-time tips
    this.drawLane();
    this.drawFeed();
    this.tips(dt, g.combat.enemies.some((e) => e.aggro && e.alive), talking || this.menuOpen || cine || sys.dead);

    this.numbers(dt);
    this.syncDialog(dt);

    // ---- death
    if (sys.dead && !this.dead && sys.deathT > 0.9) {
      const fin = g.quests.questState('mq13_crown'), rematch = fin.state === 'active' && fin.step === 3, sp = g.quests.respawnPoint();
      const lh = this.lastHit, why = lh ? `<div class="why sh">${esc(killLine(lh.foe, lh.move, lh.kind))}</div>` : '';
      this.dead = h('h dead', `<div><div class="t sh">Washed Up</div>${why}<div class="d sh">${esc(deathWords(g.world.placeAt(sp.x, sp.y + 0.5, sp.z), rematch))}</div><div class="btn">${rematch ? 'Face it again' : 'Get back up'}</div></div>`, this.root); this.dead.dataset.ui = '';
      onTap(this.dead.querySelector('.btn') as HTMLElement, () => this.sys.respawn());
      g.input.releasePointer();
    } else if (!sys.dead && this.dead) { this.dead.remove(); this.dead = null; }
  }

  /** The buff row, the crew frame and the experience bar (src/ui/frames.ts), five times a second. */
  private frames(): void {
    const g = this.g, P = g.progress, S = P.sheet, pl = g.player.pos, sys = this.sys;
    this.adopt();
    this.hapNear();
    const place = g.world.placeAt(pl.x, pl.y, pl.z);
    const chips = buffRow(P.buffs, { safe: !!place?.safe, breath: sys.breath < sys.breathMax - 0.05 ? sys.breath / sys.breathMax : null, low: S.hp < S.maxHp * 0.3 && S.hp > 0, night: g.world.env.isNight });
    const bs = chips.map((c) => c.id + c.time + Math.round(c.k * 20)).join();
    if (bs !== this.buffSig) {
      this.buffSig = bs;
      this.buffs.innerHTML = chips.map((c) => `<div class="bf ${c.kind}" title="${esc(c.name)}" style="--k:${c.k.toFixed(2)}">${icon(c.icon)}${c.time ? `<span class="sh">${c.time}</span>` : ''}</div>`).join('');
    }
    const crew = partyRows(this.partyOf?.() ?? [], Infinity); // the source chooses who (crewOf: the called come from afar)
    const ps = crew.map((m) => m.id + m.level + Math.round(m.hp * 20) + (m.doing ?? '')).join();
    if (ps !== this.partySig) {
      this.partySig = ps;
      this.party.innerHTML = crew.length ? `<div class="ph sh">Crew nearby</div>` + crew.map((m) => `<div class="pm"><i>${esc(m.name[0] ?? '?')}</i><div class="pb"><div class="pn2 sh"><b>${esc(m.name)}</b><em>${m.level}</em></div><div class="bar"><b style="transform:scaleX(${Math.max(0, Math.min(1, m.hp)).toFixed(2)})"></b></div><small class="sh">${esc(m.doing ?? m.cls)}</small></div></div>`).join('') : '';
    }
    const x = xpLine(S.level, S.xp, S.xpNext), xs = x.text;
    if (xs !== this.xpSig) { this.xpSig = xs; (this.xpb.firstElementChild as HTMLElement).style.transform = `scaleX(${x.k.toFixed(3)})`; (this.xpb.lastElementChild as HTMLElement).textContent = x.text; }
  }

  /** A blow from off the screen: a red arrow at the edge on its side, fading over a second (lane F's arc warns before; this says where it came from). */
  private hurt!: HTMLElement; private hurtT = 0; private readonly hurtAt = new THREE.Vector3();
  private hurtDir(dt: number): void {
    if (this.hurtT <= 0) return;
    this.hurtT -= dt * 1.1;
    const cam = this.g.gfx.camera, v = this.v.copy(this.hurtAt).applyMatrix4(cam.matrixWorldInverse), behind = v.z > -0.1;
    v.applyMatrix4(cam.projectionMatrix);
    let sx = v.x, sy = v.y;
    if (behind) { sx = -sx; sy = -sy; if (Math.abs(sx) + Math.abs(sy) < 1e-3) sy = -1; }
    if (this.hurtT <= 0 || (!behind && inView(v.x, v.y, false))) { this.hurt.classList.add('hide'); return; }
    const W = innerWidth, H = innerHeight, a = Math.atan2(-sy * H, sx * W);
    const rx = W / 2 - 34, ry = H / 2 - 34, k = 1 / Math.max(Math.abs(Math.cos(a)) / rx, Math.abs(Math.sin(a)) / ry);
    this.hurt.classList.remove('hide');
    this.hurt.style.transform = `translate(${(W / 2 + Math.cos(a) * k).toFixed(1)}px, ${(H / 2 + Math.sin(a) * k).toFixed(1)}px) translate(-50%, -50%) rotate(${a.toFixed(3)}rad)`;
    this.hurt.style.opacity = Math.min(1, this.hurtT * 1.6).toFixed(2);
  }

  private thumbs: Box[] = []; private thumbsAt = -1;
  /** the seated thumb buttons' boxes, read at most twice a second */
  private thumbBoxes(): Box[] {
    const now = performance.now();
    if (now - this.thumbsAt > 500) { this.thumbsAt = now; this.thumbs = [...this.pad.querySelectorAll<HTMLElement>('.ab:not(.unseat)')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0); }
    return this.thumbs;
  }
  private sNow(): number { return Number(this.root.style.getPropertyValue('--s')) || 1; }

  /** Keep the route to the tracked quest (built once, when the walk map is baked). */
  private route(q: QuestView | null, dt: number): void {
    const g = this.g, m = pitMarker(g) ?? questMarker(g, q);
    if (!this.ways) {
      if (!g.walk?.done) return;
      this.ways = new WayTracker(buildWays(g.world.terrain, g.gfx.sites.flatMap((s) => s.flights), g.walk));
    }
    const sys = this.sys;
    // a foe wanders: the way to it is worked out again only once it has gone some way
    if (m && !(m.foe !== undefined && Math.hypot(m.x - this.wayTo.x, m.z - this.wayTo.z) < 6)) this.wayTo.set(m.x, m.y, m.z);
    this.ways.update(g.player.pos, m ? this.wayTo : null, { boat: !!sys.boat || g.quests.flag('boat_ready'), sailing: !!sys.sailing, manta: g.player.mode === 'ride', bell: g.progress.has('divingBell'), skimmer: g.progress.has('mantaWhistle'), flag: (f) => g.quests.flag(f) }, dt, m?.label ?? null);
  }

  /** the line under the objective: the next leg of the way there, the lane while under sail, the dive at the end of it */
  private wayLine(q: QuestView | null): string {
    const g = this.g, m = questMarker(g, q), p = g.player.pos, W = this.ways, leg = W?.legs?.[0], env = g.world.env;
    const said = q && (q.state === 'active' || g.player.vent || g.traversal.wayOut?.spring) ? wayWords({
      quest: q.id, step: g.quests.questState(q.id).step, mode: g.player.mode, touch: this.touchy, y: p.y, deep: g.traversal.mantaCanCome(p.x, p.z), gliding: g.player.gliding, vent: g.player.vent,
      pit: pitAt(g), low: env.lowness, ebbing: env.rush, near: m ? Math.hypot(m.x - p.x, m.z - p.z) : Infinity, leg: leg ? { kind: leg.kind, to: leg.to.id === 'there' && m?.label ? m.label : leg.to.name } : null,
    }) : null;
    if (said) return said;
    if (m?.under && Math.hypot(m.x - p.x, m.z - p.z) < DIVE_NEAR) return g.player.mode === 'sail' ? 'Step off the boat here and dive' : 'Dive here';
    // (a foe on the wing or on a ledge is not climbed to)
    if (W?.label) return m?.foe !== undefined && /^Climb (up|down) to /.test(W.label) ? '' : leg ? plainWay(W.label, { to: leg.to.name, here: g.world.placeAt(p.x, p.y, p.z)?.name ?? null, next: W.legs?.[1]?.kind ?? null, goal: m?.label ?? null, mode: g.player.mode }) : W.label;
    if (m?.under) return 'Sail to the red buoy'; // (src/game/life/buoy.ts stands over every dive)
    return leg?.kind === 'sail' && g.player.mode === 'sail' ? `Sail to ${leg.to.name}` : '';
  }

  private wmSide = 0;
  private marker(q: QuestView | null): void {
    const g = this.g, qm = pitMarker(g) ?? questMarker(g, q);
    // the arrow heads for the end of the route's leg (a stair foot, a lift, the dock), the marker itself on the last stretch
    // (a sea lane bends round the isles between; what stands in plain sight is pointed at itself, not at a turn of the path to it)
    const m = qm && (this.ways?.label || this.ways?.legs?.[0]?.kind === 'sail') && !this.inSight(qm) ? this.ways!.aim : qm;
    const p = g.player.pos, dist = !m ? 0 : m === qm ? Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) : this.ways!.left; // (by the turns of the way, not to the next of them)
    this.far = !m || dist < 4 ? '' : dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m';
    if (!m || g.quests.dialog || this.menuOpen || g.combat.activeBoss) { this.wm.classList.add('hide'); return; } // a boss in your face is the objective
    const cam = g.gfx.camera, v = this.v.set(m.x, m.y + 2.4, m.z);
    if (dist < 4) { this.wm.classList.add('hide'); return; }
    v.applyMatrix4(cam.matrixWorldInverse);
    const behind = v.z > -0.1, side = v.x;
    v.applyMatrix4(cam.projectionMatrix);
    let sx = v.x, sy = v.y;
    // behind the lens: at the side to turn to, not at the foot of the screen, where it lay over the hero
    if (behind) { if (Math.abs(side) > 1.5 || !this.wmSide) this.wmSide = side < 0 ? -1 : 1; sx = this.wmSide * 2; sy = -0.1; } else this.wmSide = 0;
    // the frame the marker may sit in: clear of the HUD (in landscape the health bar owns the bottom middle)
    const port = innerHeight > innerWidth, lx = 0.84, ly = sy > 0 ? (port ? 0.6 : 0.74) : port ? 0.42 : 0.46;
    let edge = false;
    if (behind || Math.abs(sx) > lx || Math.abs(sy) > ly) { const k = Math.min(lx / Math.max(1e-3, Math.abs(sx)), ly / Math.max(1e-3, Math.abs(sy))); sx *= k; sy *= k; edge = true; }
    this.wm.classList.remove('hide');
    this.wm.classList.toggle('edge', edge);
    let px = ((sx + 1) / 2) * innerWidth, py = ((1 - sy) / 2) * innerHeight;
    // pinned or not, it never sits under a thumb button (landscape: the jump and the skill by the right edge)
    if (this.touchy) [px, py] = offThumbs(px, py, this.thumbBoxes(), 26 * this.sNow());
    this.wm.style.transform = `translate(${px}px, ${py}px)`;
    if (this.wmD.textContent !== this.far) this.wmD.textContent = this.far;
  }

  /** On the last walk, with nothing solid between the hero's eyes and the goal: the arrow stands over Nana, not over the water the path skirts. */
  private sight = false; private sightT = 0;
  private inSight(m: { x: number; y: number; z: number }): boolean {
    const g = this.g, p = g.player.pos, leg = this.ways?.legs?.[0];
    // (afloat, what floats near by is swum straight to: the route went round by the beach)
    const afloat = g.player.mode === 'swim' && Math.abs(m.y - p.y) < 4;
    if (!afloat && (g.player.mode !== 'ground' || leg?.kind !== 'walk' || this.ways!.legs!.length > 1)) return (this.sight = false);
    const now = performance.now();
    if (now - this.sightT < 250) return this.sight;
    this.sightT = now;
    const dx = m.x - p.x, dy = m.y - p.y - 0.3, dz = m.z - p.z, L = Math.hypot(dx, dy, dz);
    return (this.sight = L < 45 && Math.abs(m.y - p.y) < 4 && (L < 2.5 || !g.physics.raycast(p.x, p.y + 1.5, p.z, dx / L, dy / L, dz / L, L - (afloat ? Math.min(3.5, L - 0.5) : 1.5))));
  }

  private numbers(dt: number): void {
    const cam = this.g.gfx.camera, w = innerWidth, hh = innerHeight;
    for (const n of this.nums) {
      if (!n.on) continue;
      n.t += dt;
      if (n.t >= n.life) { n.on = false; n.el.classList.add('hide'); continue; }
      const v = this.v.set(n.x, n.y, n.z).applyMatrix4(cam.matrixWorldInverse);
      if (v.z > -0.2) { n.el.style.opacity = '0'; continue; }
      v.applyMatrix4(cam.projectionMatrix);
      const k = n.t / n.life, pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.75 : 1.35 - Math.min(1, (k - 0.12) / 0.15) * 0.35;
      const x = ((v.x + 1) / 2) * w + n.jx * (n.up ? 0.3 + k : 1 - (1 - k) ** 4), y = ((1 - v.y) / 2) * hh - (n.up ? n.up * (1 - (1 - k) * (1 - k)) : 118 * k * (0.72 - k));
      n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(pop * n.k).toFixed(2)})`;
      n.el.style.opacity = String(k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
    }
  }
}

/** in a pit the sea has opened (game/wayOut.ts): by the riser, in it, or high enough to glide off */
function pitAt(g: Game): 'by' | 'up' | 'top' | null {
  const s = g.traversal.wayOut?.spring, p = g.player.pos;
  if (!s) return null;
  if (g.player.inUpdraft) return p.y + 0.9 < s.y1 - 3 ? 'up' : 'top';
  return g.player.gliding || p.y > s.y0 + 6 ? 'top' : 'by';
}
/** and what the arrow points at there: the riser, then the firm ground it is for */
function pitMarker(g: Game): QuestMarker | null {
  const s = g.traversal.wayOut?.spring, at = s && pitAt(g);
  return !s ? null : at === 'by' ? { x: s.x, y: s.y0 + 1, z: s.z, label: 'the bubbles' } : { x: s.out.x, y: s.out.y, z: s.out.z, label: 'firm ground' };
}

/** Where the tracked quest points: the quest's own marker, or a moving target a set piece knows better. */
export function questMarker(g: Game, q: { id: string; marker?: QuestMarker | null } | null | undefined): (QuestMarker & { under?: { x: number; y: number; z: number } }) | null {
  if (!q) return null;
  // the Sandpiper floats: her mark is on her deck (its spot is on the sea bed under the dock, and the tracker said "Dive here")
  if (q.id === 'mq03_lighthouse' && g.quests.questState(q.id).step === 0 && g.systems.boat) { const b = g.systems.boat.pos; return { x: b.x, y: Math.max(0.4, b.y), z: b.z, label: 'the Sandpiper' }; }
  if (q.id === 'mq09_gull') { const m = g.setPieces.questMarker(); if (m) return m; }
  // the Gale-Rider comes with a storm, wherever it blows: Stormwatch is only where to wait for one
  if (q.id === 'sq_galerider' && g.quests.questState(q.id).state === 'active') {
    const r = g.combat.enemies.find((e) => e.alive && e.defId === 'galeRider'), st = g.world.env.storm;
    if (r) return { x: r.pos.x, y: Math.max(0.4, r.pos.y), z: r.pos.z, label: 'the Gale-Rider' };
    if (st.active) return { x: st.x, y: 0.4, z: st.z, label: 'the storm' };
  }
  // a foe walks on between the engine's looks at it
  const m = q.marker, foe = m?.foe === undefined ? null : g.combat.get(m.foe);
  if (m && foe?.alive) { m.x = foe.pos.x; m.y = foe.pos.y; m.z = foe.pos.z; }
  // on the sea bed: from a deck or a beach the place to go is the sea above it
  return m ? fromAbove(m, g.player.pos.y, CEIL, inTrenchMassif(m.x, m.z)) : null;
}
