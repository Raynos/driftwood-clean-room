// A world that lives: the wiring. Feeds the zone channel what really happens (tide, night,
// storms, bosses, rares, the hero's levels, deaths and discoveries), keeps the ledger, and
// hands the chat dock its words. The rules live in the pure modules beside this one.

import type { Game } from '../game';
import { solidSailors } from '../folk';
import type { Hud } from '../../ui/hud';
import { DiveBuoy } from './buoy';
import { questMarker } from '../../ui/hud';
import { paidWords } from '../../ui/quiet';
import { ChatDock, HapClock } from '../../ui/chat';
import { itemById } from '../../data/items';
import { bossById, rosterById } from '../../data/roster';
import { CEIL, PLACES } from '../../world/layout';
import { Director, type DirWorld, type Speaker } from './director';
import type { QuickId } from './lines';
import { SAILORS } from './people';
import { Sailors } from './sailors';
import { SailorView } from './sailorView';
import { groundBy, wayBlocked, wayRound } from './footing';
import { Folk, ROUNDS, type FolkState, type V2 } from './rounds';
import { DAY_FRACTION } from '../../world/env';
import { Signal } from './signal';
import { FittingsView } from './fittingsView';
import { fitOf } from '../../sim/progress/economy';
import { BOAT_TUNING } from '../boat';
import { fittingById } from '../../data/fittings';
import type { ItemId } from '../../data/items';
import { SUMMON, callsSailors, endBanner, flagsFor, holdsSailor, siteOf, type HapSite } from './calls';

/** the name people use for where a point is: the smallest named place around it, or the nearest */
export function placeName(x: number, z: number, deep = false): string {
  let best = '', br = Infinity, near = '', nd = Infinity;
  for (const p of PLACES) {
    if ((p.layer === 'deep') !== deep) continue;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < p.r && p.r < br) { br = p.r; best = p.name; }
    if (d - p.r < nd) { nd = d - p.r; near = p.name; }
  }
  return best || (nd < 60 ? `the waters off ${near}` : 'the open sea');
}

export class Life {
  readonly director = new Director(20261207);
  readonly chat: ChatDock;
  readonly sailors: Sailors;
  readonly sailorView: SailorView;
  readonly folk: Folk;
  readonly signal: Signal;
  readonly buoy: DiveBuoy;
  readonly clock: HapClock;
  readonly fittings: FittingsView;
  /** the happening that is calling, and the sailor it holds */
  private hap: { site: HapSite; captive: string | null } | null = null;
  /** everyone who may speak: the sailors first, then the folk */
  readonly speakers: Speaker[] = [];
  private w: DirWorld;
  private tickT = 0;
  private wasNight: boolean | null = null;
  private tide: 'high' | 'low' | null = null;
  private stormSrc = 'none';
  /** rares are spoken of at most once in RARE_EVERY seconds (they come in runs) */
  private rareT = -Infinity;

  constructor(private g: Game, private hud: Hud) {
    for (const s of SAILORS) this.speakers.push({ id: s.id, name: s.name, level: s.level, cls: s.cls, x: 0, z: 0 });
    for (const n of g.quests.npcs) this.speakers.push({ id: n.id, name: n.name, folk: true, x: n.pos.x, z: n.pos.z });
    this.w = { level: 1, hx: 0, hz: 0, night: false, deep: false, speakers: this.speakers };
    const root = hud.root;
    this.chat = new ChatDock({
      ui: root,
      desk: () => root.classList.contains('desk'),
      roomy: () => root.classList.contains('wide'),
      hidden: () => root.classList.contains('talk') || root.classList.contains('menu') || root.classList.contains('cine'),
      fighting: () => !!g.combat.activeBoss || g.combat.enemies.some((e) => e.aggro && e.alive),
      releasePointer: () => g.input.releasePointer(),
      takePointer: () => { if (!g.input.blocked) g.input.takePointer(); },
      sfx: (name) => g.bus.emit('sfx', { name }),
      ask: (id) => this.ask(id),
    }, this.director);
    // the other sailors: a timed route each, bodies for the nearest few, sails on the horizon
    const T = g.world.terrain;
    this.sailors = new Sailors((x, z) => T.upperAt(x, z));
    this.sailorView = new SailorView(this.sailors, g.world, g.vfx);
    g.others = solidSailors(this.sailors.list, g.player.pos, (x, z, y) => g.world.groundAt(x, z, y)); // (one stood inside the hero on the camp dock)
    g.gfx.scene.add(this.sailorView.group);
    // the folk's rounds: stops whose way there is not walkable are dropped at the start
    // happenings that call: a pillar and flares over them, a countdown on screen
    this.signal = new Signal(g.vfx);
    g.gfx.scene.add(this.signal.mesh);
    // a buoy rides over a tracked quest that lies on the sea bed
    this.buoy = new DiveBuoy(g.world);
    g.gfx.scene.add(this.buoy.root);
    this.clock = new HapClock({ ui: root, hidden: () => root.classList.contains('talk') || root.classList.contains('menu') || root.classList.contains('cine') });
    // the Sandpiper's fittings: her handling, and what shows on her
    this.fittings = new FittingsView(g.boatView.root);
    this.folk = new Folk(ROUNDS, g.quests.npcs.map((n) => n.id), (a, b) => this.blocked(a, b));
    this.listen();
    g.onStep.push((dt) => this.step(dt));
    g.onFrame.push((dt) => this.frame(dt));
  }

  private get now(): number { return this.g.time; }

  private listen(): void {
    const g = this.g, bus = g.bus, d = this.director;
    bus.on('player:levelup', (e) => d.heard({ topic: 'ding', vars: { level: String(e.level) }, news: `the castaway just reached level ${e.level}` }, this.now));
    bus.on('player:death', () => d.heard({ topic: 'death' }, this.now));
    bus.on('boss:end', (e) => { if (e.won) { const b = bossById(e.defId); d.heard({ topic: 'boss', vars: { boss: b?.name ?? 'that thing' }, news: `${b?.name ?? 'a boss'} is down`, once: 'boss:' + e.defId }, this.now); } });
    bus.on('place:discover', (e) => { const p = PLACES.find((q) => q.id === e.id); if (p) d.heard({ topic: 'discover', vars: { place: p.name }, here: { r: p.r + 10, x: p.x, z: p.z, deep: p.layer === 'deep' } }, this.now); });
    bus.on('quest:complete', (e) => {
      const q = g.quests.quests().find((x) => x.id === e.id);
      if (q && q.kind === 'main') d.heard({ topic: 'questDone', vars: { quest: q.name }, news: `somebody finished ${q.name}` }, this.now);
    });
    bus.on('enemy:spawn', (e) => {
      const en = g.combat.get(e.id), p = g.player.pos;
      if (!en || !en.rare || en.boss || Math.hypot(en.pos.x - p.x, en.pos.z - p.z) > 180 || this.now - this.rareT < 150) return;
      this.rareT = this.now;
      const rare = rosterById(en.defId)?.name ?? en.name;
      const place = placeName(en.pos.x, en.pos.z, en.pos.y < -80);
      d.heard({ topic: 'rare', x: en.pos.x, z: en.pos.z, vars: { rare, place }, news: `a shiny ${rare} was seen by ${place}`, once: 'rare:' + e.id }, this.now);
    });
    bus.on('happening:start', () => this.hapStart());
    // the boat is ready: Nana has two first fittings, one of them is worth buying before the first sail
    bus.on('quest:complete', (e) => { if (e.id === 'mq02_boat') this.hud.toast('Nana sells two fittings for the Sandpiper. Pick one before you sail.', 'info'); });
    bus.on('item:gain', (e) => { if (fittingById(e.id)) d.heard({ topic: 'fitted', vars: { item: itemById(e.id)?.name ?? 'a fitting' } }, this.now); });
    bus.on('happening:end', (e) => this.hapEnd(e.id, e.success, e.joined !== false, paidWords(e)));
    // the ledger: loot and sand dollars
    bus.on('item:gain', (e) => { const it = itemById(e.id); if (it) d.note(`${it.name}${e.count > 1 ? ` ×${e.count}` : ''}`, 'loot', this.now); });
    bus.on('dollars', (e) => { if (e.amount > 0) d.note(`+${e.amount} sand dollars`, 'gold', this.now); else if (e.amount < 0) d.note(`${e.amount} sand dollars`, 'spend', this.now); });
  }

  /** the hero says a quick line; the one they addressed answers */
  private ask(id: QuickId): void {
    const g = this.g;
    this.refreshWorld();
    const q = g.quests.tracked(), m = questMarker(g, q);
    const place = m ? { name: q?.marker?.label && !/^(Talk|Go|Sail|the marker)/.test(q.marker.label) ? q.marker.label : placeName(m.x, m.z, m.y < -80), x: m.x, z: m.z } : undefined;
    this.director.ask(id, this.now, this.w, place);
  }

  private refreshWorld(): void {
    const g = this.g, p = g.player.pos, w = this.w;
    w.level = g.progress.sheet.level; w.hx = p.x; w.hz = p.z;
    w.night = g.world.env.isNight; w.deep = p.y < -80;
    const npcs = g.quests.npcs;
    for (const s of this.speakers) {
      if (!s.folk) {
        const p = this.sailors.list.find((x) => x.def.id === s.id);
        if (p) { s.x = p.x; s.z = p.z; s.level = p.level; s.doing = p.doing; s.foe = p.foe?.name || undefined; }
        continue;
      }
      const n = npcs.find((x) => x.id === s.id);
      if (n) { s.x = n.pos.x; s.z = n.pos.z; }
    }
  }

  /** the world turning: night, dawn, the tide and storm fronts are heard as they happen */
  private watchWorld(): void {
    const g = this.g, env = g.world.env, d = this.director, now = this.now;
    const night = env.isNight;
    if (this.wasNight !== null && night !== this.wasNight) d.heard({ topic: night ? 'night' : 'dawn' }, now);
    this.wasNight = night;
    const low = env.lowness;
    const tide = low > 0.75 ? 'low' : low < 0.2 ? 'high' : this.tide;
    if (this.tide && tide !== this.tide) d.heard({ topic: tide === 'low' ? 'tideLow' : 'tideHigh', news: tide === 'low' ? 'the tide is out and the sandbars are up' : 'the tide came back in' }, now);
    this.tide = tide;
    const S = g.setPieces.storm, src = S.active && (S.source === 'front' || S.source === 'happening') ? 'storm' : 'none';
    if (src !== this.stormSrc) {
      if (src === 'storm') d.heard({ topic: 'storm', x: S.x, z: S.z, vars: { site: placeName(S.x, S.z) }, news: `there is a storm over ${placeName(S.x, S.z)}` }, now);
      else d.heard({ topic: 'stormEnd' }, now);
    }
    this.stormSrc = src;
  }

  private ground(x: number, z: number, y: number): number { return groundBy(this.g.world, x, z, y); }
  /** the level of the villager nearest a point (the deep folk live under the island) */
  private levelAt(a: V2): number {
    let ny = 0, nd = Infinity;
    for (const n of this.g.quests.npcs) { const d = Math.hypot(n.pos.x - a[0], n.pos.z - a[1]); if (d < nd) { nd = d; ny = n.pos.y; } }
    return ny;
  }
  /** a way a villager cannot walk: a drop, a wall, or water */
  private blocked(a: V2, b: V2): boolean { return wayBlocked(this.g.world, a, b, this.levelAt(a)); }

  /** the folk go round their work; their bodies follow (src/render/actors.ts reads anim and speed) */
  private stepFolk(dt: number): void {
    const g = this.g, p = g.player.pos, env = g.world.env, S = g.setPieces.storm;
    const dp = env.dayPhase, dusk = dp > DAY_FRACTION - 0.05 && dp < DAY_FRACTION + 0.05;
    const enemies = g.combat.enemies;
    if (!this.folk.path && this.g.walk.done) this.folk.path = (a, b) => wayRound(this.g.walk, a, b, this.levelAt(a));
    this.folk.step(dt, {
      hx: p.x, hz: p.z,
      talking: g.quests.dialog?.npcId ?? null,
      waiting: (id) => { const m = g.quests.npcs.find((n) => n.id === id)?.marker; return m === 'quest' || m === 'turnin' || m === 'main' || m === 'main_turnin'; },
      dusk, night: env.isNight,
      storm: (x, z) => (S.active && (S.source === 'front' || S.source === 'happening') && Math.hypot(x - S.x, z - S.z) < S.r ? Math.max(0.5, S.intensity) : 0),
      foeNear: (x, z, r) => { for (const e of enemies) if (e.alive && e.aggro && Math.hypot(e.pos.x - x, e.pos.z - z) < r) return e.pos; return null; },
    });
    for (const n of g.quests.npcs) {
      const f = this.folk.get(n.id);
      if (!f) continue;
      const v = n as typeof n & { anim?: FolkState['pose'] | 'run' | 'hurt'; speed?: number };
      if (Math.abs(f.x - n.pos.x) + Math.abs(f.z - n.pos.z) > 1e-4) {
        n.pos.y = this.ground(f.x, f.z, n.pos.y);
        n.pos.x = f.x; n.pos.z = f.z;
      }
      n.yaw = f.yaw; v.anim = f.speed > 0 ? 'run' : f.pose; v.speed = f.speed;
    }
    for (const e of this.folk.events.splice(0)) {
      const y = this.ground(e.x, e.z, g.quests.npcs.find((n) => n.id === e.id)?.pos.y ?? 0) + 2.2;
      g.vfx.spark({ x: e.x, y, z: e.z }, 0xffc86a, 8, 2.5);
    }
  }

  /** a happening calls: the zone hears of it, sailors come (the Ghost Tide catches one) */
  private hapStart(): void {
    const g = this.g, v = g.quests.happening, d = this.director;
    if (!v) return;
    const site = siteOf(v.id, v.x, v.z);
    if (!site) return;
    this.hap = { site, captive: null };
    if (callsSailors(site.kind) && site.at && !site.deep) {
      if (holdsSailor(site.kind)) {
        const c = this.sailors.capture(v.x, v.z, v.remaining, site.name);
        if (c) { this.hap.captive = c.def.id; d.heard({ topic: 'caught', who: c.def.id, vars: { site: site.site }, news: `the Ghost Tide has ${c.def.name} at ${site.site}` }, this.now); }
      }
      this.sailors.summon(v.x, v.z, v.remaining, site.name, SUMMON);
    }
    d.heard({ topic: 'hapStart', x: v.x, z: v.z, vars: { hap: site.name, site: site.site }, news: `${site.name} at ${site.site}` }, this.now);
  }

  /** won or lost: said in the zone and on screen, and left behind as flags quests can count */
  private hapEnd(id: string, success: boolean, joined: boolean, paid: string): void {
    const g = this.g, d = this.director, h = this.hap, name = h?.site.name ?? siteOf(id, 0, 0)?.name ?? 'The happening';
    for (const f of flagsFor(id, success, (x) => g.quests.flag(x))) g.quests.setFlag(f);
    const b = endBanner(name, success);
    if (joined) this.hud.banner(success ? 'lvl' : '', b.k, b.t, paid, 2.8);
    d.heard({ topic: success ? 'hapWon' : 'hapLost', vars: { hap: name } }, this.now);
    if (h?.captive && success) d.heard({ topic: 'freed', who: h.captive }, this.now);
    this.sailors.release(success);
    this.hap = null;
  }

  /** the signal over the happening and its countdown */
  private hapFrame(dt: number): void {
    const g = this.g, v = g.quests.happening, W = g.world;
    // called off (a boss fight, a restart): everyone goes back to their business
    if (this.hap && !v) { this.sailors.release(false); this.hap = null; }
    const kind = this.hap?.site.kind ?? 'dig';
    if (v) {
      const deep = !!this.hap?.site.deep;
      const y = deep ? W.groundAt(v.x, v.z, CEIL - 1) : Math.max(W.terrain.upperAt(v.x, v.z), W.sea.surfaceAt(v.x, v.z));
      this.signal.update(dt, true, v.x, Number.isFinite(y) ? y : 0, v.z, kind, deep ? CEIL : Infinity);
    } else this.signal.update(dt, false, 0, 0, 0, kind);
    this.clock.update(v ? { name: v.name, remaining: v.remaining, progress: v.progress, tally: v.tally ?? '', kind } : null);
  }

  /** the sailors' clock runs with the world's (it stops when the world is paused) */
  private step(dt: number): void {
    const g = this.g, p = g.player.pos;
    // the boat handles as her fittings say (the broad sail's own top speed in src/game/boat.ts is
    // folded in, so each sail tier is +15% over the bare boat)
    const b = g.systems.boat, has = (id: string) => g.progress.has(id as ItemId);
    if (b) {
      const f = fitOf(has);
      f.speed *= BOAT_TUNING.top / (b.bigSail ? BOAT_TUNING.topBigSail : BOAT_TUNING.top);
      b.fit = f;
    }
    this.fittings.update(has);
    this.stepFolk(dt);
    this.sailors.step(dt, { hx: p.x, hz: p.z, night: g.world.env.isNight, time: g.time });
    for (const e of this.sailors.events.splice(0)) {
      const who = e.who.def.id;
      if (e.kind === 'greet') this.director.heard({ topic: 'greet', who, here: { r: 25 } }, this.now);
      else if (e.kind === 'ding') this.director.heard({ topic: 'sailorDing', who, vars: { level: String(e.who.level) }, news: `${e.who.def.name} just reached level ${e.who.level}` }, this.now);
    }
  }

  private frame(dt: number): void {
    const dive = questMarker(this.g, this.g.quests.tracked())?.under ?? null;
    this.buoy.update(dt, dive);
    this.sailorView.update(dt, this.g.player.pos);
    this.hapFrame(dt);
    this.tickT -= dt;
    if (this.tickT <= 0) {
      this.tickT = 0.25;
      this.refreshWorld();
      this.watchWorld();
      this.director.tick(this.now, this.w);
    }
    this.chat.update(dt);
  }
}

export function attachLife(game: Game, hud: Hud): Life {
  return new Life(game, hud);
}
