// Fair-fight bot: a band-appropriate hero (level, sword tier) against a whole camp as the spawner lays it out (or one
// affixed elite of the kind, or a boss in its lair), playing like a person with a phone: runs in, swings the
// Driftwood Sword combo (lunge and active frames as actions.ts), and reads each tell with probability `skill`:
//   rolls a blow about to land (the real roll: 5.5 m over 0.42 s, 0.3 s of i-frames, 0.7 s cooldown, not while
//   rooted), sideways onto level ground; jumps a slam's shockwave; meets a diving flyer with the heavy (the swat);
//   walks out of burning ground; doesn't walk back into a blow still swinging.
// Skill 0 is a masher who never does any of it. Deterministic for a seed (enemy ids reset per fight).
// Used by tests/combat-balance.test.ts and for balance scripts (npx tsx).

import { Vector3 } from 'three';
import { rosterById, type EnemyId } from '../../data/roster';
import type { Affix, ProgressApi, SpawnOpts } from '../api';
import { playerMaxHp } from '../../data/balance';
import { SWORD_TIERS } from '../../data/items';
import { generateSlots } from './spawner';
import { calmWorld, lowTide, makeSim, type Sim } from './testkit';
import { resetEnemyIds, type Enemy } from './enemy';
import { MOLTEN_TRAIL, applyAffix } from './affix';
import type { SlotDef } from './types';
import type { BossBase } from './bosses';

/** driftSword combo from src/game/actions.ts: windup, active, active+recover (rest), range, arc, power, knock, lunge */
const COMBO = [
  { windup: 0.08, active: 0.1, rest: 0.4, range: 2.9, arc: 2.5, power: 1.0, knock: 3, lunge: 1.3 },
  { windup: 0.08, active: 0.1, rest: 0.4, range: 2.9, arc: 2.5, power: 1.1, knock: 3, lunge: 1.3 },
  { windup: 0.14, active: 0.12, rest: 0.54, range: 3.2, arc: 2.9, power: 1.75, knock: 8, lunge: 2.3 },
];
/** the sword's heavy (a spin): what swats a diving flyer out of the sky */
const HEAVY = { windup: 0.2, active: 0.18, rest: 0.58, range: 3.3, arc: Math.PI * 2, power: 2.1, knock: 8, lunge: 0.6 };
const ROLL = { dist: 5.5, time: 0.42, iframes: 0.3, cd: 0.7 };
const RUN = 5.5, SWIM = 4;
/** seconds before a blow lands that a player who reads the tell starts the roll */
const REACT = 0.22;

export interface FightOpts {
  defId: EnemyId;
  level: number;
  skill: number;
  seed?: number;
  /** one affixed elite of the kind instead of the camp */
  elite?: Affix;
  /** the hero stands on the beach by the water (fish leap) */
  ashore?: boolean;
  /** give up after (s) */
  maxT?: number;
  /** a boss in its lair instead of a camp (the hero starts 8 m off; adds it calls are fought too; a fall wipes the fight) */
  lair?: { x: number; y: number; z: number; swim?: boolean; lowTide?: boolean; opts?: SpawnOpts };
  /** coconuts in the pack: one is eaten below 35% health and heals 40% */
  heals?: number;
  /** print a log of the fight (balance scripts); 'threats' adds every blow's clock each frame */
  trace?: boolean | 'threats';
}

export interface FightResult {
  won: boolean;
  t: number;
  deaths: number;
  /** lowest hp seen, share of max (before a death reset) */
  low: number;
  /** total damage taken, share of max hp */
  taken: number;
  maxHit: number;
  foes: number;
  rolls: number;
  /** wind-ups seen, by attack id */
  tells: Record<string, number>;
  /** damage taken by the attack that dealt it (share of max hp) */
  by: Record<string, number>;
}

let SLOTS: SlotDef[] | null = null;
function slots(s: Sim): SlotDef[] { return (SLOTS ??= generateSlots(s.world)); }

const tierFor = (level: number) => { let t = 0; SWORD_TIERS.forEach((x, i) => { if (level >= x.level) t = i; }); return t; };

/** Where to stand for a fight with this camp: 9 m off its first slot, on dry ground (or in the water). */
function startSpot(s: Sim, camp: SlotDef[], water: boolean, ashore: boolean): Vector3 | null {
  const w = s.world, c = camp[0];
  for (const r of ashore ? [4, 6, 8, 10, 12] : [9, 7, 11, 5, 13, 15, 18]) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      if (water && !ashore) {
        if (w.sea.inWater(x, c.y, z) && w.sea.floorAt(x, z) < c.y - 1) return new Vector3(x, c.y, z);
        continue;
      }
      // (on the beach: look down from above the sea, not from the fish under it; the Dry Deep is far below)
      const g = w.groundAt(x, z, ashore ? w.sea.level + 4 : c.y + 3);
      if (!Number.isFinite(g) || w.sea.inWater(x, g + 0.4, z)) continue;
      if (!water && Math.abs(g - c.y) > 2.5) continue;
      if (ashore && (g < w.sea.level - 0.5 || g > w.sea.level + 2.5)) continue; // down on the beach, not up a cliff
      // in sight of the camp and a straight run to it (the bot doesn't find its way round a wall)
      if (!water && !clearRun(s, x, g, z, c.x, c.z)) continue;
      if (!w.lineOfSight(new Vector3(x, g + 1.2, z), new Vector3(c.x, c.y + 0.8, c.z))) continue;
      return new Vector3(x, g, z);
    }
  }
  return null;
}

function clearRun(s: Sim, x: number, y: number, z: number, tx: number, tz: number): boolean {
  const w = s.world, d = Math.hypot(tx - x, tz - z), n = Math.ceil(d / 0.4);
  let py = y;
  for (let i = 1; i <= n; i++) {
    const px = x + ((tx - x) * i) / n, pz = z + ((tz - z) * i) / n, g = w.groundAt(px, pz, py + 0.9);
    if (!Number.isFinite(g) || g - py > 0.6 || py - g > 1.4 || w.sea.inWater(px, g + 0.9, pz)) return false;
    py = g;
  }
  return true;
}

/** the camp the spawner lays out for this kind (the first one with room to fight) */
function campFor(s: Sim, defId: EnemyId, ashore: boolean): { camp: SlotDef[]; at: Vector3 } | null {
  const all = slots(s).filter((q) => q.defId === defId && q.kind === 'normal');
  const camps = [...new Set(all.map((q) => q.camp))];
  for (const id of camps) {
    const camp = all.filter((q) => q.camp === id);
    const water = camp[0].habitat === 'water';
    const at = startSpot(s, camp, water, ashore);
    if (at) return { camp, at };
  }
  // no room by its own camp (a vine camp on a summit): the same number of them on another camp of its place
  const n = all.length ? all.filter((q) => q.camp === all[0].camp).length : 2;
  const r = rosterById(defId)!;
  const others = slots(s).filter((q) => q.kind === 'normal' && q.habitat === r.habitat && (r.places as readonly string[]).includes(q.place));
  for (const id of [...new Set(others.map((q) => q.camp))]) {
    const camp = others.filter((q) => q.camp === id).map((q) => ({ ...q, defId }));
    const at = startSpot(s, camp, r.habitat === 'water', ashore);
    if (!at) continue;
    while (camp.length < n) camp.push({ ...camp[0], x: camp[0].x + camp.length * 1.8, z: camp[0].z + 1 });
    return { camp: camp.slice(0, n), at };
  }
  return null;
}

export function fight(o: FightOpts): FightResult | null {
  resetEnemyIds(); // (ids seed an enemy's strafe side, spread and affix: the same fight whatever ran before)
  const s = makeSim({ level: o.level, seed: o.seed ?? 1, log: false });
  calmWorld(s.world);
  s.world.env.dayPhase = 0.3;
  s.combat.naturalSpawns = false;
  const tier = tierFor(o.level);
  (s.progress as { weaponPower: ProgressApi['weaponPower'] }).weaponPower = (wp) => (wp === 'driftSword' ? 1 + 0.08 * tier : 1);
  const L = o.lair;
  const found = L ? { camp: [], at: new Vector3(L.x, L.y, L.z + 8) } : campFor(s, o.defId, !!o.ashore);
  if (!found) return null;
  const { camp, at } = found;
  const w = s.world, P = s.player;
  if (L && !L.swim) at.y = w.groundAt(at.x, at.z, L.y + 3);
  const swim = L ? !!L.swim : camp[0].habitat === 'water' && !o.ashore;
  P.mode = swim ? 'swim' : 'ground';
  P.submerged = swim;
  P.pos.copy(at);
  const max = playerMaxHp(o.level);
  P.hp = max; P.immortal = true;
  const tells: Record<string, number> = {}, by: Record<string, number> = {};
  const atkOf = new Map<number, string>();
  if (o.trace) {
    s.bus.on('enemy:telegraph', (ev) => console.log(`  t${s.t.toFixed(2)} tell ${ev.attackId} ${ev.duration.toFixed(2)}s`));
    s.bus.on('player:evade', () => console.log(`  t${s.t.toFixed(2)} evade`));
  }
  s.bus.on('enemy:telegraph', (ev) => { tells[ev.attackId] = (tells[ev.attackId] ?? 0) + 1; atkOf.set(ev.id, ev.attackId); });
  // each hit is put down to the move its dealer swings, or to a shot or a hazard it left
  const hitBy: string[] = [];
  const hurt = s.combat.hurtPlayer.bind(s.combat);
  s.combat.hurtPlayer = (amount, kind, srcId, srcPos, knock, evadable = true) => {
    const dealt = hurt(amount, kind, srcId, srcPos, knock, evadable);
    if (dealt > 0) {
      const f = s.combat.get(srcId) as Enemy | undefined;
      const what = !evadable ? `hazard:${kind}` : f && srcPos !== f.pos ? `shot:${atkOf.get(srcId) ?? kind}` : f?.cur?.id ?? kind;
      const k = what + (f && f !== foes[0] && o.lair ? '(add)' : '');
      hitBy.push(k);
      if (o.trace) console.log(`  t${s.t.toFixed(2)} hit ${k} ${(dealt / max * 100).toFixed(0)}% -> ${(P.hp / max * 100).toFixed(0)}%`);
    }
    return dealt;
  };
  const foes: Enemy[] = [];
  if (L) {
    foes.push(s.combat.spawn(o.defId, L.x, L.y, L.z, L.opts) as Enemy);
    if (L.lowTide) { s.step(0.5); lowTide(w); }
  }
  /** the boss's adds join the fight: target them too */
  const hostile = (): Enemy[] => L ? s.combat.enemies.filter((q) => q.alive && (q === foes[0] || (q as Enemy).tag === (foes[0].tag ?? `boss:${foes[0].id}`))) as Enemy[] : foes;
  let heals = o.heals ?? 0;
  const list = o.elite ? camp.slice(0, 1) : camp;
  for (const q of list) {
    const e = s.combat.spawn(o.defId, q.x, q.y, q.z, { level: o.level, elite: !!o.elite }) as Enemy;
    if (o.elite && e.affix !== o.elite) {
      // the affix is picked from the id: set the one asked for
      e.baseSpeed = e.speedMul = 1; e.cdMul = 1; e.vars.ward = 0; e.trail = null;
      applyAffix(e, o.elite);
      if (o.elite === 'molten') e.trail = MOLTEN_TRAIL;
      e.armAffix();
    }
    foes.push(e);
  }
  let r = (o.seed ?? 1) * 7919 + 17;
  const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const decided = new Map<string, boolean>();
  const already = new Set<number>();
  let activeEnd = -1, swat = -1, holdFrom = -1, airT = 0, jumpCd = 0, frame = 0, waitT = 0, deaths = 0, low = 1, rolls = 0, rollT = -1, rollCd = 0, swingT = 0, strikeAt = -1, combo = 0, rooted = 0;
  const rollDir = new Vector3(), c = new Vector3(), chest = new Vector3();
  let hpSeen = max;
  const dt = 1 / 60, maxT = o.maxT ?? 150;
  const t0 = s.t;
  /** a move in steps of at most 0.3 m (a lunge doesn't leap a pit); false when the first step is blocked */
  const tryMove = (dx: number, dz: number, dy = 0): boolean => {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3));
    for (let i = 0; i < n; i++) if (!step1(dx / n, dz / n, dy / n)) return i > 0;
    return true;
  };
  const step1 = (dx: number, dz: number, dy = 0): boolean => {
    const nx = P.pos.x + dx, nz = P.pos.z + dz;
    if (swim) {
      const ny = P.pos.y + dy;
      if (!w.sea.inWater(nx, ny, nz) || w.sea.floorAt(nx, nz) > ny - 0.3) return false;
      P.pos.set(nx, ny, nz); return true;
    }
    // (steps and slopes a hero runs up; a cliff is neither climbed nor fallen off)
    const len = Math.hypot(dx, dz), g = w.groundAt(nx, nz, P.pos.y + 0.6 + len);
    // (a roll is not carried down a steep fall: it stops at the edge, as a player rolls to their feet)
    if (Number.isFinite(g) && g - P.pos.y <= 0.45 + 1.2 * len && P.pos.y - g <= (rollT >= 0 ? 0.15 + len : 0.6 + 2 * len) && !w.sea.inWater(nx, g + 0.9, nz)) { P.pos.set(nx, g, nz); return true; }
    if (rollT >= 0) return false;
    // a jump: up to 1.6 m onto the ground half a metre on
    if (jumpCd > 0 || len < 1e-4) return false;
    const jx = P.pos.x + (dx / len) * 0.5, jz = P.pos.z + (dz / len) * 0.5, jg = w.groundAt(jx, jz, P.pos.y + 1.6);
    if (!Number.isFinite(jg) || jg - P.pos.y > 1.6 || jg < P.pos.y - 0.6 || w.sea.inWater(jx, jg + 0.9, jz)) return false;
    jumpCd = 0.5; P.pos.set(jx, jg, jz); return true;
  };
  /** inside burning ground the hero has chosen to keep out of */
  const avoided = (x: number, z: number): boolean => {
    for (const h of s.combat.hazards) if (h.remaining > 0 && decided.get('h' + h.id) && Math.hypot(x - h.pos.x, z - h.pos.z) <= h.r + 0.7) return true;
    return false;
  };
  while (foes.some((e) => e.alive) && s.t - t0 < maxT) {
    s.step(dt, dt);
    if (o.trace === 'threats') for (const f of foes) if (f.ai === 'windup' || f.ai === 'attack') console.log(`  t${s.t.toFixed(2)} ${f.ai} atkT${f.atkT.toFixed(2)} d${f.pos.distanceTo(P.pos).toFixed(1)} dy${(f.pos.y - P.pos.y).toFixed(1)} th[${s.combat.threats.map((t) => t.lands.toFixed(2)).join(',')}] spd${f.speedMul}`);
    if (o.trace && ++frame % 60 === 0) console.log(`t${(s.t - t0).toFixed(0)} P(${P.pos.x.toFixed(1)},${P.pos.y.toFixed(1)},${P.pos.z.toFixed(1)}) hp${(P.hp / max * 100).toFixed(0)} ` + foes.filter((f) => f.alive).map((f) => `${f.ai}${f.aggro ? '!' : ''}(${f.pos.x.toFixed(1)},${f.pos.y.toFixed(1)},${f.pos.z.toFixed(1)})`).join(' '));
    // hits taken this frame: a hit that would kill counts a death and the hero gets up at full
    if (P.hp <= 0) {
      deaths++; P.hp = max;
      // a boss is fought as the game has it: the hero's fall wipes the fight (the boss whole again, its adds
      // and its arena gone), and the hero comes back with a fresh three coconuts and starts over
      if (L && foes[0].script) {
        (foes[0].script as BossBase).wipe(foes[0]);
        P.pos.copy(at); P.mode = swim ? 'swim' : 'ground'; P.submerged = swim; P.vel.set(0, 0, 0);
        heals = o.heals ?? 0; rollT = -1; strikeAt = -1; activeEnd = -1; swat = -1; holdFrom = -1; airT = 0; rooted = 0;
        decided.clear();
        s.step(1.5, dt);
        continue;
      }
    }
    if (heals > 0 && P.hp < max * 0.35) { heals--; P.hp = Math.min(max, P.hp + max * 0.4); }
    if (P.hp < hpSeen) low = Math.min(low, Math.max(0, P.hp) / max);
    hpSeen = P.hp;
    if (P.rooted > 0) { rooted = Math.max(rooted, P.rooted); P.rooted = 0; }
    rooted = Math.max(0, rooted - dt);
    rollCd -= dt; jumpCd -= dt;
    // a jump over a slam's shockwave (rings pass under a hero in the air)
    if (airT > 0) { airT -= dt; if (airT <= 0) P.mode = 'ground'; continue; }
    if (!swim && rollT < 0) {
      for (const ring of s.combat.shockwaves) {
        if (ring.hit) continue;
        const gap = Math.hypot(P.pos.x - ring.pos.x, P.pos.z - ring.pos.z) - ring.r;
        if (gap < 0 || gap > ring.speed * 0.12 + ring.width + P.radius) continue;
        const key = 'r' + ring.id;
        let go = decided.get(key);
        if (go === undefined) { go = rand() < o.skill; decided.set(key, go); }
        if (go && rooted <= 0) { if (o.trace) console.log(`  t${s.t.toFixed(2)} jump`); airT = 0.55; P.mode = 'air'; strikeAt = -1; activeEnd = -1; break; }
      }
      if (airT > 0) continue;
    }
    // the roll
    if (rollT >= 0) {
      rollT += dt;
      const v = (ROLL.dist / (0.8 * ROLL.time)) * (1 - 0.6 * (rollT / ROLL.time) ** 2);
      tryMove(rollDir.x * v * dt, rollDir.z * v * dt);
      P.invulnerable = rollT < ROLL.iframes;
      if (rollT >= ROLL.time) { rollT = -1; P.invulnerable = false; }
      continue;
    }
    // read the tells
    for (const th of s.combat.threats) {
      const key = th.src + ':' + Math.round((s.t + th.lands) * 5);
      let go = decided.get(key);
      if (go === undefined) { go = rand() < o.skill; decided.set(key, go); }
      const src = th.src >= 0 ? s.combat.get(th.src) as Enemy | undefined : undefined;
      // a flyer diving in: stand and meet it with the heavy (knocks it out of the sky), timed to land first
      if (go && src && src.flyer && !src.boss && src.cur?.fx === 'dash' && th.lands <= REACT + 0.08 && strikeAt < 0) {
        swat = src.id; strikeAt = s.t + HEAVY.windup; swingT = strikeAt + HEAVY.rest;
        continue;
      }
      if (swat === th.src) continue;
      if (!go || th.lands > REACT || rollCd > 0 || rooted > 0) continue;
      // a slam's shockwave is jumped, not rolled (unless the hero is under the slam itself)
      if (src?.cur?.fx === 'ring' && !swim && Math.hypot(P.pos.x - src.aim.x, P.pos.z - src.aim.z) > (src.cur.inner ?? 0) + P.radius + 0.3) continue;
      // sideways to the blow, the side with ground under it
      const dx = P.pos.x - th.x, dz = P.pos.z - th.z, d = Math.hypot(dx, dz) || 1;
      // the way with level ground, sideways to the blow first (a player doesn't roll off a ledge)
      const side = rand() < 0.5 ? 1 : -1;
      let best = -Infinity;
      for (const [a, pref] of [[Math.PI / 2 * side, 2], [-Math.PI / 2 * side, 1.8], [Math.PI / 4 * side, 1.2], [-Math.PI / 4 * side, 1.1], [0, 0.6], [Math.PI * 0.75 * side, 0.3], [-Math.PI * 0.75 * side, 0.2]] as const) {
        const ux = dx / d, uz = dz / d, px = ux * Math.cos(a) - uz * Math.sin(a), pz = ux * Math.sin(a) + uz * Math.cos(a);
        let score = pref;
        if (!swim) {
          const x3 = P.pos.x + px * 3.5, z3 = P.pos.z + pz * 3.5, g = w.groundAt(x3, z3, P.pos.y + 1.5);
          if (!Number.isFinite(g) || w.sea.inWater(x3, g + 0.9, z3)) score -= 10;
          else score -= Math.abs(g - P.pos.y) * 1.5;
          // (and not down a steep fall it can't climb back: the ground at the roll's end)
          const x5 = P.pos.x + px * 5.5, z5 = P.pos.z + pz * 5.5, g5 = w.groundAt(x5, z5, P.pos.y + 2);
          if (Number.isFinite(g5) && P.pos.y - g5 > 2.5) score -= (P.pos.y - g5) * 2;
          if (avoided(x3, z3)) score -= 2;
        }
        if (score > best) { best = score; rollDir.set(px, 0, pz); }
      }
      if (o.trace) console.log(`  t${s.t.toFixed(2)} roll`);
      holdFrom = th.src;
      rollT = 0; rollCd = ROLL.cd; rolls++; P.invulnerable = true; strikeAt = -1; activeEnd = -1;
      break;
    }
    if (rollT >= 0) continue;
    // burning ground, acid, ink: a player who reads the ground walks out of it (and doesn't walk back in)
    let out = false;
    for (const h of s.combat.hazards) {
      if (h.remaining <= 0 || h.sphere && !swim) continue;
      const hx = P.pos.x - h.pos.x, hz = P.pos.z - h.pos.z, hd = Math.hypot(hx, hz);
      if (hd > h.r + 0.8 || Math.abs(P.pos.y - h.pos.y) > 2) continue;
      // (one read per foe's patch of ground every 2 s, not per ember: a player sees the fire, not the pieces)
      const key = 'h' + h.owner + ':' + Math.floor((s.t - t0) / 2);
      let go = decided.get(key);
      if (go === undefined) { go = rand() < o.skill; decided.set(key, go); }
      decided.set('h' + h.id, go);
      if (!go || rooted > 0) continue;
      const sp = RUN * dt, ux = hd > 1e-3 ? hx / hd : 1, uz = hd > 1e-3 ? hz / hd : 0;
      if (!tryMove(ux * sp, uz * sp) && !tryMove(-uz * sp, ux * sp)) tryMove(uz * sp, -ux * sp);
      out = true;
      break;
    }
    if (out) { strikeAt = -1; activeEnd = -1; continue; }
    // the swing in flight
    // the swing's active frames: it hits each foe once while they run (as actions.ts does)
    if (strikeAt >= 0 && s.t >= strikeAt) {
      const m = swat >= 0 ? HEAVY : COMBO[combo];
      if (activeEnd < 0) { activeEnd = s.t + m.active; already.clear(); }
      const e = nearest(hostile(), P.pos, c);
      if (e) {
        P.aimPoint(chest);
        s.combat.melee({ origin: chest, yaw: Math.atan2(c.x - chest.x, c.z - chest.z), range: m.range, arc: m.arc, vertical: 2.6, weapon: 'driftSword', power: m.power, kind: 'slash', knock: m.knock, already });
      }
      if (s.t >= activeEnd) {
        strikeAt = -1; activeEnd = -1;
        if (swat >= 0) { swat = -1; combo = 0; } else combo = (combo + 1) % COMBO.length;
      }
    }
    const e = nearest(hostile(), P.pos, c);
    if (!e) continue;
    // having rolled out of a blow, don't walk back into it while it's still swinging (pulses, coils, flurries)
    if (e.id === holdFrom && (e.ai === 'windup' || e.ai === 'attack') && e.cur?.fx !== 'dash' && e.cur?.fx !== 'leap') continue;
    holdFrom = -1;
    const dx = c.x - P.pos.x, dz = c.z - P.pos.z, dh = Math.hypot(dx, dz) || 1e-3, dy = c.y - (P.pos.y + 1);
    const lungeR = 6.5 + e.radius;
    if (rooted <= 0 && (dh > lungeR || Math.abs(dy) > 2.4) && s.t >= swingT) {
      const sp = (swim ? SWIM : RUN) * dt, step = Math.min(sp, Math.max(0, dh - COMBO[combo].range - e.radius + 0.5));
      if (waitT < 1.5 && avoided(P.pos.x + (dx / dh) * step, P.pos.z + (dz / dh) * step)) {
        waitT += dt; // wait at the edge of the fire a moment for it to come out, then go through
      } else if (!tryMove((dx / dh) * step, (dz / dh) * step, swim ? Math.max(-sp, Math.min(sp, dy)) : 0)) {
        // blocked (water's edge, a wall): stand and wait for it to come
      }
    }
    if (s.t >= swingT && dh < lungeR && Math.abs(dy) < 3) {
      const m = COMBO[combo];
      const lunge = rooted > 0 ? 0 : Math.max(0, Math.min(m.lunge * 2.4 + 0.8, dh - e.radius - m.range * 0.55));
      waitT = 0;
      if (lunge > 0 && !avoided(P.pos.x + (dx / dh) * lunge, P.pos.z + (dz / dh) * lunge)) tryMove((dx / dh) * lunge, (dz / dh) * lunge);
      swingT = s.t + m.windup + m.rest;
      strikeAt = s.t + m.windup;
    }
  }
  P.invulnerable = false;
  let taken = 0, maxHit = 0;
  for (let i = 0; i < P.taken.length; i++) {
    const h = P.taken[i];
    taken += h.amount; maxHit = Math.max(maxHit, h.amount);
    const k = hitBy[i] ?? h.kind;
    by[k] = (by[k] ?? 0) + h.amount / max;
  }
  return { won: !foes.some((e) => e.alive), t: s.t - t0, deaths, low, taken: taken / max, maxHit: maxHit / max, foes: foes.length, rolls, tells, by };
}

function nearest(foes: Enemy[], p: Vector3, out: Vector3): Enemy | null {
  let best: Enemy | null = null, bd = Infinity;
  for (const e of foes) {
    if (!e.hittable) continue;
    e.centre(out);
    const d = Math.hypot(out.x - p.x, out.z - p.z) + Math.abs(out.y - p.y - 1) * 0.5;
    if (d < bd) { bd = d; best = e; }
  }
  if (best) best.centre(out);
  return best;
}
