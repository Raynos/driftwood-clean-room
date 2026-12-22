// The mouse turns the view again once a talk or a card is over, with no click (halfway review #23a).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Input as InputT } from '../src/game/input';

const on: Record<string, ((e: unknown) => void)[]> = {}, saved: Record<string, unknown> = {}, G = globalThis as Record<string, unknown>;
let asked = 0;
const canvas = { requestPointerLock: () => { asked++; doc.pointerLockElement = canvas; fire('pointerlockchange'); return Promise.resolve(); } };
const doc = {
  pointerLockElement: null as unknown,
  addEventListener: (t: string, f: (e: unknown) => void) => { (on[t] ??= []).push(f); },
  exitPointerLock: () => { doc.pointerLockElement = null; fire('pointerlockchange'); },
};
const fire = (t: string) => { for (const f of on[t] ?? []) f({}); };
beforeAll(() => { for (const [k, v] of Object.entries({ matchMedia: () => ({ matches: false }), addEventListener: () => {}, innerWidth: 1280, innerHeight: 720, document: doc })) { saved[k] = G[k]; G[k] = v; } });
afterAll(() => { for (const [k, v] of Object.entries(saved)) G[k] = v; });

describe('the mouse after a talk', () => {
  let I: InputT;
  beforeEach(async () => {
    const { Input } = await import('../src/game/input');
    for (const k of Object.keys(on)) delete on[k];
    doc.pointerLockElement = null; asked = 0;
    I = new Input(canvas as unknown as HTMLCanvasElement, {} as HTMLElement);
  });
  const lock = () => { doc.pointerLockElement = canvas; fire('pointerlockchange'); };
  it('is taken back when the talk that took it is over', () => {
    lock(); I.releasePointer();
    expect(I.pointerLocked).toBe(false);
    I.takePointer();
    expect(asked).toBe(1); expect(I.pointerLocked).toBe(true);
  });
  it('stays the player\'s own if it was free before, or if they let it go with Esc', () => {
    I.releasePointer(); I.takePointer();
    expect(asked).toBe(0);
    lock(); doc.exitPointerLock(); I.takePointer();
    expect(asked).toBe(0);
  });
});
