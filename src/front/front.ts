// The front door: loading -> title -> continue | new game (asks before erasing a save) ->
// the skippable sail-in -> play, and Save & Quit from the menu back to the title. The states
// and their rules are in front-logic.ts; this file shows them. `?nt` goes straight to play
// (the media kit and the bots), `?new` loads on an erased save, `?bake=1` holds the title's
// first pose with no words for tools/bake-loading.sh.

import type { Game } from '../game/game';
import type { Hud } from '../ui/hud';
import type { Panels } from '../ui/panels';
import { showTitle, titleCamera, type TitleScreen } from '../ui/title';
import { playIntro } from '../ui/intro';
import { MAIN_QUESTS } from '../sim/quests/content/main';
import { CEIL } from '../world/layout';
import { SAVE_KEY } from '../game/systems';
import { bootDone } from './boot';
import { goTo } from './again';
import { TIPS_KEY } from '../ui/tips';
import { FOG_KEY } from '../ui/mapLogic';
import { dropParam, FRONT_KEY, frontNext, isFresh, playTime, readFront, saveCard, type FrontEvent, type FrontQuery, type FrontState } from './front-logic';

const frames = (n: number): Promise<void> => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });

/** a save from the isle before this one was found and forgotten (systems.ts LEGACY_KEYS) */
const OLD_SAVE_NOTE = { head: 'The isle has been rebuilt', text: 'Your old save belongs to the old isle and cannot come along, so this is a new start. Your settings are kept.' };

export class Front {
  state: FrontState = 'loading';
  private title: TitleScreen | null = null;
  private stopCam: (() => void) | null = null;
  private play = 0;
  private playSaved = 0;

  constructor(private g: Game, private hud: Hud, panels: Panels, private q: FrontQuery) {
    try {
      if (q.fresh || q.sail) localStorage.removeItem(FRONT_KEY);
      // a fresh start forgets the charted map too (the sail-in after New game has already)
      if (q.fresh) localStorage.removeItem(FOG_KEY);
      this.play = readFront(localStorage.getItem(FRONT_KEY)).play;
    } catch { /* storage blocked */ }
    this.playSaved = this.play;
    // first-time tips are for players, not for the media kit or the bots
    hud.tipsOn = !q.direct && !q.bake;
    panels.onQuit = () => this.event('quit');
    // the title holds the world still (runs after the panels' own pause rule each frame)
    g.onFrame.push((dt) => {
      if (this.state === 'title' || this.state === 'confirm') g.paused = true;
      else if (this.state === 'play' && !g.paused) {
        this.play += dt;
        if (this.play - this.playSaved > 10) this.keepPlay();
      }
    });
    addEventListener('pagehide', () => this.keepPlay());
  }

  /** time played, kept beside the save */
  private keepPlay(): void {
    this.playSaved = this.play;
    try { localStorage.setItem(FRONT_KEY, JSON.stringify({ play: Math.round(this.play) })); } catch { /* storage blocked */ }
  }

  /** a save with something in it: more than a fresh beach */
  hasSave(): boolean {
    const g = this.g, q = g.quests.questState('mq01_ashore');
    return g.systems.hasSave() && !isFresh(g.progress.sheet.level, q.step, q.state);
  }

  /** The game is built and its loop running: leave the loading screen for wherever the page goes. */
  async loaded(): Promise<void> {
    const q = this.q;
    if (q.bake) {
      this.state = 'title';
      this.stopCam = titleCamera(this.g, true);
      this.hud.cine = true;
      await bootDone(true);
      return;
    }
    const next = frontNext('loading', 'loaded', this.facts());
    if (next === 'play') { this.state = 'play'; await bootDone(true); return; }
    if (next === 'title') {
      this.state = 'title';
      this.stopCam = titleCamera(this.g);
      this.hud.cine = true;
      await frames(3);
      await bootDone();
      this.openTitle(true);
      return;
    }
    // New game reloaded the page: sail straight in (and a refresh from here opens on the title)
    history.replaceState(null, '', location.pathname + dropParam(location.search, 'sail') + location.hash);
    this.hud.cine = true;
    await frames(3);
    await bootDone();
    this.sailIn();
  }

  private facts() { return { hasSave: this.hasSave(), direct: this.q.direct, sail: this.q.sail }; }

  private event(e: FrontEvent): void {
    const was = this.state, next = frontNext(was, e, this.facts());
    if (next === was) return;
    this.state = next;
    if (was === 'play' && next === 'title') {
      // Save & Quit
      this.g.systems.save();
      this.keepPlay();
      this.stopCam = titleCamera(this.g);
      this.hud.cine = true;
      this.openTitle(false);
    } else if (next === 'play') {
      this.closeTitle();
      this.g.paused = false;
    } else if (next === 'sailin') {
      this.closeTitle();
      this.sailIn();
    } else if (next === 'confirm') {
      this.ask();
    } else if (next === 'loading') {
      // erase and reload into the sail-in
      this.g.systems.reset();
      // a new game: the first-time tips show again, and the map is fog once more
      try { for (const k of [FRONT_KEY, TIPS_KEY, FOG_KEY]) localStorage.removeItem(k); } catch { /* storage blocked */ }
      const s = dropParam(dropParam(location.search, 'new'), 'sail');
      this.g.lost = true; // (nothing more is drawn or saved: the graphics go back before the next page asks for its own)
      goTo(location.pathname + (s ? s + '&sail' : '?sail'));
    }
  }

  /** The ending's "Start a new game": erase the save and sail in again (the card has already asked). */
  startOver(): void { this.event('again'); }

  private async ask(): Promise<void> {
    const g = this.g, c = this.card();
    const text = c ? `Your level ${c.level} save, ${c.chapter.toLowerCase()} (${c.title}), ${playTime(this.play)} played, will be erased.` : 'Your save will be erased.';
    const ok = await (this.title?.confirm(text) ?? Promise.resolve(false));
    void g;
    this.event(ok ? 'yes' : 'no');
  }

  private card() {
    const g = this.g;
    if (!this.hasSave()) return null;
    const qs = g.quests.quests();
    const i = MAIN_QUESTS.findIndex((m) => { const v = qs.find((x) => x.id === m.id); return !!v && v.state !== 'done'; });
    const qv = i >= 0 ? qs.find((x) => x.id === MAIN_QUESTS[i].id) : null;
    return saveCard({
      level: g.progress.sheet.level,
      quest: qv ? { name: qv.name, n: i + 1, of: MAIN_QUESTS.length, step: qv.step } : null,
      place: this.place(),
      playSecs: this.play,
      savedAt: this.savedAt(),
    }, Date.now());
  }

  private place(): string {
    const p = this.g.player.pos, pl = this.g.world.placeAt(p.x, p.y, p.z);
    return pl?.name ?? (p.y < CEIL ? 'The Dry Deep' : 'Open sea');
  }

  private savedAt(): number | null {
    try { const raw = localStorage.getItem(SAVE_KEY); const t = raw ? (JSON.parse(raw) as { savedAt?: number }).savedAt : null; return typeof t === 'number' ? t : null; } catch { return null; }
  }

  private openTitle(cont: boolean): void {
    const card = this.card();
    this.title = showTitle(this.g, this.hud, {
      card, cont, where: 'Back to ' + this.place(), touch: this.g.ui.classList.contains('touch'),
      note: !card && this.g.systems.oldSaveGone ? OLD_SAVE_NOTE : null,
    }, (ch) => this.event(ch));
  }

  private closeTitle(): void {
    this.title?.close(); this.title = null;
    this.stopCam?.(); this.stopCam = null;
    this.g.director.hide('title');
    this.hud.cine = false;
  }

  private sailIn(): void {
    const g = this.g;
    this.state = 'sailin';
    playIntro(g, this.hud, () => {
      this.event('arrived');
      setTimeout(() => g.bus.emit('toast', { text: 'You wake on a beach, with sand in places sand should never be.', kind: 'info' }), 1200);
    });
  }
}
