// The HUD under the windows. A window or the talk box hides the HUD while it is up and puts it back when all
// is shut. A cutscene that hides the HUD too (the walking hill, the stampede, the morning) can end while the
// talk box is up: its "show the HUD" then has to be what the close puts back, not "hidden" as it was when the
// box opened, or the HUD stayed hidden for good after the talk. Pure: windows.ts routes hud.hidden through it.

export class HudHold {
  /** what the HUD should be once nothing is up; null while nothing is up */
  private after: boolean | null = null;

  constructor(private apply: (hidden: boolean) => void, private current: () => boolean) {}

  get holding(): boolean { return this.after !== null; }

  /** Something is up: the HUD hides, and what it was is kept. */
  hold(): void {
    if (this.after === null) this.after = this.current();
    this.apply(true);
  }

  /** Anyone else hiding or showing the HUD: now if nothing is up, else once it is all shut. */
  set(hidden: boolean): void {
    if (this.after !== null) this.after = hidden;
    else this.apply(hidden);
  }

  /** All is shut: the HUD as it was last asked for. */
  release(): void {
    if (this.after === null) return;
    const h = this.after;
    this.after = null;
    this.apply(h);
  }
}
