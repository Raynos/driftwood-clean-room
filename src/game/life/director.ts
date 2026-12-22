// The zone channel: what is said, by whom, and when. Pure (no DOM, no three.js).
// life.ts feeds it what happens and who is about; ui/chat.ts shows its log.
//
// Rules (tests/life-director.test.ts pins each):
// - the first line comes at FIRST seconds; idle chatter then comes every 30 to 90 s;
// - something that happened is spoken of at the next chance (at least EVENT_GAP after the
//   last line), or dropped when it is STALE, or when the hero has left the place it is about;
// - no line's words come again within REPEAT seconds (ten minutes);
// - nobody speaks twice in a row, and nobody says a line that names them;
// - a quick reply is answered in 1.2 to 3.5 s by whoever the hero addressed (the last one who
//   spoke to them, else the last speaker, else the nearest sailor);
// - the unread count is only lines meant for the hero (greetings, grats, replies);
// - the ledger logs loot and sand dollars, newest last.

import { ANSWERS, BUSY, JOKES, LINES, MINE, TO_YOU, type LineDef, type QuickId, type Topic } from './lines';

export const FIRST = 14;
export const MIN_GAP = 30;
export const MAX_GAP = 90;
export const EVENT_GAP = 10;
export const STALE = 45;
export const REPEAT = 600;
export const REPLY_MIN = 1.2;
export const REPLY_MAX = 3.5;
/** how long after someone spoke to the hero a quick reply is still addressed to them */
export const ADDRESS_FRESH = 90;

export type Doing = 'sail' | 'fish' | 'fire' | 'shop' | 'fight' | 'walk' | 'happening' | 'rest';

export interface Speaker {
  id: string;
  name: string;
  /** sailors have a level and a class; the folk do not */
  level?: number;
  cls?: string;
  folk?: boolean;
  x: number; z: number;
  /** what they are about just now */
  doing?: Doing;
  /** what they fight, if they fight */
  foe?: string;
}

export interface Heard {
  topic: Topic;
  /** who it happened to (they say it), if it was one of them */
  who?: string;
  /** where (someone near there says it) */
  x?: number; z?: number;
  vars?: Record<string, string>;
  /** a short clause for "any news?" */
  news?: string;
  /** a key that may be spoken of only once a session */
  once?: string;
  /** only worth saying while the hero is still within r of here (a welcome, a hello): of (x, z), or of the one who says it */
  here?: { r: number; x?: number; z?: number; deep?: boolean };
}

export interface ChatLine {
  at: number;
  who: string;
  name: string;
  level?: number;
  cls?: string;
  folk?: boolean;
  /** the hero's own line */
  mine?: boolean;
  /** an action (*waves*), shown as one */
  act?: boolean;
  text: string;
  topic: Topic | 'reply' | 'ask';
  /** spoken to the hero: counts on the unread badge */
  toYou: boolean;
}

export interface LedgerLine { at: number; text: string; kind: 'loot' | 'gold' | 'spend' }

export interface DirWorld {
  level: number;
  hx: number; hz: number;
  night: boolean;
  deep: boolean;
  speakers: readonly Speaker[];
  /** the folk only speak up when the hero is this close to them (default 160 m) */
  folkRange?: number;
}

export interface Place { name: string; x: number; z: number }

/** what a sailor is doing, and the talk it brings */
const DOING_TOPIC: Partial<Record<Doing, Topic>> = { sail: 'sea', fish: 'fish', fire: 'fire', shop: 'shop', fight: 'fight' };
const PRIORITY: Partial<Record<Topic, number>> = { boss: 10, death: 9, ding: 9, hapStart: 8, hapWon: 8, hapLost: 7, greet: 7, storm: 6, rare: 6, questDone: 6, discover: 5, tideLow: 4, tideHigh: 4, night: 3, dawn: 3, stormEnd: 3, sailorDing: 2 };

/** Fill a template. */
export const fill = (t: string, v: Record<string, string> = {}): string => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m).replace(/^([a-z])/, (c) => c.toUpperCase());
const dist = (s: Speaker, x: number, z: number): number => Math.hypot(s.x - x, s.z - z);
/** is the hero still where this was going to be said? */
function stillHere(h: Heard, w: DirWorld): boolean {
  if (!h.here) return true;
  if (h.here.deep !== undefined && h.here.deep !== w.deep) return false;
  const s = h.here.x === undefined ? w.speakers.find((q) => q.id === h.who) : null;
  const x = h.here.x ?? s?.x, z = h.here.z ?? s?.z;
  return x === undefined || z === undefined || Math.hypot(x - w.hx, z - w.hz) <= h.here.r;
}
const firstName = (s: Speaker): string => s.name.replace(/^(Old|Captain|Granny|Keeper|Harbourmaster|Elder|Smith) /, '').split(' ')[0];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Director {
  readonly log: ChatLine[] = [];
  readonly ledger: LedgerLine[] = [];
  /** lines meant for the hero since the log was last read */
  unread = 0;
  /** goes up whenever the log or the ledger changes (the panel redraws on it) */
  rev = 0;
  private rng: () => number;
  private queue: (Heard & { at: number })[] = [];
  /** words said, and when (no repeat within REPEAT) */
  private said = new Map<string, number>();
  private usedOnce = new Set<string>();
  private last = -Infinity;
  private next = FIRST;
  private lastWho = '';
  private pending: ChatLine[] = [];
  private answered = new Map<QuickId, number[]>();
  private jokeIdx = 0;
  private news: string[] = [];
  /** the last one who spoke to the hero, and when */
  private addressed: { who: string; at: number } | null = null;

  constructor(seed = 7, private lines: readonly LineDef[] = LINES) { this.rng = mulberry32(seed); }

  /** Something happened: it is spoken of if it can be in time. */
  heard(h: Heard, now: number): void {
    if (h.once) { if (this.usedOnce.has(h.once)) return; this.usedOnce.add(h.once); }
    if (h.news) { this.news.unshift(h.news); this.news.length = Math.min(this.news.length, 4); }
    this.queue.push({ ...h, at: now });
  }

  /** The log was opened: nothing is unread. */
  markRead(): void { this.unread = 0; }

  /** A line in the ledger (loot, sand dollars). */
  note(text: string, kind: LedgerLine['kind'], now: number): void {
    const l = this.ledger[this.ledger.length - 1];
    // the same pickup twice in a row folds into one line with a count
    if (l && now - l.at < 4 && l.text.replace(/ ×\d+$/, '') === text) {
      const n = Number(/ ×(\d+)$/.exec(l.text)?.[1] ?? 1) + 1;
      l.text = `${text} ×${n}`; l.at = now;
      this.rev++;
      return;
    }
    this.ledger.push({ at: now, text, kind });
    this.rev++;
    if (this.ledger.length > 60) this.ledger.splice(0, this.ledger.length - 60);
  }

  /** The frame: anything due is added to the log and returned. */
  tick(now: number, w: DirWorld): ChatLine[] {
    this.clock = now;
    const out: ChatLine[] = [];
    // answers to the hero, when their time comes
    for (let i = 0; i < this.pending.length;) {
      if (this.pending[i].at <= now) { out.push(this.pending[i]); this.lastWho = this.pending[i].who; this.pending.splice(i, 1); } else i++;
    }
    this.queue = this.queue.filter((h) => now - h.at <= STALE && stillHere(h, w));
    const since = now - this.last;
    let said: ChatLine | null = null;
    if (this.queue.length && since >= EVENT_GAP && now >= FIRST) said = this.speakOf(w);
    if (!said && now >= this.next && since >= MIN_GAP) {
      said = this.chatter(w);
      if (!said) this.next = now + 5; // nothing fits just now: look again shortly
    }
    if (said) {
      said.at = now;
      out.push(said);
      this.last = now;
      this.lastWho = said.who;
      this.next = now + MIN_GAP + this.rng() * (MAX_GAP - MIN_GAP);
    }
    if (out.length) this.rev++;
    for (const l of out) {
      this.log.push(l);
      if (l.toYou) { this.unread++; this.addressed = { who: l.who, at: now }; }
    }
    if (this.log.length > 80) this.log.splice(0, this.log.length - 80);
    return out;
  }

  /** The most pressing happening that can be spoken of, spoken. */
  private speakOf(w: DirWorld): ChatLine | null {
    this.queue.sort((a, b) => (PRIORITY[b.topic] ?? 0) - (PRIORITY[a.topic] ?? 0) || b.at - a.at);
    for (let i = 0; i < this.queue.length; i++) {
      const h = this.queue[i];
      let who: Speaker | null;
      if (h.who) {
        who = w.speakers.find((s) => s.id === h.who) ?? null;
        if (who && who.id === this.lastWho) continue; // not twice in a row: wait for someone else first
      } else who = this.nearestSailor(w, h.x ?? w.hx, h.z ?? w.hz);
      if (!who) { this.queue.splice(i--, 1); continue; }
      const line = this.pick(h.topic, w, who, h.vars ?? {});
      this.queue.splice(i--, 1);
      if (line) return line;
    }
    return null;
  }

  /** Nothing has happened: someone says something anyway. */
  private chatter(w: DirWorld): ChatLine | null {
    const topics: Topic[] = ['banter', 'banter', 'banter', 'folk', 'lfg'];
    if (w.night) topics.push('nightTalk', 'nightTalk');
    if (w.deep) topics.push('deep', 'deep');
    // what the sailors are doing colours what they say
    for (const s of w.speakers) if (!s.folk && s.doing && DOING_TOPIC[s.doing]) topics.push(DOING_TOPIC[s.doing]!);
    for (let tries = 0; tries < 8; tries++) {
      const topic = topics[Math.floor(this.rng() * topics.length)];
      let who: Speaker | null = null;
      if (topic === 'folk') {
        const range = w.folkRange ?? 160;
        const near = w.speakers.filter((s) => s.folk && s.id !== this.lastWho && dist(s, w.hx, w.hz) < range && this.fitting('folk', w, s).length);
        who = near[Math.floor(this.rng() * near.length)] ?? null;
      } else if (topic === 'sea' || topic === 'fish' || topic === 'fire' || topic === 'shop' || topic === 'fight') {
        const doers = w.speakers.filter((s) => s.doing && DOING_TOPIC[s.doing] === topic && s.id !== this.lastWho);
        who = doers[Math.floor(this.rng() * doers.length)] ?? null;
      } else who = this.anySailor(w);
      if (!who) continue;
      const line = this.pick(topic, w, who, {});
      if (line) return line;
    }
    return null;
  }

  /** Lines of a topic that suit the hero and this speaker now. */
  private fitting(topic: Topic, w: DirWorld, who: Speaker, vars: Record<string, string> = {}): LineDef[] {
    const fn = firstName(who);
    return this.lines.filter((l) => {
      if (l.topic !== topic) return false;
      if (l.band && (w.level < l.band[0] - 2 || w.level > l.band[1] + 2)) return false;
      if (l.folk ? l.folk !== who.id : who.folk) return false;
      if (l.by && l.by !== who.id) return false;
      const text = fill(l.text, vars);
      if (text.includes(fn)) return false;
      const t = this.said.get(text);
      return t === undefined || this.clock - t >= REPEAT;
    });
  }

  /** the time of the tick (or ask) being run: repeats are judged against it */
  private clock = 0;

  private pick(topic: Topic, w: DirWorld, who: Speaker, vars: Record<string, string>): ChatLine | null {
    const cands = this.fitting(topic, w, who, vars);
    if (!cands.length) return null;
    // the least recently said first, so the whole book is heard before anything comes back
    let best: LineDef[] = [], bt = Infinity;
    for (const l of cands) { const t = this.said.get(fill(l.text, vars)) ?? -Infinity; if (t < bt) { bt = t; best = [l]; } else if (t === bt) best.push(l); }
    const def = best[Math.floor(this.rng() * best.length)];
    const text = fill(def.text, vars);
    this.said.set(text, this.clock);
    const act = /^\*.*\*$/.test(text);
    return { at: 0, who: who.id, name: who.name, level: who.level, cls: who.cls, folk: who.folk, act, text: act ? text.slice(1, -1) : text, topic, toYou: TO_YOU.has(topic) };
  }

  private anySailor(w: DirWorld): Speaker | null {
    const c = w.speakers.filter((s) => !s.folk && s.id !== this.lastWho);
    if (!c.length) return null;
    // nearer sailors speak more often, but anyone may
    let best: Speaker | null = null, bd = Infinity;
    for (const s of c) { const d = dist(s, w.hx, w.hz) * 0.25 + this.rng() * 120; if (d < bd) { bd = d; best = s; } }
    return best;
  }

  private nearestSailor(w: DirWorld, x: number, z: number): Speaker | null {
    let best: Speaker | null = null, bd = Infinity;
    for (const s of w.speakers) { if (s.folk || s.id === this.lastWho) continue; const d = dist(s, x, z); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  /** Who a quick reply goes to: the last who spoke to the hero, else the last speaker, else the nearest sailor. */
  addressee(now: number, w: DirWorld): Speaker | null {
    const byId = (id: string) => w.speakers.find((s) => s.id === id) ?? null;
    if (this.addressed && now - this.addressed.at <= ADDRESS_FRESH) { const s = byId(this.addressed.who); if (s) return s; }
    for (let i = this.log.length - 1; i >= 0; i--) { const l = this.log[i]; if (!l.mine) { const s = byId(l.who); if (s) return s; break; } }
    let best: Speaker | null = null, bd = Infinity;
    for (const s of w.speakers) { if (s.folk) continue; const d = dist(s, w.hx, w.hz); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  /**
   * The hero says one of the quick lines. Returns the hero's own line (shown at once); the
   * answer arrives through tick() 1.2 to 3.5 s later, from whoever was addressed.
   */
  ask(id: QuickId, now: number, w: DirWorld, place?: Place): ChatLine {
    this.clock = now;
    const r = this.rng;
    const to = this.addressee(now, w);
    let text: string;
    if (id === 'joke') { text = JOKES[this.jokeIdx % JOKES.length]; this.jokeIdx++; }
    else text = fill(MINE[id], { place: place?.name ?? 'Port Barnacle' });
    const act = /^\*.*\*$/.test(text);
    const mine: ChatLine = { at: now, who: 'you', name: 'You', mine: true, act, text: act ? text.slice(1, -1) : (to && id !== 'news' && id !== 'hand' ? `${firstName(to)}, ${text[0].toLowerCase()}${text.slice(1)}` : text), topic: 'ask', toYou: false };
    this.log.push(mine);
    this.rev++;
    if (to) {
      let answer: string;
      if (id === 'hand' && to.doing === 'fight') answer = fill(BUSY[Math.floor(r() * BUSY.length)], { foe: to.foe ?? 'crab' });
      else if (id === 'news' && this.news.length) answer = `${this.news[0]}.`;
      else {
        const pool = ANSWERS[id], used = this.answered.get(id) ?? [];
        if (used.length >= pool.length) used.length = 0;
        let k = Math.floor(r() * pool.length);
        while (used.includes(k)) k = (k + 1) % pool.length;
        used.push(k);
        this.answered.set(id, used);
        answer = fill(pool[k], whereVars(w, place));
      }
      const a = /^\*.*\*$/.test(answer);
      this.pending.push({ at: now + REPLY_MIN + r() * (REPLY_MAX - REPLY_MIN), who: to.id, name: to.name, level: to.level, cls: to.cls, folk: to.folk, act: a, text: a ? answer.slice(1, -1) : answer, topic: 'reply', toYou: true });
    }
    return mine;
  }

  /** Answers still on their way (the panel may show a "…" while one is). */
  get waiting(): boolean { return this.pending.length > 0; }
}

function whereVars(w: DirWorld, place?: Place): Record<string, string> {
  if (!place) return { place: 'Port Barnacle', dir: compass(0 - w.hx, -212 - w.hz), dist: paces(Math.hypot(w.hx, -212 - w.hz)) };
  return { place: place.name, dir: compass(place.x - w.hx, place.z - w.hz), dist: paces(Math.hypot(place.x - w.hx, place.z - w.hz)) };
}

/** A heading in words: x is east, z is south. */
export function compass(dx: number, dz: number): string {
  const a = Math.atan2(dx, -dz); // 0 = north, clockwise
  const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  return names[(Math.round(a / (Math.PI / 4)) + 8) % 8];
}
/** A distance in words. */
export function paces(m: number): string {
  if (m < 25) return 'a stone\'s throw';
  if (m < 60) return 'a short swim';
  if (m < 400) return `${Math.round(m / 10) * 10} metres`;
  return 'a good long sail';
}
