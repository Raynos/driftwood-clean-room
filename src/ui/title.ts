// The title: a slow orbit over wherever the hero stands, the logo (the same as the loading
// screen's, in the same place: index.html .dw-logo), a card for the save Continue will load,
// one big button and New game under it. The state machine is src/front/front.ts.

import * as THREE from 'three';
import type { Game } from '../game/game';
import type { SaveCard } from '../front/front-logic';
import { h, onTap, type Hud } from './hud';
import './title.css';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'));

/**
 * The title's camera: an orbit high over the hero with the planet behind. `hold` keeps it on its
 * first pose (the loading still is baked from that pose, tools/bake-loading.sh). Returns stop().
 */
export function titleCamera(g: Game, hold = false): () => void {
  let t = 0, live = true;
  const pd = { x: 0, y: 0, z: 0 }, pos = new THREE.Vector3(), look = new THREE.Vector3();
  const shot = { pos, look, fov: 55 };
  const tick = (dt: number) => {
    if (!live) return;
    if (!hold) t += dt;
    const p = g.player.pos, port = innerHeight > innerWidth;
    g.world.env.planetDir(pd);
    const a = Math.atan2(pd.x, pd.z) + Math.PI + Math.sin(t * 0.06) * 0.55, R = port ? 40 : 46;
    pos.set(p.x + Math.sin(a) * R, p.y + 15 + Math.sin(t * 0.09) * 2.5, p.z + Math.cos(a) * R);
    const gy = g.world.groundAt(pos.x, pos.z, pos.y + 40);
    if (pos.y < gy + 5) pos.y = gy + 5;
    look.set(p.x - Math.sin(a) * 60, p.y + (port ? 22 : 16), p.z - Math.cos(a) * 60);
    shot.fov = port ? 72 : 52;
    g.director.show('title', shot, { rank: 'front', hold: true, in: 0 });
  };
  g.onFrame.push(tick);
  tick(0); // (in: 0, so it is on its pose at once, not blended in from the chase camera)
  return () => { live = false; const i = g.onFrame.indexOf(tick); if (i >= 0) g.onFrame.splice(i, 1); };
}

export interface TitleView {
  /** the save Continue loads; null on a fresh beach */
  card: SaveCard | null;
  /** where Continue goes, in words ("Back to Lighthouse Rock") */
  where: string;
  /** the logo is already on screen (the loading screen's): no entrance for it */
  cont: boolean;
  touch: boolean;
  /** something to know before a new start (an old save that could not come along), in place of the card */
  note?: { head: string; text: string } | null;
}

export type TitleChoice = 'continue' | 'new';

export interface TitleScreen {
  /** ask before New game erases the save; resolves true to erase */
  confirm(text: string): Promise<boolean>;
  close(): void;
}

export function showTitle(g: Game, hud: Hud, v: TitleView, onChoice: (c: TitleChoice) => void): TitleScreen {
  const c = v.card;
  const card = c ? `<div class="t-card">
      <div class="t-lv"><small>Level</small><b>${esc(c.level)}</b></div>
      <div class="t-q"><small>${esc(c.chapter)}</small><b>${esc(c.title)}</b><span>${esc(c.sub)}</span>
        <div class="t-story"><i style="transform:scaleX(${c.story.toFixed(3)})"></i></div><em>${esc(c.meta)}</em></div>
    </div>` : v.note ? `<div class="t-card t-note"><div class="t-q"><b>${esc(v.note.head)}</b><span>${esc(v.note.text)}</span></div></div>` : '';
  const el = h('h title' + (v.cont ? ' cont' : '') + (c ? ' has-save' : ''), `
    <div class="dw-logo"><div class="sun"></div><div class="l1">Driftwood</div><div class="l2">Isle</div><div class="tag">The sea is held up. Go and see what is under it.</div></div>
    <div class="foot">
      ${card}
      <div class="t-btns">
        <div class="play"><b>${c ? 'Continue' : 'Wash ashore'}</b><small>${esc(c ? v.where : 'Three days out from anywhere')}</small></div>
        ${c ? '<div class="again">New game</div>' : ''}
      </div>
      <div class="tip">${v.touch ? 'Best with sound on' : 'Best with sound on · Enter to play'}</div>
    </div>`, g.ui);
  el.dataset.ui = '';
  hud.cine = true;
  let live = true;
  const choose = (ch: TitleChoice) => {
    if (!live || el.querySelector('.t-ask')) return;
    g.bus.emit('sfx', { name: ch === 'continue' ? 'ui_open' : 'ui_tap' });
    onChoice(ch);
  };
  onTap(el.querySelector('.play') as HTMLElement, () => choose(c ? 'continue' : 'new'));
  const again = el.querySelector('.again') as HTMLElement | null;
  if (again) onTap(again, () => choose('new'));
  const key = (e: KeyboardEvent) => {
    if (!live) { removeEventListener('keydown', key); return; }
    if ((e.code === 'Enter' || e.code === 'Space') && !el.querySelector('.t-ask')) choose(c ? 'continue' : 'new');
  };
  addEventListener('keydown', key);
  return {
    confirm(text: string): Promise<boolean> {
      return new Promise((res) => {
        const ask = h('t-ask', `<div class="t-box"><b>Start a new game?</b><p>${text}</p><div class="t-row"><div class="t-no">Keep my save</div><div class="t-yes">Start over</div></div></div>`, el);
        const done = (ok: boolean) => { ask.classList.add('out'); setTimeout(() => ask.remove(), 220); g.bus.emit('sfx', { name: 'ui_tap' }); res(ok); };
        onTap(ask.querySelector('.t-no') as HTMLElement, () => done(false));
        onTap(ask.querySelector('.t-yes') as HTMLElement, () => done(true));
        const esc2 = (e: KeyboardEvent) => { if (e.code === 'Escape') { removeEventListener('keydown', esc2); if (ask.isConnected) done(false); } };
        addEventListener('keydown', esc2);
      });
    },
    close() {
      if (!live) return;
      live = false;
      removeEventListener('keydown', key);
      hud.cine = false;
      el.classList.add('out');
      hud.root.classList.add('t-off'); // (the first line spoken was printed over the button as it faded)
      setTimeout(() => { el.remove(); hud.root.classList.remove('t-off'); }, 700);
    },
  };
}
