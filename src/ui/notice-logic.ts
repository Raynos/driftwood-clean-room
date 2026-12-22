// One notice lane (bible §10.14; docs/BORROW-R1.md borrow 4), ported from mossgate's
// src/ui/notice-logic.ts: the logic half. Every toast, discovery banner, level-up, quest card,
// set-piece card, traversal hint and first-time tip goes through this one queue; hud.ts only
// draws what `cur` holds (the loot chips stay their own quiet feed down the side).
//
// - A headline whose kind was shown in the last minute (a second "Discovered", a third "Quest
//   Complete"), or whose words were shown before, comes up small (`minor`), not as a full banner.
//
// - One notice on screen at a time; an ordinary toast holds 2.5 s, a headline 3.6 s, and nothing waiting cuts
//   either short.
// - The highest priority waiting goes next: a warning, then a headline, a quest line, a reward, news.
// - Repeats collapse: the same words again (three snuffer toasts) are one line with a count.
// - A ticking count ("Wave 2 of 5", then "Wave 3 of 5") is one line whose words change in place.
// - In a fight only warnings and the fight's own call-outs take the lane; rewards and news become
//   quiet feed lines. A headline waits for the fight to end, but no longer than LATE.
// - Nothing comes up more than LATE seconds after it happened: headlines that would queue behind
//   one another share one card (the greatest is its big line, the rest a line under it), and what is
//   still waiting after that is a quiet feed line. (A place, a title and a level after a busy fight
//   used to file past for ten seconds.)
// - A line that names a headline just shown or waiting says nothing new and is dropped.
// - With a window, a talk or a cutscene up, nothing shows and nothing ages.

export type NoticeKind = 'info' | 'good' | 'warn' | 'loot' | 'quest' | 'zone' | 'head' | 'tip';

export interface Notice {
  /** the same key is the same line: equal words add to its count, new words replace them */
  key: string;
  text: string;
  /** headline: the small caps over it, and the line under it */
  small: string;
  em: string;
  kind: NoticeKind;
  gold: boolean;
  pri: number;
  secs: number;
  /** may show while a fight is on */
  fight: boolean;
  /** seconds it may wait before it is dropped (to the feed) */
  hold: number;
  age: number;
  count: number;
  /** headlines that came with this one and share its card: "Level 6", "Discovered: Skull Cove" */
  also: string[];
  /** a headline shown small: its kind was up in the last minute, or these words were up before */
  minor: boolean;
}

export interface FeedLine { text: string; kind: NoticeKind; t: number; count: number }

export interface LaneFacts {
  fight: boolean;
  /** a window, a talk or a cutscene has the screen */
  busy: boolean;
}

export const TOAST_SECS = 2.5;
export const HEAD_SECS = 3.6;
export const TIP_SECS = 5;
/** a breath between two notices */
export const GAP = 0.25;
/** waiting notices kept; past this the least is dropped to the feed. (Every toast holds its full time, others
 * waiting or not: BORROW-R1 borrow 3, "one 2.5 s toast". So the queue is kept short, and what will not fit is a
 * quiet feed line at once, not a toast that comes up ten seconds late.) */
export const KEEP = 4;
/** feed lines kept, and how long each stays */
export const FEED_KEEP = 3;
export const FEED_SECS = 6;
/** nothing shows this many seconds after it happened (a talk or a window stops the clock) */
export const LATE = 3;
/** headlines one card carries under its big line */
export const ALSO = 3;
/** a line naming a headline this recent is an echo */
export const ECHO = 15;
/** a headline of the same kind within this many seconds is shown small */
export const MINOR = 60;

const PRI: Record<NoticeKind, number> = { info: 1, loot: 1, zone: 1, good: 2, quest: 3, tip: 3, head: 4, warn: 5 };

/** Lines that differ only in their numbers share a key ("Wave 2 of 5", "Wave 3 of 5"). */
export const keyOf = (s: string): string => s.replace(/<[^>]+>/g, '').replace(/[\d.,/×+:-]+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
const plain = (s: string): string => s.replace(/<[^>]+>/g, '').toLowerCase();
/** Does the line name this headline (four letters or more)? */
export const names = (text: string, title: string): boolean => title.length >= 4 && plain(text).includes(plain(title));

export class NoticeQueue {
  cur: Notice | null = null;
  /** bumped whenever what is on the lane changes, its words or its count */
  rev = 0;
  /** quiet lines: rewards in a fight, and what never got the lane */
  feed: FeedLine[] = [];
  feedRev = 0;
  private q: Notice[] = [];
  private t = 0;
  private shown = 0;
  private gap = 0;
  private clock = 0;
  private heads: { title: string; at: number }[] = [];
  private fighting = false;
  private kinds = new Map<string, number>();
  private titles = new Set<string>();

  get waiting(): number { return this.q.length; }
  /** nothing on the lane and nothing that could show now waiting */
  get quiet(): boolean { return !this.cur && this.gap <= 0 && !this.q.some((n) => !this.fighting || n.fight); }

  toast(text: string, kind: NoticeKind = 'info'): void {
    if (this.echoes(text)) return;
    const warn = kind === 'warn';
    if (this.fighting && !warn) {
      // a reward in a fight is a quiet line; a quest line waits its turn after
      if (kind !== 'quest') { this.toFeed(text, kind); return; }
    }
    this.push(this.make({ key: keyOf(text), text, kind, pri: PRI[kind], secs: TOAST_SECS, fight: warn, hold: LATE }));
  }

  /** A headline: small caps, a big line, an optional line under it. `fight`: it is the fight's own (an elite's name). */
  head(small: string, text: string, em = '', o: { gold?: boolean; fight?: boolean; secs?: number } = {}): void {
    if (this.cur?.kind === 'head' && this.cur.text === text && this.cur.small === small) return;
    // the toast that said the same thing first goes
    this.q = this.q.filter((n) => n.kind === 'head' || !names(n.text, text));
    if (this.cur && this.cur.kind !== 'head' && names(this.cur.text, text) && this.shown < 0.6) this.t = 0;
    this.heads = this.heads.filter((h) => this.clock - h.at < ECHO);
    this.heads.push({ title: text, at: this.clock });
    this.push(this.make({ key: 'h:' + keyOf(small + '|' + text), text, small, em, kind: 'head', gold: !!o.gold, pri: o.fight ? 5 : o.gold ? PRI.head + 0.5 : PRI.head, // (a win is told before a place's name)
      secs: o.secs ?? HEAD_SECS, fight: !!o.fight, hold: LATE }));
  }

  /** A first-time tip: only into a quiet lane. False if it cannot have the lane now; ask again later. */
  tip(title: string, text: string, inFight = false): boolean {
    if (!this.quiet || (this.fighting && !inFight)) return false;
    this.show(this.make({ key: 't:' + keyOf(title), text, small: title, kind: 'tip', pri: PRI.tip, secs: TIP_SECS, fight: inFight, hold: 0 }));
    return true;
  }

  /** Drop everything shown and waiting (a clean frame for a capture, a wake after a fall). */
  clear(): void { this.q.length = 0; if (this.cur) this.end(); this.gap = 0; this.feed.length = this.fresh.length = 0; this.feedRev++; }

  tick(dt: number, f: LaneFacts): void {
    this.clock += dt;
    this.fighting = f.fight;
    for (let i = this.feed.length - 1; i >= 0; i--) if (this.clock - this.feed[i].t > FEED_SECS) { this.feed.splice(i, 1); this.feedRev++; }
    if (f.busy) {
      // a talk or a window takes the lane down at once; what waits waits
      if (this.cur) { if (this.cur.kind === 'head' && this.shown < 1.2) { this.cur.age = 0; this.q.unshift(this.cur); } this.end(); }
      return;
    }
    // what waits grows old whether or not something is up
    for (let i = this.q.length - 1; i >= 0; i--) { const n = this.q[i]; if ((n.age += dt) > n.hold) { this.q.splice(i, 1); this.drop(n); } }
    if (this.cur) {
      this.t -= dt; this.shown += dt;
      const c = this.cur;
      // news that was up when a fight began steps out for it (a headline comes back after)
      if (f.fight && !c.fight && this.shown > 0.3) {
        if (c.kind === 'head' && this.shown < 1.5) { c.age = 0; this.q.push(c); }
        this.t = 0;
      }
      if (this.t <= 0) this.end(); else return;
    }
    if (this.gap > 0) { this.gap -= dt; }
    let best = -1;
    for (let i = this.q.length - 1; i >= 0; i--) {
      const n = this.q[i];
      if (f.fight && !n.fight) continue;
      if (best < 0 || n.pri > this.q[best].pri || (n.pri === this.q[best].pri && n.age >= this.q[best].age)) best = i;
    }
    if (best >= 0 && this.gap <= 0) this.show(this.q.splice(best, 1)[0]);
  }

  // ------------------------------------------------------------ inside
  private make(o: Partial<Notice> & Pick<Notice, 'key' | 'text' | 'kind' | 'pri' | 'secs' | 'fight' | 'hold'>): Notice {
    return { small: '', em: '', gold: false, age: 0, count: 1, also: [], minor: false, ...o };
  }

  /** what a headline is called in one line; a level is its own words */
  private brief(n: Notice): string { return n.small && !/^level up$/i.test(n.small) ? `${n.small}: ${n.text}` : n.text; }
  /** a notice that will not be shown: quiet lines for it and for what shared its card */
  private drop(n: Notice): void {
    this.toFeed(n.kind === 'head' ? this.brief(n) : n.text, n.kind, n.count);
    for (const a of n.also) this.toFeed(a, n.kind);
  }
  /** `n` and all it carries go on the card that `card` is. */
  private share(card: Notice, n: Notice): void {
    for (const a of [this.brief(n), ...n.also]) if (!card.also.includes(a)) { if (card.also.length < ALSO) card.also.push(a); else this.toFeed(a, 'head'); }
  }

  private echoes(text: string): boolean {
    for (const h of this.heads) if (this.clock - h.at < ECHO && names(text, h.title)) return true;
    return false;
  }

  private push(n: Notice): void {
    const c = this.cur;
    if (c && c.key === n.key) {
      // the same line again: a count, or new words in place
      if (c.text === n.text) c.count++; else { c.text = n.text; c.em = n.em; }
      this.t = Math.max(this.t, Math.min(n.secs, 1.6));
      this.rev++;
      return;
    }
    const w = this.q.find((x) => x.key === n.key);
    if (w) { if (w.text === n.text) w.count++; else { w.text = n.text; w.em = n.em; } return; }
    // a calm headline that comes while another is up joins its card, and gives it time to be read
    // (a level or a win takes the big line from a place's name, which goes under it)
    if (c && c.kind === 'head' && n.kind === 'head' && !c.fight && !n.fight && n.gold && !c.gold) { this.share(n, c); this.show(n); return; }
    if (c && c.kind === 'head' && n.kind === 'head' && !c.fight && !n.fight) {
      this.share(c, n); this.t = Math.max(this.t, TOAST_SECS); this.rev++;
      this.kinds.set(n.small, this.clock); this.titles.add(n.small + '|' + n.text);
      return;
    }
    // a tip steps aside for a headline: it comes again (hud.ts retires it only once it has been read)
    if (c?.kind === 'tip' && n.kind === 'head') { this.end(); this.gap = 0; }
    // what the fight needs does not wait behind news
    if (c && n.pri >= 5 && c.pri < 5) { if (c.kind === 'head' && this.shown < 1.2) { c.age = 0; this.q.unshift(c); } this.end(); this.gap = 0; }
    this.q.push(n);
    while (this.q.length > KEEP) {
      let lo = 0;
      for (let i = 1; i < this.q.length; i++) if (this.q[i].pri < this.q[lo].pri) lo = i;
      const d = this.q.splice(lo, 1)[0];
      this.drop(d);
    }
  }

  private show(n: Notice): void {
    if (n.kind === 'head') {
      // the other headlines waiting share this card
      if (!n.fight) this.q = this.q.filter((w) => { if (w.kind !== 'head' || w.fight) return true; this.share(n, w); this.kinds.set(w.small, this.clock); this.titles.add(w.small + '|' + w.text); return false; });
      const at = this.kinds.get(n.small);
      n.minor = (at !== undefined && this.clock - at < MINOR) || this.titles.has(n.small + '|' + n.text);
      this.kinds.set(n.small, this.clock);
      this.titles.add(n.small + '|' + n.text);
      // a small one need not hold the lane as long
      if (n.minor && !n.also.length) n.secs = Math.min(n.secs, TOAST_SECS);
    }
    this.cur = n; this.t = n.secs; this.shown = 0; this.rev++;
  }
  private end(): void { this.cur = null; this.gap = GAP; this.rev++; }

  private fresh: FeedLine[] = [];
  /** the quiet lines since the last call, for the HUD to draw */
  takeFeed(): FeedLine[] { if (!this.fresh.length) return this.fresh; const f = this.fresh; this.fresh = []; return f; }

  private toFeed(text: string, kind: NoticeKind, count = 1): void {
    if (kind === 'tip' || kind === 'zone') return;
    const last = this.feed[this.feed.length - 1];
    if (last && last.text === text) { last.count += count; last.t = this.clock; this.feedRev++; return; }
    this.feed.push({ text, kind, t: this.clock, count });
    this.fresh.push({ text, kind, t: this.clock, count });
    while (this.feed.length > FEED_KEEP) this.feed.shift();
    this.feedRev++;
  }
}
