// A phone's own troubles (src/game/phone.ts, input.ts letGo): the tab hidden with a thumb down, the return, the turn.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fetchList } from '../src/audio/list';
import { AWAY_MENU, Awake, onReturn } from '../src/game/phone';

const G = globalThis as Record<string, unknown>, saved: Record<string, unknown> = {}, doc: Record<string, ((e: unknown) => void)[]> = {}, win: typeof doc = {};
beforeAll(() => {
  const stub = {
    matchMedia: () => ({ matches: true }), innerWidth: 402, innerHeight: 874,
    addEventListener: (t: string, f: (e: unknown) => void) => { (win[t] ??= []).push(f); },
    document: { addEventListener: (t: string, f: (e: unknown) => void) => { (doc[t] ??= []).push(f); }, pointerLockElement: null },
  };
  for (const [k, v] of Object.entries(stub)) { saved[k] = G[k]; G[k] = v; }
});
afterAll(() => { for (const [k, v] of Object.entries(saved)) G[k] = v; });

const cls = () => { const s = new Set<string>(); return { add: (x: string) => s.add(x), remove: (x: string) => s.delete(x), has: (x: string) => s.has(x) }; };

describe('the tab is left with thumbs on the glass', () => {
  it('lets go of the stick, the look, every button and key; the next touch works as ever', async () => {
    const { Input } = await import('../src/game/input');
    const btn = { dataset: { btn: 'attack' }, classList: cls() }, ui = { querySelectorAll: (q: string) => (q.includes('.on') && btn.classList.has('on') ? [btn] : []) } as unknown as HTMLElement;
    const I = new Input({} as HTMLCanvasElement, ui);
    const fire = (t: string, id: number, x: number, y: number, el: unknown = { closest: () => null }) => { for (const f of doc[t] ?? []) f({ pointerId: id, pointerType: 'touch', clientX: x, clientY: y, target: el, preventDefault: () => {} }); };
    fire('pointerdown', 1, 80, 650); fire('pointermove', 1, 80, 560);
    fire('pointerdown', 2, 330, 700, { closest: (q: string) => (q === '[data-btn]' ? btn : null) });
    fire('pointerdown', 3, 300, 300); fire('pointermove', 3, 340, 300);
    I.poll(1 / 60);
    expect(I.move.y).toBeGreaterThan(0.9); expect(I.held('attack')).toBe(true); expect(btn.classList.has('on')).toBe(true);
    for (const f of win.blur) f({}); // (the same letGo as a hidden tab and a turned phone)
    I.poll(1 / 60);
    const look = { x: 1, y: 1 }; I.takeLook(look);
    expect(I.move).toEqual({ x: 0, y: 0 }); expect(I.held('attack')).toBe(false); expect(look).toEqual({ x: 0, y: 0 }); expect(btn.classList.has('on')).toBe(false);
    // the old finger, still down when the player comes back, moves nothing until it is put down afresh
    fire('pointermove', 1, 200, 200); I.poll(1 / 60); expect(I.move.y).toBe(0);
    fire('pointerdown', 9, 80, 650); fire('pointermove', 9, 80, 560); I.poll(1 / 60); expect(I.move.y).toBeGreaterThan(0.9);
  });
});

describe('the lists of voices and music', () => {
  it('are asked for again when the line drops, and not when there is none', async () => {
    let n = 0;
    const flaky = async (): Promise<Response> => { if (++n < 3) throw new Error('offline'); return new Response('{"a":1}'); };
    expect(await fetchList(flaky, 'x', [0, 0, 0])).toEqual({ a: 1 });
    expect(n).toBe(3);
    n = 0;
    expect(await fetchList(async () => { n++; return new Response('', { status: 404 }); }, 'x', [0, 0, 0])).toEqual({});
    expect(n).toBe(1);
  });
});

describe('the screen stays lit in play', () => {
  it('asks once, lets go in a menu, asks again when the phone took it back or said no', async () => {
    let asks = 0, no = true; const locks: { released: boolean; release(): Promise<void> }[] = [];
    const A = new Awake(async () => { asks++; if (no) throw new Error('low power'); const l = { released: false, async release() { l.released = true; } }; locks.push(l); return l; });
    await A.want(true); expect(asks).toBe(1);
    no = false; await A.want(true); await A.want(true); expect(asks).toBe(2);
    locks[0].released = true; await A.want(true); expect(asks).toBe(3);
    await A.want(false); expect(locks[1].released).toBe(true); await A.want(false); expect(asks).toBe(3);
    await new Awake(null).want(true);
  });
});

describe('coming back', () => {
  const s = { away: 60, inPlay: true, menuOpen: false, held: false };
  it('opens the menu after a call in the middle of play', () => { expect(onReturn(s)).toBe('menu'); });
  it('goes on after a glance away, at the title, in a talk or scene, and with a menu already up', () => {
    for (const o of [{ away: AWAY_MENU - 0.5 }, { inPlay: false }, { held: true }, { menuOpen: true }]) expect(onReturn({ ...s, ...o })).toBe('go on');
  });
});
