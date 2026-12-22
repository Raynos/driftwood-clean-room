// The guns' rules with nothing drawn: each one's rhythm and its finisher. aim.ts asks, fires and draws; the numbers
// are src/data/gunplay.ts. Times are sim seconds.
//
//   flintlock    the timed reload: a trigger press inside the window snaps the barrels home, and that pair is hot.
//                One try a reload, so tapping without looking wins nothing; a miss costs nothing but the chance.
//   harpoon      the reel strike: the shot hooks a foe (or hauls the hero to a big one); a press as they meet is a stab.
//   blunderbuss  the crowd: every foe past the first caught in one blast shortens the next loading.
// Any gun fired at a broken foe is its finisher.

import type { EnemyState } from '../../sim/api';
import type { RangedId } from '../../data/items';
import { BLUNDER, FLINT, GUN_FINISHER, REEL } from '../../data/gunplay';

export class Gunplay {
  /** flintlock: shots in the barrels, seconds of reload left, and hot shots left from a timed reload */
  clip: number = FLINT.clip; reloadT = 0; hot = 0;
  /** the foe on the harpoon's rope (-1: none) and seconds it may still be struck */
  hookId = -1; hookT = 0;
  /** the shot now in the air is a big one: the long freeze (actions.ts onHit) */
  big = false;
  /** what each trigger press became (tests) */
  readonly used: Record<string, number> = {};
  private tried = false;

  /** True on the frame the barrels are full again. */
  tick(dt: number): boolean {
    if (this.hookT > 0 && (this.hookT -= dt) <= 0) this.hookId = -1;
    if (this.reloadT <= 0 || (this.reloadT -= dt) > 0) return false;
    this.load(0);
    return true;
  }
  private load(hot: number): void { this.reloadT = 0; this.clip = FLINT.clip; this.hot = hot; this.tried = false; }
  /** another gun comes to hand */
  reset(): void { this.load(0); this.unhook(); this.big = false; }

  /** how far through the reload, 0..1 (0: not reloading), and whether a press now is the timed one */
  get reloadU(): number { return this.reloadT > 0 ? 1 - this.reloadT / FLINT.reload : 0; }
  get inWindow(): boolean { const u = this.reloadU; return !this.tried && u >= FLINT.from && u <= FLINT.to; }

  /** A trigger press while the barrels are empty. True: the timed reload, loaded and hot. */
  snap(): boolean {
    if (this.reloadT <= 0) return false;
    const good = this.inWindow;
    // (a press already late enough to wait for the reload is not a try)
    if (this.reloadU <= FLINT.to) this.tried = true;
    if (good) { this.load(FLINT.clip); this.count('flintlock.snap'); }
    return good;
  }

  /** The flintlock fires: what the shot is worth. A finisher empties every barrel left into the foe. */
  shot(foe: EnemyState | null): { power: number; brk: number; finisher: boolean } {
    const finisher = canFinish(foe), hot = this.hot > 0;
    this.clip = finisher ? 0 : this.clip - 1;
    this.hot = finisher ? 0 : Math.max(0, this.hot - 1);
    if (this.clip <= 0) { this.reloadT = FLINT.reload; this.tried = false; }
    this.big = finisher;
    this.count(finisher ? 'flintlock.finisher' : hot ? 'flintlock.hot' : 'flintlock');
    return { power: finisher ? GUN_FINISHER.flintlock : hot ? FLINT.hotPower : 1, brk: hot ? FLINT.hotBrk : FLINT.brk, finisher };
  }

  // ---- harpoon
  hook(id: number): void { this.hookId = id; this.hookT = REEL.keep; }
  unhook(): void { this.hookId = -1; this.hookT = 0; }
  /** a press now belongs to the foe on the rope: 'wait' while it is still coming, 'strike' once it is in reach */
  reelPress(foe: EnemyState | null, hero: { x: number; y: number; z: number }): 'none' | 'wait' | 'strike' {
    if (this.hookId < 0) return 'none';
    if (!foe?.alive) { this.unhook(); return 'none'; }
    const gap = Math.hypot(foe.pos.x - hero.x, foe.pos.y - hero.y, foe.pos.z - hero.z) - foe.radius * foe.scale;
    return gap <= REEL.reach ? 'strike' : 'wait';
  }
  strike(foe: EnemyState): { power: number; brk: number; finisher: boolean } {
    this.unhook();
    return this.single('harpoon', foe, 'harpoon.reel', REEL.power, REEL.brk, true);
  }

  /** The harpoon's shot, or the blunderbuss's middle shell: the finisher when it meets a broken foe. */
  single(w: Exclude<RangedId, 'flintlock'>, foe: EnemyState | null, id: string, power: number, brk: number, big = false): { power: number; brk: number; finisher: boolean } {
    const finisher = canFinish(foe);
    this.big = big || finisher;
    this.count(finisher ? w + '.finisher' : id);
    return { power: finisher ? GUN_FINISHER[w] : power, brk, finisher };
  }

  /** Seconds until the blunderbuss is loaded again, after a blast that caught `foes`. */
  loading(foes: number): number { return BLUNDER.load - Math.min(BLUNDER.most, Math.max(0, foes - 1)) * BLUNDER.perFoe; }

  private count(k: string): void { this.used[k] = (this.used[k] ?? 0) + 1; }
}

export const canFinish = (e: EnemyState | null | undefined): boolean => !!e?.alive && !!e.vars.broken && !e.vars.finished;
