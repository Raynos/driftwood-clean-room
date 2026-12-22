// The front door, logic half: where the page is between opening and the hero having the helm
// (loading -> title -> continue | new game -> sail-in -> play, and back to the title from
// Save & Quit), how far the load has really got, and what the title's save card says.
// Pure: no DOM, no three. src/front/front.ts shows it; src/front/boot.ts paints the load.

export type FrontState = 'loading' | 'title' | 'confirm' | 'sailin' | 'play';
export type FrontEvent = 'loaded' | 'continue' | 'new' | 'yes' | 'no' | 'skip' | 'arrived' | 'quit' | 'again';

export interface FrontFacts {
  /** a save with real progress in it (more than a fresh beach) */
  hasSave: boolean;
  /** the page goes straight into play (`?nt`: the media kit and the bots) */
  direct: boolean;
  /** the page was reloaded by New game and sails in at once (`?sail`) */
  sail: boolean;
}

/**
 * The next state. Loading ends at the title (or straight in play for `?nt`, or the sail-in
 * after New game reloaded the page). Continue needs a save. New game over a save asks first;
 * yes erases and reloads (back to loading). The sail-in ends when it lands or is skipped.
 * Save & Quit returns to the title. After the ending, `again` (asked and answered on its card) starts over.
 */
export function frontNext(s: FrontState, e: FrontEvent, f: FrontFacts): FrontState {
  switch (s) {
    case 'loading':
      return e === 'loaded' ? (f.direct ? 'play' : f.sail ? 'sailin' : 'title') : s;
    case 'title':
      if (e === 'continue') return f.hasSave ? 'play' : 'sailin';
      if (e === 'new') return f.hasSave ? 'confirm' : 'sailin';
      return s;
    case 'confirm':
      return e === 'yes' ? 'loading' : e === 'no' ? 'title' : s;
    case 'sailin':
      return e === 'skip' || e === 'arrived' ? 'play' : s;
    case 'play':
      return e === 'quit' ? 'title' : e === 'again' ? 'loading' : s;
  }
}

export interface FrontQuery {
  /** `?nt`: no title, no sail-in (the media kit, the bots) */
  direct: boolean;
  /** `?sail`: New game reloaded the page; sail in at once */
  sail: boolean;
  /** `?bake=1`: the title's first pose with no words over it, for tools/bake-loading.sh */
  bake: boolean;
  /** `?new`: the game erased the save as it loaded */
  fresh: boolean;
}

export function frontQuery(search: string): FrontQuery {
  const q = new URLSearchParams(search);
  return { direct: q.has('nt'), sail: q.has('sail'), bake: q.has('bake'), fresh: q.has('new') };
}

/** The address with one switch taken out (so a refresh after the sail-in opens on the title). */
export function dropParam(search: string, key: string): string {
  const q = new URLSearchParams(search);
  q.delete(key);
  const s = q.toString().replace(/=(?=&|$)/g, '');
  return s ? '?' + s : '';
}

// ------------------------------------------------------------------ loading

export type LoadStage = 'code' | 'tide' | 'islands' | 'villages' | 'growth' | 'reefs' | 'folk' | 'lamps';

/**
 * The load in order: each stage's words, its share of the bar and how long it is expected to
 * take (ms, measured on a laptop at 402x874: the bar creeps inside a stage on that clock, so
 * it never sits still while a long stage works).
 */
export const LOAD_STAGES: readonly { id: LoadStage; label: string; weight: number; ms: number }[] = [
  { id: 'code', label: 'Unrolling the charts', weight: 0.14, ms: 900 },
  { id: 'tide', label: 'Waking the tide', weight: 0.05, ms: 150 },
  { id: 'islands', label: 'Raising the islands', weight: 0.11, ms: 250 },
  { id: 'villages', label: 'Building the camps', weight: 0.08, ms: 130 },
  { id: 'growth', label: 'Planting the palms', weight: 0.12, ms: 300 },
  { id: 'reefs', label: 'Setting the reefs', weight: 0.1, ms: 240 },
  { id: 'folk', label: 'Waking the folk', weight: 0.08, ms: 120 },
  { id: 'lamps', label: 'Lighting the lamps', weight: 0.32, ms: 2500 },
];

/**
 * How far the load has got. A stage starting means every stage before it is done; inside the
 * running stage the bar creeps towards (never to) its end on that stage's expected clock. The
 * fraction never goes backwards.
 */
export class LoadProgress {
  private cur = 0;
  private t0 = 0;
  private shown = 0;
  private finished = false;

  constructor(now = 0) { this.t0 = now; }

  /** a stage begins (at `now` ms) */
  start(stage: LoadStage, now: number): void {
    const i = LOAD_STAGES.findIndex((s) => s.id === stage);
    if (i < 0 || i < this.cur) return;
    if (i > this.cur) { this.cur = i; this.t0 = now; }
  }

  /** everything is loaded and drawn */
  finish(): void { this.finished = true; }

  get done(): boolean { return this.finished; }
  get index(): number { return this.finished ? LOAD_STAGES.length : this.cur; }
  get stage(): LoadStage | null { return this.finished ? null : LOAD_STAGES[this.cur].id; }
  get label(): string { return this.finished ? 'Ready to sail' : LOAD_STAGES[this.cur].label; }

  /** state of stage i: 0 waiting, 1 under way, 2 done */
  status(i: number): 0 | 1 | 2 { return this.finished || i < this.cur ? 2 : i === this.cur ? 1 : 0; }

  /** 0..1 for the bar at `now` ms */
  fraction(now: number): number {
    if (this.finished) return (this.shown = 1);
    let t = 0;
    for (let i = 0; i < this.cur; i++) t += LOAD_STAGES[i].weight;
    const s = LOAD_STAGES[this.cur];
    t += s.weight * 0.92 * (1 - Math.exp(-Math.max(0, now - this.t0) / s.ms));
    this.shown = Math.max(this.shown, Math.min(0.995, t));
    return this.shown;
  }
}

// ------------------------------------------------------------------ the title's save card

/** "under a minute", "14 min", "2 h 05 min" */
export function playTime(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  if (s < 60) return 'under a minute';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago" */
export function savedAgo(savedAt: number, now: number): string {
  const m = Math.floor(Math.max(0, now - savedAt) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export interface SaveFacts {
  level: number;
  /** the main quest in hand and its place in the story (1-based), null when the story is done */
  quest: { name: string; n: number; of: number; step: string } | null;
  place: string;
  playSecs: number;
  savedAt: number | null;
}

export interface SaveCard {
  level: string;
  title: string;
  sub: string;
  chapter: string;
  meta: string;
  /** 0..1 through the main story */
  story: number;
}

/** What the title's card says about the save Continue will load. */
export function saveCard(f: SaveFacts, now: number): SaveCard {
  const q = f.quest;
  const meta = [f.place, playTime(f.playSecs) + ' played'];
  if (f.savedAt) meta.push('saved ' + savedAgo(f.savedAt, now));
  return {
    level: String(f.level),
    title: q ? q.name : 'The tide is crowned',
    sub: q ? q.step : 'The story is done; the sea is yours.',
    chapter: q ? `Chapter ${q.n} of ${q.of}` : 'Story complete',
    meta: meta.join(' · '),
    story: q ? (q.n - 1) / q.of : 1,
  };
}

/** A fresh beach: nothing done yet, so there is nothing to continue. */
export function isFresh(level: number, firstQuestStep: number, firstQuestState: string): boolean {
  return level <= 1 && firstQuestStep === 0 && firstQuestState !== 'done';
}

// ------------------------------------------------------------------ playtime, kept beside the save

export const FRONT_KEY = 'driftwood-front-v3'; // older ones went with their saves (systems.ts LEGACY_KEYS)

export interface FrontStore { play: number }

export function readFront(raw: string | null): FrontStore {
  try {
    const d = raw ? (JSON.parse(raw) as Partial<FrontStore>) : null;
    return { play: d && typeof d.play === 'number' && isFinite(d.play) && d.play >= 0 ? d.play : 0 };
  } catch { return { play: 0 }; }
}

/** Rotate through a list (tips, lore), never showing the same one twice running. */
export function nextIndex(i: number, n: number): number { return n <= 1 ? 0 : (i + 1) % n; }

// ---- the line on the loading screen can be read, however short the load (review U2)

/** seconds an easy reader takes over a line: a moment to find it, then three and a half words a second */
export function readSecs(text: string): number { return 0.7 + text.trim().split(/\s+/).length / 3.5; }

/** The line a load opens on: a tip short enough for a warm load. `r` 0..1 picks. */
export function firstLine(lines: readonly (readonly [string, string])[], r: number): number {
  const short = lines.flatMap(([k, t], i) => (k === 'Tip' && readSecs(t) < 4.6 ? [i] : []));
  return short.length ? short[Math.min(short.length - 1, Math.floor(r * short.length))] : 0;
}

/** no new line comes up when the bar is this far: it would go again before it was read */
export const LAST_LINE_AT = 0.7;
/** How long a finished load waits for its reader (s). A tap ends it. */
export function holdFor(text: string, shown: number): number { return Math.max(0, Math.min(3.5, readSecs(text) - shown)); }
