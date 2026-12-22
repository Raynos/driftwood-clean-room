// Unified input: touch (floating stick, drag-look, DOM buttons), keyboard + mouse, gamepad.
// The HUD declares buttons with data-btn="name"; add data-look to let a held button also aim.

import { FEELS, DEFAULT_FEEL, type Feel } from './aimFeel';
import { Gyro } from './gyro';

export type Btn =
  | 'attack' | 'heavy' | 'jump' | 'dodge' | 'skill' | 'interact' | 'ranged' | 'fire' | 'swap' | 'potion' | 'whistle' | 'dive'
  | 'up' | 'down' | 'sprint' | 'map' | 'bag' | 'journal' | 'menu' | 'lock' | 'barrel';

const KEYS: Record<string, Btn> = {
  Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint', ControlLeft: 'dodge', AltLeft: 'dodge', KeyC: 'dodge',
  KeyE: 'interact', KeyF: 'ranged', KeyQ: 'skill', KeyR: 'potion', KeyX: 'whistle', KeyZ: 'dive', KeyV: 'heavy', KeyG: 'barrel',
  Tab: 'swap', KeyM: 'map', KeyI: 'bag', KeyB: 'bag', KeyJ: 'journal', KeyL: 'journal', Escape: 'menu', KeyT: 'lock',
};

/**
 * What a mouse button does under pointer lock. Right-click toggles aim (draw / holster the ranged
 * weapon, first person), as in every third-person shooter and action MMO (review M9: it used to
 * swing the heavy). The heavy is V, or hold the left button on the last hit of a string.
 */
export function mouseButton(button: number): Btn {
  return button === 2 ? 'ranged' : button === 1 ? 'lock' : 'attack';
}

/**
 * A thumb's turn (radians) for a move of `d` px at `speed` px per 1/60 s. In third person the look is
 * precise when slow and faster when flicked (a full-width swipe is about 200 degrees); aiming, the feel's own
 * line (aimFeel.ts): straight, or with some flick.
 */
export function thumbTurn(d: number, speed: number, w: number, h: number, aim: Feel | null): number {
  const base = Math.min(w, h * 1.2);
  if (!aim) return (d * 3.5 / base) * (0.8 + Math.min(speed / 18, 1) * 0.5);
  return ((d * aim.touch * 402) / base) * (1 + aim.flick * (Math.min(speed / 14, 1) - 0.35));
}
/** A stick's push past its dead zone, round (no axis sticks to the cross), on a curve: fine near the middle, full at the rim. */
export function stickCurve(x: number, y: number, pow: number, dead = 0.14): { x: number; y: number } {
  const m = Math.hypot(x, y);
  if (m <= dead) return { x: 0, y: 0 };
  const k = Math.pow(Math.min(1, (m - dead) / (0.97 - dead)), pow) / m;
  return { x: x * k, y: y * k };
}
/** What the gamepad's buttons do. In the water the right shoulder dives (hold), as A rises. */
export function padButton(i: number, swimming: boolean): Btn | undefined {
  return i === 5 && swimming ? 'down' : PAD[i];
}
const PAD: Record<number, Btn> = { 0: 'jump', 1: 'dodge', 2: 'attack', 3: 'skill', 4: 'swap', 5: 'heavy', 6: 'ranged', 7: 'fire', 8: 'map', 9: 'menu', 10: 'sprint', 11: 'lock', 12: 'potion', 13: 'whistle', 14: 'interact', 15: 'bag' };

export class Input {
  /** x right, y forward; length 0..1 */
  readonly move = { x: 0, y: 0 };
  /** which device spoke last */
  device: 'touch' | 'mouse' | 'pad' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  /** look sensitivity multipliers (settings) */
  sens = 1;
  /** the left-handed mirror (Settings): the stick lives on the right, the buttons on the left */
  stickRight = false;
  /** set by the game: first-person aiming scales look speed and enables fine control */
  aiming = false;
  /** set by aim.ts: how the look answers while aiming (aimFeel.ts), and up-looks-down in every view */
  feel: Feel = FEELS[DEFAULT_FEEL]; invert = false;
  /** set by the game: in the water some pad buttons change jobs (padButton) */
  swimming = false;
  readonly gyro = new Gyro();
  /** the look handed to the camera this frame (rad: x right, y down) */
  readonly turned = { x: 0, y: 0 };
  /** when true (a menu is open) gameplay input is swallowed */
  blocked = false;
  /** seconds since the look was last touched (camera auto-follow uses it) */
  lookIdle = 10;
  /** the look has been steered with a mouse this session (the camera then holds the heading it was given) */
  mouseLooked = false;

  private down = new Set<Btn>();
  private pressedSet = new Set<Btn>();
  private releasedSet = new Set<Btn>();
  private lookX = 0; private lookY = 0;
  private keys = new Set<string>();
  /** the finger on the stick, null when none: iOS Safari hands out negative pointer ids, so no number can mean "none" */
  private stickId: number | null = null; private stickOX = 0; private stickOY = 0; private stickX = 0; private stickY = 0;
  private lookIds = new Map<number, { x: number; y: number; btn: Btn | null; moved: number; t: number }>();
  private stickEl: HTMLElement | null = null; private knobEl: HTMLElement | null = null;
  private locked = false;
  /** what each held pad button was pressed as (its job may change before it is let go) */
  private padDown: (Btn | undefined)[] = [];
  onFirstGesture: (() => void) | null = null;
  private gestured = false;

  constructor(private canvas: HTMLCanvasElement, private ui: HTMLElement) {
    const opts = { passive: false } as AddEventListenerOptions;
    // ---- touch / pen / mouse via pointer events on the whole document
    document.addEventListener('pointerdown', (e) => this.pdown(e), opts);
    document.addEventListener('pointermove', (e) => this.pmove(e), opts);
    document.addEventListener('pointerup', (e) => this.pup(e), opts);
    document.addEventListener('pointercancel', (e) => this.pup(e), opts);
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const t of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => { if (!(e.target as HTMLElement).closest?.('[data-scroll]')) e.preventDefault(); }, opts);
    // ---- keyboard
    addEventListener('keydown', (e) => {
      if (e.repeat) { if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); return; }
      this.device = 'mouse'; this.keys.add(e.code); this.gesture();
      const b = KEYS[e.code] ?? (e.code.startsWith('Digit') ? null : null);
      if (b) { this.press(b); if (e.code === 'Tab' || e.code === 'Space' || e.code === 'AltLeft') e.preventDefault(); }
      if (e.code === 'Digit1') this.press('swap'); if (e.code === 'Digit2') this.press('ranged');
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); const b = KEYS[e.code]; if (b) this.release(b); });
    addEventListener('blur', () => this.letGo());
    // (let go by the player's own Esc, the mouse is theirs until they click the picture again)
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; if (!this.locked) this.mouseUp(0); if (!this.locked && !this.weLetGo) this.lent = false; this.weLetGo = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const k = (this.aiming ? this.feel.mouse : 0.0023) * this.sens;
      this.lookX += e.movementX * k; this.lookY += e.movementY * k; this.lookIdle = 0; this.mouseLooked = true; this.device = 'mouse';
    });
    addEventListener('wheel', (e) => { this.wheel += e.deltaY; }, { passive: true });
  }
  wheel = 0;

  /** The HUD hands over its stick visuals. */
  setStick(base: HTMLElement, knob: HTMLElement): void { this.stickEl = base; this.knobEl = knob; }

  private gesture(): void { if (!this.gestured) { this.gestured = true; this.onFirstGesture?.(); } }
  private press(b: Btn): void { if (!this.down.has(b)) { this.down.add(b); this.pressedSet.add(b); } }
  private release(b: Btn): void { if (this.down.delete(b)) this.releasedSet.add(b); }

  private btnOf(t: EventTarget | null): HTMLElement | null { return (t as HTMLElement | null)?.closest?.('[data-btn]') as HTMLElement | null; }

  private pdown(e: PointerEvent): void {
    this.gesture();
    const el = e.target as HTMLElement;
    const btnEl = this.btnOf(el);
    if (e.pointerType === 'mouse') {
      this.device = 'mouse';
      if (btnEl) { this.press(btnEl.dataset.btn as Btn); btnEl.classList.add('on'); const up = () => { this.release(btnEl.dataset.btn as Btn); btnEl.classList.remove('on'); removeEventListener('pointerup', up); }; addEventListener('pointerup', up); return; }
      if (el === this.canvas || el === this.ui) {
        if (!this.locked && !this.blocked) { this.canvas.requestPointerLock?.(); return; }
        if (!this.blocked) { const b = mouseButton(e.button); this.press(b); this.mouseHeld.set(e.button, b); }
      }
      return;
    }
    this.device = 'touch';
    if (btnEl) {
      const b = btnEl.dataset.btn as Btn;
      this.press(b); btnEl.classList.add('on');
      this.lookIds.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: b, moved: btnEl.dataset.look !== undefined ? 0 : -1, t: e.timeStamp ?? 0 });
      (btnEl as any).__pid = e.pointerId;
      e.preventDefault();
      return;
    }
    if (el.closest('[data-ui]')) return; // a menu or panel: let the DOM handle it
    if (this.blocked) return;
    const w = innerWidth, h = innerHeight;
    const leftZone = (this.stickRight ? e.clientX > w * 0.55 : e.clientX < w * 0.45) && e.clientY > h * 0.3;
    if (leftZone && this.stickId === null) {
      this.stickId = e.pointerId; this.stickOX = e.clientX; this.stickOY = e.clientY; this.stickX = this.stickY = 0;
      if (this.stickEl) { this.stickEl.style.left = e.clientX + 'px'; this.stickEl.style.top = e.clientY + 'px'; this.stickEl.classList.add('on'); }
    } else this.lookIds.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: null, moved: 0, t: e.timeStamp ?? 0 });
    e.preventDefault();
  }

  private pmove(e: PointerEvent): void {
    if (e.pointerType === 'mouse') { if (this.mouseHeld.size) this.mouseUp(e.buttons); return; }
    if (e.pointerId === this.stickId) {
      const R = Math.min(innerWidth, innerHeight) * 0.13;
      let dx = e.clientX - this.stickOX, dy = e.clientY - this.stickOY;
      const d = Math.hypot(dx, dy);
      // the base follows the thumb once it leaves the ring, so the stick never "runs out"
      if (d > R * 1.25) { const k = (d - R * 1.25) / d; this.stickOX += dx * k; this.stickOY += dy * k; dx = e.clientX - this.stickOX; dy = e.clientY - this.stickOY; if (this.stickEl) { this.stickEl.style.left = this.stickOX + 'px'; this.stickEl.style.top = this.stickOY + 'px'; } }
      const m = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx);
      const dead = 0.12, mm = m < dead ? 0 : (m - dead) / (1 - dead);
      this.stickX = Math.cos(a) * mm; this.stickY = -Math.sin(a) * mm;
      if (this.knobEl) this.knobEl.style.transform = `translate(${Math.cos(a) * m * R}px, ${Math.sin(a) * m * R}px)`;
      e.preventDefault();
      return;
    }
    const L = this.lookIds.get(e.pointerId);
    if (L && L.moved >= 0) {
      const dx = e.clientX - L.x, dy = e.clientY - L.y;
      L.x = e.clientX; L.y = e.clientY; L.moved += Math.abs(dx) + Math.abs(dy);
      // (px per 1/60 s, so a 120 Hz screen's smaller, more frequent moves read the same)
      const at = Number.isFinite(e.timeStamp) ? e.timeStamp : L.t + 1000 / 60, dt = Math.max(4, Math.min(50, at - L.t));
      L.t = at;
      const speed = (Math.hypot(dx, dy) * (1000 / 60)) / dt, aim = this.aiming ? this.feel : null;
      this.lookX += thumbTurn(dx, speed, innerWidth, innerHeight, aim) * this.sens;
      this.lookY += thumbTurn(dy, speed, innerWidth, innerHeight, aim) * this.sens * (aim ? 0.92 : 0.85); this.lookIdle = 0;
      if (e.pointerType === 'mouse') this.mouseLooked = true;
      e.preventDefault();
    }
  }

  /** what the mouse holds down, by its button: let go when the button is, whoever has the pointer by then */
  private readonly mouseHeld = new Map<number, Btn>();
  /** `buttons`: those still down, as the browser counts them (left 1, right 2, middle 4). With two down, only the last to go up sends a pointerup. */
  private mouseUp(buttons: number): void { for (const [k, b] of this.mouseHeld) if (!(buttons & (k === 1 ? 4 : k === 2 ? 2 : 1 << k))) { this.mouseHeld.delete(k); this.release(b); } }

  private pup(e: PointerEvent): void {
    if (e.pointerType === 'mouse') { this.mouseUp(e.buttons); return; }
    if (e.pointerId === this.stickId) {
      this.stickId = null; this.stickX = this.stickY = 0;
      if (this.stickEl) this.stickEl.classList.remove('on');
      if (this.knobEl) this.knobEl.style.transform = '';
    }
    const L = this.lookIds.get(e.pointerId);
    if (L) {
      this.lookIds.delete(e.pointerId);
      if (L.btn) { this.release(L.btn); this.ui.querySelectorAll<HTMLElement>(`[data-btn="${L.btn}"]`).forEach((n) => n.classList.remove('on')); }
    }
  }

  /** Everything held is let go: no key, thumb or pad button outlives a hidden tab, a lost window or a turned phone. */
  letGo(): void {
    this.keys.clear(); this.mouseHeld.clear();
    for (const b of [...this.down]) this.release(b);
    this.stickId = null; this.stickX = this.stickY = 0;
    this.stickEl?.classList.remove('on');
    if (this.knobEl) this.knobEl.style.transform = '';
    this.lookIds.clear(); this.lookX = this.lookY = 0;
    this.padDown.length = 0;
    this.ui.querySelectorAll<HTMLElement>('[data-btn].on').forEach((n) => n.classList.remove('on'));
  }

  held(b: Btn): boolean { return !this.blocked && this.down.has(b); }
  pressed(b: Btn): boolean { return !this.blocked && this.pressedSet.has(b); }
  released(b: Btn): boolean { return this.releasedSet.has(b); }
  /** UI buttons (map/bag/menu) work even when gameplay is blocked. */
  pressedUi(b: Btn): boolean { return this.pressedSet.has(b); }
  /** Returns and clears accumulated look deltas (radians). */
  takeLook(out: { x: number; y: number }): void {
    out.x = this.blocked ? 0 : this.lookX; out.y = this.blocked ? 0 : this.invert ? -this.lookY : this.lookY;
    this.turned.x = out.x; this.turned.y = out.y; this.lookX = this.lookY = 0;
  }
  get pointerLocked(): boolean { return this.locked; }
  /** Let the mouse go for a talk, a panel or a card; `takePointer` has it back after. */
  releasePointer(): void { if (this.locked) { this.lent = this.weLetGo = true; document.exitPointerLock?.(); } }
  /** The talk or the card is over: the mouse turns the view again with no click (a browser that wants one gets it as before). */
  takePointer(): void {
    if (!this.lent) return;
    this.lent = false;
    if (this.locked || this.device !== 'mouse') return;
    try { (this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => { /* a click will do it */ }); } catch { /* the same */ }
  }
  /** the mouse was turning the view until a talk or a card took it */
  private lent = false; private weLetGo = false;
  /** Synthesise a press (HUD taps on non-data-btn elements, tests). */
  tap(b: Btn): void { this.pressedSet.add(b); this.releasedSet.add(b); }

  /** Call once per frame before reading. */
  poll(dt: number): void {
    this.lookIdle += dt;
    let x = 0, y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (this.stickId !== null) { x = this.stickX; y = this.stickY; }
    // gamepad
    const gp = navigator.getGamepads?.()[0];
    if (gp) {
      const ax = gp.axes, dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
      const gx = dz(ax[0] ?? 0), gy = -dz(ax[1] ?? 0);
      if (gx || gy) { x = gx; y = gy; this.device = 'pad'; }
      const aim = this.aiming ? this.feel : null, L = stickCurve(ax[2] ?? 0, ax[3] ?? 0, aim ? aim.padPow : 1.4);
      if (L.x || L.y) { const k = dt * this.sens * (aim ? aim.pad : 3.2); this.lookX += L.x * k; this.lookY += L.y * k * 0.7; this.lookIdle = 0; this.device = 'pad'; }
      for (let i = 0; i < 16; i++) {
        const on = !!gp.buttons[i]?.pressed;
        if (on && !this.padDown[i]) { const b = padButton(i, this.swimming); if (b) { this.device = 'pad'; this.padDown[i] = b; this.press(b); this.gesture(); } }
        else if (!on && this.padDown[i]) { this.release(this.padDown[i]!); this.padDown[i] = undefined; }
      }
    }
    this.move.x = this.blocked ? 0 : x; this.move.y = this.blocked ? 0 : y;
  }

  /** Call at the end of each frame. */
  endFrame(): void { this.pressedSet.clear(); this.releasedSet.clear(); this.wheel = 0; }
}
