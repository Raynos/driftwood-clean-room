// Hair, scarf, rope and pack: bones past the clips' own hang on damped springs. Each swings about its rest direction
// under the body's motion and gravity (a tail's tip lags where the root has been), stepped at 1/60 s or finer, so a
// slow frame gives the same swing. Rest shapes come from the mesh; stiff things (hair) spring back, soft ones (the
// scarf) stream: past walking pace the wind of the run lifts them.

import * as THREE from 'three';
import type { CharBody } from './body';

export interface SpringCfg {
  /** pull back to rest, damping (per s), gravity (m/s2), how much the air of the run lifts it, the most it may turn (rad) */
  k: number; c: number; g: number; wind: number; max: number;
  /** a tail that lies on the body: kept this far (m) outside the chest and his left shoulder */
  off?: number;
  /** 0..1 how much of his own travel it shares: what is left is what a sudden stop can throw */
  carry?: number;
  /** it is hung by its top: rest is straight down, whichever way the thing it hangs from is turned */
  hang?: boolean;
  /** a bone with nothing after it that hangs down as drawn (else it points away from its parent) */
  down?: boolean;
}
/** by bone-name prefix, first match */
const CFG: [string, SpringCfg][] = [
  ['scarf', { k: 95, c: 9, g: 2.4, wind: 0.8, max: 0.62, off: 0.026, carry: 0.85 }],
  ['hairF', { k: 260, c: 17, g: 0, wind: 0.10, max: 0.35 }],
  ['hair', { k: 210, c: 14, g: 0, wind: 0.14, max: 0.45 }],
  ['pony', { k: 120, c: 11, g: 3, wind: 0.25, max: 0.45, off: 0.02, carry: 0.85 }],
  ['mane', { k: 130, c: 12, g: 2, wind: 0.25, max: 0.40, off: 0.03, carry: 0.85 }],
  ['rope', { k: 60, c: 6, g: 8, wind: 0.2, max: 0.9 }],
  ['toy', { k: 170, c: 13, g: 0, wind: 0, max: 0.22, down: true }],
  ['swing', { k: 46, c: 3.6, g: 0, wind: 0.05, max: 1.2, hang: true }],
  ['ribbon', { k: 85, c: 8, g: 3, wind: 0.6, max: 0.8, carry: 0.7 }],
  ['plume', { k: 150, c: 9, g: 0, wind: 0.3, max: 0.4 }],
  ['lamp', { k: 60, c: 4.5, g: 0, wind: 0.03, max: 0.9, hang: true, down: true }],
  ['keys', { k: 80, c: 4.5, g: 0, wind: 0.03, max: 0.9, hang: true, down: true }],
  ['beard', { k: 240, c: 16, g: 0, wind: 0.12, max: 0.22 }],
  ['pouch', { k: 220, c: 15, g: 0, wind: 0, max: 0.3 }],
  ['pack', { k: 300, c: 20, g: 0, wind: 0, max: 0.10 }],
];

interface S { b: THREE.Bone; parent: THREE.Object3D; axis: THREE.Vector3; len: number; tip: THREE.Vector3; vel: THREE.Vector3; cfg: SpringCfg; phase: number }
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _a = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3(), _r = new THREE.Vector3(), _w = new THREE.Vector3(), _v = new THREE.Vector3();
const _ci = new THREE.Matrix4(), _sh = new THREE.Vector3(), _ar = new THREE.Vector3(), _p = new THREE.Vector3(), _z = new THREE.Vector3();

export class Springs {
  readonly list: S[] = [];
  /** wind over the body, world space, m/s (the run's own is added by the caller) */
  readonly wind = new THREE.Vector3();
  /** under water: slow and floating */
  water = 0;
  /** 0..1 his left arm is over his shoulder: the shirt swells out under it */
  private armUp = 0;
  private t = 0; private fresh = true; private acc = 0;
  private last = new THREE.Vector3();
  private readonly gone = new THREE.Vector3();

  constructor(private body: CharBody) {
    for (let i = body.animN; i < body.bones.length; i++) {
      const b = body.bones[i], hit = CFG.find(([p]) => b.name.startsWith(p));
      if (!hit) continue;
      // a bone points at its child, or away from its parent at the end of a chain
      const kid = b.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined;
      const ud = body.rest[b.name], axis = hit[1].down ? new THREE.Vector3(0, -0.1, 0) : kid ? body.rest[kid.name].clone().sub(ud) : ud.clone().sub(body.rest[(b.parent as THREE.Bone).name]);
      const len = Math.max(0.04, Math.min(0.16, axis.length()));
      this.list.push({ b, parent: b.parent!, axis: axis.normalize(), len, tip: new THREE.Vector3(), vel: new THREE.Vector3(), cfg: hit[1], phase: i * 1.7 });
    }
  }

  /** push a tail's tip out of the trunk (an upright oval about the chest bone) and off the shoulder */
  private outside(p: THREE.Vector3, off: number, root: THREE.Vector3): void {
    const chest = this.body.bone.chest.matrixWorld; _p.copy(p).applyMatrix4(_ci);
    // it was tied to fly behind him: thrown ahead of its own root by a hard stop it would catch on the shoulder and stay there
    const z = _z.copy(root).applyMatrix4(_ci).z - 0.012; if (_p.z > z) { _p.z = z; p.copy(_p).applyMatrix4(chest); }
    if (_p.y > -0.26 && _p.y < 0.19) {
      const a = 0.140 + off + 0.075 * this.armUp, b = (_p.z > 0 ? 0.132 : 0.108) + off + 0.075 * this.armUp, k = Math.hypot(_p.x / a, _p.z / b);
      if (k < 1) { const f = 1 / Math.max(k, 0.2); _p.x *= f; _p.z *= f; p.copy(_p).applyMatrix4(chest); }
    }
    // the shoulder, and the sleeve when that arm is up
    for (const [c, R] of [[_sh, 0.070], [_ar, 0.060]] as const) { const d = p.distanceTo(c), r = R + off + 0.045 * this.armUp; if (d < r && d > 1e-4) p.sub(c).multiplyScalar(r / d).add(c); }
  }

  settle(): void { this.fresh = true; for (let i = 0; i < 50; i++) this.update(1 / 60); }

  update(dt: number): void {
    if (!this.list.length || dt <= 0) return;
    this.body.root.updateMatrixWorld(true);
    // a teleport is not a gust
    _o.setFromMatrixPosition(this.body.root.matrixWorld); this.gone.copy(_o).sub(this.last); if (this.gone.lengthSq() > 9) this.fresh = true; this.last.copy(_o);
    if (this.fresh) for (const s of this.list) { _pq.setFromRotationMatrix(s.parent.matrixWorld); s.b.quaternion.identity(); s.tip.setFromMatrixPosition(s.b.matrixWorld).addScaledVector(_a.copy(s.axis).applyQuaternion(_pq), s.len); s.vel.set(0, 0, 0); }
    this.fresh = false;
    for (const s of this.list) if (s.cfg.carry) s.tip.addScaledVector(this.gone, s.cfg.carry);
    _ci.copy(this.body.bone.chest.matrixWorld).invert(); _sh.setFromMatrixPosition(this.body.bone.armL.matrixWorld); _ar.setFromMatrixPosition(this.body.bone.foreL.matrixWorld).lerp(_sh, 0.5);
    _p.copy(_ar).applyMatrix4(_ci).sub(_v.copy(_sh).applyMatrix4(_ci)); this.armUp = Math.max(0, Math.min(1, _p.y / 0.10 + 0.6));
    this.acc = Math.min(this.acc + dt, 0.1);
    const n = Math.max(1, Math.ceil(this.acc * 60)), h = this.acc / n; this.acc = 0; this.t += dt;
    const gust = 0.75 + 0.25 * Math.sin(this.t * 2.1) + 0.18 * Math.sin(this.t * 5.3), wet = this.water, sp = this.wind.length();
    for (const s of this.list) {
      const { cfg } = s;
      s.parent.matrixWorld.decompose(_v, _pq, _r);
      _o.copy(s.b.position).applyMatrix4(s.parent.matrixWorld);
      if (cfg.hang) _d.set(0, -1, 0); else _d.copy(s.axis).applyQuaternion(_pq);
      const k = cfg.k * (1 - 0.45 * wet), c = cfg.c * (1 + 0.8 * wet), g = cfg.g * (1 - wet);
      _w.copy(this.wind).multiplyScalar(cfg.wind * gust);
      // a streaming tail ripples: the wave runs down the chain
      if (cfg.wind >= 0.5) _w.addScaledVector(_a.set(this.wind.z, 0, -this.wind.x), 0.10 * Math.sin(this.t * (6 + sp) - s.phase)).addScaledVector(_a.set(0, 1, 0), (0.10 + 0.09 * sp) * Math.sin(this.t * (5 + sp * 0.9) - s.phase * 1.3) + 0.12 * sp);
      for (let i = 0; i < n; i++) {
        _r.copy(_o).addScaledVector(_d, s.len);               // where rest would have the tip
        _a.copy(_r).sub(s.tip).multiplyScalar(k).addScaledVector(s.vel, -c).addScaledVector(_w, 2.2); _a.y -= g;
        s.vel.addScaledVector(_a, h); s.tip.addScaledVector(s.vel, h);
        // the bone does not stretch, nor turn past its limit
        _v.copy(s.tip).sub(_o).normalize();
        const ang = Math.acos(Math.max(-1, Math.min(1, _v.dot(_d))));
        if (ang > cfg.max) { _r.copy(_v).cross(_d); if (_r.lengthSq() > 1e-8) { _r.normalize(); _v.applyAxisAngle(_r, ang - cfg.max); s.vel.multiplyScalar(0.6); } }
        s.tip.copy(_o).addScaledVector(_v, s.len);
        if (cfg.off) { this.outside(s.tip, cfg.off, _o); _v.copy(s.tip).sub(_o).normalize(); s.tip.copy(_o).addScaledVector(_v, s.len); }
      }
      _v.applyQuaternion(_q.copy(_pq).invert());
      s.b.quaternion.setFromUnitVectors(s.axis, _v);
      s.b.updateMatrixWorld(true);
    }
  }
}
