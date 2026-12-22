// A scene at any moment: a plain function of its time. Nothing is kept between two calls, so a scene can be
// stepped, jumped about in, skipped or filmed and always looks the same.
import { Vector3 } from 'three';
import type { Origin, Points, SceneDef, ShotDef, Spot, SubDef } from './data';
import { between, frameShot, isTall, type Pose, type Subject } from './frame';

const RAD = Math.PI / 180;
export const ease = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** a lens may be swung round by this much (degrees) to see past what stands in its way, nearest first */
export const SWINGS = [0, 18, -18, 36, -36, 60, -60, 90, -90, 130, -130, 180] as const;

export class Score {
  constructor(readonly def: SceneDef, private readonly origin: Origin, private readonly points: Points) {
    const bad = (w: string): never => { throw new Error(`scene ${def.id}: ${w}`); };
    if (!def.shots.length || def.shots[0].t !== 0) bad('needs a shot from its first moment');
    def.shots.forEach((s, i) => {
      if (i && s.t <= def.shots[i - 1].t) bad(`shot ${s.name} is out of order`);
      if (s.t >= def.length) bad(`shot ${s.name} begins after the end`);
      if (!s.frame.length) bad(`shot ${s.name} frames nothing`);
      for (const p of [...s.frame, s.from, s.to, ...(s.tall?.frame ?? []), s.tall?.from, s.tall?.to]) if (typeof p === 'string' && !this.known(p)) bad(`nobody is called ${p}`);
    });
    for (const s of def.subs ?? []) if (s.end > def.length + 1e-6 || s.end <= s.t) bad(`the line "${s.text}" does not fit`);
    for (const e of def.events ?? []) if (e.t > def.length) bad(`${e.do} comes after the end`);
  }
  private known(s: string): boolean { return s.split('+')[0] in this.points; }

  spot(s: Spot, t: number, out = new Vector3()): Vector3 {
    if (typeof s === 'string') { const [name, up] = s.split('+'); this.points[name](t, out); out.y += up ? Number(up) : 0; return out; }
    const { x, y, z, yaw } = this.origin, sy = Math.sin(yaw), cy = Math.cos(yaw);
    return out.set(x - cy * s[0] + sy * s[2], y + s[1], z + sy * s[0] + cy * s[2]);
  }
  /** the shot on at `t`, its number, and how far through it is (0..1) */
  at(t: number): { shot: ShotDef; i: number; u: number } {
    const L = this.def.shots;
    let i = 0;
    while (i + 1 < L.length && t >= L[i + 1].t) i++;
    const end = L[i + 1]?.t ?? this.def.length;
    return { shot: L[i], i, u: Math.min(1, Math.max(0, (t - L[i].t) / (end - L[i].t))) };
  }
  subjects(shot: ShotDef, t: number, aspect: number): Subject[] {
    const s = { ...shot, ...(isTall(aspect) ? shot.tall : null) };
    return s.frame.map((f) => ({ at: this.spot(f, t), r: s.room ?? 0.3 }));
  }
  /** one shot's own pose at `t`, `swing` degrees round from where it was written */
  shotPose(i: number, t: number, aspect: number, swing = 0): Pose {
    const d = this.def.shots[i], s = { ...d, ...(isTall(aspect) ? d.tall : null) };
    const end = this.def.shots[i + 1]?.t ?? this.def.length, u = ease((t - d.t) / (end - d.t));
    const subs = this.subjects(d, t, aspect);
    if (s.from) {
      const pos = this.spot(s.from, t), look = new Vector3();
      if (s.to) pos.lerp(this.spot(s.to, t), u);
      for (const q of subs) look.addScaledVector(q.at, 1 / subs.length);
      return { pos, look, fov: s.fov };
    }
    const yaw = this.origin.yaw + (s.az + swing + (s.orbit ?? 0) * u) * RAD;
    return frameShot(subs, yaw, s.el * RAD, s.fov, aspect, 1 + ((s.push ?? 1) - 1) * u);
  }
  /** the lens at `t`, with a shot that eases coming on from the one before. `swings`: degrees for each shot. */
  pose(t: number, aspect: number, swings: readonly number[] = []): Pose {
    const { shot, i } = this.at(t), now = this.shotPose(i, t, aspect, swings[i] ?? 0);
    const k = i && shot.ease ? ease((t - shot.t) / shot.ease) : 1;
    return k >= 1 ? now : between(this.shotPose(i - 1, Math.min(t, shot.t), aspect, swings[i - 1] ?? 0), now, k, { pos: new Vector3(), look: new Vector3(), fov: 0 });
  }
  sub(t: number): SubDef | null { return this.def.subs?.find((s) => t >= s.t && t < s.end) ?? null; }
}
