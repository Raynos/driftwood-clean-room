// Headless main-quest playthrough: the real sim (physics, player, systems, set pieces, traversal,
// combat with natural spawns, quests) stepped in game.ts order, played from Washed Ashore to the
// ending by doing what a player does: talk through the interact prompt, use things, ride the boat,
// the bell, Skimmer, the Gull, the Maelstrom, and beat enemies with real combat strikes.
//
// Allowed shortcuts: teleporting next to an objective, granting levels between quests, and topping
// up hp in fights. Never allowed: emitting a quest trigger, or setting quest state / flags directly.
// Every objective that only completed through a fallback (a quest `alt` poll instead of the world's
// own trigger, or quests.use when the prompt did not offer the thing) is recorded in `notes`.

import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import { Systems } from '../src/game/systems';
import { SetPieces, gullHalfBeam, KEEP_DOCK } from '../src/game/setpieces';
import { Traversal } from '../src/game/traversal';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { createCombat, type Combat } from '../src/sim/combat';
import { createProgress, type Progress } from '../src/sim/progress';
import { createQuests, type QuestSystem } from '../src/sim/quests';
import { ENCOUNTERS, encounterTag } from '../src/sim/quests/encounters';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { Env } from '../src/world/env';
import { CEIL, MAELSTROM, PLACES, TRENCH } from '../src/world/layout';
import { rng } from '../src/world/noise';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import type { EnemyId } from '../src/data/roster';

const DT = 1 / 60;
const T = getTerrain();
let physics: Physics;

beforeAll(async () => {
  await initPhysics();
  physics = new Physics(T);
});

const place = (id: string) => PLACES.find((p) => p.id === id)!;
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(tx - fx, tz - fz);

class Play {
  readonly env = new Env();
  readonly world: GameWorld;
  readonly bus = new EventBus();
  readonly progress: Progress;
  readonly p: PlayerController;
  readonly combat: Combat;
  readonly quests: QuestSystem;
  readonly sys: Systems;
  readonly sp: SetPieces;
  readonly tr: Traversal;
  readonly intent = emptyIntent();
  readonly triggers: { id: string; t: number }[] = [];
  readonly notes: string[] = [];
  readonly done: string[] = [];
  t = 0;
  /** keep the player's hp topped up (fights only) */
  godly = false;

  constructor() {
    this.env.dayPhase = 0.3;
    this.world = new GameWorld(this.env, T);
    this.world.solids = physics;
    const ctx = { bus: this.bus, world: this.world, rand: rng(20261127) } as unknown as SimContext;
    this.progress = createProgress(ctx); ctx.progress = this.progress;
    this.p = new PlayerController({ world: this.world, physics, bus: this.bus, progress: this.progress }); ctx.player = this.p;
    this.combat = createCombat(ctx) as Combat; ctx.combat = this.combat;
    this.quests = createQuests(ctx); ctx.quests = this.quests;
    const deps = { world: this.world, physics, bus: this.bus, player: this.p, progress: this.progress, combat: this.combat, quests: this.quests, storage: null };
    this.sys = new Systems(deps);
    this.sp = new SetPieces({ ...deps, systems: this.sys });
    this.tr = new Traversal({ ...deps, systems: this.sys });
    this.bus.on('trigger', (e) => this.triggers.push({ id: e.id, t: this.t }));
    this.bus.on('quest:complete', (e) => { if (e.id.startsWith('mq')) this.done.push(`${e.id} @${this.t.toFixed(0)}s`); });
    const sp = this.quests.respawnPoint();
    this.p.teleport(sp.x, sp.y, sp.z, sp.yaw);
  }

  dispose(): void { this.sp.dispose(); this.tr.dispose(); this.sys.dispose(); }

  fired(id: string): number { return this.triggers.filter((e) => e.id === id).length; }
  note(s: string): void { this.notes.push(s); }
  state(id: string) { return this.quests.questState(id); }
  hasItem(id: string): boolean { return this.progress.has(id as never); }

  /** one fixed step, in game.ts order */
  step(): void {
    const it = this.intent;
    this.env.step(DT);
    physics.update(DT);
    if (this.p.mode === 'sail') this.sys.steerToward(it.moveX, it.moveZ, it.sprint);
    this.sys.preStep(DT);
    this.sp.preStep(DT);
    this.tr.preStep(DT, it);
    this.p.step(DT, it);
    this.progress.step(DT);
    this.combat.step(DT);
    this.quests.step(DT);
    this.sys.step(DT);
    this.sp.step(DT);
    this.tr.step(DT);
    it.jumpPressed = false; it.dodgePressed = false;
    if (this.godly && this.p.alive) this.progress.sheet.hp = this.progress.sheet.maxHp;
    this.t += DT;
  }

  /** run up to `seconds`, stopping early when `until` is true; returns whether it became true */
  run(seconds: number, until?: () => boolean): boolean {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n; i++) {
      this.step();
      if (until?.()) return true;
    }
    return !!until?.();
  }

  /** the interact button, routed as game.ts routes it */
  press(): boolean {
    return this.sp.interact() || this.tr.interact() || this.sys.interact();
  }

  level(n: number): void {
    while (this.progress.sheet.level < n) this.progress.addXp(this.progress.sheet.xpNext - this.progress.sheet.xp + 1);
  }

  /** stand on the ground at (x, z), facing `yaw` */
  stand(x: number, z: number, hintY: number, yaw = 0): void {
    const g = physics.groundAt(x, z, hintY);
    this.p.teleport(x, (g ?? hintY) + 0.05, z, yaw);
    this.intent.moveX = this.intent.moveZ = 0;
    this.run(0.35);
  }

  /** in the water at (x, y, z) */
  swimAt(x: number, y: number, z: number, yaw = 0): void {
    this.p.teleport(x, y, z, yaw);
    this.run(0.3);
  }

  /** talk to an npc through the prompt, clicking the first option until the dialog closes */
  talk(npcId: string): string[] {
    const n = this.quests.npcs.find((q) => q.id === npcId)!;
    const off = 1.4;
    let ok = false;
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const x = n.pos.x + Math.sin(n.yaw + a) * off, z = n.pos.z + Math.cos(n.yaw + a) * off;
      this.stand(x, z, n.pos.y + 1.5, yawTo(x, z, n.pos.x, n.pos.z));
      if (this.sys.prompt?.kind === 'talk' && this.sys.prompt.id === npcId) { ok = true; break; }
    }
    const lines: string[] = [];
    if (!ok) { this.note(`talk ${npcId}: no Talk prompt next to the npc (prompt ${JSON.stringify(this.sys.prompt)}); quests.talk instead`); this.quests.talk(npcId); }
    else this.press();
    for (let i = 0; i < 40 && this.quests.dialog; i++) { lines.push(this.quests.dialog.text); this.quests.choose(0); }
    this.run(0.1);
    return lines;
  }

  /** use an interactable through the prompt (walking up to it); quests.use (noted) if no prompt offered it */
  use(id: string, how: 'stand' | 'swim' = 'stand'): void {
    const ia = this.quests.interactables.find((q) => q.id === id)!;
    expect(ia, id).toBeDefined();
    let ok = false;
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2, Math.PI / 4]) {
      const r = Math.min(1.2, ia.radius * 0.6);
      const x = ia.pos.x + Math.sin(a) * r, z = ia.pos.z + Math.cos(a) * r;
      if (how === 'swim') this.swimAt(x, ia.pos.y + 1, z, yawTo(x, z, ia.pos.x, ia.pos.z));
      else this.stand(x, z, ia.pos.y + 1.5, yawTo(x, z, ia.pos.x, ia.pos.z));
      if (this.sys.prompt?.kind === 'use' && this.sys.prompt.id === id) { ok = true; break; }
    }
    if (ok) this.press();
    else {
      this.note(`use ${id}: no prompt for it (prompt ${this.sys.prompt?.id ?? 'none'}, visible ${ia.visible}, enabled ${ia.enabled}, mode ${this.p.mode}); quests.use instead`);
      this.quests.use(id);
    }
    this.run(0.1);
  }

  /**
   * Beat `n` enemies of the given kinds with sword swings (combat.melee from the player's chest, the way the
   * attack actions swing), stepping up beside the target first: a weak part if one is open, any live part,
   * else the body. `near` goes to where they live when none is about.
   */
  kill(ids: EnemyId[], n: number, opts: { seconds?: number; power?: number; near?: () => void } = {}): number {
    let done = 0;
    const deadline = this.t + (opts.seconds ?? 120);
    const tgt = new Vector3(), chest = new Vector3();
    this.godly = true;
    while (done < n && this.t < deadline) {
      const P = this.p.pos;
      const live = this.combat.enemies.filter((e) => ids.includes(e.defId) && e.alive).sort((a, b) => a.pos.distanceTo(P) - b.pos.distanceTo(P));
      if (!live.length) { opts.near?.(); this.run(0.5); continue; }
      const e = live[0];
      for (let k = 0; k < 2000 && e.alive && this.t < deadline; k++) {
        const part = e.parts.filter((q) => q.alive).sort((a, b) => Number(b.weak) - Number(a.weak))[0];
        if (part) tgt.copy(part.pos); else tgt.set(e.pos.x, e.grounded ? e.pos.y + Math.min(1, e.height / 2) : e.pos.y, e.pos.z);
        const rr = part ? part.radius : e.radius;
        // step up beside it: on the ground under it if there is any close by, else level with it (swimming)
        const dh = Math.hypot(tgt.x - P.x, tgt.z - P.z);
        if (dh > rr + 2.2 || Math.abs(tgt.y - (P.y + 1.2)) > 3) {
          let ox = P.x - tgt.x, oz = P.z - tgt.z;
          const l = Math.hypot(ox, oz);
          if (l < 0.1) { ox = 1; oz = 0; } else { ox /= l; oz /= l; }
          let x = tgt.x + ox * (rr + 1.2), z = tgt.z + oz * (rr + 1.2);
          let g = physics.groundAt(x, z, tgt.y + 1);
          // a foe with its back to a drop (the Gull's stern) is met from a side that has floor
          const floor = (y: number | null) => y !== null && tgt.y - y < 3.5 && tgt.y - y > -1;
          for (let i = 1; i < 8 && !floor(g); i++) {
            const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
            const x2 = tgt.x + (ox * c - oz * s) * (rr + 1.2), z2 = tgt.z + (ox * s + oz * c) * (rr + 1.2);
            const g2 = physics.groundAt(x2, z2, tgt.y + 1);
            if (floor(g2)) { x = x2; z = z2; g = g2; }
          }
          const y = g !== null && tgt.y - g < 3.5 && tgt.y - g > -1 ? g + 0.05 : tgt.y - 1.2;
          this.p.teleport(x, y, z, yawTo(x, z, tgt.x, tgt.z));
          this.run(DT);
        }
        chest.set(P.x, P.y + 1.2, P.z);
        this.combat.melee({ origin: chest, yaw: yawTo(P.x, P.z, tgt.x, tgt.z), range: rr + 2.4, arc: 2.2, vertical: 2.5, weapon: this.progress.melee, power: opts.power ?? 3, kind: 'slash', knock: 2 });
        this.run(0.25);
      }
      if (!e.alive) done++;
    }
    this.godly = false;
    this.run(0.3);
    return done;
  }

  /** win one of the main quest's own fights, every wave, where it stands */
  win(id: string, ids: EnemyId[], seconds = 90): void {
    const n0 = this.fired(`${id}:beaten`), end = this.t + seconds;
    expect(this.run(10, () => this.combat.enemies.some((e) => e.tag === encounterTag(id) && e.alive)), `${id} starts`).toBe(true);
    while (this.fired(`${id}:beaten`) === n0 && this.t < end) {
      if (this.combat.enemies.some((e) => e.tag === encounterTag(id) && e.alive)) this.kill(ids, 1, { seconds: 20 }); else this.run(0.25);
    }
    expect(this.fired(`${id}:beaten`), `${id} beaten`).toBe(n0 + 1);
  }

  /** take the helm of the Sandpiper from the water beside it, through the Board prompt */
  boardBoatAt(x: number, z: number, yaw: number): void {
    const b = this.sys.boat!;
    b.place(x, z, yaw);
    const side = new Vector3();
    for (const r of [2.4, -2.4]) {
      b.local(0, r, 0, side);
      this.swimAt(side.x, this.world.sea.surfaceAt(side.x, side.z) - 1.2, side.z, yawTo(side.x, side.z, b.pos.x, b.pos.z));
      if (this.sys.prompt?.kind === 'board' && !this.sp.prompt) break;
    }
    if (this.sys.prompt?.kind !== 'board' || this.sp.prompt) this.note(`board boat at ${x.toFixed(0)},${z.toFixed(0)}: no clean Board prompt (mode ${this.p.mode}, prompt ${this.sys.prompt?.kind ?? 'none'}, set piece prompt ${this.sp.prompt?.id ?? 'none'})`);
    this.press();
    this.run(0.1);
    expect(this.sys.sailing, 'sailing').toBe(true);
  }

  /** is the quest's current objective (by index) complete? */
  objDone(qid: string, i = 0): boolean {
    const v = this.quests.quests().find((q) => q.id === qid);
    return !!v && (v.state !== 'active' || !!v.objectives[i]?.done);
  }

  /** an objective a trigger should have completed: record whether the world's own trigger did it */
  expectTrigger(qid: string, trig: string, before: number): void {
    const after = this.fired(trig);
    if (after <= before) this.note(`${qid}: '${trig}' never fired; the step passed only through the quest's alt fallback poll`);
  }
}

// =============================================================================================

describe('main quest, played headless', () => {
  it('Washed Ashore to the ending: all 13 main quests done, one ending', { timeout: 120_000 }, () => {
    const g = new Play();
    const wall0 = performance.now();
    try {
      g.run(0.5);
      const S = (id: string) => g.state(id).state;

      // ---- mq01 Washed Ashore -------------------------------------------------------------
      expect(S('mq01_ashore')).toBe('active');
      g.talk('nana');
      expect(g.quests.flag('intro_done')).toBe(true);
      const dw = place('driftwood');
      g.kill(['sandCrab'], 4, { near: () => g.stand(dw.x + 10, dw.z - 10, 30) });
      expect(S('mq01_ashore')).toBe('ready');
      g.talk('nana');
      expect(S('mq01_ashore')).toBe('done');

      // ---- mq02 A Boat of Your Own -------------------------------------------------------
      g.talk('nana');
      expect(S('mq02_boat')).toBe('active');
      for (const id of ['plank_1', 'plank_2', 'plank_3', 'sailcloth_nest']) g.use(id);
      g.win('nest', ['biscuitGull']);
      expect(S('mq02_boat')).toBe('ready');
      g.talk('nana');
      expect(S('mq02_boat')).toBe('done');
      expect(g.hasItem('boat')).toBe(true);

      // ---- mq03 The Dark Lamp --------------------------------------------------------------
      g.level(4);
      g.talk('nana');
      expect(S('mq03_lighthouse')).toBe('active');
      {
        // go to where the Sandpiper's own exit point is (the dock in the game; headless there is no dock
        // collider, so that is the water beside her) and board her there
        g.run(0.1);
        const b = g.sys.boat!;
        const ex = b.exitPoint(new Vector3());
        const launched = g.fired('boat:launched');
        g.p.teleport(ex.x, ex.y, ex.z, yawTo(ex.x, ex.z, b.pos.x, b.pos.z));
        g.run(0.3);
        if (g.sys.prompt?.kind !== 'board') g.note(`mq03: no Board prompt beside the Sandpiper at her mooring (prompt ${g.sys.prompt?.kind ?? 'none'}, mode ${g.p.mode})`);
        g.press();
        g.run(0.3);
        expect(g.sys.sailing).toBe(true);
        g.expectTrigger('mq03_lighthouse', 'boat:launched', launched);
        // sail a little under our own steam, then hop (teleport) to the lighthouse's water
        g.intent.moveX = Math.sin(b.yaw); g.intent.moveZ = Math.cos(b.yaw);
        g.run(3);
        g.intent.moveX = g.intent.moveZ = 0;
        const lh = place('lighthouse');
        b.place(lh.x + 30, lh.z, -Math.PI / 2);
        g.run(1.5, () => g.objDone('mq03_lighthouse'));
      }
      expect(g.state('mq03_lighthouse').step).toBeGreaterThanOrEqual(2);
      g.press(); // disembark
      g.kill(['bilgeDeckhand', 'barnacleBruiser'], 5, { near: () => g.stand(place('lighthouse').x, place('lighthouse').z + 10, 60) });
      expect(g.state('mq03_lighthouse').step).toBe(3);
      g.talk('fitch');
      expect(S('mq03_lighthouse')).toBe('done');
      expect(g.hasItem('harpoon') && g.hasItem('tideBell')).toBe(true);

      // ---- mq04 Low Tide at the Marigold ---------------------------------------------------
      g.level(6);
      g.talk('fitch');
      expect(S('mq04_wreck')).toBe('active');
      {
        const low0 = g.fired('tide:low');
        g.use('bell_sands');
        expect(g.state('mq04_wreck').step).toBe(1);
        // wait for the sea to drain off the reef (a rung bell rushes the ebb)
        const tBell = g.t;
        g.run(40, () => g.state('mq04_wreck').step >= 2);
        g.note(`info: mq04 low tide ${g.state('mq04_wreck').step >= 2 ? `came ${(g.t - tBell).toFixed(1)} s after the bell` : 'never came within 40 s of the bell'}`);
        g.expectTrigger('mq04_wreck', 'tide:low', low0);
        // walk into the wreck while the sea is out
        const ent0 = g.fired('wreck:entered');
        g.stand(-172 + 3, 52 + 2, 5);
        g.run(1, () => g.state('mq04_wreck').step >= 3);
        g.expectTrigger('mq04_wreck', 'wreck:entered', ent0);
        expect(g.state('mq04_wreck').step).toBe(3);
        g.kill(['rustjaw'], 1, { seconds: 60 });
        expect(g.state('mq04_wreck').step).toBe(4);
        const esc0 = g.fired('wreck:escaped');
        g.use('chest_marigold');
        expect(g.hasItem('shardWreck') && g.hasItem('lens')).toBe(true);
        // stay inside: the flood sweeps us out onto the Stepping Sands
        let swept = false;
        g.sp.onFloodSweep.push((e) => { if (e === 'start') swept = true; });
        g.run(30, () => S('mq04_wreck') === 'done');
        if (!swept) g.note('mq04: the flood never swept the player out of the wreck');
        g.expectTrigger('mq04_wreck', 'wreck:escaped', esc0);
      }
      expect(S('mq04_wreck')).toBe('done');

      // ---- mq05 Light the Lamp ---------------------------------------------------------------
      g.talk('fitch');
      expect(S('mq05_lamp')).toBe('active');
      g.use('lighthouse_lamp');
      g.run(0.6);
      g.talk('nana_rock');
      { const s = ENCOUNTERS.find((e) => e.id === 'ghosts')!.spot!; g.stand(s[0], s[1], 20); } // down on the Strand
      g.win('ghosts', ['lostSailor'], 150);
      expect(S('mq05_lamp')).toBe('done');
      expect(g.fired('lighthouse:lit')).toBe(1);

      // ---- mq06 The Ray in the Net -----------------------------------------------------------
      g.level(8);
      g.talk('fitch');
      expect(S('mq06_skimmer')).toBe('active');
      {
        const net = g.quests.interactables.find((q) => q.id === 'net_1')!;
        g.swimAt(net.pos.x + 3, net.pos.y + 3, net.pos.z);
        g.run(1.5, () => g.state('mq06_skimmer').step >= 1);
        expect(g.state('mq06_skimmer').step).toBe(1);
        for (const id of ['net_1', 'net_2', 'net_3', 'net_4']) g.use(id, 'swim');
      }
      expect(S('mq06_skimmer')).toBe('done');
      expect(g.hasItem('mantaWhistle')).toBe(true);

      // ---- mq07 The Floor of the Sea ---------------------------------------------------------
      g.level(10);
      expect(S('mq07_below')).toBe('active');
      {
        const deep0 = g.fired('deep:arrived');
        // whistle Skimmer in open water, ride her down to the floor of the sea, then let go and sink
        // through the water's floor into the Dry Deep (the bubble glide)
        // the open sea inside the Crown Stones: nothing between the surface and the water's floor
        const x = 32, z = 32;
        g.swimAt(x, g.world.sea.surfaceAt(x, z) - 4, z, yawTo(x, z, 0, 0));
        expect(g.tr.whistle()).toBe(true);
        g.run(30, () => { g.intent.vertical = -1; return g.tr.manta.pos.y < CEIL + 4; });
        g.intent.vertical = 0;
        if (g.tr.manta.pos.y > CEIL + 6) g.note(`mq07: Skimmer did not get down to the floor of the sea (at y ${g.tr.manta.pos.y.toFixed(1)})`);
        g.press(); // let go of Skimmer
        expect(g.tr.manta.active).toBe(false);
        g.run(40, () => { g.intent.vertical = -1; return g.fired('deep:arrived') > deep0; });
        g.intent.vertical = 0;
        g.expectTrigger('mq07_below', 'deep:arrived', deep0);
        g.run(1);
      }
      expect(g.state('mq07_below').step).toBe(1);
      g.talk('lumen');
      expect(S('mq07_below')).toBe('done');

      // ---- mq08 Three Lanterns --------------------------------------------------------------
      g.level(11);
      g.talk('lumen');
      expect(S('mq08_beacons')).toBe('active');
      for (const id of ['beacon_falls', 'beacon_kelp', 'beacon_dunes']) g.use(id);
      expect(g.state('mq08_beacons').step).toBe(1);
      g.run(0.6);
      g.stand(20, 20, -205);
      g.run(1, () => g.state('mq08_beacons').step >= 2);
      g.talk('lumen_wall');
      expect(S('mq08_beacons')).toBe('done');
      expect(g.hasItem('trident')).toBe(true);

      // ---- mq09 The Grinning Gull -------------------------------------------------------------
      g.level(12);
      g.talk('odessa');
      expect(S('mq09_gull')).toBe('active');
      {
        const G = g.sp.gull;
        const side = g.sp.gullToWorld([gullHalfBeam(0) + 2.6, 0, 0], new Vector3());
        const board0 = g.fired('ship:boarded');
        g.boardBoatAt(side.x, side.z, G.yaw);
        // keep station alongside her for a moment (she sails at 6 m/s)
        g.run(DT);
        if (g.sp.prompt?.id !== 'gull') g.note(`mq09: no Board prompt alongside the Gull (sp.prompt ${g.sp.prompt?.id ?? 'none'})`);
        g.press();
        g.run(1);
        g.expectTrigger('mq09_gull', 'ship:boarded', board0);
        expect(g.p.platform).toBe(g.sp.platform);
        expect(g.state('mq09_gull').step).toBe(1);
        g.run(0.5);
        const cap = g.combat.enemies.find((e) => e.defId === 'captainScuttle' && e.alive);
        if (!cap) g.note('mq09: Captain Scuttle did not appear on the quarterdeck');
        // fight from the deck: stay aboard while she sails
        g.kill(['captainScuttle'], 1, { seconds: 90, near: () => {} });
        if (!g.sp.onGull(g.p.pos)) g.note('mq09: the player fell off the Gull during the captain fight');
      }
      expect(S('mq09_gull')).toBe('ready');
      expect(g.hasItem('maelstromChart')).toBe(true);
      g.talk('odessa');
      expect(S('mq09_gull')).toBe('done');

      // ---- mq10 Into the Maelstrom ------------------------------------------------------------
      g.level(15);
      g.talk('tully');
      expect(S('mq10_maelstrom')).toBe('active');
      {
        const M = MAELSTROM;
        const th = 2.4, r = 55, x = M.x + Math.sin(th) * r, z = M.z + Math.cos(th) * r;
        const desc0 = g.fired('maelstrom:descended');
        g.boardBoatAt(x, z, yawTo(x, z, M.x, M.z));
        g.run(40, () => {
          const b = g.sys.boat!;
          const d = Math.hypot(M.x - b.pos.x, M.z - b.pos.z) || 1;
          g.intent.moveX = (M.x - b.pos.x) / d; g.intent.moveZ = (M.z - b.pos.z) / d;
          return g.sp.maelstrom.docked;
        });
        g.intent.moveX = g.intent.moveZ = 0;
        g.expectTrigger('mq10_maelstrom', 'maelstrom:descended', desc0);
        g.run(1);
        expect(g.p.mode).toBe('ground');
        expect(Math.hypot(g.sys.boat!.pos.x - KEEP_DOCK.x, g.sys.boat!.pos.z - KEEP_DOCK.z)).toBeLessThan(1);
      }
      expect(g.state('mq10_maelstrom').step).toBe(1);
      g.kill(['admiralMaw'], 1, { seconds: 120 });
      expect(S('mq10_maelstrom')).toBe('done');
      expect(g.hasItem('shardStorm')).toBe(true);

      // ---- mq11 The Mountain's Heart ----------------------------------------------------------
      g.talk('brakka');
      expect(S('mq11_ember')).toBe('active');
      {
        const sum0 = g.fired('summit:reached');
        g.stand(207, 4, 400);
        g.run(1, () => g.state('mq11_ember').step >= 1);
        g.expectTrigger('mq11_ember', 'summit:reached', sum0);
        expect(g.state('mq11_ember').step).toBe(1);
        g.kill(['emberTyrant'], 1, { seconds: 90 });
        expect(g.state('mq11_ember').step).toBe(2);
        g.use('ember_heart');
        expect(g.hasItem('emberHeart')).toBe(true);
        g.use('forge_emberroot');
        g.talk('brakka');
      }
      expect(S('mq11_ember')).toBe('done');
      expect(g.hasItem('pressureLamp')).toBe(true);

      // ---- mq12 The Drowned Court --------------------------------------------------------------
      g.level(18);
      g.talk('brakka');
      expect(S('mq12_palace')).toBe('active');
      {
        const tr0 = g.fired('trench:entered');
        g.swimAt(TRENCH.x, -20, TRENCH.z);
        g.run(8, () => { g.intent.vertical = -1; return g.state('mq12_palace').step >= 1; });
        g.intent.vertical = 0;
        g.expectTrigger('mq12_palace', 'trench:entered', tr0);
        expect(g.state('mq12_palace').step).toBe(1);
        // swim down the Trench to the Sunken Palace (the Pressure Lamp keeps the crush off)
        const hp0 = g.progress.sheet.hp;
        g.swimAt(165, T.lowerAt(165, 150) + 14, 150);
        if (g.sys.crushing || g.progress.sheet.hp < hp0) g.note('mq12: crushed at the palace with the Pressure Lamp');
        g.kill(['pearlWarden'], 1, { seconds: 120 });
      }
      expect(S('mq12_palace')).toBe('done');
      expect(g.hasItem('shardPearl')).toBe(true);

      // ---- mq13 Crown the Tide -------------------------------------------------------------------
      g.level(20);
      expect(S('mq13_crown')).toBe('active');
      g.talk('lumen');
      expect(g.state('mq13_crown').step).toBe(1);
      {
        const th = g.quests.interactables.find((q) => q.id === 'throne_tides')!;
        g.stand(th.pos.x + 6, th.pos.z, th.pos.y + 2);
        g.run(1.5, () => g.state('mq13_crown').step >= 2);
        expect(g.state('mq13_crown').step).toBe(2);
        g.use('throne_tides');
        expect(g.fired('crown:set')).toBe(1);
        expect(g.state('mq13_crown').step).toBe(3);
        g.run(2);
        const killedAt = { t: -1 };
        g.bus.on('enemy:death', (e) => { if (e.defId === 'oldHunger') killedAt.t = g.t; });
        const phases: number[] = [];
        g.bus.on('boss:phase', (e) => { if (e.defId === 'oldHunger') phases.push(e.phase); });
        g.kill(['oldHunger'], 1, { seconds: 240, near: () => {} });
        expect(killedAt.t).toBeGreaterThan(0);
        g.run(6);
        expect(g.fired('ending')).toBe(1);
        expect(g.triggers.find((e) => e.id === 'ending')!.t).toBeGreaterThanOrEqual(killedAt.t);
        // the fight went through all three phases of the finale
        expect(phases).toEqual([1, 2]);
        expect(g.world.sea.throneMode).toBe('none');
      }
      expect(S('mq13_crown')).toBe('done');

      for (const q of MAIN_QUESTS) expect(S(q.id), q.id).toBe('done');
      // nothing had to go through a fallback: every trigger fired from the world, every prompt offered itself
      expect(g.notes.filter((n) => !n.startsWith('info:'))).toEqual([]);
    } finally {
      console.log(`[playthrough] sim ${g.t.toFixed(0)} s in ${((performance.now() - wall0) / 1000).toFixed(1)} s wall\n  done: ${g.done.join(', ')}\n  notes:\n    ${g.notes.join('\n    ')}`);
      g.dispose();
    }
  });
});
