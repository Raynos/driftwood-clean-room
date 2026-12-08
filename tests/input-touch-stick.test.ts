import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The touch stick on iPhone Safari (Jake, 2026-12-08): the ring showed and the knob followed the thumb,
// but the hero never walked. The stick kept its finger's pointer id with -1 for "none" and read the stick
// only for ids >= 0; iOS Safari may hand out negative pointer ids, which the knob followed and the walk
// ignored. Any id, negative included, must drive the walk.

type Handler = (e: unknown) => void;
const docHandlers: Record<string, Handler[]> = {};
const saved: Record<string, unknown> = {};
const G = globalThis as Record<string, unknown>;

beforeAll(() => {
  const stub = {
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    innerWidth: 402,
    innerHeight: 874,
    document: {
      addEventListener: (t: string, f: Handler) => { (docHandlers[t] ??= []).push(f); },
      pointerLockElement: null,
    },
  };
  for (const [k, v] of Object.entries(stub)) { saved[k] = G[k]; G[k] = v; }
});
afterAll(() => { for (const [k, v] of Object.entries(saved)) G[k] = v; });

const target = { closest: () => null };
const fire = (type: string, pointerId: number, x: number, y: number) => {
  const e = { pointerId, pointerType: 'touch', clientX: x, clientY: y, target, preventDefault: () => {} };
  for (const f of docHandlers[type] ?? []) f(e);
};

describe('touch stick (any pointer id)', () => {
  for (const id of [7, 0, -7, -2147483000, 2147483000]) {
    it(`pointer id ${id}: pushing the stick up walks forward, letting go stops`, async () => {
      const { Input } = await import('../src/game/input');
      for (const k of Object.keys(docHandlers)) delete docHandlers[k];
      const canvas = {} as HTMLCanvasElement, ui = {} as HTMLElement;
      const I = new Input(canvas, ui);
      fire('pointerdown', id, 80, 650);
      for (let i = 1; i <= 8; i++) fire('pointermove', id, 80, 650 - i * 10);
      I.poll(1 / 60);
      expect(I.move.y).toBeGreaterThan(0.9);
      fire('pointerup', id, 80, 570);
      I.poll(1 / 60);
      expect(I.move.y).toBe(0);
      // the stick is free again for the next finger
      fire('pointerdown', id + 1, 80, 650);
      fire('pointermove', id + 1, 80, 560);
      I.poll(1 / 60);
      expect(I.move.y).toBeGreaterThan(0.9);
    });
  }
});
