// Turning the phone turns the aim (Settings, off by default; after Showcase Zone's src/core/input-gyro.ts).
// iOS sends motion only after DeviceMotionEvent.requestPermission(), called from a tap: the settings switch
// calls request() from its own tap.

const RAD = Math.PI / 180;

/** The phone's rates (deg/s about its x, y and z) as the view's turn (rad/s: + left, + up) for the way it is held. */
export function gyroToView(beta: number, gamma: number, angle: number): { yaw: number; pitch: number } {
  const b = beta * RAD, g = gamma * RAD, a = ((angle % 360) + 360) % 360;
  if (a === 90) return { yaw: b, pitch: -g };
  if (a === 270) return { yaw: -b, pitch: g };
  if (a === 180) return { yaw: -g, pitch: -b };
  return { yaw: g, pitch: b };
}

export class Gyro {
  /** a reading has come; the player said no */
  seen = false; denied = false;
  private on = false; private yaw = 0; private pitch = 0; private last = 0;

  async request(): Promise<boolean> {
    const D = (globalThis as { DeviceMotionEvent?: { requestPermission?: () => Promise<string> } }).DeviceMotionEvent;
    if (!D) return false;
    try { if (typeof D.requestPermission === 'function' && (await D.requestPermission()) !== 'granted') { this.denied = true; return false; } }
    catch { this.denied = true; return false; }
    this.denied = false; this.listen();
    return true;
  }
  private listen(): void {
    if (this.on) return;
    this.on = true;
    addEventListener('devicemotion', (e) => {
      const r = e.rotationRate;
      if (!r || r.beta === null || r.gamma === null) return;
      this.seen = true;
      const now = performance.now(), dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60;
      this.last = now;
      const v = gyroToView(r.beta, r.gamma, screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0);
      this.yaw += v.yaw * dt; this.pitch += v.pitch * dt;
    });
  }
  /** The turn since the last call. Asks to listen the first time it is wanted (devices that need no permission). */
  take(wanted: boolean, out: { yaw: number; pitch: number }): void {
    if (wanted && !this.on && !this.denied) this.listen();
    out.yaw = wanted ? this.yaw : 0; out.pitch = wanted ? this.pitch : 0;
    this.yaw = this.pitch = 0;
  }
}
