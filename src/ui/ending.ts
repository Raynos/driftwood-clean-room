// The ending: the lens climbs out of the Throne, up through the sea that holds, to evening at the camp, where one
// plate has been kept warm (game/shots/supper.ts); then the end card, over the camp and the light left on.

import * as THREE from 'three';
import type { Game } from '../game/game';
import { holdLens, supper } from '../game/shots/supper';
import { h, onTap, type Hud } from './hud';
import { ENDING_PENDING, EndingOwed } from './endingOwed';
import './title.css';

/** seconds the card shows before a key can put it away (one still held from the scene is not an answer) */
const CARD_KEYS = 0.8;

/** `inPlay`: past the title. `startOver` erases the save and begins a new game: the card's second button, which asks once more first. */
export function attachEnding(g: Game, hud: Hud, inPlay: () => boolean, startOver: () => void): void {
  let live = false;
  const owed = new EndingOwed();
  // closed after the last blow and before the end card was put away: it is played as the save is entered
  g.onFrame.push(() => { if (owed.frame(inPlay(), g.quests.flag(ENDING_PENDING)) && !live) { live = hud.theEnd = true; setTimeout(run, 900); } });
  // let the kill land first: the beast sinks, the sea closes, then the camera lifts away
  g.bus.on('trigger', (e) => { if (e.id === 'ending' && !live) { live = hud.theEnd = g.setPieces.calm = true; setTimeout(run, 3600); } });
  function run(): void {
    if (!inPlay()) { live = hud.theEnd = false; return; } // (left for the title meanwhile: played on the way back in)
    live = true;
    hud.cine = true;
    g.musicOverride = 'victory';
    const el = h('h ending', '<div class="veil"></div><div class="fin"><div class="l1">Driftwood</div><div class="l2">Isle</div><div class="tag">The sea holds by itself, and the isles are yours. Out there, the echoes of old enemies are waiting for a rematch.</div><div class="play">Keep exploring</div><div class="over">Start a new game</div></div>', g.ui);
    el.dataset.ui = '';
    const veil = el.querySelector('.veil') as HTMLElement, fin = el.querySelector('.fin') as HTMLElement;
    const pos = new THREE.Vector3(), look = new THREE.Vector3(), shot = { pos, look, fov: 60 };
    // the climb is long enough for what is said on the floor (mq13.done)
    const D = 6.4;
    hud.spoken = true;
    let t = 0, phase: 'climb' | 'supper' | 'card' = 'climb';
    const card = () => { phase = 'card'; t = 0; g.musicOverride = 'title'; hud.cine = true; fin.classList.add('on'); g.input.releasePointer(); };
    const tick = (dt: number) => {
      if (!live) return;
      t += dt;
      if (g.quests.happening) g.quests.stopHappening(); // (nor a storm, a raid or a race at the supper)
      if (phase === 'climb') {
        const k = Math.min(1, t / D), e = k * k * (3 - 2 * k), a = 0.6 + e * 1.5;
        const y = -204 + e * 196, r = 26 + e * 14;
        pos.set(Math.sin(a) * r, y, Math.cos(a) * r);
        look.set(0, y + 6 + e * 26, 0);
        g.director.show('ending', shot, { rank: 'front', hold: true });
        // up into the light on the water, and out of it into the evening
        if (t > D - 0.7) veil.classList.add('on');
        if (t < D + 0.15) return;
        phase = 'supper'; hud.spoken = false;
        g.director.hide('ending');
        if (!supper(g, card)) card();
        setTimeout(() => veil.classList.remove('on'), 350);
      } else if (phase === 'card') {
        holdLens(t, pos, look); shot.fov = innerWidth < innerHeight ? 62 : 46;
        g.director.show('ending', shot, { rank: 'front', hold: true, in: 0 });
        // the world holds still behind the card (this runs after the panels' own rule each frame), and he is at the fire, not in it
        g.paused = true;
        if (t > CARD_KEYS && (g.input.pressedUi('jump') || g.input.pressedUi('interact'))) play();
      }
    };
    g.onFrame.push(tick);
    const over = fin.querySelector('.over') as HTMLElement;
    let sure = false;
    onTap(over, () => {
      if (sure) { startOver(); return; }
      sure = true; over.classList.add('sure'); over.textContent = `This erases your save. ${document.getElementById('ui')?.classList.contains('touch') ? 'Tap' : 'Click'} again to start over`;
    });
    // (Enter too; Space, E and a pad's button come through the game's own input, above)
    const key = (e: KeyboardEvent) => { if (e.code === 'Enter' && !e.repeat && phase === 'card' && t > CARD_KEYS) { e.preventDefault(); play(); } };
    addEventListener('keydown', key);
    onTap(fin.querySelector('.play') as HTMLElement, () => play());
    function play(): void {
      if (!live) return;
      removeEventListener('keydown', key); g.paused = false;
      live = hud.theEnd = g.setPieces.calm = false; g.director.hide('ending'); hud.cine = false; g.musicOverride = null;
      el.classList.add('out'); setTimeout(() => el.remove(), 700);
      // he is where the story left him: at the fire
      const x = -71, z = 107.6, yaw = Math.atan2(-70 - x, 105 - z);
      g.player.respawn(x, g.world.groundAt(x, z, 12) + 0.1, z, yaw); g.cam.snapBehind(yaw);
      g.quests.setFlag(ENDING_PENDING, false);
      g.systems.save();
    }
  }
}
