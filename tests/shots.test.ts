// The camera director (src/game/shots/): one owner of the lens, and one way out of a scene that always puts the
// game back. Headless: the stage is a record of what the director did to the game.
import { beforeEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Director, SKIP_HOLD, YIELD_AFTER, type Stage } from '../src/game/shots/director';
import { fits, frameShot, onScreen, SAFE } from '../src/game/shots/frame';
import { bossEntrance, HUNGER_COMES, sailIn } from '../src/game/shots/scenes';
import { Score } from '../src/game/shots/score';
import { Env } from '../src/world/env';
import type { SceneDef } from '../src/game/shots/data';

const DT = 1 / 60;
interface Log extends Stage { held: { hero: number; world: number }; isDead: boolean; saw: Set<string>; wall: ((p: Vector3) => boolean) | null }
function stage(): Log {
  const held = { hero: 0, world: 0 };
  const s: Log = {
    held, isDead: false, saw: new Set(), wall: null,
    clear: (a, b) => { if (!s.wall) return true; for (let i = 0; i <= 40; i++) if (s.wall(a.clone().lerp(b, i / 40))) return false; return true; },
    solid: (p) => !!s.wall?.(p),
    hero: (on) => { held.hero += on ? 1 : -1; }, world: (on) => { held.world += on ? 1 : -1; },
    seen: (id) => s.saw.has(id), see: (id) => { s.saw.add(id); }, dead: () => s.isDead,
  };
  return s;
}
const SCENE: SceneDef = {
  id: 'test', length: 4,
  shots: [
    { t: 0, name: 'wide', frame: ['boss', 'boss+3', 'hero'], az: 0, el: 12, fov: 50 },
    { t: 2, name: 'close', frame: ['boss+1', 'boss+3'], az: 150, el: -4, fov: 38, push: 0.8, ease: 0.5 },
  ],
  subs: [{ t: 0.5, end: 1.5, text: 'Hold fast.' }],
  events: [{ t: 1, do: 'roar' }, { t: 3, do: 'gate', with: 2 }],
};
const boss = new Vector3(0, 0, 8), hero = new Vector3(0, 0, 0);
const origin = { x: 0, y: 0, z: 0, yaw: 0 }, points = { boss: (_t: number, o: Vector3) => o.copy(boss), hero: (_t: number, o: Vector3) => o.copy(hero) };
let S: Log, D: Director, did: string[], ends: string[];
const opts = () => ({ origin, points, do: (e: string) => { did.push(e); }, done: (w: string) => { ends.push(w); } });
const run = (s: number, aspect = 16 / 9) => { for (let i = 0; i < Math.round(s / DT); i++) D.step(DT, aspect); };
const free = () => expect(S.held).toEqual({ hero: 0, world: 0 });
beforeEach(() => { S = stage(); D = new Director(S); did = []; ends = []; });

describe('a scene', () => {
  it('plays to its end: hero and world held, lines and events in time, then everything given back', () => {
    expect(D.play(SCENE, opts())).toBe(true);
    expect(S.held).toEqual({ hero: 1, world: 1 });
    run(1.1);
    expect(D.sub?.text).toBe('Hold fast.');
    expect(did).toEqual(['roar']);
    run(3.2);
    expect(did).toEqual(['roar', 'gate']);
    expect(ends).toEqual(['end']);
    expect(D.sub).toBeNull();
    free();
    run(1);
    expect(D.pose).toBeNull();
  });

  // whatever breaks it off, at any moment: the same game after, the clean-up once
  const ways: [string, string, () => void][] = [
    ['a held skip', 'skip', () => { for (let i = 0; i <= SKIP_HOLD / DT + 1; i++) D.hold(true, DT); }],
    ['a death', 'dead', () => { S.isDead = true; D.step(DT, 1.6); }],
    ['a blow', 'yield', () => { while (D.time < YIELD_AFTER) D.step(DT, 1.6); D.attack(); }],
    ['another scene', 'pushed', () => { D.play({ ...SCENE, id: 'next' }, { origin, points }); D.stop(); }],
    ['the game', 'stopped', () => { D.stop(); }],
  ];
  for (const [name, why, end] of ways) for (const at of [0, 0.5, 2.5, 3.9]) {
    it(`broken off by ${name} at ${at} s, every event has happened once and all is given back`, () => {
      D.play({ ...SCENE, yields: true }, opts());
      run(at); end(); D.stop(); run(1);
      expect(did).toEqual(['roar', 'gate']);
      expect(ends).toEqual([why]);
      free();
      expect(D.pose).toBeNull();
    });
  }

  it('gives everything back even when an event throws', () => {
    D.play(SCENE, { ...opts(), do: () => { throw new Error('bad event'); } });
    expect(() => D.stop()).toThrow('bad event');
    free();
  });

  it('comes to its end and gives everything back even when its own frame throws every time', () => {
    const say = console.error; console.error = () => {};
    try {
      D.play(SCENE, { ...opts(), frame: () => { throw new Error('broken'); } });
      for (let i = 0; i < 5 / DT; i++) try { D.step(DT, 16 / 9); } catch { /* the game draws on */ }
    } finally { console.error = say; }
    expect(ends).toEqual(['end']);
    free();
  });
  it('is never played twice, not even after a death in it; and never while dead', () => {
    D.play(SCENE, opts()); run(0.5); S.isDead = true; run(0.1);
    expect(D.play(SCENE, opts())).toBe(false);
    S.isDead = false;
    expect(D.play(SCENE, opts())).toBe(false);
    free();
    expect(D.play({ ...SCENE, always: true }, opts())).toBe(true);
  });

  it('a tap does not skip, and letting go starts the hold again', () => {
    D.play(SCENE, opts());
    for (let i = 0; i < 40; i++) D.hold(true, DT);
    D.hold(false, DT);
    for (let i = 0; i < 40; i++) D.hold(true, DT);
    expect(D.scene).toBe('test');
  });

  it('a scene that cannot play says so before it touches the game', () => {
    expect(() => D.play({ ...SCENE, shots: [{ ...SCENE.shots[0], frame: ['nobody'] }] }, opts())).toThrow(/nobody/);
    free();
  });
});

describe('the lens', () => {
  for (const [name, aspect] of [['a phone held upright', 402 / 874], ['a phone on its side', 874 / 402], ['a laptop', 1.6]] as const) {
    it(`${name}: everyone a shot names is in frame and clear of the subtitles, all through it`, () => {
      const def = { ...SCENE, shots: SCENE.shots.map((s) => ({ ...s, push: 1, ease: 0 })) };
      D.play(def, opts());
      for (let i = 0; i < 230; i++) {
        D.step(DT, aspect);
        const t = D.time, who = t < 2 ? [boss, boss.clone().setY(3), hero] : [boss.clone().setY(1), boss.clone().setY(3)];
        expect(fits(D.pose!, who.map((at) => ({ at, r: 0.3 })), aspect, 0.03), `${t.toFixed(2)} s`).toBe(true);
      }
    });
  }

  it('the frame keeps its foot clear for the subtitles', () => {
    for (const aspect of [0.46, 1.6]) {
      const p = frameShot([{ at: new Vector3(0, 0, 0), r: 0.2 }, { at: new Vector3(0, 1.8, 0), r: 0.2 }], 0, 0, 45, aspect);
      expect(onScreen(p, { at: new Vector3(0, 0, 0), r: 0.2 }, aspect).low).toBeGreaterThan((aspect < 1 ? SAFE.tall : SAFE.wide).lo - 0.03);
    }
  });

  it('swings round to a side with nothing in the way, and never stands in a wall', () => {
    S.wall = (p) => p.z < -1.5 && p.z > -3; // behind the hero, across the first shot's line
    D.play(SCENE, opts());
    for (let i = 0; i < 110; i++) { D.step(DT, 1.6); expect(S.solid(D.pose!.pos)).toBe(false); expect(S.clear(D.pose!.pos, boss.clone().setY(3))).toBe(true); }
  });

  it('with a wall on every side it comes in along its line, and never stands in the wall (Maelstrom Keep, mq07: 4.8 s in the rock before)', () => {
    S.wall = (p) => Math.hypot(p.x - boss.x, p.z - boss.z) > 4.5 && p.y > -1;
    D.play({ ...SCENE, shots: [{ t: 0, name: 'close', frame: ['boss+1', 'boss+3'], az: 150, el: -4, fov: 20 }, { t: 2, name: 'by hand', frame: ['boss+1'], from: [0, 1, 0], az: 0, el: 0, fov: 40 }] }, opts());
    for (let i = 0; i < 220; i++) { D.step(DT, 1.6); expect(S.solid(D.pose!.pos), `${D.time.toFixed(2)} s at ${D.pose!.pos.toArray()}`).toBe(false); }
  });

  it('goes to the highest rank showing, and back to the next when that one lets go', () => {
    const at = (x: number) => ({ pos: new Vector3(x, 0, 0), look: new Vector3(x, 0, 1), fov: 60 });
    D.show('talk', at(1), { rank: 'talk', hold: true, in: 0 });
    D.step(DT, 1.6); expect(D.owner).toBe('talk');
    D.show('ride', at(5), { rank: 'ride', in: 0 }); D.step(DT, 1.6);
    expect(D.owner).toBe('ride'); expect(D.pose!.pos.x).toBe(5);
    D.hide('ride'); run(1);
    expect(D.owner).toBe('talk'); expect(D.pose!.pos.x).toBeCloseTo(1);
    D.hide('talk'); run(1);
    expect(D.pose).toBeNull();
  });

  it('a beat shown each frame and then forgotten lets the lens go by itself', () => {
    const p = { pos: new Vector3(), look: new Vector3(0, 0, 1), fov: 60 };
    for (let i = 0; i < 60; i++) { D.show('ride', p, { rank: 'ride' }); D.step(DT, 1.6); }
    expect(D.k).toBe(1);
    run(1);
    expect(D.owner).toBeNull(); expect(D.pose).toBeNull();
  });

  it('cuts where a blend would go through a wall', () => {
    const a = { pos: new Vector3(-5, 0, 0), look: new Vector3(), fov: 60 }, b = { pos: new Vector3(5, 0, 0), look: new Vector3(), fov: 60 };
    S.wall = (p) => Math.abs(p.x) < 1;
    D.show('a', a, { rank: 'talk', hold: true, in: 0 }); D.step(DT, 1.6);
    D.show('b', b, { rank: 'lift', hold: true, in: 0.8 }); D.step(DT, 1.6);
    expect(D.pose!.pos.x).toBe(5);
  });
});

describe('one owner', () => {
  it('nothing in the game writes the lens but the director (the console and the tools may)', async () => {
    // (the project carries no node types)
    const { readdirSync, readFileSync } = (await import(/* @vite-ignore */ 'node:' + 'fs')) as { readdirSync(p: string, o: object): string[]; readFileSync(p: string, e: string): string };
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && f !== 'main.ts' && f !== 'game/camera.ts');
    const writes = files.filter((f) => /cam\.shot(K)?\s*=[^=]/.test(readFileSync('src/' + f, 'utf8')));
    expect(files.length).toBeGreaterThan(100);
    expect(writes).toEqual([]);
  });
  it('every scene the game plays can be played, as it is written', () => {
    const pts = Object.fromEntries(['boss', 'hero', 'lens', 'ahead', 'wall', 'kit', 'boat'].map((n) => [n, points.boss]));
    for (const def of [sailIn(6), bossEntrance('x', 'X', 'the Unknown', 3, 1, 2), HUNGER_COMES]) expect(() => new Score(def, origin, pts)).not.toThrow();
  });
});
describe('the hold', () => {
  it('the day and the tide wait, and the sea still moves', () => {
    const env = new Env(); env.tidePhase = 0.3; const day = env.dayPhase; env.held = true;
    for (let i = 0; i < 600; i++) env.step(DT);
    expect(env.tidePhase).toBe(0.3); expect(env.dayPhase).toBe(day); expect(env.time).toBeCloseTo(10);
    env.held = false; env.step(1);
    expect(env.tidePhase).toBeGreaterThan(0.3);
  });
});
