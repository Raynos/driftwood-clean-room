// The V3 folk (lane hero): each one's files hold what the driver needs, their feet do not skate, and a change of clip
// never tears a limb. Runs on the shipped files, no scene.
import { describe, expect, it, vi } from 'vitest';
import { clipBank, type ClipBank } from '../src/render/chars/clips';
import { FolkAnim, seatBehind } from '../src/render/chars/folk';
import { FOLK, folkDue, wantFolk } from '../src/render/chars/load';

const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string): Uint8Array };
const buf = (f: string): ArrayBuffer => { const b = readFileSync('public/chars/' + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const bankOf = (who: string): ClipBank => clipBank(buf(who + '.clips.glb'));
/** the JSON half of a GLB */
const head = (f: string): { accessors: { count: number }[]; extras: { face: { eye: number[]; fit: number[] }; far: number }; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; nodes: { name: string }[] } => { const b = buf(f); return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, new DataView(b).getUint32(12, true)))); };

/** who never sits down: Lumen has a staff to keep upright and a robe to the floor */
const STANDS = new Set(['lumen']);

describe.each([...FOLK])('%s', (who) => {
  it('has the clips everybody has, and they loop or end as they should', () => {
    const b = bankOf(who);
    for (const n of ['idle', 'talk', 'walk', ...(STANDS.has(who) ? [] : ['sit'])]) expect(b.clips.get(n)?.loop, n).toBe(true);
    expect(b.clips.get('idle_look')?.loop).toBe(false); if (!STANDS.has(who)) expect(b.clips.get('sit')!.seat).toBeGreaterThan(0.2); expect(b.clips.get('walk')!.speed).toBeGreaterThan(0.5);
  });
  it('is within the budget near and far, in both sizes', () => {
    for (const [f, near, far] of [['.phone', 12000, 2600], ['', 24000, 4200]] as const) {
      const j = head(who + f + '.glb'), p = j.meshes[0].primitives[0];
      expect(j.accessors[p.indices].count / 3).toBeLessThan(near); expect(j.accessors[j.extras.far].count / 3).toBeLessThan(far); expect(j.extras.face.fit.length).toBe(3);
    }
  });
  it('goes from clip to clip without a jump', () => {
    const an = new FolkAnim(bankOf(who)), n = an.out.n, last = new Float32Array(n * 4); let worst = 0, where = '', blow = 0, first = true;
    const go = (want: string, secs: number, speed = 0): void => { for (let t = 0; t < secs; t += 1 / 60) {
      const q = an.update(1 / 60, want, speed).q;
      if (!first) for (let b = 0; b < n; b++) { const i = b * 4, d = Math.abs(q[i] * last[i] + q[i + 1] * last[i + 1] + q[i + 2] * last[i + 2] + q[i + 3] * last[i + 3]), a = 2 * Math.acos(Math.min(1, d)); if (an.bank.clips.get(an.clip)?.marks?.hit) blow = Math.max(blow, a); else if (a > worst) { worst = a; where = `${an.clip} ${an.bank.bones[b].name}`; } }
      last.set(q); first = false;
    } };
    go('idle', 16); go('talk', 3); go('walk', 2.2, 1.1); go('idle', 1); go('sit', 2); go('idle', 1); for (const c of an.bank.clips.keys()) go(c, 0.9); go('idle', 1);
    expect(worst, where).toBeLessThan(0.42);
    expect(blow, 'a sword cut, held to the fighters\' own limit (chars-foe.test.ts)').toBeLessThan(1.45);
  });
});

it('a seat is found behind somebody, and only there', () => {
  // a log 0.5 high lying along x, its near face at z = 0.4
  const log = (_x: number, z: number): number => (z > 0.4 && z < 0.9 ? 2.9 : 2.4);
  expect(seatBehind(log, 0, 2.4, 0, Math.PI)).toBeCloseTo(0.57, 1); // their back to it
  expect(seatBehind(log, 0, 2.4, 0, 0)).toBe(0); // facing it
  expect(seatBehind(log, 0, 2.4, 0.6, Math.PI)).toBe(0); // a scene has put them on it
  expect(seatBehind(() => 2.4, 0, 2.4, 0, 0)).toBe(0); // open sand
});

it('Marin has her own scenes: the Throne, the fall, the rise, the crown held up, the hug, the log', () => {
  const b = bankOf('marin'); for (const n of ['throne', 'slump', 'bowed', 'rise', 'hold', 'hug_in', 'hug', 'sit']) expect(b.clips.has(n), n).toBe(true);
});

it('nobody is drawn in the old body while their files are on the way, and somebody is if they never come', () => {
  expect(folkDue('juno')).toBe(true); expect(folkDue('villager_b')).toBe(true); // (the same person, by look)
  expect(folkDue('nobody in particular')).toBe(false);
  const real = performance.now.bind(performance); let on = 0; const clock = vi.spyOn(performance, 'now').mockImplementation(() => real() + on);
  wantFolk('juno'); expect(folkDue('juno')).toBe(true); on = 9000; expect(folkDue('juno')).toBe(false); clock.mockRestore();
});
