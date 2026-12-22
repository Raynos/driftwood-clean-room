// Four faults of the Codex review (docs/v3/REVIEW-CODEX.md): the mouse button held as the pointer is lost (#9), the
// chat dock that kept the mouse (#12), hold-to-skip under iOS's negative finger ids (#15), the ending owed (#4).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Input as InputT } from '../src/game/input';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { GameWorld } from '../src/world/world';
import { harness } from '../src/sim/quests/testkit';
import { ENDING_PENDING, EndingOwed } from '../src/ui/endingOwed';

type Ev = (e: unknown) => void;
const on: Record<string, Ev[]> = {}, saved: Record<string, unknown> = {}, G = globalThis as Record<string, unknown>;
const listen = (t: string, f: Ev): void => { (on[t] ??= []).push(f); };
const fire = (t: string, e: object = {}): void => { for (const f of on[t] ?? []) f({ preventDefault() {}, stopPropagation() {}, ...e }); };
/** as much of an element as a scene's page needs */
const el = (): Record<string, any> => { const kids: Record<string, any> = {}, L: Record<string, Ev[]> = {}; return { dataset: {}, style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, querySelector: (s: string) => (kids[s] ??= el()), append() {}, contains: () => false, addEventListener: (t: string, f: Ev) => { (L[t] ??= []).push(f); }, hit: (t: string, e: object) => { for (const f of L[t] ?? []) f({ stopPropagation() {}, ...e }); } }; };
const canvas = { requestPointerLock() { doc.pointerLockElement = canvas; fire('pointerlockchange'); } };
let made: ReturnType<typeof el>[] = [];
const doc = { pointerLockElement: null as unknown, addEventListener: listen, exitPointerLock() { doc.pointerLockElement = null; fire('pointerlockchange'); }, createElement: () => { const e = el(); made.push(e); return e; } };
beforeAll(() => { for (const [k, v] of Object.entries({ matchMedia: () => ({ matches: false }), addEventListener: listen, innerWidth: 1280, innerHeight: 720, document: doc, location: { search: '', pathname: '/', hash: '' } })) { saved[k] = G[k]; G[k] = v; } });
afterAll(() => { for (const [k, v] of Object.entries(saved)) G[k] = v; });
beforeEach(() => { for (const k of Object.keys(on)) delete on[k]; doc.pointerLockElement = null; made = []; });

describe('the mouse button held as the pointer is lost (#9)', () => {
  const ready = async (): Promise<InputT> => { const { Input } = await import('../src/game/input'); const I = new Input(canvas as unknown as HTMLCanvasElement, {} as HTMLElement); canvas.requestPointerLock(); return I; };
  const mouse = (t: string, button: number, buttons: number): void => fire(t, { pointerType: 'mouse', pointerId: 1, button, buttons, target: canvas });
  it('is let go with the pointer, and a release after that does no harm', async () => {
    const I = await ready();
    mouse('pointerdown', 0, 1); expect(I.held('attack')).toBe(true);
    doc.exitPointerLock(); expect(I.held('attack')).toBe(false);
    mouse('pointerup', 0, 0); expect(I.held('attack')).toBe(false);
  });
  it('is let go when another button is still down (the browser then sends a move, not a release)', async () => {
    const I = await ready();
    mouse('pointerdown', 0, 1); mouse('pointermove', 2, 3); expect(I.held('attack')).toBe(true);
    mouse('pointermove', 0, 2); expect(I.held('attack')).toBe(false);
  });
});

describe('the chat dock gives the mouse back (#12)', () => {
  it('as it is closed, and as Enter lets go of the keys', async () => {
    const { ChatDock } = await import('../src/ui/chat');
    const did: string[] = [], host = { desk: () => true, fighting: () => false, sfx() {}, releasePointer: () => did.push('free'), takePointer: () => did.push('take') };
    const d = Object.assign(Object.create(ChatDock.prototype), { host, dir: { markRead() {} }, list: {}, open: false, focused: false, peekT: 0 });
    d.toggle(true); d.toggle(false); expect(did).toEqual(['free', 'take']);
    did.length = 0; d.focus(true); d.focus(false); expect(did.at(-1)).toBe('take');
  });
});

describe('hold to skip (#15)', () => {
  it('counts a finger whose id is negative, until it is lifted', async () => {
    const { ScenePage } = await import('../src/game/shots/page'), holds: boolean[] = [];
    const page = new ScenePage(el() as unknown as HTMLElement, { scene: 'x', held: 0, sub: null, card: null, attack() {}, hold: (h: boolean) => holds.push(h) } as never);
    page.update(0.1);
    made[0].querySelector('.sc-skip').hit('pointerdown', { pointerId: -7 }); page.update(0.1);
    fire('pointerup', { pointerId: 3 }); page.update(0.1);
    fire('pointerup', { pointerId: -7 }); page.update(0.1);
    expect(holds).toEqual([false, true, true, false]);
  });
});

describe('the ending owed (#4)', () => {
  it('is saved with the last quest, survives the save, and is paid once', () => {
    const last = MAIN_QUESTS[MAIN_QUESTS.length - 1];
    expect(last.rewards.flags).toContain(ENDING_PENDING);
    const world = new GameWorld(), a = harness(world); a.q.setFlag(ENDING_PENDING);
    const b = harness(world); b.q.deserialize(JSON.parse(JSON.stringify(a.q.serialize())));
    expect(b.q.flag(ENDING_PENDING)).toBe(true);
    b.q.setFlag(ENDING_PENDING, false);
    const c = harness(world); c.q.deserialize(JSON.parse(JSON.stringify(b.q.serialize())));
    expect(c.q.flag(ENDING_PENDING)).toBe(false);
  });
  it('is asked for as play is entered, not at the title, nor in the middle of play', () => {
    const o = new EndingOwed();
    expect(o.frame(false, true)).toBe(false); // the title of a save that owes it
    expect(o.frame(true, true)).toBe(true); expect(o.frame(true, true)).toBe(false);
    const live = new EndingOwed(); live.frame(true, false);
    expect(live.frame(true, true)).toBe(false); // the last blow falls: the trigger plays it
    live.frame(false, true); expect(live.frame(true, true)).toBe(true); // out to the title and in again
  });
});
