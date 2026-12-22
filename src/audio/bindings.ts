// Sim events -> sounds. The explicit 'sfx' event always plays. Automatic sounds for other
// events are queued for one microtask: the sim emits a whole step synchronously, so if it
// also emitted an explicit sfx of the same family in that step, the automatic one is dropped
// (no double-playing, whichever order the events arrive in).

import type { AudioApi, Bus, DamageKind, EnemyState, SfxName } from '../sim/api';
import type { SoundName } from './sfx';

export type HitMaterial = 'flesh' | 'shell' | 'wood' | 'ghost';

export interface BindOpts {
  /** lets the bindings pick hit materials from the roster and place enemy sounds */
  combat?: { get(id: number): EnemyState | undefined };
  /** override the material used for hits on an enemy */
  materialOf?: (targetId: number) => HitMaterial | undefined;
}

/** families: an explicit sfx in a family suppresses automatic sounds of that family */
const FAMILY: Partial<Record<SoundName, string>> = {
  hit_flesh: 'hit', hit_shell: 'hit', hit_wood: 'hit', hit_ghost: 'hit', hit_crit: 'hit', kill: 'hit', block: 'hit', bullet_hit: 'hit', harpoon_hit: 'hit', hit_weak: 'hit',
  hurt: 'hurt', death: 'death', heal: 'heal', levelup: 'levelup',
  coin: 'coin', pickup: 'pickup', collect: 'collect', chest_open: 'pickup', loot_spill: 'coin',
  quest_start: 'quest', quest_step: 'quest', quest_done: 'quest', discover: 'discover',
  boss_roar: 'boss', boss_phase: 'boss', boss_down: 'boss',
  enemy_alert: 'alert', telegraph: 'telegraph',
  enemy_swing: 'eatk', enemy_slam: 'eatk', enemy_spit: 'eatk', enemy_zap: 'eatk', enemy_bite: 'eatk', enemy_screech: 'eatk',
  explosion: 'aoe', equip: 'equip', holster: 'equip', ui_open: 'ui', ui_close: 'ui', dive: 'water', surface: 'water', splash_big: 'water', splash_small: 'water',
  tide_bell: 'world', tide_rush: 'world', sail_catch: 'world', thunder: 'world',
};

/** roster archetype/look -> what a hit sounds like */
export function materialFor(e: { roster?: { archetype?: string; look?: string } } | undefined): HitMaterial | undefined {
  const r = e?.roster;
  if (!r) return undefined;
  const look = r.look ?? '';
  if (look === 'ghost' || look === 'wisp' || r.archetype === 'jelly') return 'ghost';
  if (look === 'golem' || look === 'sentinel' || look === 'marine' || r.archetype === 'crab') return 'shell';
  if (r.archetype === 'plant') return 'wood';
  return 'flesh';
}

function kindMaterial(kind: DamageKind): HitMaterial {
  return kind === 'blunt' || kind === 'crush' ? 'wood' : 'flesh';
}

type Pos = { x: number; y: number; z: number };

export function bindAudio(audio: AudioApi, bus: Bus, opts: BindOpts = {}): () => void {
  const play = audio.sfx as (n: SoundName, o?: { x?: number; y?: number; z?: number; vol?: number; pitch?: number }) => void;
  const explicit = new Set<string>();
  let queue: { name: SoundName; o?: { x?: number; y?: number; z?: number; vol?: number; pitch?: number } }[] = [];
  let flushing = false;
  const lastPos = new Map<number, Pos>();
  const offs: (() => void)[] = [];

  const flush = () => {
    flushing = false;
    const q = queue;
    queue = [];
    for (const it of q) {
      const fam = FAMILY[it.name];
      if (fam && explicit.has(fam)) continue;
      play.call(audio, it.name, it.o);
    }
    explicit.clear();
  };
  const schedule = () => {
    if (flushing) return;
    flushing = true;
    queueMicrotask(flush);
  };
  const auto = (name: SoundName, pos?: Pos | null, vol?: number, pitch?: number) => {
    queue.push({ name, o: { ...(pos ? { x: pos.x, y: pos.y, z: pos.z } : {}), vol, pitch } });
    schedule();
  };
  const on: Bus['on'] = (name, fn) => {
    const off = bus.on(name, fn);
    offs.push(off);
    return off;
  };
  const enemyPos = (id: number): Pos | null => {
    const e = opts.combat?.get(id);
    if (e) return e.pos;
    return lastPos.get(id) ?? null;
  };

  // ---- the explicit request: always plays
  on('sfx', (e) => {
    const fam = FAMILY[e.name];
    if (fam) explicit.add(fam);
    schedule();
    play.call(audio, e.name, { ...(e.pos ? { x: e.pos.x, y: e.pos.y, z: e.pos.z } : {}), vol: e.vol, pitch: e.pitch });
  });

  // ---- combat
  on('hit', (e) => {
    if (e.blocked) return auto('block', e.pos);
    const mat = opts.materialOf?.(e.targetId) ?? materialFor(opts.combat?.get(e.targetId)) ?? kindMaterial(e.kind);
    const ranged = e.kind === 'shot' || e.kind === 'bolt';
    if (ranged) auto('bullet_hit', e.pos);
    if (e.kind === 'shock') auto('enemy_zap', e.pos, 0.6);
    const base: SfxName = mat === 'shell' ? 'hit_shell' : mat === 'wood' ? 'hit_wood' : mat === 'ghost' ? 'hit_ghost' : 'hit_flesh';
    auto(base, e.pos, ranged ? 0.7 : 1);
    if (e.crit) auto('hit_crit', e.pos);
    else if (e.weak) auto('hit_weak', e.pos);
    if (e.killed) auto('kill', e.pos);
  });
  on('enemy:telegraph', (e) => {
    lastPos.set(e.id, { x: e.pos.x, y: e.pos.y, z: e.pos.z });
    if (e.duration >= 0.35) auto('telegraph', e.pos, 0.8);
  });
  on('enemy:attack', (e) => {
    const a = e.attackId.toLowerCase();
    const name: SfxName =
      /slam|smash|stomp|pound|flop|quake/.test(a) ? 'enemy_slam'
        : /bite|chomp|snap|pinch|peck/.test(a) ? 'enemy_bite'
          : /spit|glob|acid|lob|ink|seed/.test(a) ? 'enemy_spit'
            : /zap|shock|spark|bolt|pulse|lightning/.test(a) ? 'enemy_zap'
              : /screech|roar|howl|shriek|taunt/.test(a) ? 'enemy_screech'
                : /shot|shoot|pistol|fire|cannon/.test(a) ? 'gun_fire'
                  : 'enemy_swing';
    auto(name, enemyPos(e.id));
  });
  on('enemy:aggro', (e) => auto('enemy_alert', enemyPos(e.id), 0.8));
  on('enemy:remove', (e) => lastPos.delete(e.id));
  on('aoe', (e) => {
    if (e.kind === 'fire' && e.r >= 2.5) auto('explosion', e.pos, Math.min(1, 0.5 + e.r / 8));
    else if (e.source === 'enemy' && (e.kind === 'blunt' || e.kind === 'crush')) auto('enemy_slam', e.pos);
  });
  on('projectile:hit', (e) => {
    if (e.hitEnemy) return; // 'hit' covers it
    if (e.kind === 'bomb' || e.kind === 'cannonball') auto('explosion', e.pos, e.kind === 'bomb' ? 0.7 : 1);
    else if (e.kind === 'spit' || e.kind === 'glob' || e.kind === 'ink' || e.kind === 'waterbolt' || e.kind === 'wave') auto('splash_small', e.pos, 0.6);
    else if (e.hitWorld) auto('bullet_hit', e.pos, 0.5);
  });
  on('boss:start', () => auto('boss_roar'));
  on('boss:phase', () => auto('boss_phase'));
  on('boss:end', (e) => { if (e.won) auto('boss_down'); });

  // ---- player
  on('player:damaged', (e) => {
    if (e.amount <= 0) return;
    const frac = e.amount / Math.max(1, e.hp + e.amount);
    if (e.kind === 'drown') return auto('gasp', null, 0.7);
    auto('hurt', null, Math.min(1, 0.6 + frac * 1.5));
  });
  on('player:death', () => auto('death'));
  on('player:heal', (e) => { if (e.amount > 0) auto('heal', null, 0.7); });
  on('player:respawn', () => auto('surface', null, 0.6));
  on('player:levelup', () => auto('levelup'));

  // ---- items
  on('item:gain', (e) => { if (!e.silent) auto('pickup'); });
  on('item:equip', (e) => auto(e.id ? 'equip' : 'holster'));
  on('dollars', (e) => { if (e.amount > 0) auto('coin', null, 0.8); });
  on('loot:drop', (e) => { if (e.dollars > 0 || e.items.length) auto('loot_spill', e.pos); });

  // ---- world and quests
  on('place:discover', () => auto('discover'));
  on('quest:start', () => auto('quest_start'));
  on('quest:update', () => auto('quest_step'));
  on('quest:complete', () => auto('quest_done'));
  on('bounty:claim', () => { auto('quest_step'); auto('coin'); });
  on('happening:start', () => auto('quest_start'));
  on('happening:end', (e) => { if (e.success || e.joined) auto(e.success ? 'quest_done' : 'ui_deny'); });
  on('collect', () => auto('collect'));
  on('dialog:open', () => auto('ui_open'));
  on('dialog:close', () => auto('ui_close'));
  // ---- music by place: the audio module follows the player from region to region
  const where = audio as Partial<{ setPlace(id: string): void; setLayer(l: string): void }>;
  on('place:enter', (e) => where.setPlace?.(e.id));
  on('layer:change', (e) => {
    where.setLayer?.(e.to);
    if (e.from === 'sea' && e.to === 'deep') auto('surface');
    else if (e.from === 'deep' && e.to === 'sea') auto('dive');
  });
  on('trigger', (e) => {
    switch (e.id) {
      case 'tide:low': return auto('tide_bell', null, 0.6);
      case 'boat:launched': auto('splash_big', null, 0.7); return auto('sail_catch');
      case 'lighthouse:lit': case 'deep:arrived': case 'summit:reached': return auto('discover');
      case 'wreck:escaped': case 'skimmer:freed': return auto('quest_step');
      case 'crown:set': return auto('tide_bell');
    }
  });

  return () => offs.forEach((f) => f());
}
