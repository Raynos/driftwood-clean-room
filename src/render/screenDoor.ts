/**
 * The screen-door cut (bible §9.4): timbers, posts, trunks and fronds standing between the lens and the
 * hero dissolve on a screen dither instead of hiding him, and anything that brushes the lens goes. A
 * material opts in with `toonMaterial({ screenDoor: true })`; the camera rig writes the hero's chest
 * each frame. It runs in the colour pass only (shadow and depth passes use their own materials), and it
 * is meant for what the boom passes through: walls the boom stops at never stand on the line.
 *
 * The cut is a cone on the lens-to-chest line: 1.6 m round at the lens, narrowing to the Western room's
 * timber-only 0.6 m at the hero (gone inside 70% of that, back by the edge), so a tent wall the boom
 * swung in behind goes whole, and a post by the hero leaves a hero-sized window. The band starts just
 * past the lens and ends 0.9 to 0.45 m before the chest (playtest 1, #1: a camp stall swallowed the
 * fight camera). Anything within 1.2 m of the lens goes, and back by 2.2 m, wherever it stands in the
 * frame: a trunk the boom came to rest beside no longer fills half the screen (combat strip p1,
 * Mossback). Hero 2 to 15 m off.
 */
import * as THREE from 'three';

export const SCREEN_DOOR = {
  /** the hero's chest (xyz) and the cut's strength (w: 0 in first person, 1 in third) */
  uDoorHero: { value: new THREE.Vector4(0, -1e5, 0, 0) },
};

export function setScreenDoor(x: number, y: number, z: number, strength: number): void {
  SCREEN_DOOR.uDoorHero.value.set(x, y, z, strength);
}

/** fragment head: the uniform (vWPos and cameraPosition come with the toon shader) */
export const SCREEN_DOOR_PARS = /* glsl */ `
#define SCREEN_DOOR
uniform vec4 uDoorHero;
`;

/** fragment, first thing in main(): discard on the dither where the cut wants a hole */
export const SCREEN_DOOR_CUT = /* glsl */ `
#ifdef SCREEN_DOOR
{
  vec3 toH = uDoorHero.xyz - cameraPosition;
  float hl = length(toH);
  if (uDoorHero.w > 0.0 && hl > 2.0 && hl < 15.0) {
    vec3 hd = toH / hl, rel = vWPos - cameraPosition;
    float along = dot(rel, hd), off = length(rel - hd * along);
    float band = smoothstep(0.0, 0.3, along) * (1.0 - smoothstep(hl - 0.9, hl - 0.45, along));
    float r = mix(1.6, 0.6, clamp(along / hl, 0.0, 1.0));
    float cut = band * (1.0 - smoothstep(r * 0.7, r, off));
    cut = max(cut, 1.0 - smoothstep(1.2, 2.2, length(rel)));
    if (cut * uDoorHero.w > fract(dot(gl_FragCoord.xy, vec2(0.7548777, 0.5698403)))) discard;
  }
}
#endif
`;
