// What a scene puts on the page: the line being said, a boss's name, and the way out (hold to skip). It draws
// what the director says and keeps nothing of its own.
import type { Director } from './director';
import './page.css';

/** keys that skip a scene when held */
const SKIP_KEYS = new Set(['Escape', 'Space', 'Enter', 'KeyE']);
/** and keys that strike */
const STRIKE_KEYS = new Set(['KeyV', 'KeyQ', 'KeyF']);

export class ScenePage {
  private readonly el = document.createElement('div');
  private readonly line: HTMLElement; private readonly card: HTMLElement; private readonly skip: HTMLElement; private readonly ring: HTMLElement;
  private readonly keys = new Set<string>();
  /** (null when none: iOS Safari hands out negative pointer ids) */
  private finger: number | null = null;
  private on = false; private said = ''; private named = '';

  constructor(ui: HTMLElement, private readonly d: Director) {
    this.el.className = 'scene'; this.el.dataset.ui = '';
    this.el.innerHTML = '<div class="sc-card"><b></b><i></i></div><div class="sc-line" role="status"></div><button class="sc-skip" type="button"><span class="sc-ring"></span>Hold to skip</button>';
    const q = (s: string) => this.el.querySelector(s) as HTMLElement;
    this.line = q('.sc-line'); this.card = q('.sc-card'); this.skip = q('.sc-skip'); this.ring = q('.sc-ring');
    ui.append(this.el);
    // the keys a scene is skipped with do nothing else while it plays (Escape would open the menu under it)
    addEventListener('keydown', (e) => { if (!d.scene) return; if (STRIKE_KEYS.has(e.code) && !e.repeat) d.attack(); if (!SKIP_KEYS.has(e.code)) return; if (!e.repeat) this.keys.add(e.code); e.preventDefault(); e.stopImmediatePropagation(); }, true);
    addEventListener('keyup', (e) => { this.keys.delete(e.code); }, true);
    addEventListener('blur', () => { this.keys.clear(); this.finger = null; });
    this.skip.addEventListener('pointerdown', (e) => { this.finger = e.pointerId; e.stopPropagation(); });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if ((e as PointerEvent).pointerId === this.finger) this.finger = null; }, true);
    // a press anywhere else is a blow struck
    addEventListener('pointerdown', (e) => { if (d.scene && !this.skip.contains(e.target as Node)) d.attack(); }, true);
  }

  /** A or B held on a pad, pressed since the scene began (a jump held into it is not a skip); X or RT strikes. */
  private pad(on: boolean): boolean {
    const b = navigator.getGamepads?.()[0]?.buttons;
    const down = !!(b?.[0]?.pressed || b?.[1]?.pressed);
    if (on && (b?.[2]?.pressed || b?.[7]?.pressed)) this.d.attack();
    if (!on || !down) { this.padFresh = on; return false; }
    return this.padFresh;
  }
  private padFresh = false;

  update(dt: number): void {
    const d = this.d;
    d.hold(this.keys.size > 0 || this.finger !== null || this.pad(!!d.scene), dt);
    const on = !!d.scene;
    if (on !== this.on) { this.on = on; this.el.classList.toggle('on', on); if (!on) { this.keys.clear(); this.finger = null; } }
    this.ring.style.setProperty('--k', String(d.held));
    const said = d.sub ? (d.sub.who ? d.sub.who + ': ' : '') + d.sub.text : '';
    if (said !== this.said) { this.said = said; this.line.textContent = said; this.line.classList.toggle('on', !!said); }
    const c = d.card, named = c ? c.name + '|' + c.title : '';
    if (named !== this.named) {
      this.named = named; this.card.classList.toggle('on', !!c);
      if (c) { (this.card.firstElementChild as HTMLElement).textContent = c.name; (this.card.lastElementChild as HTMLElement).textContent = c.title; }
    }
  }
}
