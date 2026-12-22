import { describe, expect, it } from 'vitest';
import { contours, loopArea, soften } from '../src/ui/chart';
import { GameWorld } from '../src/world/world';
import { FOG_N, Fog, HALF, clampView, heard, legendFor, pan, placeLabel, realmAt, toScreen, toWorld, zoomAt, fromAbove, openView, heightOf } from '../src/ui/mapLogic';

const con = (foe: number, hero: number) => (foe > hero + 2 ? 'red' : foe < hero - 2 ? 'grey' : 'yellow');

describe('the map', () => {
  it('the fog lifts in a circle round the hero, per layer, and keeps across a save', () => {
    const f = new Fog();
    expect(f.open('surface', 0, 0)).toBe(false);
    expect(f.reveal('surface', 0, 0, 30)).toBe(true);
    expect(f.open('surface', 0, 0)).toBe(true);
    expect(f.open('sea', 10, 10)).toBe(true); // the sea shares the surface's sheet
    expect(f.open('deep', 0, 0)).toBe(false);
    expect(f.open('surface', 100, 100)).toBe(false);
    expect(f.reveal('surface', 0, 0, 30)).toBe(false); // nothing new
    const g = new Fog(); g.load(f.save());
    expect([...g.up]).toEqual([...f.up]);
    expect(g.charted('surface')).toBeGreaterThan(0);
    g.load('not json'); g.load(null);
    expect(f.charted('deep')).toBe(0);
    expect(f.up.length).toBe(FOG_N * FOG_N);
  });

  it('pans and zooms about the finger, and never off the chart', () => {
    const W = 400, H = 300;
    let v = clampView({ cx: 0, cz: 0, zoom: 1 }, W, H);
    expect(toScreen(v, W, H, 0, 0)).toEqual([200, 150]);
    const [wx, wz] = toWorld(v, W, H, 300, 100);
    v = zoomAt(v, W, H, 2, 300, 100);
    const [sx, sy] = toScreen(v, W, H, wx, wz);
    expect(sx).toBeCloseTo(300); expect(sy).toBeCloseTo(100);
    v = pan(v, W, H, 1e5, 1e5);
    expect(Math.abs(v.cx)).toBeLessThanOrEqual(HALF); expect(Math.abs(v.cz)).toBeLessThanOrEqual(HALF);
    expect(zoomAt(v, W, H, 100, 0, 0).zoom).toBe(6);
    expect(zoomAt(v, W, H, 0.001, 0, 0).zoom).toBe(1);
  });

  it('a found place shows its level band in con colours; a lost one is a rumour; a haven says so', () => {
    expect(placeLabel({ name: 'Sands', band: [1, 3], discovered: true }, 2, con)).toEqual({ name: 'Sands', sub: 'Lv 1–3', rumour: false, con: 'yellow' });
    expect(placeLabel({ name: 'Skull Cove', band: [10, 12], discovered: false }, 2, con)).toMatchObject({ name: '“Skull Cove”?', rumour: true, con: null });
    expect(placeLabel({ name: 'Camp', band: null, safe: true, discovered: true }, 2, con).sub).toBe('safe haven');
    expect(placeLabel({ name: 'Throne', band: [20, 20], discovered: true }, 2, con).sub).toBe('Lv 20');
  });

  it('a hero hears of havens at once and of wild places as they near their level', () => {
    expect(heard({ band: null, safe: true }, 1)).toBe(true);
    expect(heard({ band: [4, 6] }, 1)).toBe(true);
    expect(heard({ band: [10, 12] }, 1)).toBe(false);
    expect(heard({ band: [10, 12] }, 8)).toBe(true);
  });

  it('three realms, each with a legend; the boat only where boats go', () => {
    expect(realmAt(-200, -80)).toBe('deep');
    expect(realmAt(3, -80)).toBe('surface');
    expect(realmAt(-10, -80, 'sea')).toBe('sea');
    expect(legendFor('surface').map((r) => r.mark)).toContain('boat');
    expect(legendFor('deep').map((r) => r.mark)).not.toContain('boat');
    expect(legendFor('sea').map((r) => r.mark)).toContain('fog');
  });
});

describe('where a quest is', async () => {
  const { compass, whereLine } = await import('../src/ui/mapLogic');
  it('reads as a place, a distance and a compass point', () => {
    expect(compass(0, -10)).toBe('north');
    expect(compass(10, 0)).toBe('east');
    expect(compass(-10, -10)).toBe('north-west');
    expect(compass(0, 10)).toBe('south');
    expect(whereLine('Castaway Camp', -85, -85)).toBe('Castaway Camp · 120 m north-west');
    expect(whereLine(null, 1500, 0)).toBe('1.5 km east');
    expect(whereLine('The Dock', 2, 2)).toBe('The Dock · here');
  });
});

describe('map labels', async () => {
  const { declutter } = await import('../src/ui/mapLogic');
  it('crowded labels give way to the more important, and none covers a pin', () => {
    const L = (id: string, left: number, top: number, pri: number) => ({ id, box: { left, top, right: left + 60, bottom: top + 20 }, pri, draw: () => {} });
    const out = declutter([L('rumour', 10, 10, 0.5), L('found', 30, 15, 4.2), L('far', 200, 10, 0.1), L('onpin', 300, 300, 9)], [{ left: 320, top: 310, right: 330, bottom: 320 }]);
    expect(out.map((l) => l.label.id)).toEqual(['found', 'far']);
    // with room to nudge, the crowded one moves down instead of going
    const nudged = declutter([L('a', 10, 10, 1), { ...L('b', 30, 15, 0.5), alts: [-20, 20] }]);
    expect(nudged.map((l) => [l.label.id, l.dy])).toEqual([['a', 0], ['b', 20]]);
  });
});

describe('the map fills its pane', async () => {
  const { Fog, fitScale, fitView, toScreen } = await import('../src/ui/mapLogic');
  it('covers a wide pane, and opens on what has been explored', () => {
    expect(fitScale(800, 400)).toBe(800 / 500);
    const f = new Fog();
    expect(f.bounds('surface')).toBeNull();
    f.reveal('surface', -100, 80, 40);
    const b = f.bounds('surface')!;
    expect(b[0]).toBeLessThan(-130); expect(b[2]).toBeGreaterThan(-70);
    const v = fitView(b, 800, 400);
    const [x0, y0] = toScreen(v, 800, 400, b[0], b[1]), [x1, y1] = toScreen(v, 800, 400, b[2], b[3]);
    expect(Math.min(x0, y0)).toBeGreaterThanOrEqual(0); expect(x1).toBeLessThanOrEqual(800); expect(y1).toBeLessThanOrEqual(400);
    expect(y1 - y0).toBeGreaterThan(250); // it fills the pane's short side
  });
});

describe('height on the maps', () => {
  it('a pin a storey up or down says which; one about level says nothing', () => {
    expect(heightOf(30, 4)).toBe('up');
    expect(heightOf(-20, 4)).toBe('down');
    expect(heightOf(8, 4)).toBeNull();
  });
});

describe('a goal on the sea bed', () => {
  const m = { x: 160, y: -60, z: 165, label: 'The Trench' };
  it('is the sea above it for a hero on a deck, a beach or the surface, and itself once they dive', () => {
    for (const y of [1.2, 14, -0.6]) expect(fromAbove(m, y, -100)).toMatchObject({ x: 160, z: 165, y: 0.4, label: 'The Trench', under: { y: -60 } });
    expect(fromAbove(m, -8, -100)).toBe(m);
  });
  it('is never moved when it is ashore, wading deep, or in the Dry Deep', () => {
    for (const y of [3, -2, -210]) { const at = { x: 0, y, z: 0 }; expect(fromAbove(at, 2, -100)).toBe(at); }
  });
});

describe('the map opens on what the player looks for', () => {
  it('shows the hero and the goal, in a tall pane and a wide one, wherever the fog has been lifted', () => {
    const hero = [-70, 103], goal = [-170, 53];
    for (const [w, h] of [[366, 595], [617, 300], [860, 700]]) {
      const must = [goal[0], goal[1], hero[0], hero[1]] as const, v = openView([-240, -230, 40, 220], must, w, h);
      for (const [x, z] of [hero, goal]) { const [sx, sy] = toScreen(v, w, h, x, z); expect(sx > 10 && sx < w - 10 && sy > 10 && sy < h - 10, `${x},${z} at ${sx.toFixed(0)},${sy.toFixed(0)} of ${w}x${h}`).toBe(true); }
    }
  });
  it('never opens closer in than an isle and its neighbours, where the chart is a blur (halfway review #23)', () => {
    for (const [w, h] of [[366, 595], [617, 300], [485, 395], [860, 700]]) {
      const v = openView([-240, -230, 240, 220], [-2, -190, 5, -186], w, h), [x0, y0] = toWorld(v, w, h, 0, 0), [x1, y1] = toWorld(v, w, h, w, h);
      expect(Math.min(x1 - x0, y1 - y0), `${w}x${h}`).toBeGreaterThan(240);
      const [sx, sy] = toScreen(v, w, h, 0, -188); expect(sx > 10 && sx < w - 10 && sy > 10 && sy < h - 10).toBe(true);
    }
  });
});

describe('the drawn chart', () => {
  const sheet = (rows: string[]) => rows.flatMap((r) => [...r].map(Number));
  it('draws one closed outline round each piece of high ground, and one round each hole in it', () => {
    const A = sheet(['0000000', '0111010', '0101000', '0111000', '0000000', '0000001', '0000000']);
    const loops = contours(A, 7, 0.5);
    expect(loops.length).toBe(4); // the ring, its hole, the dot, the dot on the sheet's own edge
    for (const l of loops) for (let i = 0; i < l.length; i += 2) {
      const j = (i + 2) % l.length;
      expect(Math.hypot(l[i] - l[j], l[i + 1] - l[j + 1]), 'no gap in the line').toBeLessThan(1.5);
    }
  });
  it('puts the line where the height is, not on the grid', () => {
    const [l] = contours([0, 0, 0, 0, 4, 0, 0, 0, 0], 3, 1);
    expect(Math.min(...l.filter((_, i) => i % 2 === 0))).toBeCloseTo(0.25);
    expect(loopArea(l)).toBeCloseTo(2 * 0.75 * 0.75);
  });
  it('closes every outline of the real isles', () => {
    const T = new GameWorld().terrain;
    for (const level of [-3.1, 0.2, 9]) for (const l of contours(soften(T.upper, T.n, -60), T.n, level)) {
      const a = l.slice(0, 2), b = l.slice(-2);
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1.5);
    }
  });
});
