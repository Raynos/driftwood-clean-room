// The fair-fight bot: a hero of the right level against a camp, an elite or a boss, played as a person with a phone
// plays it. It does not model the hero: it is the hero. The body is the game's PlayerController in the game's
// physics (its run, its swim, its roll and its shorter dash under water, its roots, its jumps), the sword is the
// game's Fighter (data/moves.ts), and the health, the heals and the wait between them are the game's Progress. All
// the bot brings is hands: where the stick points, and when a button goes down.
//
// How good the hands are is `skill`, the chance it reads a tell. A tell it reads it answers:
//   a blow, by a roll pressed about HAND.lead before it lands (give or take HAND.jitter), sideways, on level ground;
//   a slam's shockwave, by a jump; a diving flyer, by a heavy; burning ground, by walking out of it.
// A tell it misses, it swings through. Skill 0 is a masher. It sees nothing sooner than HAND.react after a tell
// begins, changes its mind about where to walk every HAND.think, and taps attack every HAND.tap.
// Deterministic for a seed (enemy ids reset per fight).
//
// (Before V3 this file simulated a hero of its own, who lunged in no time, dashed 5.5 m under water where the game
// gives 4.2, drank three coconuts in one breath and never ran out of air. Its Pearl Warden could be beaten; the
// game's was 0 of 8. Never give the bot a number of its own again.)
//
// Used by tests/combat-balance.test.ts, tests/combat-boss-rubric.test.ts and tools/bots/duel.ts. Call
// useFairWorld() once, with the game's solids (tests/world-solids.ts), first.

import { Vector3 } from 'three';
import type { EnemyId } from '../../data/roster';
import type { Affix, SimContext, SpawnOpts } from '../api';
import type { ItemId, MeleeId } from '../../data/items';
import type { DifficultyId } from '../../data/difficulty';
import { xpToNext } from '../../data/balance';
import { emptyIntent, PLAYER_TUNING, PlayerController } from '../../game/player';
import { SYSTEMS_TUNING } from '../../game/systems';
import type { Physics } from '../../game/physics';
import { Fighter, type FighterInput } from '../../game/combat/fighter';
import { hitStop } from '../../game/combat/feel';
import { GULL, SetPieces, gullDeckW } from '../../game/setpieces';
import { createProgress } from '../progress';
import { EventBus } from '../bus';
import { rng } from '../../world/noise';
import { Env } from '../../world/env';
import { GameWorld } from '../../world/world';
import type { Terrain } from '../../world/terrain';
import { createCombat, type Combat } from './index';
import { calmWorld, lowTide, mockQuests } from './testkit';
import { resetEnemyIds, type Enemy } from './enemy';
import { MOLTEN_TRAIL, applyAffix } from './affix';
import { campFor } from './fairspot';
import { ENCOUNTERS, EncounterRunner, encounterTag } from '../quests/encounters';
import { INTERACTABLES } from '../quests/content/interactables';
import { snap } from '../quests/positions';
import type { SlotDef } from './types';

/** the player's hands and eyes, in seconds (a decent player on a phone, not a speedrunner) */
export const HAND = {
  /** a tell younger than this has not been seen yet */
  react: 0.25,
  /** how long before the blow the roll is pressed, and how far off that is (one standard deviation) */
  lead: 0.16, jitter: 0.09,
  /** between two changes of mind about where to walk */
  think: 0.1,
  /** between two taps of the attack button */
  tap: 0.18,
  /** health share under which it reaches for a coconut, and the time that takes */
  drinkAt: 0.4, drink: 0.35,
} as const;

export interface Lair {
  x: number; y: number; z: number;
  swim?: boolean; lowTide?: boolean; opts?: SpawnOpts;
  /** Captain Scuttle's real floor: the Grinning Gull under sail, her crew aboard; the hero climbs over the net */
  ship?: boolean;
  /** where the hero walks in (default 8 m off) */
  from?: readonly [number, number, number];
  /** the wild ones who live by it, and join in as they would */
  near?: readonly { id: EnemyId; x: number; y: number; z: number; level: number }[];
}

export interface FightOpts {
  defId: EnemyId;
  level: number;
  skill: number;
  seed?: number;
  /** one affixed elite of the kind instead of the camp */
  elite?: Affix;
  /** the hero stands on the beach by the water (fish leap) */
  ashore?: boolean;
  /** give up after (s), or after this many falls */
  maxT?: number;
  maxDeaths?: number;
  /** a boss in its lair instead of a camp (adds it calls are fought too; a fall wipes the fight) */
  lair?: Lair;
  /** one of the story's own fights (quests/encounters.ts) at this interactable, wave by wave, as the game runs it */
  story?: { id: string; at: string };
  /** coconuts in the pack at the start of each try */
  heals?: number;
  weapon?: MeleeId;
  /** charms worn (none by default) */
  charms?: readonly ItemId[];
  difficulty?: DifficultyId;
  /** a second weapon it swaps to and back, for the swap strike, when the wait is over */
  second?: MeleeId;
  /** print a log of the fight */
  trace?: boolean;
}

export interface FightResult {
  won: boolean;
  /** seconds of the whole fight, and of its last try (the freeze on each blow counted) */
  t: number;
  tryT: number;
  deaths: number;
  /** lowest hp seen, share of max */
  low: number;
  /** total damage taken, share of max hp */
  taken: number;
  maxHit: number;
  foes: number;
  rolls: number;
  /** coconuts drunk */
  drunk: number;
  /** blows met by a roll, perfect ones, foes broken, finishers landed (all tries) */
  evades: number; perfects: number; breaks: number; finishers: number;
  /** what each press became, by move id */
  used: Record<string, number>;
  /** wind-ups seen, by attack id */
  tells: Record<string, number>;
  /** damage taken by the attack that dealt it (share of max hp) */
  by: Record<string, number>;
  /** the boss's health share at each fall */
  left: number[];
  /** times the hero went over the ship's side, and the boss's health just before each */
  overboard: number[];
  /** seconds the boss stood outside the ship's rail */
  astray: number;
}

let WORLD: { T: Terrain; physics: Physics } | null = null;
/** The land and every solid the browser builds: every fight after this is fought on it. */
export function useFairWorld(T: Terrain, physics: Physics): void { WORLD = { T, physics }; }

export function fight(o: FightOpts): FightResult | null {
  if (!WORLD) throw new Error('useFairWorld() first');
  resetEnemyIds(); // (ids seed an enemy's strafe side, spread and affix: the same fight whatever ran before)
  const { T, physics } = WORLD, seed = o.seed ?? 1;
  const env = new Env(), world = new GameWorld(env, T);
  world.solids = physics;
  calmWorld(world);
  const bus = new EventBus(), ctx = { bus, world, rand: rng(seed * 7919 + 17), quests: mockQuests() } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const P = new PlayerController({ world, physics, bus, progress }); ctx.player = P;
  P.emitSfx = false;
  const combat = createCombat(ctx) as Combat; ctx.combat = combat;
  combat.naturalSpawns = false;
  // the hero of that level: its own sword tier, and the breather once the story has given it
  for (let l = 1; l < o.level; l++) progress.addXp(xpToNext(l));
  progress.take('coconut', progress.count('coconut'));
  if (o.level >= 6) progress.give('breather', 1, true);
  if (o.weapon && o.weapon !== 'driftSword') { progress.give(o.weapon, 1, true); progress.equip('melee', o.weapon); }
  if (o.second) progress.give(o.second, 1, true);
  for (const c of o.charms ?? []) progress.give(c, 1, true);
  if (o.difficulty) combat.setDifficulty(o.difficulty);
  const sheet = progress.sheet;

  const S = o.story && ENCOUNTERS.find((e) => e.id === o.story!.id), spot = S && INTERACTABLES.find((i) => i.id === o.story!.at);
  if (o.story && (!S || !(spot || S.spot))) throw new Error(`no story fight ${o.story.id} at ${o.story.at}`);
  const own = S?.spot ?? spot?.at, sp = own && snap(world, own);
  const L = o.lair ?? (sp && { x: sp.x, y: sp.y, z: sp.z, swim: world.inWater(sp.x, sp.y + 1.5, sp.z), from: [sp.x, sp.y, sp.z + 3.5] as const });
  let r = (seed * 7919 + 17) % 233280;
  const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const found = L ? { camp: [] as SlotDef[], at: new Vector3(...(L.from ?? [L.x, L.y, L.z + 8])) } : campFor({ world }, o.defId, !!o.ashore);
  if (!found) return null;
  const { camp, at } = found;
  const swim = L ? !!L.swim : camp[0].habitat === 'water' && !o.ashore;
  if (L && !L.swim) { const g = world.groundAt(at.x, at.z, at.y + 3); if (Number.isFinite(g)) at.y = g; }
  if (L?.lowTide) lowTide(world);
  const lx = L ? L.x : camp[0].x, lz = L ? L.z : camp[0].z;
  P.teleport(at.x, at.y + (swim ? 0 : 0.1), at.z, Math.atan2(lx - at.x, lz - at.z));

  // ---- the ship, stepped as game.ts steps it, with the quest at the captain
  let sp0: SetPieces | null = null;
  const board = (): void => { sp0!.gullToWorld(GULL.boardSpot, at); P.teleport(at.x, at.y, at.z, sp0!.gull.yaw); };
  if (L?.ship) {
    env.step(seed * 11); // (she has sailed on: another stretch of her route for every seed)
    Object.assign(ctx.quests, { questState: (id: string) => (id === 'mq09_gull' ? { state: 'active', step: 1 } : { state: 'locked', step: 0 }) });
    const systems = { boat: null, dead: false, prompt: null, boatInput: { throttle: 0, steer: 0, boost: false } } as unknown as ConstructorParameters<typeof SetPieces>[0]['systems'];
    sp0 = new SetPieces({ world, physics, bus, player: P, progress, combat, quests: ctx.quests, systems, rand });
    for (let i = 0; i < 2; i++) { physics.update(1 / 60); sp0.preStep(1 / 60); sp0.step(1 / 60); }
    P.teleport(sp0.gull.pos.x, sp0.gull.pos.y + 30, sp0.gull.pos.z, 0);
    sp0.step(1 / 60);
    board();
  }

  const gauss = () => (rand() + rand() + rand() + rand() - 2) * 1.73; // about N(0, 1)

  // ---- what happened
  let clock = 0, tryT = 0, frozen = 0, taken = 0, maxHit = 0, low = 1, deaths = 0, rolls = 0, drunk = 0, evades = 0, breaks = 0, finishers = 0;
  const overboard: number[] = []; let overT = 0, astray = 0;
  const tells: Record<string, number> = {}, by: Record<string, number> = {}, left: number[] = [];
  const atkOf = new Map<number, string>(), tellAt = new Map<number, number>();
  const pct = (x: number) => (x * 100).toFixed(0) + '%';
  const log = (m: string) => { if (o.trace) console.log(`  t${clock.toFixed(2)} ${m}`); };
  const foes: Enemy[] = [];
  bus.on('enemy:telegraph', (ev) => {
    if (ev.attackId.includes(':')) return;
    tells[ev.attackId] = (tells[ev.attackId] ?? 0) + 1; atkOf.set(ev.id, ev.attackId); tellAt.set(ev.id, clock);
    log(`tell ${ev.attackId} ${ev.duration.toFixed(2)}s, ${ev.pos.distanceTo(P.pos).toFixed(1)} m off`);
  });
  bus.on('boss:phase', (ev) => log(`phase ${ev.phase}`));
  const hurt = combat.hurtPlayer.bind(combat);
  combat.hurtPlayer = (amount, kind, srcId, srcPos, knock, evadable = true) => {
    const dealt = hurt(amount, kind, srcId, srcPos, knock, evadable);
    if (dealt > 0) {
      const f = combat.get(srcId) as Enemy | undefined, share = dealt / sheet.maxHp;
      const k = (!evadable ? `hazard:${kind}` : f && srcPos !== f.pos ? `shot:${atkOf.get(srcId) ?? kind}` : f?.cur?.id ?? kind) + (f && f !== foes[0] && L && !S ? '(add)' : '');
      by[k] = (by[k] ?? 0) + share;
      taken += share; maxHit = Math.max(maxHit, share);
      log(`HIT ${k} ${pct(share)}, ${pct(sheet.hp / sheet.maxHp)} left`);
    }
    return dealt;
  };

  // ---- the foes
  let story: EncounterRunner | null = null, storyEnd: 'won' | 'lost' | null = null;
  const callStory = (): void => { if (S?.on) bus.emit('interact', { id: o.story!.at } as never); };
  if (S) {
    story = new EncounterRunner({ ctx, wants: (e) => e === S && storyEnd === null, questOn: () => true, at: () => sp! });
    bus.on('trigger', (ev) => { if (ev.id === `${S.id}:beaten`) storyEnd = 'won'; });
    bus.on('enemy:spawn', (ev) => { const e = combat.get(ev.id) as Enemy | undefined; if (e?.tag === encounterTag(S.id)) foes.push(e); });
    callStory();
  } else if (sp0) {
    foes.push(combat.enemies.find((e) => e.defId === o.defId) as Enemy);
  } else if (L) {
    foes.push(combat.spawn(o.defId, L.x, L.y, L.z, L.opts) as Enemy);
    for (const q of L.near ?? []) (combat.spawn(q.id, q.x, q.y, q.z, { level: q.level }) as Enemy).vars.near = 1;
  }
  else for (const q of o.elite ? camp.slice(0, 1) : camp) {
    const e = combat.spawn(o.defId, q.x, q.y, q.z, { level: o.level, elite: !!o.elite }) as Enemy;
    if (o.elite && e.affix !== o.elite) {
      // the affix is picked from the id: set the one asked for
      e.baseSpeed = e.speedMul = 1; e.cdMul = 1; e.vars.ward = 0; e.trail = null;
      applyAffix(e, o.elite);
      if (o.elite === 'molten') e.trail = MOLTEN_TRAIL;
      e.armAffix();
    }
    foes.push(e);
  }
  const boss = foes[0] as Enemy | undefined, tag = S ? encounterTag(S.id) : boss!.tag ?? `boss:${boss!.id}`;
  /** how much of the fight is left: the boss's health, or the wave's */
  const share = (): number => (S ? foes.reduce((a, e) => a + (e.alive ? e.hp / e.maxHp : 0), 0) / Math.max(1, foes.length) : boss!.hp / boss!.maxHp);
  const over = (): boolean => (S ? storyEnd !== null : !foes.some((e) => e.alive));
  /** the boss's adds join the fight: target them too */
  const hostile = (): Enemy[] => (L ? combat.enemies.filter((q) => q.alive && (q === boss || q.tag === tag || (q.aggro && !!q.vars.near) || (sp0 && q.aggro && q.tag?.startsWith('gull')))) : foes);
  progress.give('coconut', o.heals ?? 0, true);
  progress.restore();

  // ---- the hands
  const I = emptyIntent();
  const F: FighterInput = { light: false, heavy: false, skill: false, swap: false, held: false, moveX: 0, moveZ: 0, camYaw: 0, can: true, aiming: false };
  const fighter = new Fighter(P, combat, progress, world);
  // the bodies' freeze on a blow holds the whole sim: it is time the player lives through
  bus.on('hit', (h) => {
    if (h.kind === 'fire' || h.kind === 'poison' || h.blocked) return;
    const e = combat.get(h.targetId);
    frozen = Math.max(frozen, hitStop({ amount: h.amount, maxHp: e?.maxHp ?? 1, crit: h.crit, killed: h.killed, boss: !!e?.boss, melee: h.kind === 'slash' || h.kind === 'blunt' || h.kind === 'pierce', heavy: !!fighter.move?.heavy }));
    if (h.kind === 'slash' || h.kind === 'blunt' || h.kind === 'pierce') fighter.landed();
  });
  bus.on('player:evade', (ev) => { evades++; if (fighter.evaded(ev.fromId)) log('PERFECT'); });
  bus.on('enemy:trick', (ev) => { if (ev.what === 'break') breaks++; else if (ev.what === 'finish') finishers++; if (ev.what === 'break' || ev.what === 'finish' || ev.what === 'open') log(ev.what.toUpperCase()); });
  const decided = new Map<string, boolean>();
  const read = (key: string): boolean => { let go = decided.get(key); if (go === undefined) { go = rand() < o.skill; decided.set(key, go); } return go; };
  const want = { x: 0, z: 0, v: 0, sprint: false };
  let roll: { at: number; x: number; z: number } | null = null;
  let jumpAt = -1, swatAt = -1, tapT = 0, thinkT = 0, drinkAt = -1, fleeing = false, waitT = 0, holdFrom = -1;
  let breath = sheet.breathMax, drownT = 0, side = 1, veerT = 0, stuckT = 0;
  const lastP = P.pos.clone(), c = new Vector3();
  /** ground the hero has read as burning and keeps out of */
  const avoided = (x: number, y: number, z: number): boolean => {
    for (const h of combat.hazards) if (h.remaining > 0 && decided.get('h' + h.id) && Math.hypot(x - h.pos.x, z - h.pos.z) <= h.r + 0.7 && Math.abs(y - h.pos.y) < h.r + 2) return true;
    return false;
  };
  const dt = 1 / 60, maxT = o.maxT ?? 150;

  while (!over() && clock < maxT) {
    clock += dt; tryT += dt;
    if (story) {
      const was = story.active;
      story.step(dt);
      // an ambush nobody waits for is over when it has nobody left (or the hero fell in it)
      if (S!.on && was && !story.active) storyEnd = P.alive ? 'won' : 'lost';
    }
    if (!P.alive) {
      // a fall: the boss is whole again (bosses.ts keep), and the hero comes back with a full pack
      deaths++; left.push(share());
      log(`DOWN, the boss at ${pct(share())}`);
      if (S?.on) { storyEnd = 'lost'; break; }
      if (S) foes.length = 0;
      if (deaths >= (o.maxDeaths ?? 12)) break;
      combat.step(dt);
      progress.give('coconut', Math.max(0, (o.heals ?? 0) - progress.count('coconut')), true);
      if (sp0) board();
      P.respawn(at.x, at.y + (swim ? 0 : 0.1), at.z, 0);
      fighter.drop(); roll = null; jumpAt = swatAt = drinkAt = -1; decided.clear(); breath = sheet.breathMax; tryT = 0;
      continue;
    }
    low = Math.min(low, sheet.hp / sheet.maxHp);
    I.jumpPressed = I.dodgePressed = I.jumpHeld = false;
    F.light = F.heavy = F.skill = F.swap = false;
    const inSwim = P.mode === 'swim';
    const e = nearest(hostile(), P.pos, c);
    const dx = e ? c.x - P.pos.x : 0, dz = e ? c.z - P.pos.z : 1, dh = Math.hypot(dx, dz) || 1e-3, dy = e ? c.y - (P.pos.y + 1) : 0;
    const reach = e ? partRadius(e, c) + 1.5 : 1;

    // ---- read the tells
    if (P.grounded && !P.dodging && jumpAt < 0) for (const ring of combat.shockwaves) {
      if (ring.hit) continue;
      const gap = Math.hypot(P.pos.x - ring.pos.x, P.pos.z - ring.pos.z) - ring.r;
      if (gap > 0 && gap < ring.speed * 0.14 + ring.width + P.radius && read('r' + ring.id)) jumpAt = clock + Math.max(0, gauss() * 0.03);
    }
    if (!roll && !P.dodging) for (const th of combat.threats) {
      const src = th.src >= 0 ? combat.get(th.src) : undefined;
      // (one tell, one read: the tell names the blow. Its landing time must not: a charge that homes in keeps changing
      // it, and every change would be another chance to notice. A volley of shots is one read too.)
      const key = src ? `${th.src}:${tellAt.get(src.id) ?? 0}` : `shot:${Math.round(clock * 1.5)}`;
      if (!read(key)) continue;
      if (src && clock - (tellAt.get(src.id) ?? 0) < HAND.react) continue;
      // a flyer diving in: stand and meet it with the heavy (knocks it out of the sky)
      if (src && src.flyer && !src.boss && src.cur?.fx === 'dash') { if (th.lands <= 0.3 && swatAt < 0) swatAt = clock; continue; }
      if (th.lands > HAND.lead + 0.1) continue;
      // a slam's shockwave is jumped, not rolled (unless the hero is under the slam itself)
      if (src?.cur?.fx === 'ring' && !inSwim && Math.hypot(P.pos.x - src.aim.x, P.pos.z - src.aim.z) > (src.cur.inner ?? 0) + P.radius + 0.3) continue;
      const way = pickRoll(P, world, th.x, th.z, rand() < 0.5 ? 1 : -1, inSwim, avoided);
      roll = { at: clock + Math.max(0, th.lands - HAND.lead + gauss() * HAND.jitter), x: way.x, z: way.z };
      holdFrom = th.src;
      break;
    }

    // ---- where to walk
    if ((thinkT -= dt) <= 0) {
      thinkT = HAND.think;
      want.x = want.z = want.v = 0; want.sprint = false; fleeing = false;
      for (const h of combat.hazards) {
        if (h.remaining <= 0 || (h.sphere && !inSwim)) continue;
        const hx = P.pos.x - h.pos.x, hz = P.pos.z - h.pos.z, hd = Math.hypot(hx, hz);
        if (hd > h.r + 0.8 || Math.abs(P.pos.y - h.pos.y) > h.r + 1) continue;
        // (one read per foe's patch of ground every 2 s, not per ember: a player sees the fire, not the pieces)
        const go = read('h' + h.owner + ':' + Math.floor(clock / 2));
        decided.set('h' + h.id, go);
        if (go && !fleeing) { fleeing = true; want.x = hd > 1e-3 ? hx / hd : 1; want.z = hd > 1e-3 ? hz / hd : 0; }
      }
      if (!fleeing && e) {
        // having rolled out of a blow, don't walk back into it while it is still swinging (pulses, coils, flurries)
        const hold = e.id === holdFrom && (e.ai === 'windup' || e.ai === 'attack') && e.cur?.fx !== 'dash' && e.cur?.fx !== 'leap';
        if (!hold) holdFrom = -1;
        const ux = dx / dh, uz = dz / dh;
        // standing on something with the foe at its foot: step down to it
        const above = !inSwim && dy < -2.2;
        if (!hold && (dh > reach || above)) {
          if (waitT < 1.5 && avoided(P.pos.x + ux * 1.5, P.pos.y, P.pos.z + uz * 1.5)) waitT += HAND.think;
          else { want.x = ux; want.z = uz; want.sprint = dh > 12; }
          // going nowhere: hop, and go round the thing in the way
          if ((stuckT += HAND.think) > 0.8) {
            if (P.pos.distanceTo(lastP) < 0.5) { side = -side; veerT = 1; if (!inSwim) jumpAt = clock; }
            lastP.copy(P.pos); stuckT = 0;
          }
        }
        if (inSwim) want.v = Math.max(-1, Math.min(1, dy / 2));
        if (veerT > 0) {
          veerT -= HAND.think;
          const cs = Math.cos(1.1 * side), sn = Math.sin(1.1 * side), x = want.x;
          want.x = x * cs - want.z * sn; want.z = x * sn + want.z * cs;
        }
      }
      if (breath < 3) want.v = 1; // (no breather yet: up for air)
    }
    I.moveX = want.x; I.moveZ = want.z; I.vertical = want.v; I.sprint = want.sprint;
    I.camYaw = F.camYaw = Math.atan2(dx, dz); I.camPitch = -0.16;

    // ---- the buttons
    if (roll && clock >= roll.at) { I.dodgePressed = true; I.moveX = roll.x; I.moveZ = roll.z; I.vertical = 0; roll = null; }
    if (jumpAt >= 0 && clock >= jumpAt) { I.jumpPressed = true; jumpAt = -1; }
    if (drinkAt < 0 && sheet.hp < sheet.maxHp * HAND.drinkAt && progress.has('coconut') && !(progress.cooldownOf('coconut') > 0)) drinkAt = clock + HAND.drink;
    if (drinkAt >= 0 && clock >= drinkAt) { drinkAt = -1; if (progress.consume('coconut')) { drunk++; log('drinks'); } }
    if (swatAt >= 0) { F.heavy = true; swatAt = -1; tapT = 0.5; }
    else if ((tapT -= dt) <= 0 && e && !fleeing && !roll && dh < reach + 1.4 && Math.abs(dy) < 2.3 + (e ? partRadius(e, c) : 0)) {
      tapT = HAND.tap; waitT = 0;
      if (fighter.skillCd <= 0 && rand() < 0.15) F.skill = true; else if (o.second && fighter.swapCd <= 0 && rand() < 0.2) F.swap = true; else F.light = true;
    }

    // ---- the game, one step, in game.ts order
    env.step(dt);
    if (sp0) { physics.update(dt); sp0.preStep(dt); }
    const was = P.dodging;
    P.step(dt, I);
    if (P.dodging && !was) { rolls++; log('roll'); }
    progress.step(dt);
    combat.step(dt);
    if (sp0) {
      sp0.step(dt);
      if (P.alive && P.mode === 'swim') {
        // over the side. In the game that is a swim, the boat and the net again; here a wait, and then the net
        if (overT === 0) { overboard.push(boss!.hp / boss!.maxHp); log(`OVERBOARD, the boss at ${pct(boss!.hp / boss!.maxHp)}`); }
        if ((overT += dt) > 12) { board(); overT = 0; log(`aboard again, the boss at ${pct(boss!.hp / boss!.maxHp)}`); }
      } else if (P.grounded) overT = 0;
      const l = sp0.gullToLocal(boss!.pos, c);
      if (boss!.alive && Math.abs(l.x) > gullDeckW(l.z) / 2 - 0.1) astray += dt;
    }
    // breath, as systems.ts spends it
    if (P.submerged && !progress.has('breather')) {
      breath = Math.max(0, breath - dt);
      if (breath <= 0 && (drownT -= dt) <= 0) { drownT = SYSTEMS_TUNING.drownEvery; P.takeDamage(sheet.maxHp * SYSTEMS_TUNING.drownDamage, 'drown'); }
    } else breath = Math.min(sheet.breathMax, breath + (sheet.breathMax / SYSTEMS_TUNING.breathRefill) * dt);
    F.moveX = I.moveX; F.moveZ = I.moveZ;
    fighter.update(dt, dt, F);
    clock += frozen; tryT += frozen; frozen = 0;
    if (o.trace && Math.floor(clock / 5) !== Math.floor((clock - dt) / 5)) log(`hero (${P.pos.x.toFixed(1)}, ${P.pos.y.toFixed(1)}, ${P.pos.z.toFixed(1)}) ${P.mode} ${pct(sheet.hp / sheet.maxHp)}; ` + hostile().map((f) => `${f.defId} ${f.ai} ${pct(f.hp / f.maxHp)} (${f.pos.x.toFixed(1)}, ${f.pos.y.toFixed(1)}, ${f.pos.z.toFixed(1)})`).join('; '));
  }
  (P as unknown as { mover: { dispose(): void } }).mover.dispose();
  sp0?.dispose();
  return { won: S ? storyEnd === 'won' : !foes.some((e) => e.alive), t: clock, tryT, deaths, low, taken, maxHit, foes: foes.length, rolls, drunk, evades, perfects: fighter.perfects, breaks, finishers, used: fighter.used, tells, by, left, overboard, astray };
}

/** Sideways to the blow, the way with level ground under it (a player doesn't roll off a ledge). */
function pickRoll(P: PlayerController, w: GameWorld, fx: number, fz: number, side: number, swim: boolean, avoided: (x: number, y: number, z: number) => boolean): { x: number; z: number } {
  const dx = P.pos.x - fx, dz = P.pos.z - fz, d = Math.hypot(dx, dz) || 1, D = PLAYER_TUNING.dodgeDist, H = Math.PI / 4;
  let best = -Infinity;
  const out = { x: dx / d, z: dz / d };
  for (const [k, pref] of [[2, 2], [-2, 1.8], [1, 1.2], [-1, 1.1], [0, 0.6], [3, 0.3], [-3, 0.2]] as const) {
    const a = k * H * side, px = (dx * Math.cos(a) - dz * Math.sin(a)) / d, pz = (dx * Math.sin(a) + dz * Math.cos(a)) / d;
    let score: number = pref;
    if (!swim) {
      const x = P.pos.x + px * D * 0.64, z = P.pos.z + pz * D * 0.64, g = w.groundAt(x, z, P.pos.y + 1.5);
      if (!Number.isFinite(g) || w.sea.inWater(x, g + 0.9, z)) score -= 10;
      else score -= Math.abs(g - P.pos.y) * 1.5;
      const end = w.groundAt(P.pos.x + px * D, P.pos.z + pz * D, P.pos.y + 2);
      if (Number.isFinite(end) && P.pos.y - end > 2.5) score -= (P.pos.y - end) * 2;
      if (avoided(x, P.pos.y, z)) score -= 2;
    }
    if (score > best) { best = score; out.x = px; out.z = pz; }
  }
  return out;
}

/** the radius of the part aimed at (or of the body) */
function partRadius(e: Enemy, at: Vector3): number {
  for (const p of e.parts) if (p.alive && p.pos.distanceTo(at) < 0.01) return p.radius;
  return e.radius;
}

/** The nearest thing that may be hurt right now: a foe's body, or a living part where only its parts take harm. */
function nearest(foes: readonly Enemy[], p: Vector3, out: Vector3): Enemy | null {
  let best: Enemy | null = null, bd = Infinity;
  const mid = new Vector3();
  for (const e of foes) {
    if (!e.hittable) continue;
    const spots = e.defId === 'oldHunger' ? e.parts.filter((q) => q.alive).map((q) => q.pos) : [];
    if (!spots.length) spots.push(e.centre(mid));
    for (const q of spots) {
      const d = Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(q.y - p.y - 1) * 0.5;
      if (d < bd) { bd = d; best = e; out.copy(q); }
    }
  }
  return best;
}
