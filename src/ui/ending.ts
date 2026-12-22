// The ending: the camera climbs out of the Throne, up the water column, to the planet over a calm sea.

import * as THREE from 'three';
import type { Game } from '../game/game';
import { h, onTap, type Hud } from './hud';
import './title.css';

const LINES = [
  'The crown takes the weight of the sea.',
  'Far above, the tide turns, and for once it means it.',
  'Old Hunger sleeps. The Glimmerfolk hang one more lantern.',
  'And somebody, somewhere, has put the kettle on.',
];

/** `startOver` erases the save and begins a new game: the card's second button, which asks once more first. */
export function attachEnding(g: Game, hud: Hud, startOver: () => void): void {
  let live = false;
  // let the kill land first: the beast sinks, the sea closes, then the camera lifts away
  g.bus.on('trigger', (e) => { if (e.id === 'ending' && !live) { live = true; setTimeout(run, 3600); } });
  function run(): void {
    live = true;
    hud.cine = true;
    g.musicOverride = 'finale';
    const el = h('h ending', '<div class="lines"></div><div class="fin"><div class="l1">Driftwood</div><div class="l2">Isle</div><div class="tag">The Tide Crown is whole. Level 20 echoes of every boss now walk the zone, and the isles are yours.</div><div class="play">Keep exploring</div><div class="over">Start a new game</div></div>', g.ui);
    el.dataset.ui = '';
    const lines = el.querySelector('.lines') as HTMLElement, fin = el.querySelector('.fin') as HTMLElement;
    const pos = new THREE.Vector3(), look = new THREE.Vector3(), shot = { pos, look, fov: 60 };
    const D = 20;
    let t = 0, shown = -1;
    const tick = (dt: number) => {
      if (!live) return;
      t += dt;
      const k = Math.min(1, t / D), e = k * k * (3 - 2 * k), a = 0.6 + e * 2.6;
      // climb from the arena floor to well above the sea, circling the column
      const y = -204 + e * 250, r = 26 + e * 60;
      pos.set(Math.sin(a) * r, y, Math.cos(a) * r);
      look.set(0, y + 6 + e * 26, 0);
      g.director.show('ending', shot, { rank: 'front', hold: true });
      const li = Math.min(LINES.length - 1, Math.floor((t - 1.5) / 4.2));
      if (t > 1.5 && li !== shown && t < D - 1) { shown = li; lines.innerHTML = ''; h('ln', LINES[li], lines); }
      if (t > D && !fin.classList.contains('on')) { lines.innerHTML = ''; fin.classList.add('on'); }
    };
    g.onFrame.push(tick);
    const over = fin.querySelector('.over') as HTMLElement;
    let sure = false;
    onTap(over, () => {
      if (sure) { startOver(); return; }
      sure = true; over.classList.add('sure'); over.textContent = 'This erases your save. Tap again to start over';
    });
    onTap(fin.querySelector('.play') as HTMLElement, () => {
      live = false; g.director.hide('ending'); hud.cine = false; g.musicOverride = null;
      el.classList.add('out'); setTimeout(() => el.remove(), 700);
      const sp = g.quests.respawnPoint(); g.player.respawn(sp.x, sp.y, sp.z, sp.yaw);
      g.systems.save();
    });
  }
}
