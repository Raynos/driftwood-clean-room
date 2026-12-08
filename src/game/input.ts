// Unified input: touch (floating stick, drag-look, DOM buttons), keyboard + mouse, gamepad.
// The HUD declares buttons with data-btn="name"; add data-look to let a held button also aim.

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
  private padPrev: boolean[] = [];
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
    addEventListener('blur', () => { this.keys.clear(); for (const b of [...this.down]) this.release(b); });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const k = 0.0023 * this.sens * (this.aiming ? 0.8 : 1);
      this.lookX += e.movementX * k; this.lookY += e.movementY * k; this.lookIdle = 0; this.mouseLooked = true;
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
        if (!this.blocked) this.press(mouseButton(e.button));
      }
      return;
    }
    this.device = 'touch';
    if (btnEl) {
      const b = btnEl.dataset.btn as Btn;
      this.press(b); btnEl.classList.add('on');
      this.lookIds.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: b, moved: btnEl.dataset.look !== undefined ? 0 : -1, t: performance.now() });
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
    } else this.lookIds.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: null, moved: 0, t: performance.now() });
    e.preventDefault();
  }

  private pmove(e: PointerEvent): void {
    if (e.pointerType === 'mouse') return;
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
      // thumb-aim curve: precise when slow, fast when flicked. Tuned so a full-width swipe is ~200 degrees
      // in third person and ~120 when aiming.
      const base = (this.aiming ? 2.1 : 3.5) / Math.min(innerWidth, innerHeight * 1.2) * this.sens;
      const speed = Math.hypot(dx, dy);
      const accel = this.aiming ? 0.55 + Math.min(speed / 14, 1) * 0.75 : 0.8 + Math.min(speed / 18, 1) * 0.5;
      this.lookX += dx * base * accel; this.lookY += dy * base * accel * 0.85; this.lookIdle = 0;
      if (e.pointerType === 'mouse') this.mouseLooked = true;
      e.preventDefault();
    }
  }

  private pup(e: PointerEvent): void {
    if (e.pointerType === 'mouse') { if (this.locked) this.release(mouseButton(e.button)); return; }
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

  held(b: Btn): boolean { return !this.blocked && this.down.has(b); }
  pressed(b: Btn): boolean { return !this.blocked && this.pressedSet.has(b); }
  released(b: Btn): boolean { return this.releasedSet.has(b); }
  /** UI buttons (map/bag/menu) work even when gameplay is blocked. */
  pressedUi(b: Btn): boolean { return this.pressedSet.has(b); }
  /** Returns and clears accumulated look deltas (radians). */
  takeLook(out: { x: number; y: number }): void { out.x = this.blocked ? 0 : this.lookX; out.y = this.blocked ? 0 : this.lookY; this.lookX = this.lookY = 0; }
  get pointerLocked(): boolean { return this.locked; }
  releasePointer(): void { if (this.locked) document.exitPointerLock?.(); }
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
      const lx = dz(ax[2] ?? 0), ly = dz(ax[3] ?? 0);
      if (lx || ly) { this.lookX += lx * dt * 3.2 * this.sens * (this.aiming ? 0.6 : 1); this.lookY += ly * dt * 2.2 * this.sens * (this.aiming ? 0.6 : 1); this.lookIdle = 0; this.device = 'pad'; }
      const map: [number, Btn][] = [[0, 'jump'], [1, 'dodge'], [2, 'attack'], [3, 'skill'], [4, 'swap'], [5, 'ranged'], [6, 'heavy'], [7, 'fire'], [8, 'map'], [9, 'menu'], [10, 'sprint'], [11, 'lock'], [12, 'potion'], [13, 'whistle'], [14, 'interact'], [15, 'bag']];
      for (const [i, b] of map) { const on = !!gp.buttons[i]?.pressed; if (on && !this.padPrev[i]) { this.press(b); this.gesture(); } else if (!on && this.padPrev[i]) this.release(b); this.padPrev[i] = on; }
    }
    this.move.x = this.blocked ? 0 : x; this.move.y = this.blocked ? 0 : y;
  }

  /** Call at the end of each frame. */
  endFrame(): void { this.pressedSet.clear(); this.releasedSet.clear(); this.wheel = 0; }
}
