// What a phone does to a game: the tab is hidden, the screen locks, a call comes in, the phone is turned over in the
// middle of a fight, the system takes the graphics memory back. Each leaves something half done (a thumb that was never
// lifted, a save not made, a blank canvas); this puts it right.

import type { Game } from './game';
import { goTo, LIGHT_DPR, LIGHT_FAR, LIGHT_PLANTS, mayStartAgain, trouble, type Light } from '../front/again';
import { NEARER } from '../render/farLand';

/** Away this long (s) in play, the menu is up on the return: the thumbs are not back on the glass yet. */
export const AWAY_MENU = 2;
/** The picture must be back this long (ms) after it was lost, or the page starts again from the save: by itself once in a while (front/again.ts), else at a tap. */
export const LOST_WAIT = 6000;

/** What a return to the tab does: open the menu (which holds the world still), or just go on. */
export function onReturn(s: { away: number; inPlay: boolean; menuOpen: boolean; held: boolean }): 'menu' | 'go on' {
  return s.inPlay && !s.menuOpen && !s.held && s.away >= AWAY_MENU ? 'menu' : 'go on';
}

/** A lighter picture, by how much trouble the phone has had: no sun shadows, plainer land sooner, fewer plants, fewer points. */
export function lighten(g: Game, by: Light): void {
  const x = g.gfx;
  if (x.tier.name !== 'phone' || !by) return;
  x.tier.maxDpr = Math.min(x.tier.maxDpr, LIGHT_DPR[by]);
  // (what a phone runs out of follows the triangles of a frame, hardly its points: docs/v3/handover/smooth.md. The shade
  // baked under trunks, rocks and walls stays: it is no shadow map)
  x.sky.sunLight.castShadow = false;
  NEARER.k = Math.min(NEARER.k, LIGHT_FAR[by]); x.scatter.share = Math.min(x.scatter.share, LIGHT_PLANTS[by]);
}

interface Lock { released: boolean; release(): Promise<void> }
/**
 * The screen stays lit while the game is played: a scene is watched with no thumb on the glass, and a phone goes dark
 * after half a minute of that. Let go in a menu, so a phone put down with one open sleeps as ever.
 */
export class Awake {
  private lock: Lock | null = null; private asking = false;
  constructor(private readonly ask: (() => Promise<Lock>) | null) {}
  async want(on: boolean): Promise<void> {
    if (!this.ask || this.asking) return;
    const held = !!this.lock && !this.lock.released;
    if (on === held) return;
    this.asking = true;
    // (refused in low power mode, and taken away when the tab is hidden: asked for again at the next look)
    try { if (on) this.lock = await this.ask(); else { const l = this.lock; this.lock = null; await l?.release(); } } catch { this.lock = null; } finally { this.asking = false; }
  }
}

export interface PhonePorts {
  /** the game is being played (not the title, the sail-in or the loading screen) */
  inPlay(): boolean;
  menuOpen(): boolean;
  openMenu(): void;
}

export function attachPhone(g: Game, p: PhonePorts): void {
  let left = 0;
  const leave = (): void => {
    if (!left) left = performance.now();
    g.input.letGo();
    if (p.inPlay()) g.systems.save();
  };
  const back = (): void => {
    if (!left) return;
    const away = (performance.now() - left) / 1000;
    left = 0;
    g.input.letGo();
    // a talk, a scene and the death card hold the world already, or go on by themselves
    if (onReturn({ away, inPlay: p.inPlay(), menuOpen: p.menuOpen(), held: !!g.quests.dialog || g.director.holds || g.systems.dead }) === 'menu') p.openMenu();
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? leave() : back()));
  addEventListener('pagehide', leave);
  addEventListener('pageshow', back);

  const wl = (navigator as { wakeLock?: { request(t: 'screen'): Promise<Lock> } }).wakeLock, awake = new Awake(wl ? () => wl.request('screen') : null);
  setInterval(() => { if (!document.hidden) void awake.want(p.inPlay() && !p.menuOpen()); }, 3000);

  // turned over: a thumb's place on the glass means something else now, and Safari may have scrolled the page
  let upright = innerHeight >= innerWidth;
  addEventListener('resize', () => {
    const now = innerHeight >= innerWidth;
    if (now === upright) return;
    upright = now;
    g.input.letGo();
    scrollTo(0, 0);
  });

  // the graphics context is taken away (memory, a long time in the background). three.js builds everything again from
  // what it holds when the browser gives it back; if that does not come, the page starts again from the save.
  const canvas = g.gfx.canvas;
  let note: HTMLElement | null = null, timer = 0, tap: (() => void) | null = null;
  const untap = (): void => { if (tap) removeEventListener('pointerdown', tap); tap = null; };
  const startAgain = (): void => { untap(); g.lost = true; goTo(); };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    g.lost = true;
    g.gfx.forget();
    g.input.letGo();
    if (p.inPlay()) g.systems.save();
    // taken away in front of the player: the phone is short of memory, and gets the picture back lighter
    if (!document.hidden) lighten(g, trouble());
    if (!note) {
      note = document.createElement('div');
      note.setAttribute('role', 'status');
      note.style.cssText = 'position:absolute;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 12vw;box-sizing:border-box;background:#0b2a5a;color:#fff6dc;font-size:20px;font-weight:800';
      g.ui.append(note);
    }
    note.textContent = 'One moment…';
    clearTimeout(timer); untap();
    // (never a page that only ever starts itself again: the second time in a while it is the player who says so)
    const again = (): void => {
      if (document.hidden) { timer = window.setTimeout(again, LOST_WAIT); return; }
      if (mayStartAgain()) { startAgain(); return; }
      if (note) note.textContent = 'Your phone took the picture away. Your game is saved. Tap to go on.';
      addEventListener('pointerdown', (tap = startAgain));
    };
    timer = window.setTimeout(again, LOST_WAIT);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(timer); untap();
    g.gfx.restored();
    g.lost = false;
    note?.remove(); note = null;
  });
}
