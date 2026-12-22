// The edge arc (lane F, review M7; mossgate's threat marks): a red arc at the screen's edge on the side
// a blow is coming from, for any blow from a foe or a shot off the screen, from EDGE_LEAD (0.65 s)
// before it lands. The sim lists the blows on their way (Combat.threats); this places the arcs, and
// tells the sim what is off the screen so a quick blow from there waits out a lead (threat-logic.ts).
import * as THREE from 'three';
import './threat.css';
import type { Game } from '../game/game';
import { edgeWarn } from '../sim/combat/threat-logic';

const MAX = 4;
const v = new THREE.Vector3();

/** On the screen, by normalised device coordinates (a little inside the edge counts as off). */
export function inView(ndcX: number, ndcY: number, behind: boolean): boolean {
  return !behind && Math.abs(ndcX) < 0.9 && ndcY > -0.92 && ndcY < 0.92;
}

interface Rect { left: number; right: number; top: number; bottom: number }
/** The spot nearest (x, y), toward the middle of the screen, where a mark of this half size covers none of the boxes: the arc never lies over the quest chip. */
export function clearOf(x: number, y: number, half: number, boxes: readonly Rect[], w: number, h: number): [number, number] {
  for (let turn = 0; turn < 3; turn++) {
    const b = boxes.find((r) => x + half > r.left && x - half < r.right && y + half > r.top && y - half < r.bottom);
    if (!b) break;
    const nx = (b.left + b.right) / 2 > w / 2 ? b.left - half - 1 : b.right + half + 1, ny = (b.top + b.bottom) / 2 > h / 2 ? b.top - half - 1 : b.bottom + half + 1;
    if (Math.abs(nx - x) < Math.abs(ny - y)) x = nx; else y = ny;
  }
  return [x, y];
}

export class ThreatMarks {
  readonly root: HTMLElement;
  private marks: HTMLElement[] = [];

  constructor(private g: Game) {
    this.root = document.createElement('div');
    this.root.className = 'threats';
    this.root.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < MAX; i++) {
      const m = document.createElement('i');
      // the arc, and an arrow inside it pointing out to the blow (playtest p1: louder, so a hit from off the screen is never a surprise)
      m.innerHTML = '<b></b><svg viewBox="0 0 60 120"><path d="M14 6C40 30 48 52 48 60s-8 30-34 54c14-22 20-38 20-54S28 28 14 6z"/><path class="ch" d="M16 44 L33 60 L16 76 L20 60 Z"/></svg>';
      m.style.display = 'none';
      this.root.appendChild(m);
      this.marks.push(m);
    }
    g.ui.appendChild(this.root);
    const cam = g.gfx.camera;
    g.combat.offScreen = (x, y, z) => {
      v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
      const behind = v.z > 0;
      v.applyMatrix4(cam.projectionMatrix);
      return !inView(v.x, v.y, behind);
    };
  }

  /** Every frame, after the sim: place an arc for each blow off the screen in its last EDGE_LEAD seconds. */
  update(): void {
    const g = this.g, cam = g.gfx.camera;
    let n = 0;
    const quiet = g.paused || !!g.quests.dialog || g.systems.dead;
    if (!quiet) {
      for (const t of g.combat.threats) {
        if (n >= MAX) break;
        v.set(t.x, t.y, t.z).applyMatrix4(cam.matrixWorldInverse);
        const behind = v.z > 0;
        // direction on the screen: from the camera's view, x right and y up (behind flips the sense)
        let sx = v.x, sy = v.y;
        if (behind) { sx = -sx; sy = -sy; if (Math.abs(sx) + Math.abs(sy) < 1e-3) sy = -1; }
        v.applyMatrix4(cam.projectionMatrix);
        if (!edgeWarn(t.lands, inView(v.x, v.y, behind))) continue;
        // behind the camera with little sideways offset: show it at the bottom (the hero's back)
        let ang = Math.atan2(sy, sx);
        if (behind && Math.abs(sx) < Math.abs(v.z) * 0.15) ang = -Math.PI / 2;
        const u = 1 - Math.max(0, Math.min(1, t.lands / 0.65));
        this.show(n++, ang, u, t.big);
      }
    }
    for (let i = n; i < MAX; i++) this.marks[i].style.display = 'none';
  }

  /** half the arc's length (px) at scale 1, and the words on the glass it keeps off: read at most twice a second */
  private half = 60; private chips: Rect[] = []; private chipsAt = -1;
  private chipBoxes(): Rect[] {
    const now = performance.now();
    if (now - this.chipsAt > 500) {
      this.chipsAt = now; this.half = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) * 3.2;
      this.chips = [...this.g.ui.querySelectorAll<HTMLElement>(':scope > .tr:not(.qz-tg), :scope > .mm, :scope > .boss:not(.hide), :scope > .tg:not(.hide)')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    }
    return this.chips;
  }

  /** `angle` round the screen (0 right, pi/2 up), `urgency` 0..1. */
  private show(i: number, angle: number, urgency: number, big: boolean): void {
    const m = this.marks[i];
    const s = (big ? 1.4 : 1.1) * (0.9 + urgency * 0.6);
    const [x, y] = clearOf(innerWidth * (0.5 + Math.cos(angle) * 0.46), innerHeight * (0.5 - Math.sin(angle) * 0.42), this.half * s, this.chipBoxes(), innerWidth, innerHeight);
    m.style.display = '';
    m.style.left = `${x.toFixed(1)}px`;
    m.style.top = `${y.toFixed(1)}px`;
    m.style.opacity = (0.75 + urgency * 0.25).toFixed(2);
    m.classList.toggle('late', urgency > 0.6);
    m.style.transform = `translate(-50%,-50%) rotate(${((-angle * 180) / Math.PI).toFixed(1)}deg) scale(${s.toFixed(2)})`;
  }
}

/** Mount the edge arcs and drive them every frame. */
export function attachThreats(g: Game): ThreatMarks {
  const t = new ThreatMarks(g);
  g.onFrame.push(() => t.update());
  return t;
}
