import { describe, expect, it } from 'vitest';
import { HudHold } from '../src/ui/hudhold';

function rig(start = false): { hud: { hidden: boolean }; hold: HudHold } {
  const hud = { hidden: start };
  return { hud, hold: new HudHold((h) => { hud.hidden = h; }, () => hud.hidden) };
}

describe('the HUD under the windows', () => {
  it('hides while a window is up and comes back as it was', () => {
    const { hud, hold } = rig();
    hold.hold();
    expect(hud.hidden).toBe(true);
    hold.release();
    expect(hud.hidden).toBe(false);
  });

  it('a cutscene that ends while the talk box is up: the HUD comes back when the talk is shut', () => {
    // the walking hill's long look hides the HUD; a quest scene opens the talk box over it
    const { hud, hold } = rig();
    hold.set(true);
    hold.hold();
    // the long look ends and asks for the HUD while the talk is still up: it stays hidden under the box
    hold.set(false);
    expect(hud.hidden).toBe(true);
    // (it stayed hidden for good after the talk, before)
    hold.release();
    expect(hud.hidden).toBe(false);
  });

  it('a cutscene that starts while a window is up keeps the HUD hidden after it', () => {
    const { hud, hold } = rig();
    hold.hold();
    hold.set(true);
    hold.release();
    expect(hud.hidden).toBe(true);
  });

  it('with nothing up, a show or hide goes straight through', () => {
    const { hud, hold } = rig();
    hold.set(true);
    expect(hud.hidden).toBe(true);
    hold.set(false);
    expect(hud.hidden).toBe(false);
    hold.release();
    expect(hud.hidden).toBe(false);
  });
});
