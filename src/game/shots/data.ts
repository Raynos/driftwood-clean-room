// A scene as data: what the camera does, who is in frame, what is read on screen and what the game does, each at
// a time. Nothing here is code, so a scene can be written, checked, jumped about in and skipped without running
// the game. The shape follows Nine Dragon's scenes (src/scene/data.ts there), cut to what Driftwood needs:
// action, reveals and showing the world. Talk stays text you tap through (docs/V3-MASTER-PLAN.md 5.7).
import type { Vector3 } from 'three';

/**
 * A place in a scene: [right, up, forward] in metres from the scene's origin, turned with it; or a name the
 * player of the scene gave a point for ('boss', 'hero', 'boat'), with metres up from it ('boss+2.4').
 */
export type Spot = readonly [number, number, number] | string;

export interface ShotDef {
  /** seconds into the scene */
  t: number;
  name: string;
  /** all of these are in frame, clear of the subtitles, on every screen: the lens backs off until they are */
  frame: readonly Spot[];
  /** room round each of them (m) */
  room?: number;
  /** where the lens stands round them: a bearing (degrees; the way the lens looks, from the origin's forward: 0 from behind it, 90 across it) and a height angle (> 0 from above) */
  az: number; el: number;
  /** the lens stands here instead, and is at `to` by the end; the frame is then what it looks at, and nothing backs off */
  from?: Spot; to?: Spot;
  /** vertical field of view (degrees) */
  fov: number;
  /** over the shot: the distance's share at its end, and degrees round the subject */
  push?: number; orbit?: number;
  /** seconds to come to it from the shot before (or from play); 0 or left out is a cut */
  ease?: number;
  /** a phone held upright */
  tall?: Partial<Omit<ShotDef, 't' | 'name' | 'tall'>>;
}

/** `line`: the script line it is (src/story/script), so its recording plays with it and stops with it */
export interface SubDef { t: number; end: number; text: string; who?: string; line?: string }
/** something the game does. Each happens once, whether the scene is watched, skipped or broken off. */
export interface EventDef { t: number; do: string; with?: string | number }

export interface SceneDef {
  id: string;
  /** seconds */
  length: number;
  shots: readonly ShotDef[];
  subs?: readonly SubDef[];
  events?: readonly EventDef[];
  /** a name written large (a boss) */
  card?: { t: number; end: number; name: string; title: string };
  /** 'act': foes go on, so a boss can roar (the hero still cannot be hurt); left out, they stand off */
  foes?: 'act';
  /** seconds to hand the lens back to play (0: a cut) */
  out?: number;
  /** ends the moment the player attacks (a boss's entrance) */
  yields?: boolean;
  /** plays once a save, never again after a death; `always` plays every time */
  always?: boolean;
  /** the hero stays the player's and the world goes on: a camera beat only */
  free?: boolean;
}

/** where the scene's own [0, 0, 0] is in the world, and the way its forward points */
export interface Origin { x: number; y: number; z: number; yaw: number }
/** the named points a scene asks for, `t` seconds in */
export type Points = Readonly<Record<string, (t: number, out: Vector3) => Vector3>>;
