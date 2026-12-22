// The game: owns every system, runs the fixed-step sim and the per-frame view.

import * as THREE from 'three';
import { EventBus } from '../sim/bus';
import type { SimContext } from '../sim/api';
import { createProgress, type Progress } from '../sim/progress';
import { createCombat } from '../sim/combat';
import { createQuests } from '../sim/quests';
import { GameWorld } from '../world/world';
import { CEIL } from '../world/layout';
import { rng } from '../world/noise';
import { Gfx, type WorldMeshes } from '../render/gfx';
import { buildTerrainMeshes } from '../render/terrainMesh';
import { drawnLand } from '../render/cliffRocks';
import { buildSites } from '../render/sites';
import { loadKit } from '../render/kit/pieces';
import { cliffsAside } from '../render/cliffPaint';
import { placeSolids } from './solids';
import { WalkMap } from '../world/walkmap';
import { tighten } from '../render/slim';
import { pageTier } from '../render/tier';
import { Scatter } from '../render/scatter';
import type { LoadStage } from '../front/front-logic';
import { Vfx } from '../render/vfx';
import { HeroView } from '../render/hero';
import { gullSeats } from '../render/chars/beaten';
import { heroKit, loadHeroV3 } from '../render/chars/load';
import { HeroV3 } from '../render/chars/heroV3';
import { Actors } from '../render/actors';
import { HERO_WEIGHT, Recoil, roomIn } from '../render/fx/recoil';
import type { MoveAnim } from '../render/models/humanoid';
import { Physics, initPhysics } from './physics';
import { PlayerController, emptyIntent, type PlayerEvent } from './player';
import { CameraRig, angDiff, thumbRects } from './camera';
import { Input } from './input';
import { restPitch } from './swim';
import { Currents } from './currents';
import { CURRENT_LINES } from '../world/currentLines';
import { CurrentFx } from '../render/currentFx';
import type { Director } from './shots/director';
import { ScenePage } from './shots/page';
import { bindScenes, createDirector } from './shots/stage';
import { findMoments } from './finds';
import { Actions } from './actions';
import { Systems } from './systems';
import { THRONE_WALL, ThroneWall } from './throneWall';
import { WreckTide } from './wreckTide';
import { wayOut, type Body } from './folk';
import { BoatView } from '../render/boatView';
import { WayOut } from './wayOut';
import { WorldFx } from '../render/worldFx';
import { HomesFx } from '../render/homesFx';
import { SeaLife } from '../render/seaLife';
import { Traversal } from './traversal';
import { GULL, gullDeckW, KEEP_RISER, SetPieces } from './setpieces';
import { TraversalFx } from '../render/traversalFx';
import { SKIMMER_HELD } from './shots/story';
import { SetpieceFx } from '../render/setpieceFx';
import { DeepCover } from '../render/deep/cover';
import { makeRainbow } from '../render/deep/rainbow';
import { StoryProps } from '../render/deep/storyProps';
import { LanternSky } from '../render/deep/lanternSky';
import { skyLife } from '../render/deep/skyLife';
import { TrenchDive } from '../render/deep/trenchDive';
import { ThroneRing } from '../render/deep/throneRing';
import { throneStateFor } from '../render/deep/throneState';
import { BossFx } from '../render/bossFx';
import { U as TOON_U } from '../render/toon';
import { PERFECT_SLOW } from './combat/feel';
import { setDoorFoes } from '../render/screenDoor';

const STEP = 1 / 60;

export type Combat = ReturnType<typeof createCombat>;
export type Quests = ReturnType<typeof createQuests>;

/** where the lighthouse beam goes into the sea (mq05 on) */
const BEAM_NET = SKIMMER_HELD, BEAM_THRONE = new THREE.Vector3(0, -30, 0);

export class Game {
  readonly world: GameWorld;
  readonly bus = new EventBus();
  readonly gfx: Gfx;
  readonly physics: Physics;
  readonly input: Input;
  readonly cam: CameraRig;
  readonly vfx = new Vfx();
  readonly hero: HeroView;
  readonly actors: Actors;
  readonly actions: Actions;
  readonly systems: Systems;
  readonly boatView: BoatView;
  readonly worldFx: WorldFx;
  readonly homesFx: HomesFx;
  readonly seaLife: SeaLife;
  readonly traversal: Traversal;
  readonly setPieces: SetPieces;
  readonly traversalFx: TraversalFx;
  readonly setpieceFx: SetpieceFx;
  readonly bossFx: BossFx;
  readonly throne: ThroneRing;
  readonly trenchDive: TrenchDive;
  readonly throneWall: ThroneWall;
  private readonly wreckTide: WreckTide;
  readonly lanternSky: LanternSky;
  private skyLife: THREE.Mesh; private rainbow: THREE.Mesh; private deepCover: DeepCover; private storyProps: StoryProps;
  readonly player: PlayerController;
  readonly progress: Progress;
  /** where feet can go (world/walkmap.ts): baked a little each frame from the first; ask it nothing until `done` */
  readonly walk: WalkMap;
  /** the sea's currents (currents.ts; laid out in world/currentLines.ts) */
  readonly currents = new Currents(CURRENT_LINES);
  private readonly currentFx: CurrentFx;
  readonly combat: Combat;
  readonly quests: Quests;
  readonly ctx: SimContext;

  /** seconds of simulated time */
  time = 0;
  /** freeze the sim for a few frames on big hits */
  hitStop = 0;
  /** the shove of a blow on the hero's drawn body (the camera and the fight keep to the real one) */
  readonly recoil = new Recoil();
  /** slow motion factor (1 = normal), eases back by itself */
  timeScale = 1;
  paused = false;
  /** 0..1 storm intensity (weather system) */
  storm = 0;
  musicOverride: import('../sim/api').MusicState | null = null;
  audio: import('../audio').DriftwoodAudio | null = null;
  fps = 60;

  private acc = 0;
  private last = 0;
  private intent = emptyIntent();
  private look = { x: 0, y: 0 };
  private mv = { x: 0, z: 0 };
  private prev = new THREE.Vector3(); private cur = new THREE.Vector3(); private rpos = new THREE.Vector3();
  private prevYaw = 0; private turn = 0;
  private camTarget = { pos: new THREE.Vector3(), eye: 1.6, speed: 0, moveYaw: 0, lift: 0, air: false, free: false };
  private readonly camWarn = new THREE.Vector3(); private readonly tmpKeep = new THREE.Vector3();
  private camWarnT = -1;
  /** when the hero last struck a foe or was struck (vfx clock) */
  private struckAt = -Infinity;
  private thumbKey = '';
  private doorFoes: { x: number; y: number; z: number; r: number; d: number }[] = [];
  private gazeAt = new THREE.Vector3(); private handAt = new THREE.Vector3(); private rideIn = { roll: 0, pitch: 0, steer: 0 };
  private frames = 0; private fpsAcc = 0;
  private finaleCheck = 1;
  private heroLamp = false;
  /** the one owner of every lens that is not the player's (shots/director.ts) */
  readonly director: Director;
  private readonly scenePage: ScenePage;
  /** a scene has the world held: foes keep off */
  standOff = false;
  private liftCam = false; private liftCamA = 0.6;
  private liftShot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 70 };
  private jumpQ = false; private dodgeQ = false;
  /** systems added by other modules; called in order */
  readonly onStep: ((dt: number) => void)[] = [];
  readonly onFrame: ((dt: number, alpha: number) => void)[] = [];
  /** hero animation overrides from the action system */
  heroAttack: { name: import('../render/models/humanoid').AttackName; phase: number; u: number; full: boolean; trail: boolean } | null = null;
  heroMoveOverride: MoveAnim | null = null;
  /** what he is doing in a scene, over everything play would have him do */
  scenePose: MoveAnim | null = null;
  /** the other players who are on their feet close by: as solid as the folk (folk.ts `solidSailors`) */
  others: readonly Body[] = [];
  /** and how fast it covers the ground (m/s) */
  scenePace = 0;
  heroArmed = true;
  heroHidden = false;
  heroHand: 'melee' | 'ranged' = 'melee';

  /**
   * Build the game a stage at a time. `stage` is called as each begins and may wait (the loading
   * screen paints and its toy moves between stages; src/front/boot.ts).
   */
  static async create(canvas: HTMLCanvasElement, ui: HTMLElement, stage: (id: LoadStage) => Promise<void> = async () => {}): Promise<Game> {
    await stage('tide');
    const files = Promise.all([loadKit(), loadHeroV3()]), stone = cliffsAside(); // (sent for at once: they come while the sea and the land are made)
    await initPhysics();
    const world = new GameWorld();
    await stage('islands');
    const drawn = drawnLand(world.terrain), terrain = buildTerrainMeshes(world.terrain, drawn);
    await stage('villages');
    await files;
    // (a phone: each part in fewer bytes as soon as it is made, so the loose corners of all of them are never held at once)
    const phone = pageTier().name === 'phone';
    if (phone) await tighten([terrain.upper, terrain.lower, terrain.roots]);
    const sites = buildSites(world.terrain);
    if (phone) await tighten(sites.map((s) => s.mesh));
    await stage('growth');
    const scatter = new Scatter(world.terrain);
    await stage('reefs');
    const physics = new Physics(world.terrain);
    placeSolids(physics, sites, scatter);
    physics.dropCopies();
    await stage('folk');
    await stone;
    return new Game(canvas, ui, world, physics, { terrain, drawn, sites, scatter });
  }

  private readonly held_ = { at: SKIMMER_HELD, lines: [] as THREE.Vector3[], fight: 0 };
  /** Skimmer in the pirates' net (mq06), and the lines that are still on her; null once she is free */
  private skimmerHeld(): { at: THREE.Vector3; lines: readonly THREE.Vector3[]; fight: number } | null {
    if (this.quests.flag('skimmer_freed')) return null;
    const H = this.held_; H.lines.length = 0;
    for (const i of this.quests.interactables) if (i.kind === 'net' && !i.used) H.lines.push(i.pos);
    H.fight = (4 - H.lines.length) * 0.4;
    return H.lines.length ? H : null;
  }

  private constructor(readonly canvas: HTMLCanvasElement, readonly ui: HTMLElement, world: GameWorld, physics: Physics, built: WorldMeshes) {
    this.world = world;
    this.gfx = new Gfx(canvas, world, built);
    this.physics = physics;
    world.solids = this.physics;
    this.walk = new WalkMap(world.terrain, physics.walkProbe());

    const ctx = { bus: this.bus, world, rand: rng(20261127) } as unknown as SimContext;
    this.ctx = ctx;
    this.progress = createProgress(ctx); ctx.progress = this.progress;
    this.player = new PlayerController({ world, physics: this.physics, bus: this.bus, progress: this.progress }); ctx.player = this.player;
    this.player.swim.currents = this.currents;
    this.combat = createCombat(ctx); ctx.combat = this.combat;
    this.quests = createQuests(ctx); ctx.quests = this.quests;

    this.input = new Input(canvas, ui);
    this.cam = new CameraRig(this.gfx.camera, world);
    // talk shots look round the sites' tents and stalls (the boom passes through them, the cut fades them)
    this.cam.occluders = this.gfx.sites.map((s) => s.mesh);
    this.cam.touch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
    // fight framing: the last warning laid on the ground, kept in frame while it stands
    this.bus.on('enemy:telegraph', (e) => { this.camWarn.copy(e.pos); this.camWarnT = this.vfx.now + e.duration; });
    // a boss showing itself holds the frame for its entrance; a perfect dodge pushes in through the slow
    this.bus.on('player:perfect', () => this.cam.push(0.14, PERFECT_SLOW.secs + 0.25));
    // fight framing holds a foe while the hero is at it: a blow either way counts (camera.ts FIGHT_HOLD)
    this.bus.on('player:damaged', () => { this.struckAt = this.vfx.now; });
    this.bus.on('hit', () => { this.struckAt = this.vfx.now; });
    this.gfx.scene.add(this.vfx.group);
    const groundAt = (x: number, z: number, y: number): number => world.groundAt(x, z, y), deck = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    this.vfx.floor = { groundAt, seaAt: (x, z) => world.sea.surfaceAt(x, z), deckAt: (p) => { const S = this.setPieces; return S.onGull(p) ? deck.compose(S.gull.pos, S.gull.quat, one) : null; } };
    this.onFrame.push(() => { const G = this.setPieces.gull; deck.compose(G.pos, G.quat, one); }); // (what is laid on her deck goes with her)
    if (heroKit()) { // the V3 hero (render/chars; ?hero=old for V2's): he stands behind today's surface; his feet ask the world for the ground
      const h = new HeroV3(this.gfx.scene, this.vfx); h.groundAt = (x, z, y) => this.world.groundAt(x, z, y);
      this.hero = h as unknown as HeroView;
    } else this.hero = new HeroView(this.gfx.scene, this.vfx);

    this.actors = new Actors(this.combat, this.quests, world, this.vfx, this.bus);
    this.actors.groundAt = groundAt; // the V3 folk plant their feet (render/chars/folk.ts)
    this.gfx.scene.add(this.actors.group);
    findMoments(this); // a chest, a bottle, a view: each has its flourish
    this.player.emitSfx = false;
    this.actions = new Actions(this);
    // blows shove the drawn bodies, never the simulated ones, and never into a wall or off a deck (render/fx/recoil.ts)
    const room = roomIn({ groundAt: (x, z, y) => this.world.groundAt(x, z, y), blocked: (x, y, z, r) => this.physics.overlapSphere(x, y, z, r) });
    this.actors.room = room; this.actors.knockOf = () => this.actions.fighter.move?.knock ?? 3;
    this.bus.on('player:damaged', (d) => {
      const p = this.player.pos, mode = this.player.mode; if (!d.dir || (mode !== 'ground' && mode !== 'air' && mode !== 'swim')) return;
      const s = Math.min(1, 0.55 + 1.6 * d.amount / Math.max(1, this.progress.sheet.maxHp));
      this.recoil.hit(d.dir.x, d.dir.z, s, HERO_WEIGHT, room(p.x, p.y, p.z, d.dir.x, d.dir.z, HERO_WEIGHT.slide * s, 0.4, mode === 'ground'));
    });

    // Systems takes the world stamp here (world-stamp.ts): every static solid is placed (Game.create), the save not yet applied
    this.systems = new Systems({ world, physics: this.physics, bus: this.bus, player: this.player, progress: this.progress, combat: this.combat, quests: this.quests });
    this.onStep.push((dt) => this.systems.preStep(dt));
    this.director = createDirector(this); this.cam.director = this.director;
    this.scenePage = new ScenePage(ui, this.director);
    bindScenes(this);
    const deps = { world, physics: this.physics, bus: this.bus, player: this.player, progress: this.progress, combat: this.combat, quests: this.quests, systems: this.systems };
    this.setPieces = new SetPieces(deps);
    this.onStep.push((dt) => this.setPieces.preStep(dt));
    this.traversal = new Traversal(deps);
    this.onStep.push((dt) => this.traversal.preStep(dt, this.intent));
    this.seaLife = new SeaLife(this.gfx.scene, this.world, this.vfx);
    this.worldFx = new WorldFx(this.gfx.scene, this.world.terrain, this.vfx);
    this.homesFx = new HomesFx(this.gfx.scene, (x, z) => this.world.terrain.upperAt(x, z), this.vfx);
    { const lh = this.gfx.sites.find((s) => s.name === 'lighthouse')?.anchors.lamp; if (lh) this.worldFx.setLighthouse(lh); }
    // the way out of Maelstrom Keep: a riser in the courtyard, up through the eye of the whirlpool
    this.player.addUpdraft({ x: KEEP_RISER.x, z: KEEP_RISER.z, r: KEEP_RISER.r, y0: KEEP_RISER.y0 - 1, y1: KEEP_RISER.y1, speed: KEEP_RISER.speed });
    this.worldFx.addRisers([{ x: KEEP_RISER.x, z: KEEP_RISER.z, r: KEEP_RISER.r, y0: KEEP_RISER.y0, y1: KEEP_RISER.y1 }]);
    this.traversal.wayOut = new WayOut(world.terrain, this.walk);
    this.traversalFx = new TraversalFx(this.gfx.scene, this.traversal, this.world, this.vfx, this.worldFx, () => this.systems.boat);
    this.currentFx = new CurrentFx(this.currents, this.vfx, world, this.gfx.scene);
    this.bossFx = new BossFx(this.gfx.scene, this.combat, this.vfx, this.bus);
    // Scuttle sits beaten on his own deck until Kit has left the ship or handed the quest in (render/chars/beaten.ts)
    const G = this.setPieces.gull; this.actors.deck = {
      pos: G.pos, quat: G.quat, seats: (p) => gullSeats({ deckW: gullDeckW, masts: GULL.masts, guns: GULL.cannons.map((c) => ({ z: c.pos[2] })), zQ: GULL.zQ, zF: GULL.zF }, p),
      stay: () => (G.aboard || this.player.pos.distanceTo(G.pos) < 60) && this.quests.questState('mq09_gull')?.state !== 'done',
    };
    this.actors.place = (e, root) => { this.bossFx.place(e, root); if (e.defId === 'admiralMaw') this.storyProps.worn(e.alive, root); };
    // the ring of water round the Throne and who is in it (render/deep): the save picks its state, a cutscene may hold one
    this.throne = new ThroneRing(this.gfx.scene, this.physics, this.vfx);
    this.wreckTide = new WreckTide({ env: world.env, bus: this.bus, combat: this.combat, quests: this.quests, player: this.player });
    this.throneWall = new ThroneWall(this.physics, this.player);
    this.onStep.push(() => { const up = this.throne.solid; this.throneWall.step(up); this.walk.gate(up, 0, 0, THRONE_WALL.shut[0], THRONE_WALL.shut[1]); });
    this.throne.wanted = () => throneStateFor({
      flag: (id) => this.quests.flag(id), quest: (id) => this.quests.questState(id), hunger: this.combat.enemies.find((e) => e.defId === 'oldHunger' && e.alive)?.phase ?? -1,
    });
    this.trenchDive = new TrenchDive(this.gfx.scene, {
      bubbles: (p, n, r) => this.vfx.bubbles(p.x, p.y, p.z, n, r), shake: (k) => this.cam.shake(k), sound: (name, p, vol) => this.bus.emit('sfx', { name, pos: p.clone(), vol }),
    });
    this.currentFx.sight = this.trenchDive.sight;
    this.lanternSky = new LanternSky(this.gfx.scene, (x, z) => world.terrain.lowerAt(x, z));
    this.lanternSky.lit = (id) => this.quests.flag(id);
    this.gfx.scene.add(this.skyLife = skyLife(), this.rainbow = makeRainbow((x, z) => world.terrain.lowerAt(x, z)));
    this.deepCover = new DeepCover(this.gfx.scene, world.terrain, (x, y, z) => !this.physics.overlapSphere(x, y + 0.75, z, 0.3));
    const quest = { wreck: 'mq04_wreck', storm: 'mq10_maelstrom', pearl: 'mq12_palace' } as const, shard = { wreck: 'shardWreck', storm: 'shardStorm', pearl: 'shardPearl' } as const;
    this.storyProps = new StoryProps(this.gfx.scene, world.terrain.lowerAt(165, 165), (p) => this.progress.has(shard[p]) || this.quests.questState(quest[p]).state === 'done', () => this.player.pos);
    this.setpieceFx = new SetpieceFx(this);
    this.boatView = new BoatView(this.vfx, this.gfx.scene, (x, z) => this.world.sea.surfaceAt(x, z));
    this.gfx.scene.add(this.boatView.root);
    if (new URLSearchParams(location.search).has('new')) this.systems.reset();
    if (!this.systems.load()) { const sp = this.quests.respawnPoint(); this.player.teleport(sp.x, sp.y, sp.z, sp.yaw); }
    this.cur.copy(this.player.pos); this.prev.copy(this.cur);
    this.cam.snapBehind(this.player.yaw);
    this.player.onEvent.push((e) => this.playerEvent(e));
  }

  start(): void {
    this.last = performance.now();
    // the next frame is asked for first: one throw anywhere in a frame would otherwise stop the game for good
    const loop = (now: number) => {
      requestAnimationFrame(loop);
      if (this.lost) { this.last = now; return; }
      try { this.frame(now); } catch (e) { this.stumble(e); }
      this.keepWhole();
    };
    requestAnimationFrame(loop);
  }

  /** the graphics context is gone (phone.ts): the world waits for it */
  lost = false;

  /** what has gone wrong in a frame, each kind once in the console: how often it has since */
  readonly stumbles = new Map<string, number>();
  /** A frame that broke half way: say so once, draw what there is, and go on with the next. */
  private stumble(e: unknown): void {
    const key = String((e as Error)?.stack ?? e).split('\n').slice(0, 3).join(' ');
    const n = (this.stumbles.get(key) ?? 0) + 1;
    this.stumbles.set(key, n);
    if (n === 1) console.error('[dw] a frame broke', e);
    try { this.gfx.frame(0, this.rpos); } catch { /* the renderer itself: the next frame tries again */ }
    this.input.endFrame();
  }

  private readonly sound = new THREE.Vector3();
  /** A place that is no number spreads to the camera, the sea and the save, and the screen goes blank: back to the last good one. */
  private keepWhole(): void {
    const p = this.player.pos, ok = (v: THREE.Vector3) => Number.isFinite(v.x + v.y + v.z);
    if (!ok(p) || !ok(this.player.vel)) {
      console.error('[dw] the hero was nowhere: set back', this.sound.x, this.sound.y, this.sound.z);
      this.player.vel.set(0, 0, 0);
      this.player.teleport(this.sound.x, this.sound.y, this.sound.z);
      this.cur.copy(this.sound); this.prev.copy(this.sound); this.rpos.copy(this.sound);
    } else this.sound.copy(p);
    if (!ok(this.gfx.camera.position)) { this.gfx.camera.position.copy(this.sound); this.cam.snapBehind(Number.isFinite(this.player.yaw) ? this.player.yaw : 0); }
  }

  private playerEvent(e: PlayerEvent): void {
    const v = this.vfx;
    switch (e.type) {
      case 'jump': v.dust(e.x, e.y, e.z, 3, 0.2); this.bus.emit('sfx', { name: 'jump' }); break;
      case 'doubleJump': v.p(2, e.x, e.y + 0.1, e.z, 0, 0, 0, 0.3, 0xffffff, 0.2, 1.1); this.bus.emit('sfx', { name: 'jump', pitch: 1.25 }); break;
      case 'land': if (e.strength > 6) { v.dust(e.x, e.y, e.z, Math.min(8, 2 + Math.round(e.strength / 4)), 0.26); this.hero.body.bump(-Math.min(1.6, e.strength / 14)); if (e.strength > 16) this.cam.shake(Math.min(0.45, e.strength / 60)); } this.bus.emit('sfx', { name: 'land', vol: Math.min(1, e.strength / 14) }); break;
      case 'dodge': case 'airDash': v.dust(e.x, e.y, e.z, 4, 0.26); this.bus.emit('sfx', { name: 'roll' }); break;
      case 'swimDash': v.bubbles(e.x, e.y + 0.8, e.z, 8, 0.8); this.bus.emit('sfx', { name: 'swim_stroke' }); break;
      case 'splash': v.splash(e.x, e.y, e.z, Math.min(2.6, 0.6 + e.strength / 9)); if (e.strength > 12) this.cam.shake(0.25); this.bus.emit('sfx', { name: e.strength > 9 ? 'splash_big' : 'splash_small' }); break;
      case 'enterWater': v.splash(e.x, e.y, e.z, 0.7); this.bus.emit('sfx', { name: 'splash_small' }); break;
      case 'dive': v.bubbles(e.x, e.y + 1, e.z, 10, 0.9); this.bus.emit('sfx', { name: 'dive' }); break;
      case 'surface': case 'breach': v.splash(e.x, e.y, e.z, e.type === 'breach' ? 1.4 : 0.8); this.bus.emit('sfx', { name: 'surface' }); break;
      case 'stroke': if (this.player.underwater) v.bubbles(e.x, e.y + 1.2, e.z, 2, 0.5); else v.splash(e.x, e.y, e.z, 0.35); this.bus.emit('sfx', { name: 'swim_stroke', vol: 0.5 }); break;
      case 'haul': v.splash(e.x, e.y + 1.2, e.z, 0.9); this.bus.emit('sfx', { name: 'surface' }); break;
      case 'glideStart': v.p(2, e.x, e.y + 1, e.z, 0, 0, 0, 0.5, 0xbffff8, 0.4, 2.2); this.bus.emit('sfx', { name: 'bubbles' }); break;
      case 'glideEnd': v.dust(e.x, e.y, e.z, 5, 0.3, 0xb8b8f0); break;
      case 'updraftEnter': this.bus.emit('sfx', { name: 'geyser' }); break;
      default: break;
    }
  }

  /** Material under the hero's feet, for footsteps. */
  /** what the hero's body does on top of its pose (render/motion.ts): the slope underfoot, the craft it rides, whom it looks at */
  private motionIn(state: string): { slope: number; ride: { roll: number; pitch: number; steer: number } | null; gaze: THREE.Vector3 | null } {
    const p = this.rpos, y = this.player.yaw, sx = Math.sin(y) * 0.7, sz = Math.cos(y) * 0.7;
    let slope = 0;
    if (state === 'run' || state === 'sprint' || state === 'idle') {
      const a = this.world.groundAt(p.x + sx, p.z + sz, p.y + 1.5), b = this.world.groundAt(p.x - sx, p.z - sz, p.y + 1.5);
      if (Math.abs(a - p.y) < 1.2 && Math.abs(b - p.y) < 1.2) slope = (a - b) / 1.4;
    }
    let ride: { roll: number; pitch: number; steer: number } | null = null;
    const bt = this.systems.boat;
    if (state === 'sail' && bt) { ride = this.rideIn; ride.roll = bt.roll; ride.pitch = bt.pitch; ride.steer = this.systems.boatInput.steer; }
    else if (state === 'ride') { const m = this.traversal.manta; ride = this.rideIn; ride.roll = m.roll; ride.pitch = m.pitch; ride.steer = 0; }
    // the head turns to whoever is speaking (or offering to), else to the foe that is after the hero
    let gaze: THREE.Vector3 | null = null;
    const pr = this.systems.prompt;
    const talk = this.quests.dialog?.npcId ?? (pr && pr.kind === 'talk' ? pr.id : null), npc = talk ? this.quests.npcs.find((n) => n.id === talk) : null;
    if (npc && npc.pos.distanceTo(p) < 9) gaze = this.gazeAt.copy(npc.pos).setY(npc.pos.y + 1.45);
    else if (this.cam.fight.foe && this.cam.fight.foe.distanceTo(p) < 9) gaze = this.gazeAt.copy(this.cam.fight.foe).setY(this.cam.fight.foe.y + 0.6);
    return { slope, ride, gaze };
  }

  groundKind(): 'sand' | 'grass' | 'wood' | 'stone' | 'water' {
    const p = this.player.pos;
    if (this.player.anim.waterDepth > 0.08) return 'water';
    const tg = p.y > CEIL ? this.world.terrain.upperAt(p.x, p.z) : this.world.terrain.lowerAt(p.x, p.z);
    if (Math.abs(tg - p.y) > 0.35) return 'wood';
    if (p.y < CEIL) return 'stone';
    return p.y < 2.9 ? 'sand' : 'grass';
  }

  private frame(now: number): void {
    const raw = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.frames++; this.fpsAcc += raw;
    if (this.fpsAcc > 0.5) { this.fps = this.frames / this.fpsAcc; this.frames = 0; this.fpsAcc = 0; }
    const input = this.input, player = this.player, cam = this.cam;
    input.swimming = player.mode === 'swim';
    input.poll(raw);
    input.takeLook(this.look);
    cam.look(this.look.x * this.actions.lookScale, this.look.y * this.actions.lookScale);
    if (input.wheel) cam.zoom = Math.max(0.6, Math.min(1.6, cam.zoom + input.wheel * 0.001));
    if (input.pressed('jump')) this.jumpQ = true;
    if (input.pressed('dodge')) this.dodgeQ = true;
    if (input.pressed('interact') && !this.setPieces.interact() && !this.traversal.interact()) this.systems.interact();
    if (input.pressed('whistle')) this.traversal.whistle();
    if (input.pressed('dive')) this.traversal.dive();
    if (input.pressed('potion')) this.systems.potion();

    // ---- fixed-step simulation
    if (this.hitStop > 0) this.hitStop -= raw;
    if (!this.walk.done) this.walk.bake(this.paused || this.director.holds || this.cam.shot ? 10 : 4); // (a title, a scene: nothing to steer)
    // (the freeze of a blow is seen: hero and foes hold the contact pose, then recoil; sparks and camera go on)
    const held = this.hitStop > 0 ? 0 : raw;
    this.combat.scene = !!cam.shot;
    this.timeScale += (1 - this.timeScale) * Math.min(1, raw * 3);
    if (!this.paused && this.hitStop <= 0) this.acc += raw * this.timeScale;
    let steps = 0;
    while (this.acc >= STEP && steps < 4) {
      this.acc -= STEP; steps++;
      const it = this.intent;
      cam.moveDir(input.move.x, input.move.y, this.mv);
      it.moveX = this.mv.x; it.moveZ = this.mv.z;
      const mag = Math.hypot(input.move.x, input.move.y);
      it.sprint = input.held('sprint') || (input.device !== 'mouse' && mag > 0.92);
      it.jumpPressed = this.jumpQ; it.jumpHeld = input.held('jump'); it.dodgePressed = this.dodgeQ;
      it.vertical = (input.held('up') || (player.mode === 'swim' && input.held('jump')) ? 1 : 0) - (input.held('down') || ((player.mode === 'swim' || player.mode === 'ride') && input.held('dive')) ? 1 : 0);
      it.camYaw = cam.yaw; it.camPitch = player.mode === 'swim' || player.mode === 'ride' ? restPitch(cam.pitch, cam.wantFp) : cam.pitch;
      this.jumpQ = this.dodgeQ = false;
      this.prev.copy(this.cur);
      this.wreckTide.step();
      this.world.env.step(STEP);
      if (this.standOff) this.combat.setPeace(0.25);
      this.physics.update(STEP);
      if (player.mode === 'sail') this.systems.steerToward(this.mv.x, this.mv.z, it.sprint);
      for (const f of this.onStep) f(STEP);
      player.step(STEP, it);
      if (!this.director.holds) { const w = wayOut(player.pos, player.yaw, this.quests.npcs) ?? wayOut(player.pos, player.yaw, this.others); if (w) player.edge(w.x, w.z); }
      this.progress.step(STEP);
      this.combat.step(STEP);
      this.quests.step(STEP);
      this.systems.step(STEP);
      this.setPieces.step(STEP);
      this.traversal.step(STEP);
      this.cur.copy(player.pos);
      this.time += STEP;
    }
    if (steps === 4) this.acc = 0;
    const alpha = this.hitStop > 0 || this.paused ? 1 : Math.min(1, this.acc / STEP);

    this.actions.update(this.hitStop > 0 || this.paused ? 0 : raw * this.timeScale, raw);

    // ---- view
    this.rpos.copy(this.prev).lerp(this.cur, alpha);
    if (this.prev.distanceToSquared(this.cur) > 36) this.rpos.copy(this.cur); // teleports
    const a = player.anim;
    const dyaw = angDiff(this.prevYaw, player.yaw); this.prevYaw = player.yaw;
    this.turn += ((raw > 0 ? dyaw / raw : 0) * 0.12 - this.turn) * Math.min(1, raw * 8);
    const fp = cam.fp > 0.7;
    const atk = this.heroAttack;
    // nothing in his hands in a scene, but for one that a blow can end
    this.hero.away = !!this.quests.dialog || (!!this.director.playing && !this.director.playing.yields && !this.director.playing.free);
    this.recoil.update(held, raw);
    this.hero.root.rotation.set(0, player.yaw, 0); // (the last frame's tip comes off before this one's goes on)
    const rc = this.recoil.off;
    const foot = this.hero.update(held, this.vfx.now, {
      x: this.rpos.x + rc.x, y: this.rpos.y + rc.y, z: this.rpos.z + rc.z, yaw: player.yaw,
      move: (this.scenePose ?? this.heroMoveOverride ?? (this.traversal.zip.climbing ? 'zip' : a.state)) as MoveAnim, speed: this.scenePace || a.speed, vy: a.vy, pitch: a.pitch, turn: Math.max(-1, Math.min(1, this.turn)),
      armed: this.heroArmed && !this.hero.away, attack: atk ? atk.name : null, atkPhase: atk ? atk.phase : 0, atkU: atk ? atk.u : 0, atkFull: atk ? atk.full : true, atkId: this.actions.fighter.move?.id ?? null, trail: !!atk && atk.trail,
      visible: !fp && !this.heroHidden && !cam.tooClose, ground: this.groundKind(),
      ...this.motionIn(a.state), swim: player.swim.motion, climb: this.traversal.zip.climbing,
    });
    if (this.recoil.live) this.hero.root.quaternion.premultiply(this.recoil.turn);
    if (foot) { const gk = this.groundKind(); this.bus.emit('sfx', { name: gk === 'water' ? 'step_water' : gk === 'wood' ? 'step_wood' : gk === 'stone' ? 'step_stone' : gk === 'grass' ? 'step_grass' : 'step_sand', vol: 0.5 }); }
    this.hero.bare = this.director.scene === 'supper';
    this.hero.setWeapons(this.progress.melee, this.progress.swordTier, this.progress.ranged, this.heroHand);

    const ct = this.camTarget;
    ct.pos.copy(this.rpos); ct.eye = 1.6; ct.speed = a.speed; ct.moveYaw = a.moveYaw;
    ct.air = player.mode === 'air' || player.mode === 'zip' || player.mode === 'grapple';
    ct.free = player.underwater || player.mode === 'ride';
    ct.lift = player.mode === 'swim' ? -0.5 : player.mode === 'sail' ? 1.3 : player.mode === 'ride' ? -0.6 : 0;
    cam.keepUnder = player.mode === 'ride' && !this.traversal.manta.airborne;
    cam.keepAbove = player.mode === 'sail' && this.traversal.bell.phase === 'idle' && this.setPieces.maelstrom.phase === 'idle' && this.rpos.y > -6;
    cam.riding = cam.keepAbove || (player.mode === 'swim' && !player.submerged);
    cam.boom = player.mode === 'sail' ? 2.3 : player.mode === 'ride' ? 1.6 : player.gliding ? 1.35 : player.mode === 'grapple' || player.mode === 'zip' ? 1.25 : 1;
    { // fight framing (camera.ts): the nearest foe that is after the hero, and its warning while it stands
      let foe: THREE.Vector3 | null = null, bd = 14;
      for (const e of this.combat.enemies) if (e.alive && e.aggro) { const d = e.pos.distanceTo(this.rpos); if (d < bd) { bd = d; foe = e.pos; } }
      cam.fight.foe = foe;
      cam.fight.since = this.heroAttack ? 0 : this.vfx.now - this.struckAt;
      cam.fight.warn = foe && this.camWarnT > this.vfx.now ? this.camWarn : null;
      // the screen-door cut opens toward the foe in the target frame and any after the hero within 6 m (screenDoor.ts)
      const fs = this.doorFoes; fs.length = 0;
      const tf = this.actors.focus;
      for (const e of this.combat.enemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(this.rpos);
        if (e === tf ? d < 16 : e.aggro && d < 6) fs.push({ x: e.pos.x, y: e.pos.y + e.height * 0.5, z: e.pos.z, r: Math.max(0.35, e.radius, e.height * 0.5), d: e === tf ? -1 : d });
      }
      fs.sort((p, q) => p.d - q.d);
      setDoorFoes(fs);
    }
    // the thumb buttons a touch fight keeps hero and foe clear of (layout.ts seats)
    if (cam.touch) {
      const k = innerWidth + 'x' + innerHeight + (input.stickRight ? 'L' : '');
      if (k !== this.thumbKey) { this.thumbKey = k; cam.thumbs = thumbRects(innerWidth, innerHeight, input.stickRight); }
    }
    cam.mouse = input.mouseLooked && input.device === 'mouse' && !cam.touch;
    this.director.step(raw, innerWidth / innerHeight, this.paused || this.hitStop > 0 ? 0 : raw * this.timeScale);
    this.scenePage.update(raw);
    cam.update(raw, ct, input.lookIdle, this.gfx.camUnder);
    const bt = this.systems.boat;
    this.worldFx.lighthouseLit = this.quests.flag('lighthouse_lit');
    // the light looks for what Marin went down to: the ray in the net, then the Throne under the Crown Stones; found, it is a lighthouse again
    this.worldFx.beamAt = this.quests.flag('ending_seen') ? null : this.quests.questState('mq06_skimmer').state === 'done' ? BEAM_THRONE : BEAM_NET;
    this.worldFx.setSpring(this.traversal.wayOut?.spring ?? null, raw);
    this.worldFx.update(raw, this.gfx.camera.position, this.world.env.night, this.gfx.terrain.lower.visible);
    this.homesFx.update(raw, this.gfx.camera.position);
    {
      const b = this.systems.sailing ? this.systems.boat : null;
      this.seaLife.storm = this.storm;
      this.seaLife.update(raw, b ? b.pos : this.player.pos, b ? b.vel.x : this.player.vel.x, b ? b.vel.z : this.player.vel.z, !!b, this.gfx.camera);
    }
    this.boatView.lanternOn = this.progress.has('boatLantern');
    this.boatView.update(raw, bt, this.systems.boatInput.steer, this.systems.sailing, this.systems.sailing && player.mode === 'sail' ? this.hero.handR(this.handAt) : null);
    { const sc = this.director.playing; this.actors.quiet = !!sc && !sc.yields; this.actors.foesOff = this.actors.quiet && !sc!.free && sc!.foes !== 'act'; }
    this.actors.update(raw, this.rpos, this.gfx.camera.position, held === 0);
    // a save made mid-finale has no beast in it: wake Old Hunger again when the hero walks back into the arena
    if ((this.finaleCheck -= raw) < 0) {
      this.finaleCheck = 1;
      const q = this.quests.questState('mq13_crown'), p = this.player.pos;
      if (q.state === 'active' && q.step === 3 && p.y < -180 && Math.hypot(p.x, p.z) < 42 && !this.systems.dead && !this.combat.enemies.some((e) => e.defId === 'oldHunger' && e.alive)) this.combat.startFinale();
    }
    // far below the sun the hero carries a little light of their own, so they never read as a silhouette
    {
      const k = Math.min(1, Math.max(0, (-24 - this.gfx.camera.position.y) / 16)), p = this.player.pos;
      if (k > 0) { TOON_U.uLampPos.value.set(p.x, p.y + 3.4, p.z, 24); TOON_U.uLampColor.value.setRGB(0.5 * k, 0.7 * k, 0.78 * k); this.heroLamp = true; }
      else if (this.heroLamp) { this.heroLamp = false; TOON_U.uLampColor.value.setRGB(0, 0, 0); TOON_U.uLampPos.value.set(0, -9999, 0, 1); }
    }
    this.bossFx.hungerOpen = this.world.sea.throneMode !== 'none';
    this.bossFx.update(raw, this.gfx.camera.position);
    this.traversalFx.captive = this.skimmerHeld();
    this.traversalFx.update(raw, this.gfx.camera.position);
    this.lanternSky.update(raw, this.gfx.camera.position);
    this.skyLife.visible = this.rainbow.visible = this.gfx.camera.position.y < CEIL - 2;
    this.deepCover.update(this.gfx.camera.position);
    this.throne.update(raw, this.gfx.camera.position);
    this.trenchDive.update(raw, this.player.pos, this.gfx.camera.position);
    this.storyProps.update(raw, this.gfx.camera);
    this.setpieceFx.update(raw);
    this.currentFx.update(raw, this.gfx.camera.position);
    // riding a root lift: a wide camera circling the pod, so the great root and the world sliding past both read
    {
      const L = this.traversal.lift;
      if (L.active) {
        const port = innerHeight > innerWidth, a = (this.liftCamA += raw * 0.22), R = port ? 9.5 : 8;
        this.liftShot.pos.set(L.pos.x + Math.cos(a) * R, L.pos.y + 2.2 + L.dir * 1.4, L.pos.z + Math.sin(a) * R);
        this.liftShot.look.set(L.pos.x, L.pos.y + 1.3, L.pos.z);
        this.liftShot.fov = port ? 78 : 60;
        this.director.show('lift', this.liftShot, { rank: 'lift' }); this.liftCam = true;
      } else if (this.liftCam) { this.liftCam = false; this.director.hide('lift'); this.cam.snapBehind(this.player.yaw + 1.0); }
    }
    for (const f of this.onFrame) f(raw, alpha);
    { const s = cam.shot; this.vfx.keepClear(s ? s.look : this.tmpKeep.set(this.rpos.x, this.rpos.y + 1.1, this.rpos.z), fp ? 0 : s ? 1.3 : 0.8); }
    this.vfx.update(raw, held * this.timeScale);
    this.gfx.frame(raw, this.rpos);
    input.endFrame();
  }
}
