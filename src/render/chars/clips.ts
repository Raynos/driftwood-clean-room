// Hand-keyed clips (V3, lane hero): tools/blender/chars bakes them to one GLB (skeleton and packed keys);
// here they become flat arrays at 30 frames a second, sampled into poses by animator.ts. No AnimationMixer:
// a pose is a Float32Array of bone quaternions and the hips' place, so layers, masks and tests stay plain.

import * as THREE from 'three';

export const CLIP_FPS = 30;

/** What a clip says about itself (pose.py Clip.meta). */
export interface ClipFacts {
  dur: number; loop: boolean; frames: number;
  /** metres a second its planted feet cover */
  speed: number;
  /** a stride: it is played by ground covered, in step with the other gaits */
  gait?: boolean;
  /** seated: how high (m) the underside of the thighs is over the feet's own floor */
  seat?: number;
  water?: boolean; climb?: boolean; corkscrew?: boolean;
  /** attack marks, seconds: end of the wind-up, end of the strike, end of the held follow-through */
  marks?: { wind: number; hit: number; hold?: number };
  /** a character a frame, '1' while that foot is on the ground */
  cl: string; cr: string;
}
export interface Clip extends ClipFacts { name: string; q: Float32Array; p: Float32Array }

export interface BoneRest { name: string; parent: number; pos: THREE.Vector3 }
export interface ClipBank {
  /** the bones the clips drive, parents first */
  bones: BoneRest[];
  index: Record<string, number>;
  clips: Map<string, Clip>;
}

/** Decode a clips GLB (tools/blender/chars/glbchar.py write_clips has the layout). */
export function clipBank(glb: ArrayBuffer): ClipBank {
  const dv = new DataView(glb), len = dv.getUint32(12, true), bin = 20 + len + 8;
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, len))) as {
    nodes: { name: string; children?: number[]; translation?: number[] }[]; bufferViews: { byteOffset: number; byteLength: number }[]; extras: { clips: (ClipFacts & { name: string })[] };
  };
  const bones: BoneRest[] = json.nodes.map((n) => ({ name: n.name, parent: -1, pos: new THREE.Vector3().fromArray(n.translation ?? [0, 0, 0]) }));
  json.nodes.forEach((n, i) => n.children?.forEach((c) => { bones[c].parent = i; }));
  const index: Record<string, number> = {};
  bones.forEach((b, i) => { index[b.name] = i; });
  const [v0, v1] = json.bufferViews, U = new Uint8Array(glb, bin + v0.byteOffset, v0.byteLength), S = new Int16Array(glb.slice(bin + v1.byteOffset, bin + v1.byteOffset + v1.byteLength));
  const B = bones.length, clips = new Map<string, Clip>(); let u = 0, o = 0;
  for (const f of json.extras.clips) {
    const q = new Float32Array(f.frames * B * 4), p = new Float32Array(f.frames * 3);
    /** one track: its keys, laid out frame by frame */
    const lay = (out: Float32Array, at: number, step: number, w: number, scale: number, rot: boolean): void => {
      const n = U[u++], k0 = u, s0 = o; u += n; o += n * w;
      for (let i = 0, k = 0; i < f.frames; i++) {
        if (n === 0) { out[at + i * step + 3] = 1; continue; }
        while (k < n - 1 && U[k0 + k + 1] <= i) k++;
        const j = Math.min(n - 1, k + 1), a = U[k0 + k], b = U[k0 + j], t = b > a ? (i - a) / (b - a) : 0, d = at + i * step; let l = 0;
        for (let c = 0; c < w; c++) { const x = (S[s0 + k * w + c] * (1 - t) + S[s0 + j * w + c] * t) / scale; out[d + c] = x; l += x * x; }
        if (rot) { l = 1 / Math.sqrt(l); for (let c = 0; c < w; c++) out[d + c] *= l; }
      }
    };
    for (let b = 0; b < B; b++) lay(q, b * 4, B * 4, 4, 32767, true);
    lay(p, 0, 3, 3, 8192, false);
    clips.set(f.name, { ...f, q, p });
  }
  return { bones, index, clips };
}

/** One body's pose: a quaternion a bone, and where the hips are. */
export class Pose {
  readonly q: Float32Array;
  readonly p = new Float32Array(3);
  constructor(readonly n: number) { this.q = new Float32Array(n * 4); for (let i = 0; i < n; i++) this.q[i * 4 + 3] = 1; }
  copy(o: Pose): this { this.q.set(o.q); this.p.set(o.p); return this; }
}

/** out = a turned toward b by t: normalised lerp, the short way (the keys are 33 ms apart). */
export function nlerp4(out: Float32Array, o: number, a: Float32Array, ai: number, b: Float32Array, bi: number, t: number): void {
  const d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3], s = d < 0 ? -t : t, r = 1 - t;
  const x = a[ai] * r + b[bi] * s, y = a[ai + 1] * r + b[bi + 1] * s, z = a[ai + 2] * r + b[bi + 2] * s, w = a[ai + 3] * r + b[bi + 3] * s;
  const n = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
  out[o] = x * n; out[o + 1] = y * n; out[o + 2] = z * n; out[o + 3] = w * n;
}

/** The clip at t seconds (a loop wraps, a one-shot holds its ends). */
export function sample(c: Clip, t: number, out: Pose): void {
  const N = c.frames, n = out.n;
  let x = t * CLIP_FPS;
  // (a loop's length need not be a whole number of frames: its N frames are spread over dur)
  if (c.loop) { x = (((t / c.dur) % 1) + 1) % 1 * N; } else x = Math.max(0, Math.min(N - 1, x));
  const i = Math.min(N - 1, Math.floor(x)), j = c.loop ? (i + 1) % N : Math.min(N - 1, i + 1), k = x - i, a = i * n * 4, b = j * n * 4;
  for (let o = 0; o < n * 4; o += 4) nlerp4(out.q, o, c.q, a + o, c.q, b + o, k);
  for (let o = 0; o < 3; o++) out.p[o] = c.p[i * 3 + o] + (c.p[j * 3 + o] - c.p[i * 3 + o]) * k;
}

/** dst toward src by w, bone by bone through `mask` (undefined: the whole body, the hips' place with it). */
export function blendPose(dst: Pose, src: Pose, w: number, mask?: Float32Array): void {
  if (w <= 0) return;
  for (let b = 0; b < dst.n; b++) { const k = mask ? w * mask[b] : w; if (k > 0) nlerp4(dst.q, b * 4, dst.q, b * 4, src.q, b * 4, k); }
  const k = mask ? w * mask[0] : w;
  for (let o = 0; o < 3; o++) dst.p[o] += (src.p[o] - dst.p[o]) * k;
}

/** Is that foot down at t? */
export function footDown(c: Clip, t: number, left: boolean): boolean {
  const s = left ? c.cl : c.cr, u = c.loop ? (((t / c.dur) % 1) + 1) % 1 : Math.min(0.9999, Math.max(0, t / c.dur));
  return s.charCodeAt(Math.min(s.length - 1, Math.floor(u * s.length))) === 49;
}
