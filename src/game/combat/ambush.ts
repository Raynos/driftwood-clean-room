// W9 set piece in the first minutes that is not the raid: the meadow rises up. On the way back from the crab
// meadow with Nana's four scuttlers beaten, the sand at the top of the meadow stair heaves in two places
// (a beat to read it), two Sand Scuttlers burst out in front of the hero, and when one is down the
// Golden Scuttler comes up behind them. The tracker leads some down the bank beside the stair, so it springs on any way home. Short (about 30 s), scripted, once per save (quest flag).

import * as THREE from 'three';
import { pin, TRAILS } from '../../world/layout';
import { safeZoneAt } from '../../sim/combat/safe';
import { PT } from '../../render/vfx';
import type { Game } from '../game';

export const AMBUSH_TAG = 'ambush';
const FLAG = 'setpiece_meadow_ambush';
/** the top of the meadow stair, and how near it the hero must come */
const STAIR = TRAILS.find((t) => t.id === 'meadow_stair')!;
export const AMBUSH_AT = { x: STAIR.pts[1][0], z: STAIR.pts[1][1] };
export const AMBUSH_R = 5;
/** from the stair's top toward the meadow (away from the camp) */
const AWAY = (() => { const dx = STAIR.pts[1][0] - STAIR.pts[0][0], dz = STAIR.pts[1][1] - STAIR.pts[0][1], l = Math.hypot(dx, dz); return { x: dx / l, z: dz / l }; })();
/** the camp's fire, that they carry the news back to; and how far (m) toward it they get before the sand heaves, whatever way they take (halfway review #15) */
const HOME = pin([-70, 105]);
export const AMBUSH_BACK = 4;
/** or this near (m) to the edge of the camp's peace, for one who fought close by it */
const EDGE = 4;
/** seconds the sand heaves before they come up */
export const AMBUSH_TELL = 0.9;

export interface AmbushFacts {
  x: number; y: number; z: number; mode: string; level: number; inCombat: boolean; done: boolean; firstQuest: string | null;
  /** metres nearer to the camp than when the last scuttler fell (or than the farthest they have been since) */
  back?: number;
  /** a few strides from the camp's peace, where nothing may come up */
  edge?: boolean;
  /** on Driftwood, out of reach of the camp's peace, with level sand round them to come up through */
  open?: boolean;
}

/** Pure: does the ambush start now? */
export function ambushDue(f: AmbushFacts): boolean {
  if (f.done || f.inCombat || f.mode !== 'ground' || f.level > 5) return false;
  if (f.firstQuest !== 'ready' && f.firstQuest !== 'done') return false;
  if (Math.hypot(f.x - AMBUSH_AT.x, f.z - AMBUSH_AT.z) < AMBUSH_R) return true;
  // off the stair (down the bank, round by the beach): on the way home, wherever that is
  return f.firstQuest === 'ready' && !!f.open && (f.back ?? 0) >= (f.edge ? 0.5 : AMBUSH_BACK);
}

/** Where the two come up: a fan on the far side of the hero from the camp, never on the stair; `turn` swings it round. */
export function ambushSpots(x: number, z: number, turn = 0): { x: number; z: number }[] {
  const A = awayAt(x, z);
  return [turn - 0.6, turn + 0.6].map((a) => {
    const c = Math.cos(a), s = Math.sin(a);
    const dx = A.x * c - A.z * s, dz = A.x * s + A.z * c;
    return { x: x + dx * 5.5, z: z + dz * 5.5 };
  });
}
/** how far over the hero they may come up, on the bank */
const UP = 8;
/** the fan is swung round till both have level sand to come up through */
const TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, Math.PI];
/** at the stair, toward the meadow; anywhere else, straight away from the camp */
function awayAt(x: number, z: number): { x: number; z: number } {
  if (Math.hypot(x - AMBUSH_AT.x, z - AMBUSH_AT.z) < AMBUSH_R + 1) return AWAY;
  const dx = x - HOME[0], dz = z - HOME[1], l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
}

type Stage = 'idle' | 'tell' | 'fight' | 'golden' | 'over';

export class MeadowAmbush {
  stage: Stage = 'idle';
  private t = 0;
  private spots: { x: number; y: number; z: number }[] = [];
  private ids: number[] = [];
  private v = new THREE.Vector3();
  private checkT = 0;

  constructor(private g: Game) {}

  update(raw: number): void {
    const g = this.g, P = g.player.pos;
    if (this.stage === 'idle') {
      if ((this.checkT -= raw) > 0) return;
      this.checkT = 0.1; // (the bank is eight strides wide at a run)
      if (g.quests.flag(FLAG)) { this.stage = 'over'; return; }
      const first = g.quests.quests().find((q) => q.id === 'mq01_ashore')?.state ?? null, home = Math.hypot(P.x - HOME[0], P.z - HOME[1]);
      this.far = first === 'ready' ? Math.max(this.far, home) : 0;
      if (!ambushDue({ x: P.x, y: P.y, z: P.z, mode: g.player.mode, level: g.progress.sheet.level, inCombat: g.combat.inCombat, done: false, firstQuest: first, back: this.far - home, edge: !!safeZoneAt(P.x, P.y, P.z, EDGE), open: home < 60 && this.far - home >= 0.5 && this.open(P) })) return;
      this.begin();
      return;
    }
    if (this.stage === 'over') return;
    this.t += raw;
    // the hero ran off or went down: the meadow settles (no reward, the flag stays: it was seen)
    if (!g.player.alive || Math.hypot(P.x - this.at.x, P.z - this.at.z) > 40) { g.combat.clearTag(AMBUSH_TAG); this.stage = 'over'; return; }
    if (this.stage === 'tell') {
      // the sand heaves where they will come up
      for (const s of this.spots) if (Math.random() < raw * 14) g.vfx.dust(s.x + (Math.random() - 0.5), s.y, s.z + (Math.random() - 0.5), 3, 0.3);
      if (this.t >= AMBUSH_TELL) this.erupt();
      return;
    }
    const alive = this.ids.filter((id) => g.combat.get(id)?.alive).length;
    if (this.stage === 'fight' && alive <= 1) this.golden();
    else if (this.stage === 'golden' && alive === 0) {
      this.stage = 'over';
      g.bus.emit('toast', { text: 'The meadow is quiet again', kind: 'good' });
      g.bus.emit('sfx', { name: 'quest_step' });
    }
  }

  /** the farthest from the camp since the last scuttler fell */
  private far = 0;
  /** where it was sprung, and which way is away from the camp there */
  private at = { x: 0, z: 0 };
  private open(P: THREE.Vector3): boolean {
    return !safeZoneAt(P.x, P.y, P.z) && this.turnAt(P) !== null;
  }
  /** which way round the hero the two can come up: on sand near their height (or on the bank over them), dry, and out of the camp; null: nowhere here */
  private turnAt(P: THREE.Vector3): number | null {
    const w = this.g.world;
    const fits = (up: number) => TURNS.find((t) => ambushSpots(P.x, P.z, t).every((s) => {
      const y = w.groundAt(s.x, s.z, P.y + up);
      return y - P.y > -2.6 && y - P.y < up && y > w.sea.level + 0.2 && !safeZoneAt(s.x, y, s.z, 0.5);
    }));
    return fits(2.6) ?? fits(UP) ?? null;
  }

  private begin(): void {
    const g = this.g, P = g.player.pos;
    this.at = { x: P.x, z: P.z };
    g.quests.setFlag(FLAG, true);
    this.stage = 'tell'; this.t = 0;
    this.spots = ambushSpots(P.x, P.z, this.turnAt(P) ?? 0).map((s) => {
      const y = g.world.groundAt(s.x, s.z, P.y + UP);
      return { x: s.x, y: Number.isFinite(y) && Math.abs(y - P.y) < UP ? y : P.y, z: s.z };
    });
    g.bus.emit('toast', { text: 'Ambush!', kind: 'title' });
    g.bus.emit('sfx', { name: 'enemy_alert', pos: P.clone() });
    g.cam.shake(0.3);
    for (const s of this.spots) g.vfx.p(PT.ring, s.x, s.y + 0.12, s.z, 0, 0, 0, AMBUSH_TELL, 0xffb84a, 0.3, 1.6);
  }

  private erupt(): void {
    const g = this.g, lvl = Math.max(1, Math.min(3, g.progress.sheet.level));
    this.stage = 'fight';
    for (const s of this.spots) {
      const e = g.combat.spawn('sandCrab', s.x, s.y + 0.2, s.z, { level: lvl, tag: AMBUSH_TAG, aggro: true, leash: 30 });
      this.ids.push(e.id);
      g.vfx.dust(s.x, s.y, s.z, 14, 0.6);
      g.vfx.burst(this.v.set(s.x, s.y + 0.3, s.z), { type: PT.diamond, n: 10, color: 0xe8d39a, color2: 0xc8b070, speed: [3, 7], up: 5, life: [0.4, 0.8], size: [0.08, 0.16], sizeEnd: 0.02, gravity: 16, additive: false });
    }
    g.cam.shake(0.4);
    g.bus.emit('sfx', { name: 'enemy_screech', pos: g.player.pos.clone(), pitch: 1.2 });
  }

  private golden(): void {
    const g = this.g, P = g.player.pos, lvl = Math.max(1, Math.min(3, g.progress.sheet.level));
    this.stage = 'golden';
    const A = awayAt(P.x, P.z), x = P.x + A.x * 7, z = P.z + A.z * 7, gy = g.world.groundAt(x, z, P.y + UP);
    const y = Number.isFinite(gy) && Math.abs(gy - P.y) < UP ? gy : P.y;
    const e = g.combat.spawn('sandCrab', x, y + 0.2, z, { level: lvl, rare: true, tag: AMBUSH_TAG, aggro: true, leash: 30 });
    this.ids.push(e.id);
    g.vfx.dust(x, y, z, 22, 0.9);
    g.vfx.p(PT.ring, x, y + 0.15, z, 0, 0, 0, 0.6, 0xffd84a, 0.4, 4);
    g.vfx.burst(this.v.set(x, y + 0.4, z), { type: PT.star, n: 12, color: 0xffd84a, color2: 0xffffff, speed: [3, 8], up: 5, life: [0.4, 0.8], size: [0.12, 0.24], sizeEnd: 0, gravity: 10 });
    g.bus.emit('toast', { text: 'The Golden Scuttler!', kind: 'title' });
    g.bus.emit('sfx', { name: 'enemy_alert', pos: this.v.clone(), pitch: 0.8 });
    g.cam.shake(0.45);
  }
}
