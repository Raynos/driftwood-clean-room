// Aim help for a thumb or a stick (after Showcase Zone's src/systems/aimassist.ts). Two gentle parts, and
// neither ever snaps:
//   slow   the look slows while the crosshair is on or close to a foe
//   pull   the crosshair drifts toward the nearest foe in a few degrees, at a capped rate, only while the
//          player moves the view or the feet, only at a foe in plain sight, and not at all for a moment
//          after the thumb pulls away from it
// Pure of the page: aim.ts hands it the foes, the sight check and the look.

import type { EnemyState } from '../sim/api';
import type { Feel } from './aimFeel';

interface P3 { x: number; y: number; z: number }
export interface AssistIn {
  dt: number; eye: P3; yaw: number; pitch: number;
  foes: readonly EnemyState[];
  /** nothing solid between the eye and this point */
  sees(x: number, y: number, z: number): boolean;
  /** the view's turn this frame (rad: + left, + up), before any help */
  lookYaw: number; lookPitch: number;
  /** the feet are being moved, or the trigger is held */
  busy: boolean;
  /** 0 none .. 1 all */
  strength: number;
}

const RAD = Math.PI / 180;
/** seconds the pull stays off once the thumb has pulled away, and the turn away from the foe that counts (rad) */
export const LET_GO = { secs: 0.45, turn: 0.35 * RAD } as const;

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** where on a foe help and a bent shot aim: a little over its middle */
export function foeAim(e: EnemyState, out: P3): P3 { out.x = e.pos.x; out.y = e.pos.y + e.height * 0.55 * e.scale; out.z = e.pos.z; return out; }

export class AimAssist {
  /** the look's speed this frame, and the turn to add to the view (rad) */
  slow = 1; yaw = 0; pitch = 0;
  /** the foe helped toward */
  foe: EnemyState | null = null;
  private offT = 0; private away = 0;
  private seeT = 0; private seeId = -1; private seeOk = false;
  private readonly pt: P3 = { x: 0, y: 0, z: 0 };

  update(i: AssistIn, feel: Feel): void {
    this.slow = 1; this.yaw = this.pitch = 0;
    const was = this.foe; this.foe = null;
    this.offT -= i.dt; this.seeT -= i.dt;
    if (i.strength <= 0) return;
    let best: EnemyState | null = null, bd = Infinity, by = 0, bp = 0, body = 0;
    for (const e of i.foes) {
      if (!e.alive || (e as { hittable?: boolean }).hittable === false) continue;
      foeAim(e, this.pt);
      const dx = this.pt.x - i.eye.x, dy = this.pt.y - i.eye.y, dz = this.pt.z - i.eye.z, h = Math.hypot(dx, dz), d = Math.hypot(h, dy);
      if (d < 0.8 || d > 60) continue;
      const ey = angle(Math.atan2(dx, dz) - i.yaw), ep = Math.atan2(dy, h) - i.pitch, off = Math.hypot(ey * Math.cos(i.pitch), ep);
      const size = Math.atan2(Math.max(e.radius, e.height * e.scale * 0.4), d), edge = Math.max(0, off - size);
      if (edge < feel.cone * RAD && edge * 100 + d * 0.01 < bd) { bd = edge * 100 + d * 0.01; best = e; by = ey; bp = ep; body = size; }
    }
    if (!best) { this.away = 0; return; }
    if (best.id !== this.seeId || this.seeT <= 0) { this.seeId = best.id; this.seeT = 0.12; foeAim(best, this.pt); this.seeOk = i.sees(this.pt.x, this.pt.y, this.pt.z); }
    if (!this.seeOk) { this.away = 0; return; }
    this.foe = best;
    if (was !== best) this.away = 0;
    const off = Math.hypot(by, bp), cone = feel.cone * RAD;
    // the turn away from the foe, added up: past LET_GO.turn the help lets go
    const toward = off > 1e-4 ? (i.lookYaw * by + i.lookPitch * bp) / off : 0;
    // (net: a thumb that only trembles in place is not leaving)
    if (off > body * 0.5 || toward > 0) this.away = Math.max(0, this.away - toward - i.dt * 0.02);
    if (this.away > LET_GO.turn) { this.offT = LET_GO.secs; this.away = 0; }
    if (this.offT > 0) return;
    const near = 1 - Math.max(0, Math.min(1, (off - body * 0.6) / (body * 0.4 + cone * 0.6)));
    // (never slow a thumb that is on its way out)
    this.slow = toward < 0 ? 1 - feel.slow * i.strength * near * 0.5 : 1 - feel.slow * i.strength * near;
    const moving = Math.abs(i.lookYaw) + Math.abs(i.lookPitch) > 1e-5 || i.busy;
    if (!moving || toward < -1e-5 || off < body * 0.35) return;
    const rate = feel.pull * RAD * i.strength * Math.max(0, 1 - Math.max(0, off - body) / cone) * i.dt, step = Math.min(rate, off * 0.3);
    this.yaw = (by / off) * step; this.pitch = (bp / off) * step;
  }

  /** A shot's direction bent to a foe in plain sight within the feel's few degrees; false leaves it straight. */
  bend(i: Pick<AssistIn, 'eye' | 'foes' | 'sees' | 'strength'>, dir: P3, range: number, deg: number): EnemyState | null {
    if (i.strength <= 0) return null;
    let best: EnemyState | null = null, bo = deg * RAD * i.strength;
    for (const e of i.foes) {
      if (!e.alive || (e as { hittable?: boolean }).hittable === false) continue;
      foeAim(e, this.pt);
      const dx = this.pt.x - i.eye.x, dy = this.pt.y - i.eye.y, dz = this.pt.z - i.eye.z, d = Math.hypot(dx, dy, dz);
      if (d < 0.5 || d > range + e.radius) continue;
      const off = Math.acos(Math.max(-1, Math.min(1, (dx * dir.x + dy * dir.y + dz * dir.z) / d)));
      if (off < bo && i.sees(this.pt.x, this.pt.y, this.pt.z)) { bo = off; best = e; }
    }
    if (!best) return null;
    foeAim(best, this.pt);
    const dx = this.pt.x - i.eye.x, dy = this.pt.y - i.eye.y, dz = this.pt.z - i.eye.z, d = Math.hypot(dx, dy, dz);
    dir.x = dx / d; dir.y = dy / d; dir.z = dz / d;
    return best;
  }
}
