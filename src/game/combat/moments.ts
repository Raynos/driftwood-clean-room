// The fight's big little moments, drawn and timed: a perfect dodge (slow world, a riposte armed), a crit
// that looks and sounds unlike a hit, a ward cracking, a frenzy, a crab going over, a jelly splitting, a
// boss showing itself. Listens to the sim's bus; actions.ts calls update() each frame.

import * as THREE from 'three';
import type { Affix } from '../../sim/api';
import { SIGNATURE } from '../../sim/combat/affix';
import { PT } from '../../render/vfx';
import type { Game } from '../game';
import { PERFECT_SLOW } from './feel';
import { CombatMarks, type MarkFoe } from '../../render/fx/combatMarks';
import { KIT, WEAPON_FEEL } from './kit';
import { MeadowAmbush } from './ambush';
import { HUNGER_AT } from '../../render/bossFx';

/** real seconds the world runs slow as a boss falls (after the last blow's hit-stop) */
export const DEFEAT_SLOW = 1.2;
/** what each boss's fall means, said once as it falls (Old Hunger's ending is its own scene) */
export const DEFEAT_LINE: Partial<Record<string, string>> = {
  rustjaw: "Rustjaw's bell cracks, and the Marigold goes quiet",
  captainScuttle: "Scuttle drops his sabre; the Gull's crew run for the boats",
  admiralMaw: 'The Admiral falls, and the storm over the Keep breaks',
  pearlWarden: 'The pearl dims; the hall of the Drowned Kings is still',
};
import type { MeleeId } from '../../data/items';

/** the finisher's touch of the lens: a push in and back, seconds; the look stays the player's */
export const FINISH_PUSH = 0.4;
const SWAP_COLOR: Record<string, number> = { driftSword: 0x9ff6e8, anchor: 0xffc878, trident: 0xbfd8ff };

/** seconds between two tips */
const TIP_GAP = 6;
import { RARITIES, RARITY_COLOR, bestRarity } from '../../sim/progress/rarity';

/** an affix's colour, for its signature move's flare (as its aura: ward ice, frenzy red, molten ember, swift white) */
const SIG_COLOR: Record<Affix, number> = { warded: 0x9fe8ff, frenzied: 0xff3a2a, molten: 0xff8a2a, swift: 0xe8f4ff };
const SIG_TIP: Record<Affix, string> = {
  swift: 'A Swift elite gathers itself to Blitz: it runs straight down the line. Roll out of it sideways',
  molten: 'A Molten elite calls an Eruption under you: roll out of the circle, the ground stays burning',
  warded: 'A Warded elite is about to burst its ward: jump the ring of force, or roll through the slam',
  frenzied: 'A Frenzied elite starts a Rampage: three cuts that follow you. Back off or roll behind it',
};

export class CombatMoments {
  /** real seconds of slow world still owed to a perfect dodge */
  slowT = 0;
  /** for tests and bots: perfect dodges so far */
  perfects = 0;
  private wasRolling = false;
  /** Old Hunger's entrance was on the lens last frame */
  private entrance = false;
  /** where the hero stood as the lens was turned to him, for a second: set down elsewhere, it is turned again */
  private readonly facedAt = new THREE.Vector3(); private facedT = 0;
  private beams: { x: number; y: number; z: number; color: number; tier: number; t: number }[] = [];
  private v = new THREE.Vector3();
  /** rings and markers on every foe in the fight, drawn through foliage */
  readonly marks: CombatMarks;
  /** the meadow stair ambush (W9 set piece) */
  readonly ambush: MeadowAmbush;

  constructor(private g: Game) {
    const bus = g.bus;
    this.marks = new CombatMarks(g.gfx.scene);
    this.ambush = new MeadowAmbush(g);
    // the kit teaches itself in play, once ever each (playtest p1 found the held heavy only in Settings)
    bus.on('hit', (h) => {
      if (!h.blocked) return;
      const e = g.combat.get(h.targetId);
      if (e?.vars.shell) { this.tip('shell', 'Shut tight! Only low tide opens his shell', true); return; }
      if (e && (e.elite || e.affix || e.roster.archetype === 'crab')) this.tip('heavy', 'Blocked! ' + KIT.heavy.tip);
    });
    bus.on('enemy:aggro', (a) => {
      const e = g.combat.get(a.id);
      if (!e || e.boss) return;
      if (e.elite) this.tip('heavy', 'An elite! ' + KIT.heavy.tip);
      // the skill and the opener, the first fights they are the answer in
      else this.fightTipT = 1.2;
    });
    bus.on('player:perfect', () => this.tip('riposte', 'Perfect dodge! Attack now to counter: you fly at the foe and strike a sure critical'));
    bus.on('item:equip', (q) => {
      if (q.slot === 'melee' && q.id && q.id !== 'driftSword' && q.id in WEAPON_FEEL) this.tip('weapon_' + q.id, WEAPON_FEEL[q.id as MeleeId], true);
    });
    // an affixed elite's signature move: a burst in the affix's colour as it gathers itself, and its name, once
    bus.on('enemy:telegraph', (t) => {
      const e = g.combat.get(t.id);
      if (!e || !e.affix || t.attackId !== SIGNATURE[e.affix].id) return;
      const col = SIG_COLOR[e.affix], h = e.height;
      g.vfx.burst({ x: e.pos.x, y: e.pos.y + h * 0.6, z: e.pos.z }, { type: PT.streak, n: 16, color: col, color2: 0xffffff, speed: [3, 7], up: 1.5, life: [0.3, 0.55], size: [0.1, 0.2], sizeEnd: 0.02, drag: 3 });
      g.vfx.p(PT.ring, e.pos.x, e.pos.y + 0.15, e.pos.z, 0, 0, 0, 0.45, col, 0.4, 2.6);
      this.tip('sig_' + e.affix, SIG_TIP[e.affix]);
    });
    // each kind's trick, the first time it comes at you
    bus.on('enemy:telegraph', (t) => {
      const e = g.combat.get(t.id);
      if (!e || e.boss) return;
      if (t.attackId === 'tangle') this.tip('tangle', 'Roots are rising under you: roll out of the ring before it closes');
      else if (t.attackId === 'charge' && e.roster.archetype === 'beast') this.tip('charge', 'It is going to charge! It runs straight: step aside and let it hit the wall');
      else if (t.attackId === 'breach') this.tip('breach', 'Something is leaping out of the surf at you: hit it while it flops on the sand');
      else if (e.roster.archetype === 'flyer' && t.attackId === 'dive') this.tip('dive', 'A gull is diving: roll aside, or meet it with a heavy to knock it down');
    });
    bus.on('hit', (h) => {
      if (!h.crit || h.blocked || g.vfx.now === this.critAt) return; // (two pellets, or two foes in one swing, are one flash)
      this.critAt = g.vfx.now;
      // a crit is gold and loud: a star that blooms, a gold ring, sparks thrown wide
      const p = h.pos as THREE.Vector3;
      g.vfx.p(PT.star, p.x, p.y, p.z, 0, 0, 0, 0.16, 0xffd84a, 0.9, 0.25);
      g.vfx.p(PT.ring, p.x, p.y, p.z, 0, 0, 0, 0.28, 0xffc23a, 0.25, 1.2);
      g.vfx.burst(p, { type: PT.diamond, n: 10, color: 0xffd84a, color2: 0xffffff, speed: [5, 11], up: 3, life: [0.35, 0.6], size: [0.1, 0.2], sizeEnd: 0, gravity: 14 });
      g.cam.kick(-1.6);
    });
    bus.on('enemy:trick', (t) => {
      const p = this.v.set(t.pos.x, t.pos.y, t.pos.z);
      if (t.what === 'read') {
        // a heavy that answered the tell: a gold crack of light where the blow broke, a hard kick, and the lesson once
        g.vfx.p(PT.ring, p.x, p.y + 0.9, p.z, 0, 0, 0, 0.35, 0xffd24a, 0.35, 1.7);
        g.vfx.burst({ x: p.x, y: p.y + 1, z: p.z }, { type: PT.streak, n: 18, color: 0xffd24a, color2: 0xffffff, speed: [5, 11], up: 2, life: [0.25, 0.45], size: [0.1, 0.2], sizeEnd: 0.01, drag: 3 });
        g.cam.kick(2);
        this.tip('read', 'Read! A heavy swung into a tell breaks the blow and leaves the foe reeling');
      } else if (t.what === 'break') {
        // the meter is full: the foe's guard bursts, everything holds, and it hangs open for the finisher
        const e = g.combat.get(t.id), y = p.y + (e ? e.height * 0.6 : 1), big = !!e?.boss;
        g.vfx.p(PT.ring, p.x, y, p.z, 0, 0, 0, 0.32, 0xffd84a, 0.4, big ? 2.6 : 1.2);
        g.vfx.burst({ x: p.x, y, z: p.z }, { type: PT.diamond, n: big ? 34 : 18, color: 0xffd84a, color2: 0xffffff, speed: [5, big ? 14 : 9], up: 4, life: [0.4, 0.9], size: [0.12, big ? 0.34 : 0.2], sizeEnd: 0, gravity: 14 });
        g.hitStop = Math.max(g.hitStop, big ? 0.2 : 0.12);
        g.cam.shake(big ? 0.6 : 0.35); g.cam.kick(-3 * g.cam.shakeK);
        g.bus.emit('sfx', { name: 'break', pos: p.clone(), pitch: big ? 0.8 : 1 });
        this.tip('finisher', 'Broken! It hangs open: step in and attack for the finisher', big);
      } else if (t.what === 'finish') {
        const e = g.combat.get(t.id), y = p.y + (e ? e.height * 0.5 : 1);
        this.endWith(p.x, y, p.z, e?.boss ? 1.6 : 1);
        g.vfx.p(PT.star, p.x, y, p.z, 0, 0, 0, 0.24, 0xfff0c0, 1.5, 0.4);
        g.vfx.p(PT.ring, p.x, y, p.z, 0, 0, 0, 0.3, 0xfff0b0, 0.4, e?.boss ? 2.4 : 1.3);
        g.hitStop = Math.max(g.hitStop, 0.18);
        this.slowT = Math.max(this.slowT, 0.35);
        g.cam.shake(0.7); g.cam.kick(-4 * g.cam.shakeK);
        g.bus.emit('sfx', { name: 'finisher', pos: p.clone(), pitch: e?.boss ? 0.85 : 1 });
      } else if (t.what === 'open') {
        // a boss has thrown everything into a blow and cannot take it back
        const e = g.combat.get(t.id), y = p.y + (e ? e.height * 0.9 : 2);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.vfx.p(PT.star, p.x + Math.cos(a) * 1.2, y, p.z + Math.sin(a) * 1.2, Math.cos(a), 1.2, Math.sin(a), 0.7, 0xfff0a0, 0.4, 0.05); }
        g.bus.emit('sfx', { name: 'enemy_screech', pos: p.clone(), pitch: 0.7, vol: 0.7 });
        this.tip('open', 'It has thrown too much into that blow: hit it while it is open', true);
      } else if (t.what === 'ward_break') {
        // the ward's shell flies apart in pale blue shards
        g.vfx.p(PT.ring, p.x, p.y + 0.8, p.z, 0, 0, 0, 0.4, 0x9fe8ff, 0.4, 1.7);
        g.vfx.burst({ x: p.x, y: p.y + 0.8, z: p.z }, { type: PT.diamond, n: 22, color: 0x9fe8ff, color2: 0xffffff, speed: [5, 12], up: 4, life: [0.4, 0.8], size: [0.12, 0.26], sizeEnd: 0, gravity: 16 });
        g.hitStop = Math.max(g.hitStop, 0.11);
        g.cam.shake(0.4); g.cam.kick(-2.5);
      } else if (t.what === 'frenzy') {
        const e = g.combat.get(t.id);
        const y = e ? e.pos.y + e.height * 0.6 : p.y + 1;
        g.vfx.burst({ x: p.x, y, z: p.z }, { type: PT.streak, n: 16, color: 0xff4a3a, color2: 0xffa040, speed: [3, 8], up: 6, life: [0.3, 0.6], size: [0.1, 0.2], sizeEnd: 0.02, gravity: -2 });
        g.vfx.p(PT.ring, p.x, p.y + 0.2, p.z, 0, 0, 0, 0.45, 0xff4a3a, 0.4, 3.6);
        g.bus.emit('sfx', { name: 'enemy_screech', pos: p.clone(), pitch: 0.8 });
      } else if (t.what === 'flip') {
        g.vfx.dust(p.x, p.y, p.z, 10, 0.4);
        g.vfx.burst({ x: p.x, y: p.y + 0.5, z: p.z }, { type: PT.star, n: 6, color: 0xfff0a0, speed: [2, 4], up: 4, life: [0.4, 0.7], size: [0.12, 0.22], sizeEnd: 0, gravity: 8 });
      } else if (t.what === 'bat_back') {
        // the bomb flies home and bursts on its thrower
        const o = g.combat.get(t.id);
        if (o) { const c = this.v.set(o.pos.x, o.pos.y + o.height * 0.5, o.pos.z); g.vfx.bolt(t.pos as THREE.Vector3, c, 0xffd88a, 0.1, 0.2); g.vfx.explosion(c, 2.6, 0xff9a3a); }
        g.hitStop = Math.max(g.hitStop, 0.1);
        g.cam.shake(0.45);
      } else if (t.what === 'split') {
        g.vfx.splash(p.x, p.y + 0.3, p.z, 1.3);
        g.vfx.p(PT.ring, p.x, p.y + 0.15, p.z, 0, 0, 0, 0.35, 0xa8f0ff, 0.3, 1.4);
        g.bus.emit('sfx', { name: 'splash_small', pos: p.clone() });
      } else if (t.what === 'merge') {
        // two droplets slap back together: bigger splash, a ring pulled inward
        g.vfx.splash(p.x, p.y + 0.4, p.z, 1.8);
        g.vfx.p(PT.ring, p.x, p.y + 0.15, p.z, 0, 0, 0, 0.4, 0x6fd8ff, 2.6, 0.4);
        g.bus.emit('sfx', { name: 'splash_big', pos: p.clone(), vol: 0.6 });
      } else if (t.what === 'swat') {
        // knocked out of the dive: feathers, a thump into the ground, a hit-stop that sells it
        g.vfx.burst({ x: p.x, y: p.y + 0.6, z: p.z }, { type: PT.diamond, n: 14, color: 0xffffff, color2: 0xe8e0d0, speed: [2, 6], up: 3, life: [0.5, 1.0], size: [0.1, 0.2], sizeEnd: 0.05, gravity: 3, drag: 2, additive: false });
        g.vfx.dust(p.x, p.y, p.z, 12, 0.5);
        g.hitStop = Math.max(g.hitStop, 0.1);
        g.cam.shake(0.35);
        g.bus.emit('sfx', { name: 'enemy_screech', pos: p.clone(), pitch: 1.3 });
        this.tip('swat', 'Knocked out of the sky! A heavy blow as a flyer dives brings it down');
      } else if (t.what === 'wall') {
        // a charge into the bank: a crack of dust and stars
        g.vfx.dust(p.x, p.y, p.z, 18, 0.7);
        g.vfx.burst({ x: p.x, y: p.y + 0.9, z: p.z }, { type: PT.star, n: 8, color: 0xfff0a0, speed: [2, 5], up: 4, life: [0.4, 0.8], size: [0.14, 0.26], sizeEnd: 0, gravity: 8 });
        g.cam.shake(0.4);
        g.bus.emit('sfx', { name: 'enemy_slam', pos: p.clone() });
        this.tip('wall', 'It ran into the wall! Step aside from a charge and hit it while it is dazed');
      } else if (t.what === 'breach') {
        // out of the surf
        g.vfx.splash(p.x, p.y + 0.5, p.z, 2.2);
        g.bus.emit('sfx', { name: 'splash_big', pos: p.clone() });
      }
    });
    bus.on('boss:intro', (b) => {
      const e = g.combat.get(b.id);
      if (!e) return;
      // the ground answers the roar
      g.cam.shake(0.55);
      g.vfx.p(PT.ring, e.pos.x, e.pos.y + 0.2, e.pos.z, 0, 0, 0, 0.9, 0xffffff, 0.5, 9);
      g.vfx.dust(e.pos.x, e.pos.y, e.pos.z, 16, 0.6);
    });
    bus.on('loot:drop', (l) => {
      // a drop worth a look stands a beam of its rarity's colour over it, taller the rarer
      const r = bestRarity(l.items.map((i) => i.id));
      if (!r || r === 'common') return;
      this.beams.push({ x: l.pos.x, y: l.pos.y, z: l.pos.z, color: RARITY_COLOR[r], tier: RARITIES.indexOf(r), t: 0 });
      if (RARITIES.indexOf(r) >= 2) g.bus.emit('sfx', { name: 'collect', pos: (l.pos as THREE.Vector3).clone(), vol: 0.5, pitch: 1.2 });
    });
    bus.on('player:levelup', () => {
      // a level is a beat, not a toast: the world breathes out for a moment
      this.slowT = Math.max(this.slowT, 0.35);
      g.cam.shake(0.3);
    });
    bus.on('enemy:death', (d) => {
      if (!d.boss) return;
      // the defeat beat: the last blow holds the world, then it falls slow (the sim routs its adds and lets the
      // arena's hazards die down: bosses.ts onDeath); a ring of light and dust, and a line for what it meant
      g.hitStop = Math.max(g.hitStop, 0.26); g.cam.kick(-6);
      this.slowT = Math.max(this.slowT, DEFEAT_SLOW);
      const p = d.pos;
      g.vfx.p(PT.ring, p.x, p.y + 0.2, p.z, 0, 0, 0, 1.2, 0xfff4d0, 0.6, 12);
      g.vfx.dust(p.x, p.y, p.z, 28, 0.9);
      g.vfx.burst({ x: p.x, y: p.y + 1.2, z: p.z }, { type: PT.streak, n: 24, color: 0xfff0b0, color2: 0xffffff, speed: [5, 11], up: 5, life: [0.5, 1.0], size: [0.1, 0.2], sizeEnd: 0.01, drag: 2 });
      g.cam.shake(0.6);
      const line = DEFEAT_LINE[d.defId];
      if (line) g.bus.emit('toast', { text: line, kind: 'good' });
    });
  }

  private critAt = -1;
  /** One of the three big moves begins (data/moves.ts): each has a look and a sound of its own from the first frame. */
  bigMove(m: { id: string }): void {
    const g = this.g, P = g.player.pos, y = g.player.yaw, sx = Math.sin(y), sz = Math.cos(y), k = m.id.split('.')[1];
    if (k === 'counter') {
      // cold light streams back past him as he flies in
      g.bus.emit('sfx', { name: 'counter' }); g.cam.kick(3 * g.cam.shakeK);
      for (let i = 0; i < 12; i++) { const a = (Math.random() - 0.5) * 1.3, h = 0.3 + Math.random() * 1.3; g.vfx.p(PT.streak, P.x + sz * a, P.y + h, P.z - sx * a, -sx * (7 + Math.random() * 5), 0, -sz * (7 + Math.random() * 5), 0.24 + Math.random() * 0.12, i % 3 ? 0x9ff6ff : 0xffffff, 0.15, 0.02); }
      g.vfx.p(PT.ring, P.x, P.y + 0.15, P.z, 0, 0, 0, 0.3, 0x9ff6ff, 0.3, 1.1);
    } else if (k === 'swap') {
      // the new weapon flashes out of its sheath in its own colour
      const c = SWAP_COLOR[m.id.split('.')[0]] ?? 0xffffff;
      g.bus.emit('sfx', { name: 'swap_strike' });
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; g.vfx.p(PT.streak, P.x + Math.sin(a) * 0.5, P.y + 1.1, P.z + Math.cos(a) * 0.5, Math.cos(a) * 4 + Math.sin(a) * 2, 0.6, -Math.sin(a) * 4 + Math.cos(a) * 2, 0.26, c, 0.14, 0.02); }
      g.vfx.p(PT.star, P.x - sx * 0.2, P.y + 1.5, P.z - sz * 0.2, 0, 0, 0, 0.18, c, 0.6, 0.1);
    } else if (k === 'finisher') g.cam.push(0.16 * g.cam.shakeK, FINISH_PUSH);
  }

  /** what the finishing weapon leaves in the foe: a crescent, a crater, a bolt; a hawser, one hole, a cloud of shot */
  private endWith(x: number, y: number, z: number, s: number): void {
    const g = this.g, id = g.actions.fighter.move?.id ?? '', yaw = g.player.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), w = id.endsWith('.finisher') ? id.split('.')[0] : g.progress.ranged ?? '';
    if (w === 'driftSword') for (let i = 0; i < 20; i++) { // drawn up from low on his left to high on his right
      const a = (i / 19 - 0.5) * 2.2, o = Math.sin(a) * 1.3 * s; g.vfx.p(PT.streak, x - fz * o, y + Math.sin(a) * 1.1 * s, z + fx * o, (-fz * 5 + fx * 3) * Math.cos(a), 5 * Math.cos(a), (fx * 5 + fz * 3) * Math.cos(a), 0.3, i % 2 ? 0xffffff : 0xfff0b0, 0.2 * s, 0.02);
    } else if (w === 'anchor') {
      const gy = g.world.groundAt(x, z, y); g.vfx.dust(x, gy, z, 14, 0.55 * s);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.2; for (let k = 1; k < 4; k++) g.vfx.p(PT.diamond, x + Math.sin(a) * k * 0.4, gy + 0.1, z + Math.cos(a) * k * 0.4, Math.sin(a) * 3, 6 - k * 1.2, Math.cos(a) * 3, 0.55, 0xc9b890, 0.2 * s, 0.05, 18, 0, false); }
    } else if (w === 'trident') {
      const gy = g.world.groundAt(x, z, y), top = new THREE.Vector3(x - fx * 0.3, y + 2.6 * s, z - fz * 0.3), at = new THREE.Vector3(x, gy + 0.1, z);
      g.vfx.bolt(top, at, 0xbfe8ff, 0.16 * s, 0.26); g.vfx.splash(x, gy + 0.2, z, 1.2 * s);
    } else {
      const n = w === 'blunderbuss' ? 26 : 12, wide = w === 'blunderbuss' ? 0.8 : w === 'harpoon' ? 0.35 : 0.12;
      g.vfx.burst({ x, y, z }, { type: PT.streak, n, color: w === 'harpoon' ? 0xbfe8ff : 0xffb04a, color2: 0xffffff, dir: new THREE.Vector3(fx, 0.1, fz), spread: wide, speed: [6, 13], up: 0.5, life: [0.2, 0.45], size: [0.1, 0.22 * s], sizeEnd: 0.02, drag: 3 });
      g.vfx.p(PT.ring, x - fx * 0.2, y, z - fz * 0.2, 0, 0, 0, 0.22, 0xffffff, 0.15, w === 'blunderbuss' ? 1.3 : 0.8);
    }
  }

  /** Once per save (a quest flag, so a new game teaches again); never two within TIP_GAP s unless `force`. */
  private tip(key: string, text: string, force = false): boolean {
    const f = 'tip_' + key, q = this.g.quests;
    if (q.flag(f) || (!force && this.sinceTip < TIP_GAP)) return false;
    q.setFlag(f, true);
    this.sinceTip = 0;
    this.g.bus.emit('toast', { text, kind: 'info' });
    return true;
  }
  private sinceTip = 99;
  /** counts down after a fight starts: then the skill / opener tip, if it is ready */
  private fightTipT = 0;

  /** A perfect dodge (combat/fighter.ts evaded decides it; the riposte is armed there). */
  perfect(fromId: number, src: THREE.Vector3): void {
    const g = this.g, P = g.player.pos;
    this.perfects++;
    this.slowT = PERFECT_SLOW.secs;
    g.bus.emit('player:perfect', { fromId, pos: src.clone() });
    g.bus.emit('sfx', { name: 'perfect_dodge' });
    // a cold ring where the blow fell, an afterimage of light where the hero was
    g.vfx.p(PT.ring, P.x, P.y + 0.15, P.z, 0, 0, 0, 0.5, 0x9ff6ff, 0.4, 3.4);
    g.vfx.burst({ x: P.x, y: P.y + 1, z: P.z }, { type: PT.streak, n: 12, color: 0x9ff6ff, color2: 0xffffff, speed: [4, 9], up: 1, life: [0.25, 0.45], size: [0.08, 0.16], sizeEnd: 0.01, drag: 3 });
    g.cam.kick(2.5);
  }

  /** Elites wear their affix where you can see it: a ward's motes, a frenzy's red, embers, a swift wake.
   *  Flipped crabs kick their legs in dust; a dazed boss sees stars. */
  private auras(raw: number): void {
    const g = this.g, P = g.player.pos;
    for (const e of g.combat.enemies) {
      if (!e.alive || (!e.affix && !e.vars.flip && !e.vars.daze && !e.vars.open)) continue;
      const dx = e.pos.x - P.x, dz = e.pos.z - P.z;
      if (dx * dx + dz * dz > 35 * 35) continue;
      const h = e.height, cy = e.pos.y + h * 0.55, r = e.radius * 1.15;
      const roll = (rate: number) => Math.random() < raw * rate;
      const a = Math.random() * 6.283;
      if ((e.vars.daze || e.vars.open) && roll(e.vars.broken ? 26 : 14)) g.vfx.p(PT.star, e.pos.x + Math.cos(a) * r * 0.6, e.pos.y + h + 0.3, e.pos.z + Math.sin(a) * r * 0.6, -Math.sin(a) * 2, 0.3, Math.cos(a) * 2, 0.45, 0xfff0a0, 0.26, 0.05);
      if (e.vars.flip && roll(8)) g.vfx.dust(e.pos.x, e.pos.y, e.pos.z, 1, 0.3);
      if (e.affix === 'warded' && e.vars.ward && roll(22)) {
        g.vfx.p(PT.diamond, e.pos.x + Math.cos(a) * r, cy + (Math.random() - 0.4) * h * 0.8, e.pos.z + Math.sin(a) * r, -Math.sin(a) * 1.2, 0.2, Math.cos(a) * 1.2, 0.5, 0x9fe8ff, 0.12, 0.02);
      } else if (e.affix === 'frenzied' && e.vars.frenzy && roll(26)) {
        g.vfx.p(PT.streak, e.pos.x + Math.cos(a) * r * 0.8, e.pos.y + Math.random() * h, e.pos.z + Math.sin(a) * r * 0.8, 0, 3.5, 0, 0.35, 0xff3a2a, 0.12, 0.02);
      } else if (e.affix === 'molten' && roll(10)) {
        g.vfx.fire(e.pos.x + Math.cos(a) * r * 0.5, e.pos.y + h * 0.4, e.pos.z + Math.sin(a) * r * 0.5, 0.7);
      } else if (e.affix === 'swift' && roll(12) && Math.hypot(e.vel.x, e.vel.z) > 2) {
        g.vfx.p(PT.streak, e.pos.x + Math.cos(a) * r, cy, e.pos.z + Math.sin(a) * r, -e.vel.x * 0.6, 0, -e.vel.z * 0.6, 0.25, 0xe8f4ff, 0.1, 0.01);
      }
    }
  }

  /** dt: sim seconds this frame (0 in hit-stop); raw: real seconds. */
  /**
   * The last boss is seen from the first moment of play. The crown leaves the hero looking up at the chair, which fills
   * the frame (all of a phone's), so as his entrance ends he goes round the wall and the lens is behind the hero facing
   * him; a try with no entrance is swung round to him, as to any boss.
   */
  private faceHunger(raw: number): void {
    const g = this.g, scene = g.director.scene, was = this.entrance;
    this.entrance = scene === 'the_crown' || scene === 'hunger_comes';
    if (this.entrance) { g.bossFx.hungerRound = false; return; }
    const h = g.combat.activeBoss, p = g.player.pos, moved = this.facedAt.distanceTo(p) > 1.5;
    this.facedT -= raw; if (this.facedT > 0) this.facedAt.copy(p);
    if (scene || (g.bossFx.hungerRound && !(this.facedT > 0 && moved)) || h?.defId !== 'oldHunger' || !h.aggro || !((h.vars.sea ?? 0) > 0)) return;
    if (h.phase !== 0) return;
    const again = g.bossFx.hungerRound, at = this.v.set(Math.sin(HUNGER_AT.stay) * HUNGER_AT.r, p.y, Math.cos(HUNGER_AT.stay) * HUNGER_AT.r);
    g.bossFx.hungerRound = true;
    if (was || again) { g.cam.snapBehind(Math.atan2(at.x - p.x, at.z - p.z)); g.cam.pitch = 0.02; this.facedAt.copy(p); if (was) this.facedT = 1; } else g.cam.beat(at, 14, 2.4);
  }

  update(dt: number, raw: number): void {
    const g = this.g, pl = g.player;
    const rolling = pl.dodging;
    if (this.wasRolling && !rolling && g.combat.inCombat) this.tip('rollStrike', KIT.rollStrike.tip);
    this.wasRolling = rolling;
    this.sinceTip += raw;
    this.ambush.update(raw);
    this.faceHunger(raw);
    if (this.fightTipT > 0 && (this.fightTipT -= raw) <= 0 && g.combat.inCombat) {
      const sk = KIT[g.actions.skillId];
      const far = g.combat.enemies.some((e) => e.alive && e.aggro && e.pos.distanceTo(pl.pos) > 9);
      const r = g.progress.ranged;
      if (!(r && far && this.tip('opener_' + r, KIT[r].tip)) && sk && g.actions.skillCd <= 0) this.tip('skill_' + sk.id, sk.tip);
    }
    if (this.slowT > 0) {
      this.slowT -= raw;
      g.timeScale = Math.min(g.timeScale, PERFECT_SLOW.scale);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t += raw;
      if (b.t > 1.6 + b.tier * 0.4) { this.beams.splice(i, 1); continue; }
      if (Math.random() < raw * (18 + b.tier * 8)) {
        const a = Math.random() * 6.283, r = 0.25 + Math.random() * 0.2;
        g.vfx.p(PT.streak, b.x + Math.cos(a) * r, b.y + 0.2, b.z + Math.sin(a) * r, 0, 3 + b.tier * 1.5, 0, 0.6 + b.tier * 0.15, b.color, 0.12, 0.03);
      }
    }
    this.auras(raw);
    this.marks.update(raw, g.combat.enemies, pl.pos, g.progress.sheet.level, (f: MarkFoe) => !!(f as { atkSlot?: boolean }).atkSlot, (x, z, y) => g.world.groundAt(x, z, y));
    const quiet = g.paused || !!g.quests.dialog || g.systems.dead;
    this.marks.updateTells(quiet ? [] : g.combat.threats, pl.pos);
    // an armed riposte glints on the blade
    if (g.combat.riposteT > 0 && Math.random() < raw * 30) {
      const t = g.hero.tipWorld;
      g.vfx.p(PT.star, t.x, t.y, t.z, (Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2, 0.22, 0xffe07a, 0.22, 0.02);
    }
  }
}
