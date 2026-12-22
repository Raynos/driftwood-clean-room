// A page that starts itself again. A phone closes a page that holds too much, and Safari then loads it anew, in the same
// process and with nothing changed: it dies again at the same place, and the player sees a game that only ever refreshes.
// So: what went wrong is written down where the next page reads it, each time makes the picture lighter; a page starts
// itself again once in a while at most, and else asks for a tap; and one that goes gives its graphics back first, so that
// the next is not built beside it.
// (Imports nothing: the loading screen's small first script has it.)

/** what is kept, by both stores' keys: the troubles' times, the mark of a page in sight, the last start by itself */
const TROUBLE = 'dw-trouble', ALIVE = 'dw-alive', AGAIN = 'dw-again';
/** a trouble counts for this long (ms); the page starts itself again at most once in so long */
export const REMEMBER = 24 * 3600e3, ONCE_IN = 10 * 60e3;
/** the picture's lightness: none, some, most */
export type Light = 0 | 1 | 2;
/** the cap on the picture's points a point, by lightness (tier.ts has 2 for a phone) */
export const LIGHT_DPR = [2, 1.5, 1.15] as const;
/** by lightness: how far off the land's far forms begin, and the share drawn of what thins with distance (of the usual) */
export const LIGHT_FAR = [1, 0.7, 0.5] as const, LIGHT_PLANTS = [1, 0.6, 0.35] as const;

export interface Kept { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const local = (): Kept | null => { try { return localStorage; } catch { return null; } };
const tab = (): Kept | null => { try { return sessionStorage; } catch { return null; } };

function times(s: Kept | null, now: number): number[] {
  try { const l = JSON.parse(s?.getItem(TROUBLE) ?? '[]') as unknown; return Array.isArray(l) ? l.filter((t): t is number => typeof t === 'number' && t <= now && now - t < REMEMBER) : []; } catch { return []; }
}
/** How light the picture should be: one step for each trouble of the last day, two at most. */
export function lightness(now = Date.now(), s: Kept | null = local()): Light { return Math.min(2, times(s, now).length) as Light; }
/** A phone of a kind that closes the page soonest starts one step lighter: an iPhone as small as a 13 (390 points across;
 *  Jake's is one, and refreshed over and over). The page cannot ask a phone for its memory, so its size stands for it. */
export function smallPhone(w = screen.width, h = screen.height): boolean { return Math.min(w, h) <= 390; }
/** The graphics were taken away, or the page was closed under the player: write it down. Returns the lightness from here on. */
export function trouble(now = Date.now(), s: Kept | null = local()): Light {
  const l = [...times(s, now), now].slice(-4);
  try { s?.setItem(TROUBLE, JSON.stringify(l)); } catch { /* storage blocked */ }
  return Math.min(2, l.length) as Light;
}

/** The page is in sight (true), or put away or left as it should be (false). One that ends while marked was closed under the player. */
export function mark(inSight: boolean, s: Kept | null = tab()): void { try { if (inSight) s?.setItem(ALIVE, '1'); else s?.removeItem(ALIVE); } catch { /* storage blocked */ } }
/** Was the page before this one, in this tab, closed under the player? Asked once, as the page starts. */
export function wasKilled(s: Kept | null = tab()): boolean { try { const k = s?.getItem(ALIVE) === '1'; s?.removeItem(ALIVE); return k; } catch { return false; } }

/** The page's own watch, from its first line: notes a page that was closed under the player, and keeps the mark for this one. */
export function watch(): void {
  if (wasKilled()) trouble();
  const seen = (): void => mark(!document.hidden);
  document.addEventListener('visibilitychange', seen); addEventListener('pageshow', seen); addEventListener('pagehide', () => mark(false));
  seen();
}

/** May the page start itself again now? Not twice in ONCE_IN, and not where that cannot be written down. */
export function mayStartAgain(now = Date.now(), s: Kept | null = tab()): boolean {
  try {
    if (!s) return false;
    const last = Number(s.getItem(AGAIN)) || 0;
    if (now - last < ONCE_IN && now >= last) return false;
    s.setItem(AGAIN, String(now));
    return true;
  } catch { return false; }
}

/** The game's graphics go back to the phone, with nobody told: this page is done. */
export function handBack(): void {
  try {
    const c = document.getElementById('game') as HTMLCanvasElement | null;
    if (!c) return;
    addEventListener('webglcontextlost', (e) => { e.stopImmediatePropagation(); }, true);
    const gl = c.getContext('webgl2');
    if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    c.width = c.height = 1;
  } catch { /* nothing to give back */ }
}
/** Leave for `to` (or start this page again), with the graphics given back a moment before the next page asks for its own. */
export function goTo(to?: string): void {
  mark(false); handBack();
  setTimeout(() => { if (to === undefined) location.reload(); else location.replace(to); }, 120);
}
