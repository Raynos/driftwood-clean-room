// Scuttle is beaten, not killed (lane hero): wherever he falls on his ship there is wood to sit against, on the deck he
// fell on and clear of the guns; and his body goes from the fall to sitting to talking and back.
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { GULL, gullDeckTop, gullDeckW } from '../src/game/setpieces';
import { gullSeats, nearest } from '../src/render/chars/beaten';
import { clipBank } from '../src/render/chars/clips';
import { FoeAnim } from '../src/render/chars/foe';

const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string): Uint8Array };

const ship = { deckW: gullDeckW, masts: GULL.masts, guns: GULL.cannons.map((c) => ({ z: c.pos[2] })), zQ: GULL.zQ, zF: GULL.zF };

describe('Scuttle, beaten', () => {
  it('finds a seat near wherever he falls: on the deck, off the guns, facing inboard', () => {
    for (let z = -10; z <= 8; z += 0.5) for (const k of [-0.8, -0.3, 0, 0.3, 0.8]) {
      const p = new Vector3((k * gullDeckW(z)) / 2, gullDeckTop(z), z), s = nearest(gullSeats(ship, p), p), at = `${p.x.toFixed(1)},${z}`;
      expect(Math.abs(s.at.x), at).toBeLessThanOrEqual(gullDeckW(s.at.z) / 2 - 0.3); expect(s.at.y, at).toBeCloseTo(p.y, 5);
      expect(s.at.distanceTo(p), at).toBeLessThan(4.2); expect(s.out.length(), at).toBeCloseTo(1, 5);
      if (Math.abs(s.out.x) === 1 && s.at.z > GULL.zQ && s.at.z < GULL.zF) for (const g of ship.guns) expect(Math.abs(g.z - s.at.z), at).toBeGreaterThan(0.9);
    }
  });
  it('falls, sits, talks when spoken for, and goes back to sitting', () => {
    const b = readFileSync('public/chars/captain.clips.glb'), bank = clipBank(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), a = new FoeAnim(bank), seen: string[] = [];
    const go = (secs: number, talking: boolean): void => { for (let t = 0; t < secs; t += 1 / 60) { a.sit(1 / 60, talking); if (seen[seen.length - 1] !== a.clip) seen.push(a.clip); } };
    go(4, false); go(3, true); go(2, false);
    expect(seen).toEqual(['beaten', 'beaten_idle', 'beaten_talk', 'beaten_idle']);
    expect(a.out.p[1]).toBeLessThan(0.45);
  });
});
