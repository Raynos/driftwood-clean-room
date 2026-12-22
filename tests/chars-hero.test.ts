// The V3 hero's moves (lane hero): the clips he needs are there, his strides do not skate, the attack clips keep the
// combat lane's phases, and the animator never tears a limb between two frames. Runs on the shipped clips GLB, no scene.
import { beforeAll, describe, expect, it } from 'vitest';
import { clipBank, Pose, sample, type ClipBank } from '../src/render/chars/clips';
import { Animator, type AnimIn } from '../src/render/chars/animator';
import type { MoveAnim } from '../src/render/models/humanoid';
import type { SwimMotion } from '../src/game/swim';

const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string): Uint8Array };
let bank: ClipBank;
beforeAll(() => { const b = readFileSync('public/chars/hero.clips.glb'); bank = clipBank(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); });

/** where a bone is, in the body's space */
function at(p: Pose, name: string): [number, number, number] {
  const chain: number[] = []; for (let i = bank.index[name]; i >= 0; i = bank.bones[i].parent) chain.unshift(i);
  let x = 0, y = 0, z = 0, q = [0, 0, 0, 1];
  for (const i of chain) {
    const t = i === 0 ? [p.p[0], p.p[1], p.p[2]] : bank.bones[i].pos.toArray(), [a, b, c, w] = q;
    const tx = 2 * (b * t[2] - c * t[1]), ty = 2 * (c * t[0] - a * t[2]), tz = 2 * (a * t[1] - b * t[0]);
    x += t[0] + w * tx + b * tz - c * ty; y += t[1] + w * ty + c * tx - a * tz; z += t[2] + w * tz + a * ty - b * tx;
    const [e, f, g, h] = [p.q[i * 4], p.q[i * 4 + 1], p.q[i * 4 + 2], p.q[i * 4 + 3]];
    q = [w * e + a * h + b * g - c * f, w * f - a * g + b * h + c * e, w * g + a * f - b * e + c * h, w * h - a * e - b * f - c * g];
  }
  return [x, y, z];
}
const IN: AnimIn = { move: 'idle', speed: 0, vy: 0, pitch: 0, turn: 0, yaw: 0, attack: null, atkPhase: 0, atkU: 0, atkFull: true, hold: 'driftSword' };

describe('hero V3 clips', () => {
  it('has every clip the task names', () => {
    for (const n of ['idle', 'start', 'walk', 'jog', 'run', 'sprint', 'stop', 'turn', 'jump', 'djump', 'fall', 'land', 'roll', 'climb', 'climb_out', 'sword_1', 'sword_2', 'sword_3', 'hurt_a', 'hurt_b', 'dead', 'talk',
      'dive_in', 'crawl', 'breast', 'kick', 'swim_dash', 'tread', 'hover', 'surface', 'swim_cut_1', 'swim_cut_2', 'swim_thrust']) expect(bank.clips.has(n), n).toBe(true);
  });
  it('plants its feet: under 5 cm of slide in every stride', () => {
    const p = new Pose(bank.bones.length);
    for (const n of ['walk', 'jog', 'run', 'sprint', 'wade']) {
      const c = bank.clips.get(n)!;
      for (const [s, toe] of [[c.cl, 'toeL'], [c.cr, 'toeR']] as const) {
        const N = c.frames, start = [...s].findIndex((x, i) => x === '1' && s[(i + N - 1) % N] === '0');
        let z0 = NaN, k = 0;
        while (s[(start + k) % N] === '1' && k < N) {
          sample(c, ((start + k) / N) * c.dur, p); const z = at(p, toe)[2] + c.speed * ((k / N) * c.dur);
          if (k === 1) z0 = z; if (k >= 1) expect(Math.abs(z - z0), `${n} ${toe} frame ${k}`).toBeLessThan(0.05); k++;
        }
        expect(k, `${n} ${toe} is on the ground for a while`).toBeGreaterThan(1);
      }
    }
  });
  it('marks where every attack winds up and strikes', () => {
    for (const [n, c] of bank.clips) if (/^(sword|anchor|trident|swim_cut|swim_thrust|shoot|punch)/.test(n)) { expect(c.marks, n).toBeDefined(); expect(c.marks!.wind).toBeLessThan(c.marks!.hit); expect(c.marks!.hit).toBeLessThan(c.dur); }
  });
});

describe('hero V3 animator', () => {
  it('goes through a whole day without tearing: no hand or foot jumps between two frames', () => {
    const an = new Animator(bank); let worst = 0, where = '', last: Record<string, number[]> | null = null, yaw = 0;
    const go = (move: MoveAnim, secs: number, o: Partial<AnimIn> = {}): void => {
      for (let t = 0; t < secs; t += 1 / 60) {
        const p = an.update(1 / 60, { ...IN, move, yaw, ...o }), now: Record<string, number[]> = {};
        for (const b of ['handR', 'handL', 'footL', 'footR', 'head']) {
          now[b] = at(p, b); expect(now[b].every(Number.isFinite), `${b} in ${move}`).toBe(true);
          // measured from the hips, so a dive's own drop is not a tear
          if (last) { const d = Math.hypot(now[b][0] - last[b][0], now[b][1] - last[b][1], now[b][2] - last[b][2]); if (d > worst) { worst = d; where = `${b} ${move} ${an.clip} ${t.toFixed(2)}`; } }
        }
        last = now;
      }
    };
    go('idle', 1); go('run', 1, { speed: 6.5 }); go('sprint', 1, { speed: 9.5 }); go('jump', 0.3, { speed: 9, vy: 6 }); go('doubleJump', 0.45, { speed: 9, vy: 5 }); go('fall', 0.5, { speed: 9, vy: -8 }); go('land', 0.14); go('idle', 0.8);
    go('roll', 0.42, { speed: 12 }); go('run', 0.3, { speed: 6.5 }); go('idle', 0.7); go('hurt', 0.35); go('swim', 1.2, { speed: 4 }); go('dive', 1.2, { speed: 5, pitch: -0.6 }); go('diveIdle', 0.6); go('swimIdle', 0.8); go('wade', 0.8, { speed: 2.4 }); go('dead', 1.5);
    expect(worst, where).toBeLessThan(0.62);   // a blade hand at full swing covers 0.5 m a frame; a tear is an arm's length and more
  });
  it('follows the combat clock: the strike is on show when the game says it is', () => {
    const an = new Animator(bank); an.update(1 / 60, IN);
    const z = (ph: number, u: number): number => at(an.update(1 / 60, { ...IN, attack: 'slash1', atkPhase: ph, atkU: u }), 'handR')[0];
    for (let i = 0; i < 6; i++) z(0, i / 6); const wound = z(0, 0.99); for (let i = 0; i < 6; i++) z(1, i / 6); const struck = z(1, 0.99);
    expect(wound).toBeLessThan(-0.2); expect(struck).toBeGreaterThan(0.1);   // from over his right shoulder to his left hip
  });
});

describe('hero V3 in the water', () => {
  const M: SwimMotion = { speed: 4, effort: 0.5, turnRate: 0, bank: 0, pitch: 0, stroke: 0, strokeRate: 1, under: false, skim: false, dash: -1, haul: -1, haulHeight: 0, sinceIn: 9, sinceUp: 9, sinceDive: 9, sinceOut: 9, inBy: 'wade', outBy: 'wade', current: '', carried: 0 };
  const show = (move: MoveAnim, ...ms: Partial<SwimMotion>[]): string => { const an = new Animator(bank); an.update(1 / 60, { ...IN, move, speed: 4, swim: { ...M } }); for (const m of ms) an.update(1 / 60, { ...IN, move, speed: 4, swim: { ...M, ...m } }); return an.clip; };
  it('takes each clip from the swimmer, not from a guess', () => {
    expect(show('swim', {})).toBe('crawl'); expect(show('dive', { under: true })).toBe('breast'); expect(show('dive', { under: true, effort: 0.95 })).toBe('kick');
    expect(show('dive', { under: true, dash: 0.4 })).toBe('swim_dash'); expect(show('swimIdle', { haul: 0.5 })).toBe('climb_out');
    expect(show('dive', { sinceIn: 0, inBy: 'plunge' })).toBe('dive_in'); expect(show('swim', { sinceIn: 0, inBy: 'wade' })).toBe('crawl');
  });
  it('puts the arms where the stroke is', () => {
    const an = new Animator(bank), arm = (stroke: number): [number, number, number] => { let p!: Pose; for (let i = 0; i < 30; i++) p = an.update(1 / 60, { ...IN, move: 'swim', speed: 4, swim: { ...M, stroke } }); return at(p, 'handL'); };
    const far = (a: number[], b: number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const a = arm(0.1), b = arm(0.6); expect(far(a, b)).toBeGreaterThan(0.4); expect(far(arm(0.1), a)).toBeLessThan(0.02);
  });
});

describe('hero V3 body', () => {
  const doc = (f: string): { nodes: { name: string }[]; skins: { joints: number[] }[]; accessors: { count: number }[]; meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[] } => { const b = readFileSync(f), v = new DataView(b.buffer, b.byteOffset); return JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + v.getUint32(12, true)))); };
  it('keeps to its triangles, and to the bones the clips drive', () => {
    for (const [f, most] of [['public/chars/hero.phone.glb', 12000], ['public/chars/hero.glb', 22000]] as const) {
      const d = doc(f), p = d.meshes[0].primitives[0]; expect(d.accessors[p.indices].count / 3, f).toBeLessThan(most); expect(d.meshes.length).toBe(1);
      expect(d.skins[0].joints.slice(0, bank.bones.length).map((j) => d.nodes[j].name)).toEqual(bank.bones.map((b) => b.name));
      expect(Object.keys(p.attributes)).toEqual(expect.arrayContaining(['_MARK', '_HULL']));
    }
  });
});
