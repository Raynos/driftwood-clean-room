// The V3 people Kit fights (lane hero): their files hold what the driver needs, a blade lands on the fight's own clock,
// and no change of clip tears a limb. Runs on the shipped files, no scene.
import { describe, expect, it } from 'vitest';
import { clipBank, type ClipBank } from '../src/render/chars/clips';
import { attackAt, FoeAnim, type FoeAttack } from '../src/render/chars/foe';
import { FOES } from '../src/render/chars/load';
import { DEFS as ENEMIES } from '../src/sim/combat/defs';

const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string): Uint8Array };
const buf = (f: string): ArrayBuffer => { const b = readFileSync('public/chars/' + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const bankOf = (who: string): ClipBank => clipBank(buf(who + '.clips.glb'));
const head = (f: string): { accessors: { count: number }[]; extras: { far: number }; meshes: { primitives: { indices: number }[] }[] } => { const b = buf(f), n = new DataView(b).getUint32(12, true); return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))); };
/** who wears each look, and so whose attacks its clips must hold */
const WEARER: Record<string, string> = { deckhand: 'bilgeDeckhand', cutthroat: 'cutthroat', ghost: 'lostSailor', captain: 'captainScuttle', admiral: 'admiralMaw', gunner: 'powderMonkey', corsair: 'gullCorsair', marine: 'keepMarine', sentinel: 'drownedSentinel', golem: 'coralGolem' };

describe.each([...FOES])('%s', (who) => {
  const attacks = ENEMIES[WEARER[who] as keyof typeof ENEMIES].attacks as FoeAttack[];
  it('has every clip the fight can ask for, each attack under its own name with its marks in order', () => {
    const b = bankOf(who);
    for (const n of ['idle', 'ready', 'walk', 'stagger']) expect(b.clips.get(n)?.loop, n).toBe(true);
    for (const n of ['idle_look', 'hurt_a', 'hurt_b', 'dead']) expect(b.clips.get(n)?.loop, n).toBe(false);
    for (const a of attacks) { const c = b.clips.get(a.id); expect(c, a.id).toBeDefined(); expect(c!.marks!.wind).toBeGreaterThan(0.2); expect(c!.marks!.hit).toBeGreaterThan(c!.marks!.wind); expect(c!.dur).toBeGreaterThan(c!.marks!.hit); }
  });
  it('holds an attack to the fight: the wind-up ends on its mark, whatever the attack is timed at', () => {
    const b = bankOf(who);
    for (const a of attacks) for (const k of [1, 0.7, 1.6]) {
      const q = { windup: a.windup * k, active: a.active * k, recover: a.recover }, c = b.clips.get(a.id)!;
      expect(attackAt(c, q, 0)).toBe(0); expect(attackAt(c, q, q.windup)).toBeCloseTo(c.marks!.wind, 5); expect(attackAt(c, q, q.windup + q.active)).toBeCloseTo(c.marks!.hit, 5); expect(attackAt(c, q, q.windup + q.active + q.recover)).toBeCloseTo(c.dur, 5); expect(attackAt(c, q, 99)).toBe(c.dur);
    }
  });
  it('is within the budget near and far, in both sizes', () => {
    for (const [f, near, far] of [['.phone', 12000, 2600], ['', 24000, 4200]] as const) { const j = head(who + f + '.glb'); expect(j.accessors[j.meshes[0].primitives[0].indices].count / 3).toBeLessThan(near); expect(j.accessors[j.extras.far].count / 3).toBeLessThan(far); }
  });
  it('fights a whole fight without a limb jumping between frames', () => {
    const an = new FoeAnim(bankOf(who)), n = an.out.n, last = new Float32Array(n * 4), dt = 1 / 60; let worst = 0, where = '', first = true, hit = 1e6;
    const go = (secs: number, s: { speed?: number; aggro?: boolean; stagger?: boolean; atk?: FoeAttack; dead?: boolean }): void => { for (let t = 0; t < secs; t += dt) {
      const q = an.update(dt, { atk: s.atk ?? null, atkT: t, hitT: hit += dt, deadT: s.dead ? t : -1, stagger: !!s.stagger, aggro: !!s.aggro, speed: s.speed ?? 0 }).q;
      if (!first) for (let b = 0; b < n; b++) { const i = b * 4, d = Math.abs(q[i] * last[i] + q[i + 1] * last[i + 1] + q[i + 2] * last[i + 2] + q[i + 3] * last[i + 3]), a = 2 * Math.acos(Math.min(1, d)); if (a > worst) { worst = a; where = `${an.clip} ${an.t.toFixed(2)} ${an.bank.bones[b].name}`; } }
      last.set(q); first = false;
    } };
    go(12, {}); go(2, { speed: 1.8 }); go(1.5, { speed: 4.8, aggro: true }); go(1, { aggro: true });
    for (const a of attacks) { go(a.windup + a.active + a.recover, { atk: a, aggro: true }); go(0.4, { aggro: true }); }
    hit = 0; go(0.6, { aggro: true }); hit = 0; go(0.2, { aggro: true }); hit = 0; go(0.6, { aggro: true }); go(1.5, { stagger: true }); go(0.5, { aggro: true }); hit = 0; go(1, { dead: true });
    // a cut is quick (Kit's own runs to about 60 degrees a frame): this catches a flip, not a swing
    expect(worst, where).toBeLessThan(1.45);
  });
});
