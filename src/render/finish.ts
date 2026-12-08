// The image's last touches (bible §10.6, §10.1), spliced into the post chain's final pass (post.ts):
// - a dither of under one 8-bit step, new each frame, on the encoded colour. A night sky or a calm sea is a
//   slow gradient, and 8 bits cut it into bands; the dither goes in before the frame is first written to 8
//   bits (on a phone that is the frame FXAA reads: at this size it is no edge to it).
// - FXAA after the ink line on every tier: the line is drawn in post, after the scene's samples are resolved,
//   so nothing else smooths it.
// Tried and left out (§10.7): contrast-adaptive sharpening scaled by the canvas's stretch. On flat cel colour
// with a drawn line there is nothing for it to find: at a phone drawn at 2 and shown at 3 the frames with and
// without it differed too little to see without zooming far in, and it cost the final pass four more reads.
// Off under `?look=old`. `?fx=-dither,-aa` leaves each off to compare.

import { LOOK_NEW } from './look';

const OFF = new Set((typeof location !== 'undefined' ? new URLSearchParams(location.search).get('fx') ?? '' : '').split(','));
const DITHER = LOOK_NEW && !OFF.has('-dither');
/** §10.1: a frame that carries a line drawn in post takes FXAA after it */
export const EDGES = LOOK_NEW && !OFF.has('-aa');

/** fragment head of the final pass */
export const DITHER_PARS = DITHER ? /* glsl */ `
      float ditherHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }` : '';

/** fragment body, last: gl_FragColor holds the encoded colour (`uTime` is the final pass's clock) */
export const DITHER_OUT = DITHER ? /* glsl */ `
        gl_FragColor.rgb += (ditherHash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * (1.5 / 255.0);` : '';
