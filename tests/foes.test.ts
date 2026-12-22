// The V3 creatures (lane foes): every attack the sim can give one has a clip with its wind-up and its blow marked, the
// clip follows the sim's clock, a blow bends it the way it was struck, and its files stay inside the budget.
import { describe, expect, it } from 'vitest';
import { clipBank, Pose, sample, type ClipBank } from '../src/render/chars/clips';
import { FOE_LOOKS } from '../src/render/foes';
import { pick, strikeAt } from '../src/render/foes/pick';
import { ClipPlayer } from '../src/render/foes/player';
import { DEFS } from '../src/sim/combat/defs';
import { bossById, type EnemyId } from '../src/data/roster';
import { WARDEN_BROW } from '../src/sim/combat/bosses';
import type { EnemyState } from '../src/sim/api';

const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string): Uint8Array };
const buf = (p: string): ArrayBuffer => { const b = readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const json = (b: ArrayBuffer): { accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[] } => JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, new DataView(b).getUint32(12, true))));
const banks = new Map<string, ClipBank>(), bankOf = (f: string): ClipBank => { if (!banks.has(f)) banks.set(f, clipBank(buf(`public/foes/${f}.clips.glb`))); return banks.get(f)!; };

/** where a bone is, in the body's space */
function at(bank: ClipBank, p: Pose, name: string): [number, number, number] {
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
const foe = (id: EnemyId, over: Partial<EnemyState> = {}): EnemyState => ({ defId: id, boss: bossById(id)?.kind === 'boss', elite: bossById(id)?.kind === 'elite', hp: 100, maxHp: 100, alive: true, deadT: 0, ai: 'idle', atk: null, atkT: 0, aggro: true, hitT: 1e6, sp: '', vars: {}, ...over }) as unknown as EnemyState;

describe.each(Object.entries(FOE_LOOKS) as [EnemyId, NonNullable<(typeof FOE_LOOKS)[EnemyId]>][])('%s', (id, L) => {
  const bank = bankOf(L.file), has = (n: string): boolean => bank.clips.has(n), get = (n: string): ReturnType<typeof bank.clips.get> => bank.clips.get(n);
  it('has a clip for each thing it does', () => {
    for (const n of ['idle', 'guard', 'move', 'stagger', 'death', 'flinchF', 'flinchB', 'flinchL', 'flinchR']) expect(has(n), n).toBe(true);
    if (bossById(id)?.kind === 'boss') expect(has('enter'), 'enter').toBe(true);
    for (const a of DEFS[id].attacks) {
      const n = has('atk_' + a.id) ? 'atk_' + a.id : 'atk_' + a.anim, c = get(n);
      expect(c, `${a.id} has a clip`).toBeDefined(); expect(c!.marks, n).toBeDefined(); expect(c!.marks!.wind).toBeLessThan(c!.marks!.hit + 1e-6); expect(c!.marks!.hit).toBeLessThan(c!.dur);
    }
  });
  it("keeps the sim's clock: the blow starts when the sim's does", () => {
    for (const a of DEFS[id].attacks) {
      const e = foe(id, { ai: 'attack', atk: a, atkT: a.windup } as Partial<EnemyState>), s = pick(e, 0, has, get, L);
      if (!s.clip.startsWith('atk_')) continue;
      expect(s.t).toBeCloseTo(get(s.clip)!.marks!.wind, 3);
      expect(strikeAt(get(s.clip)!, a.windup + a.active + a.recover, a.windup, a.active, a.recover)).toBeCloseTo(get(s.clip)!.dur, 3);
    }
  });
  it('no two wind-ups look alike', () => {
    const ends = DEFS[id].attacks.map((a) => (has('atk_' + a.id) ? 'atk_' + a.id : 'atk_' + a.anim)).filter((n, i, all) => all.indexOf(n) === i);
    const poses = ends.map((n) => { const p = new Pose(bank.bones.length); sample(get(n)!, get(n)!.marks!.wind * 0.8, p); return p; });
    for (let i = 0; i < poses.length; i++) for (let j = 0; j < i; j++) {
      let most = 0; for (let b = 0; b < bank.bones.length; b++) { const A = at(bank, poses[i], bank.bones[b].name), B = at(bank, poses[j], bank.bones[b].name); most = Math.max(most, Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2])); }
      expect(most / L.height, `${ends[i]} and ${ends[j]}`).toBeGreaterThan(0.2);
    }
  });
  it('a blow bends it, and it comes back', () => {
    const P = new ClipPlayer(bank).init(), Q = new ClipPlayer(bank).init();
    P.show('guard', 0, 0, 0); Q.show('guard', 0, 0, 0); P.flinch(0, 1, 1);
    const off = (): number => { let d = 0; for (let i = 0; i < P.out.q.length; i++) d += Math.abs(P.out.q[i] - Q.out.q[i]); return d; };
    let peak = 0; for (let t = 0; t < 0.3; t += 1 / 30) { P.show('guard', t, 0, 1 / 30); Q.show('guard', t, 0, 1 / 30); peak = Math.max(peak, off()); }
    expect(peak).toBeGreaterThan(0.2);
    for (let t = 0.3; t < 1.5; t += 1 / 30) { P.show('guard', t, 0, 1 / 30); Q.show('guard', t, 0, 1 / 30); }
    expect(off()).toBeLessThan(0.01);
  });
  it('is inside the budget', () => {
    // (a named elite stands alone in its fight: Cindermaw, the Mother, Greatmaw, the Rider, Old Pincer)
    const kind = bossById(id)?.kind, most = (boss: number, elite: number, common: number): number => (kind === 'boss' ? boss : kind === 'elite' ? elite : common), tris = (f: string): number => { const j = json(buf(f)); return j.meshes.reduce((n, m) => n + m.primitives.reduce((k, p) => k + j.accessors[p.indices].count / 3, 0), 0); };
    const f = `public/foes/${L.file}`, kb = (x: string): number => readFileSync(x).length / 1024;
    expect(tris(`${f}.glb`)).toBeLessThan(most(25000, 7000, 3200)); expect(tris(`${f}.phone.glb`)).toBeLessThan(most(9000, 4000, 2500));
    expect(kb(`${f}.phone.glb`) + kb(`${f}.phone.webp`) + kb(`${f}.clips.glb`)).toBeLessThan(most(900, 400, 260));
  });
});

it("the Warden's pearl stays where the sim aims at it", () => {
  const b = bankOf('warden'), p = new Pose(b.bones.length), rest = new Pose(b.bones.length); rest.p.set(b.bones[0].pos.toArray());
  const r = at(b, rest, 'head');
  for (const n of ['idle', 'guard', 'move', 'idleH', 'moveH']) for (let u = 0; u < 1; u += 0.1) { const c = b.clips.get(n)!; sample(c, u * c.dur, p); const h = at(b, p, 'head'); expect(Math.hypot(h[0] - r[0], h[1] - r[1], h[2] - r[2]), `${n} at ${u.toFixed(1)}`).toBeLessThan(0.75); }
  expect(WARDEN_BROW.up).toBeCloseTo(0.7, 5); expect(WARDEN_BROW.fwd).toBeCloseTo(0.94, 5);
});
