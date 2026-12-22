// The chat dock: the zone channel and the ledger. An icon in the HUD's button row with an
// unread badge (lines meant for you only), a log, and six quick replies.
// Phone: a sheet pulled down from the top (close with the X, the icon, or a flick up).
// Desktop: folded away; a new line shows by itself, bottom left, for a few seconds. Enter (or the icon)
// opens the dock and wakes it (frees the mouse), 1-6 reply, Enter lets go of the keys, Esc folds it again.
// Pure presentation: the words come from src/game/life/director.ts.

import './chat.css';
import type { ChatLine, Director, LedgerLine } from '../game/life/director';
import { QUICK, type QuickId } from '../game/life/lines';
import { icon } from './icons';
import { h, onTap } from './hud';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface ChatHost {
  ui: HTMLElement;
  /** true with a mouse and keys */
  desk(): boolean;
  /** the window is big enough for the desk's own frames */
  roomy(): boolean;
  /** the HUD hides everything (talk, menus, cinematics, death) */
  hidden(): boolean;
  /** a fight is on: the phone sheet steps aside */
  fighting(): boolean;
  releasePointer(): void;
  /** the mouse turns the view again, if the dock took it and no menu or talk has it */
  takePointer(): void;
  sfx(name: 'ui_open' | 'ui_close' | 'ui_tap'): void;
  ask(id: QuickId): void;
}

/** how long a new line shows by itself while the dock is folded (s) */
export const PEEK = 7;

export class ChatDock {
  readonly el: HTMLElement;
  readonly btn: HTMLElement;
  private badge: HTMLElement;
  private list: HTMLElement;
  private quick: HTMLElement;
  private tabs: HTMLElement[] = [];
  private tab: 0 | 1 = 0;
  /** the phone's sheet is down, or the desktop's dock is unfolded */
  open = false;
  /** desktop: the dock has the keys (Enter pressed) */
  focused = false;
  private shown = -1; private shownTab = -1;
  private wait = 0;
  private dragY = NaN;
  /** folded on a desktop: seconds the newest line still shows by itself, and which line that is */
  private peekT = 0; private peeked: ChatLine | null = null;
  private fightT = 0;

  constructor(private host: ChatHost, private dir: Director) {
    const ui = host.ui;
    // the icon in the HUD's button row (bag, journal, menu)
    const row = ui.querySelector('.h.mb') as HTMLElement | null;
    this.btn = h('rb chat-b', icon('ui-talk') + '<i class="cn"></i>', row ?? ui);
    this.btn.dataset.key = 'Enter';
    this.badge = this.btn.querySelector('.cn') as HTMLElement;
    onTap(this.btn, () => this.toggle());

    this.el = h('h chat', `<div class="ch-h"><div class="ch-t"></div><div class="ch-x">${icon('ui-close')}</div></div><ol class="ch-l" data-scroll></ol><div class="ch-q"></div><div class="ch-pull"><i></i></div>`, ui);
    this.el.dataset.ui = '';
    const tabs = this.el.querySelector('.ch-t') as HTMLElement;
    (['Zone', 'Ledger'] as const).forEach((name, i) => {
      const t = h('ch-tab' + (i === 0 ? ' sel' : ''), name, tabs);
      onTap(t, () => { this.setTab(i as 0 | 1); this.host.sfx('ui_tap'); });
      this.tabs.push(t);
    });
    this.list = this.el.querySelector('.ch-l') as HTMLElement;
    this.quick = this.el.querySelector('.ch-q') as HTMLElement;
    QUICK.forEach((q, i) => {
      const b = h('ch-b', `<span class="k">${i + 1}</span>${esc(q.label)}`, this.quick);
      onTap(b, () => this.say(q.id));
    });
    onTap(this.el.querySelector('.ch-x') as HTMLElement, () => this.toggle(false));
    // phone: flick the sheet up to put it away
    const pull = this.el.querySelector('.ch-pull') as HTMLElement;
    pull.addEventListener('pointerdown', (e) => { this.dragY = e.clientY; });
    addEventListener('pointerup', (e) => { if (!isNaN(this.dragY) && this.dragY - e.clientY > 30) this.toggle(false); this.dragY = NaN; });
    // the page must not take the mouse back for a tap on the dock
    for (const ev of ['pointerdown', 'mousedown', 'click'] as const) this.el.addEventListener(ev, (e) => e.stopPropagation());
    this.el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    // keys: Enter wakes and lets go of the dock; 1-6 reply while it has the keys; Esc lets go
    addEventListener('keydown', (e) => {
      if (this.host.hidden() || !this.host.desk()) return;
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (!e.repeat) this.focus(!this.focused); e.preventDefault(); return; }
      if (!this.focused) return;
      if (e.code === 'Escape') { this.toggle(false); e.stopImmediatePropagation(); e.preventDefault(); return; }
      const k = /^(Digit|Numpad)([1-6])$/.exec(e.code);
      if (k) { if (!e.repeat) this.say(QUICK[Number(k[2]) - 1].id); e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    this.redraw();
  }

  private setTab(i: 0 | 1): void {
    this.tab = i;
    this.tabs.forEach((t, k) => t.classList.toggle('sel', k === i));
    this.quick.classList.toggle('hide', i === 1);
    this.redraw();
  }

  toggle(on = !this.open): void {
    if (on === this.open) return;
    if (on && !this.host.desk() && this.host.fighting()) return; // a phone in a fight keeps its thumbs
    this.open = on;
    this.peekT = 0;
    this.host.sfx(on ? 'ui_open' : 'ui_close');
    if (on) { this.dir.markRead(); this.host.releasePointer(); this.scrollEnd(); }
    if (!on) { this.focused = false; this.host.takePointer(); }
  }

  /** desktop: the dock takes the keys (and the mouse is let go so its buttons can be clicked) */
  private focus(on: boolean): void {
    if (on && !this.open) this.toggle(true);
    this.focused = on;
    if (on) { this.host.releasePointer(); this.dir.markRead(); } else this.host.takePointer();
  }

  private say(id: QuickId): void {
    if (this.wait > 0) return;
    this.wait = 0.6;
    this.host.sfx('ui_tap');
    this.host.ask(id);
  }

  private line(l: ChatLine): string {
    const who = l.mine ? 'me' : l.folk ? 'folk' : 'adv';
    const tag = l.level !== undefined ? `<i>${l.level}${l.cls ? ' ' + esc(l.cls) : ''}</i>` : '';
    const name = `<b>${esc(l.name)}</b>${tag}`;
    return `<li class="${who}${l.act ? ' act' : ''}${l.toYou ? ' you' : ''}">${name}${l.act ? ' ' : ''}<span>${esc(l.text)}</span></li>`;
  }
  private ledgerLine(l: LedgerLine): string {
    return `<li class="lg ${l.kind}">${icon(l.kind === 'loot' ? 'ui-bag' : 'ui-dollar')}<span>${esc(l.text)}</span></li>`;
  }

  private redraw(): void {
    if (this.tab === 0) this.list.innerHTML = this.dir.log.slice(-40).map((l) => this.line(l)).join('') || '<li class="muted">The channel is quiet.</li>';
    else this.list.innerHTML = this.dir.ledger.slice(-40).map((l) => this.ledgerLine(l)).join('') || '<li class="muted">Loot and sand dollars you pick up are written here.</li>';
    this.shown = this.dir.rev; this.shownTab = this.tab;
    this.scrollEnd();
  }
  private scrollEnd(): void { this.list.scrollTop = this.list.scrollHeight; }

  update(dt: number): void {
    const desk = this.host.desk(), hidden = this.host.hidden();
    this.wait = Math.max(0, this.wait - dt);
    // the phone's sheet goes away in a fight
    if (!desk && this.open && this.host.fighting()) this.toggle(false);
    // folded, a line just said shows by itself; never in a fight, nor in a small window (the badge counts it there)
    const last = this.dir.log[this.dir.log.length - 1];
    if (last && last !== this.peeked) { this.peeked = last; this.peekT = PEEK; }
    this.peekT = Math.max(0, this.peekT - dt);
    const fold = !this.open && desk && this.peekT > 0 && !this.host.fighting() && this.host.roomy();
    const show = (this.open || fold) && !hidden;
    this.el.classList.toggle('fold', fold);
    if (fold && this.tab !== 0) this.setTab(0);
    this.el.classList.toggle('on', show);
    this.el.classList.toggle('focus', show && desk && this.focused);
    // the desktop dock folds its replies away in a fight (and 3 s after), unless it has the keys (playtest 2, #7)
    this.fightT = this.host.fighting() ? 3 : Math.max(0, this.fightT - dt);
    this.el.classList.toggle('fight', desk && this.fightT > 0 && !this.focused);
    this.host.ui.classList.toggle('chatting', show && !fold && !this.host.roomy());
    if (show && !fold && this.tab === 0) this.dir.markRead();
    const n = this.dir.unread;
    const bt = n > 0 ? (n > 9 ? '9+' : String(n)) : '';
    if (this.badge.textContent !== bt) this.badge.textContent = bt;
    this.btn.classList.toggle('new', n > 0);
    // new lines: redraw only when the log or the ledger changed
    if (this.dir.rev !== this.shown || this.tab !== this.shownTab) this.redraw();
  }
}

/** A happening's countdown: a chip under the top of the screen with its name, the time left
 *  and how far along it is. Hidden when there is none, and under menus and talk. */
export class HapClock {
  readonly el: HTMLElement;
  private key = '';
  constructor(private host: Pick<ChatHost, 'ui' | 'hidden'>) {
    this.el = h('h hapclk', '<b></b><span class="n"></span><span class="t"></span><i><u></u></i>', host.ui);
  }
  update(v: { name: string; remaining: number; progress: number; tally?: string; kind: string } | null): void {
    const on = !!v && !this.host.hidden();
    this.el.classList.toggle('on', on);
    if (!v || !on) return;
    const s = Math.ceil(v.remaining), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const key = `${v.name}|${t}|${v.tally ?? ''}|${Math.round(v.progress * 50)}|${v.kind}`;
    if (key === this.key) return;
    this.key = key;
    this.el.dataset.k = v.kind;
    this.el.classList.toggle('late', s <= 20);
    this.el.querySelector('b')!.textContent = v.name;
    this.el.querySelector('.n')!.textContent = v.tally ?? '';
    this.el.querySelector('.t')!.textContent = t;
    (this.el.querySelector('u') as HTMLElement).style.width = `${Math.round(Math.min(1, v.progress) * 100)}%`;
  }
}
