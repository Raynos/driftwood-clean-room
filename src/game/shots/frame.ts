// Fits a shot to the screen. A shot says what must be in frame and where the lens stands round it; the lens
// backs off until all of it fits, on a wide screen and on a phone held upright, clear of the subtitles.
import { Vector3 } from 'three';

export interface Pose { pos: Vector3; look: Vector3; fov: number }
export interface Subject { at: Vector3; r: number }
/** the part of the screen a subject may stand in (-1 to 1): the subtitles have the bottom, the bars the edges */
export const SAFE = {
  wide: { x: 0.86, lo: -0.52, hi: 0.86 },
  tall: { x: 0.88, lo: -0.4, hi: 0.8 },
} as const;
export const isTall = (aspect: number): boolean => aspect < 1;
const RAD = Math.PI / 180, UP = new Vector3(0, 1, 0);

/** The lens's own axes. */
export function axes(pos: Vector3, look: Vector3): { f: Vector3; r: Vector3; u: Vector3 } {
  const f = look.clone().sub(pos).normalize(), r = new Vector3().crossVectors(f, UP);
  if (r.lengthSq() < 1e-8) r.set(1, 0, 0);
  r.normalize();
  return { f, r, u: new Vector3().crossVectors(r, f) };
}
/** Where a ball stands on the screen (-1 to 1 each way), and how far ahead. */
export function onScreen(p: Pose, s: Subject, aspect: number): { left: number; right: number; low: number; high: number; ahead: number } {
  const { f, r, u } = axes(p.pos, p.look), v = s.at.clone().sub(p.pos), d = v.dot(f), t = Math.tan((p.fov * RAD) / 2) * Math.max(1e-3, d);
  return { left: (v.dot(r) - s.r) / t / aspect, right: (v.dot(r) + s.r) / t / aspect, low: (v.dot(u) - s.r) / t, high: (v.dot(u) + s.r) / t, ahead: d };
}
export function fits(p: Pose, subjects: readonly Subject[], aspect: number, slack = 0.02): boolean {
  const S = isTall(aspect) ? SAFE.tall : SAFE.wide;
  return subjects.every((s) => { const e = onScreen(p, s, aspect); return e.ahead > 0.2 && e.left >= -S.x - slack && e.right <= S.x + slack && e.low >= S.lo - slack && e.high <= S.hi + slack; });
}

/** The pose that frames `subjects` from the bearing `yaw` (the way the lens looks) and `el` over them (rad). `push`: the distance's share. */
export function frameShot(subjects: readonly Subject[], yaw: number, el: number, fov: number, aspect: number, push = 1): Pose {
  const S = isTall(aspect) ? SAFE.tall : SAFE.wide, c = new Vector3(), lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const s of subjects) { lo.min(s.at); hi.max(s.at); }
  c.addVectors(lo, hi).multiplyScalar(0.5);
  const back = new Vector3(-Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el));
  const tv = Math.tan((fov * RAD) / 2), mid = (S.lo + S.hi) / 2;
  const pose: Pose = { pos: new Vector3(), look: new Vector3(), fov };
  let d = 0.6;
  for (let n = 0; n < 90; n++) {
    pose.pos.copy(c).addScaledVector(back, d);
    // aim beside the middle, so it sits in the middle of the free part of the screen
    const { u } = axes(pose.pos, c);
    pose.look.copy(c).addScaledVector(u, -mid * tv * d);
    if (fits(pose, subjects, aspect, 0)) break;
    d *= 1.06;
  }
  if (push !== 1) {
    d = Math.max(0.6, d * push);
    pose.pos.copy(c).addScaledVector(back, d);
    const { u } = axes(pose.pos, c);
    pose.look.copy(c).addScaledVector(u, -mid * tv * d);
  }
  return pose;
}

/** Between two poses, turned about what they look at nearby, so a blend swings and does not swerve. */
export function between(a: Pose, b: Pose, k: number, out: Pose): Pose {
  const near = (p: Pose, v: Vector3) => { v.copy(p.look).sub(p.pos); return v.setLength(Math.min(Math.max(v.length(), 1), 8)).add(p.pos); };
  const la = near(a, new Vector3()), lb = near(b, new Vector3());
  out.pos.lerpVectors(a.pos, b.pos, k); out.look.lerpVectors(la, lb, k); out.fov = a.fov + (b.fov - a.fov) * k;
  return out;
}
