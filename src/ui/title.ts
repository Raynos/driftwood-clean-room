// Title screen: the first frame. A slow orbit over wherever the hero stands, the logo, one button.

import * as THREE from 'three';
import type { Game } from '../game/game';
import { h, onTap, type Hud } from './hud';
import './title.css';

export function showTitle(g: Game, hud: Hud, onStart?: (fresh: boolean) => void): void {
  const fresh = g.quests.questState('mq01_ashore').step === 0 && g.progress.sheet.level === 1;
  const el = h('h title', `
    <div class="logo">
      <div class="sun"></div>
      <div class="l1">Driftwood</div>
      <div class="l2">Isle</div>
      <div class="tag">The sea is held up. Go and see what is under it.</div>
    </div>
    <div class="foot">
      <div class="play">${fresh ? 'Wash ashore' : 'Continue'}</div>
      ${fresh ? '' : `<div class="again">New game</div>`}
      <div class="tip">${g.ui.classList.contains('touch') ? 'Best with sound on' : 'Best with sound on · click to play'}</div>
    </div>`, g.ui);
  el.dataset.ui = '';
  hud.cine = true;
  let t = 0, live = true;
  const pd = { x: 0, y: 0, z: 0 }, pos = new THREE.Vector3(), look = new THREE.Vector3();
  const shot = { pos, look, fov: 55 };
  const tick = (dt: number) => {
    if (!live) return;
    t += dt;
    const p = g.player.pos, port = innerHeight > innerWidth;
    g.world.env.planetDir(pd);
    const a = Math.atan2(pd.x, pd.z) + Math.PI + Math.sin(t * 0.06) * 0.55, R = port ? 40 : 46;
    pos.set(p.x + Math.sin(a) * R, p.y + 15 + Math.sin(t * 0.09) * 2.5, p.z + Math.cos(a) * R);
    const gy = g.world.groundAt(pos.x, pos.z, pos.y + 40);
    if (pos.y < gy + 5) pos.y = gy + 5;
    look.set(p.x - Math.sin(a) * 60, p.y + (port ? 22 : 16), p.z - Math.cos(a) * 60);
    shot.fov = port ? 72 : 52;
    g.cam.shot = shot;
  };
  g.onFrame.push(tick);
  tick(0);
  const start = (again: boolean) => {
    if (!live) return;
    if (again) { g.systems.reset(); location.search = location.search.replace(/[?&]new\b/, ''); location.reload(); return; }
    live = false;
    g.cam.shot = null; hud.cine = false;
    el.classList.add('out');
    setTimeout(() => el.remove(), 700);
    g.bus.emit('sfx', { name: 'ui_open' });
    onStart?.(fresh);
  };
  onTap(el.querySelector('.play') as HTMLElement, () => start(false));
  const again = el.querySelector('.again') as HTMLElement | null;
  if (again) { let sure = false; onTap(again, () => { if (sure) start(true); else { sure = true; again.textContent = 'Erase the save and start over?'; } }); }
  addEventListener('keydown', function key(e) { if (!live) { removeEventListener('keydown', key); return; } if (e.code === 'Enter' || e.code === 'Space') { removeEventListener('keydown', key); start(false); } });
}
