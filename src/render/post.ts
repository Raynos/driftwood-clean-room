// Post chain: HDR scene target -> soft bloom -> grade (tone curve, saturation, vignette,
// underwater wobble, hit flash, fades) -> screen. Cheap enough for a phone.

import * as THREE from 'three';
import { LOOK_NEW, lk } from './look';
import { INK, INK_APPLY, INK_PARS, inkUniforms, inkUpdate, veilBlend } from './ink';
import { DITHER_OUT, DITHER_PARS, EDGES } from './finish';
import { U } from './toon';

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function fsMaterial(frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
}

// ---- the V2 look's own text (bible §10.5, §10.3, §10.1); the old text stays beside each splice

const PRE_OLD = /* glsl */ `vec3 pre(vec2 uv) { vec3 c = texture2D(tSrc, uv).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(0.82, 1.5, l); }`;
/** §10.5: knee 1.15 on the peak channel, and only pixels an emitter marked (alpha = 1 - mark) */
const PRE_MARKED = /* glsl */ `vec3 pre(vec2 uv) {
        vec4 s = texture2D(tSrc, uv); float l = max(s.r, max(s.g, s.b));
        return min(s.rgb, vec3(4.0)) * smoothstep(1.15, 1.65, l) * (1.0 - clamp(s.a, 0.0, 1.0));
      }`;
/** §10.3: the toe goes on after output encoding (its numbers are display values): darks sit on a coloured floor, blue at night, never black */
const TOE_OUT = /* glsl */ `vec3 o = toSRGB(clamp(c, 0.0, 1.0));
        float tk = 1.0 - dot(o, vec3(0.2126, 0.7152, 0.0722)); tk *= tk;
        o += uLift.rgb * (uLift.a * tk * tk) * (1.0 - uFade) * (1.0 - uFlash);
        gl_FragColor = vec4(o, 1.0);`;
/** §10.1: FXAA (the 3.11 console form: 4 corner lumas, a blur along the edge) on the graded, encoded frame */
const FXAA = /* glsl */ `
      varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
      void main() {
        vec3 m = texture2D(tSrc, vUv).rgb;
        float lNW = luma(texture2D(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb), lNE = luma(texture2D(tSrc, vUv + uTexel * vec2(0.5, -0.5)).rgb);
        float lSW = luma(texture2D(tSrc, vUv + uTexel * vec2(-0.5, 0.5)).rgb), lSE = luma(texture2D(tSrc, vUv + uTexel * vec2(0.5, 0.5)).rgb);
        float lM = luma(m), lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
        float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
        dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), vec2(-8.0), vec2(8.0)) * uTexel;
        vec3 a = 0.5 * (texture2D(tSrc, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tSrc, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
        vec3 b = a * 0.5 + 0.25 * (texture2D(tSrc, vUv + dir * -0.5).rgb + texture2D(tSrc, vUv + dir * 0.5).rgb);
        float lB = luma(b);
        gl_FragColor = vec4((lB < lMin || lB > lMax) ? a : b, 1.0);
      }`;

export class Post {
  readonly sceneRT: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private quad: THREE.Mesh;
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private scene = new THREE.Scene();
  private mPre: THREE.ShaderMaterial;
  private mDown: THREE.ShaderMaterial;
  private mUp: THREE.ShaderMaterial;
  private mFinal: THREE.ShaderMaterial;
  readonly fx = {
    /** §10.5: tight and high, and only what is marked (look.ts MARK_GLOW) */
    bloom: LOOK_NEW ? 0.27 : 0.55,
    exposure: 1.0,
    /** the cel look is vivid: the grade, once, at the end (law 3) */
    saturation: LOOK_NEW ? 1.3 : 1.12,
    vignette: 0.28,
    /** 0..1 camera is under water */
    underwater: 0,
    /** 0..1 red hit flash */
    hurt: 0,
    /** 0..1 fade to black */
    fade: 0,
    /** 0..1 white flash (lightning, level up) */
    flash: 0,
    /** 0..1 low-health pulse */
    danger: 0,
    time: 0,
    /** 0..1 night, and 0..1 the camera is in the Dry Deep: they ease the toe (§10.3) */
    night: 0,
    deep: 0,
  };
  private ldr: THREE.WebGLRenderTarget | null = null;
  private mFxaa: THREE.ShaderMaterial | null = null;

  constructor(private renderer: THREE.WebGLRenderer, w: number, h: number, samples: number, fxaa = false) {
    const gl = renderer.getContext();
    const hdr = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float'));
    const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { type, samples, depthBuffer: true, stencilBuffer: false, colorSpace: THREE.LinearSRGBColorSpace });
    // three mips, not four: the glow is tight (§10.5), and the two draws saved pay for the phone's FXAA pass and the contact discs
    for (let i = 0, n = LOOK_NEW ? 3 : 4; i < n; i++) {
      this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), { type, depthBuffer: false, colorSpace: THREE.LinearSRGBColorSpace }));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.mPre = fsMaterial(/* glsl */ `
      varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      ${lk(PRE_MARKED, PRE_OLD)}
      void main() {
        vec3 c = pre(vUv + uTexel * vec2(-1.0, -1.0)) + pre(vUv + uTexel * vec2(1.0, -1.0)) + pre(vUv + uTexel * vec2(-1.0, 1.0)) + pre(vUv + uTexel * vec2(1.0, 1.0));
        gl_FragColor = vec4(min(c * 0.25, vec3(${LOOK_NEW ? '4.0' : '6.0'})), 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mDown = fsMaterial(/* glsl */ `
      varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      void main() {
        vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
        c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb;
        c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
        gl_FragColor = vec4(c / 8.0, 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mUp = fsMaterial(/* glsl */ `
      varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      void main() {
        vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 0.0)).rgb;
        c += texture2D(tSrc, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.0, 1.0)).rgb;
        gl_FragColor = vec4(c * 0.25, 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mUp.blending = THREE.AdditiveBlending;
    this.mUp.transparent = true;
    // §10.12: the world's ink line reads the scene's depth, and its veil the scene's alpha (ink.ts)
    if (INK) { this.sceneRT.depthTexture = new THREE.DepthTexture(w, h); veilBlend(gl); }
    this.mFinal = fsMaterial(/* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tScene, tBloom;${INK ? INK_PARS(samples > 0) : ''}
      uniform float uBloom, uExposure, uSat, uVig, uUnder, uHurt, uFade, uFlash, uDanger, uTime, uAspect;${lk('\n      uniform vec4 uLift;')}${DITHER_PARS}
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main() {
        vec2 uv = vUv;
        // underwater: the view swims
        uv += uUnder * 0.0035 * vec2(sin(uv.y * 22.0 + uTime * 1.9), cos(uv.x * 18.0 + uTime * 1.6));
        vec4 sc = texture2D(tScene, uv);
        vec3 c = sc.rgb;
        vec3 b = texture2D(tBloom, uv).rgb;
        c += b * (uBloom + uUnder * 0.25);
        c *= uExposure;
        // hue-preserving soft shoulder
        float l = max(max(c.r, c.g), c.b);
        float ld = l < 0.75 ? l : 0.75 + 0.25 * (1.0 - exp(-(l - 0.75) / 0.42));
        c *= ld / max(l, 1e-4);
        // a touch of highlight desaturation so glints go white, not neon
        ${lk(/* glsl */ `float over = smoothstep(1.0, 4.0, l);
        c = mix(c, vec3(ld), over * 0.6);`, /* glsl */ `float over = smoothstep(0.9, 2.5, l);
        c = mix(c, vec3(ld), over * 0.7);`)}
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        ${lk(/* glsl */ `// the grade never clips a dark: saturation is lifted least where a colour is strong already (a plain lift
        // drives its weakest channel under 0), and contrast turns about middle grey as a gain on light (bible §10.3),
        // where (c - 0.5) * k + 0.5 in linear light sent everything under 54/255 to black
        float cMx = max(c.r, max(c.g, c.b)), chroma = (cMx - min(c.r, min(c.g, c.b))) / max(cMx, 1e-4);
        c = max(mix(vec3(lum), c, mix(uSat, 1.0, chroma * chroma * 0.6)), vec3(0.0));
        float cv = clamp(lum, 1e-4, 0.999), odds = pow(cv * 0.82 / ((1.0 - cv) * 0.18), 1.3);
        c *= (0.18 * odds / (0.82 + 0.18 * odds)) / cv;`, /* glsl */ `c = mix(vec3(lum), c, uSat);
        c = (c - 0.5) * 1.04 + 0.5;`)}${INK ? INK_APPLY : ''}
        vec2 q = vUv - 0.5;
        q.x *= mix(1.0, uAspect, 0.5);
        float v = dot(q, q);
        c *= 1.0 - uVig * smoothstep(0.12, 0.75, v);
        c = mix(c, c * vec3(0.72, 1.0, 1.08), uUnder * smoothstep(0.05, 0.6, v));
        c = mix(c, vec3(0.95, 0.12, 0.1), (uHurt * 0.75 + uDanger * (0.25 + 0.15 * sin(uTime * 5.0))) * smoothstep(0.08, 0.5, v));
        c = mix(c, vec3(1.0), uFlash);
        c *= 1.0 - uFade;
        ${lk(TOE_OUT, /* glsl */ `gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);`)}${DITHER_OUT}
      }`, {
      tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.5 }, uExposure: { value: 1 }, uSat: { value: 1.1 }, uVig: { value: 0.3 },
      uUnder: { value: 0 }, uHurt: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uDanger: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uLift: { value: new THREE.Vector4(0.62, 0.66, 0.69, 0.045) },
      ...(INK ? inkUniforms() : {}),
    });
    // §10.1: the phone has no MSAA; and a frame that carries the ink line takes FXAA after it on any tier (the line is drawn in post)
    if (LOOK_NEW && (fxaa || (INK && EDGES))) {
      this.ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, colorSpace: THREE.LinearSRGBColorSpace });
      this.mFxaa = fsMaterial(FXAA, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    }
    this.quad = new THREE.Mesh(geo, this.mPre);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  setSize(w: number, h: number): void {
    this.sceneRT.setSize(w, h);
    this.ldr?.setSize(w, h);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }

  /** what it draws with (lostContext.ts) */
  held(): (THREE.WebGLRenderTarget | THREE.Material | null)[] { return [this.sceneRT, ...this.mips, this.ldr, this.mPre, this.mDown, this.mUp, this.mFinal, this.mFxaa]; }

  private pass(mat: THREE.ShaderMaterial, src: THREE.Texture, dst: THREE.WebGLRenderTarget | null, texelOf?: THREE.WebGLRenderTarget): void {
    mat.uniforms.tSrc && (mat.uniforms.tSrc.value = src);
    if (texelOf && mat.uniforms.uTexel) mat.uniforms.uTexel.value.set(1 / texelOf.width, 1 / texelOf.height);
    this.quad.material = mat;
    this.renderer.setRenderTarget(dst);
    this.renderer.render(this.scene, this.cam);
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    const r = this.renderer;
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);
    const prevAuto = r.autoClear;
    // bloom: prefilter, down, then additive up
    this.pass(this.mPre, this.sceneRT.texture, this.mips[0], this.sceneRT);
    for (let i = 1; i < this.mips.length; i++) this.pass(this.mDown, this.mips[i - 1].texture, this.mips[i], this.mips[i - 1]);
    r.autoClear = false;
    for (let i = this.mips.length - 1; i > 0; i--) this.pass(this.mUp, this.mips[i].texture, this.mips[i - 1], this.mips[i]);
    r.autoClear = prevAuto;
    const u = this.mFinal.uniforms, fx = this.fx;
    u.tScene.value = this.sceneRT.texture;
    u.tBloom.value = this.mips[0].texture;
    u.uBloom.value = fx.bloom; u.uExposure.value = fx.exposure; u.uSat.value = fx.saturation; u.uVig.value = fx.vignette;
    u.uUnder.value = fx.underwater; u.uHurt.value = fx.hurt; u.uFade.value = fx.fade; u.uFlash.value = fx.flash; u.uDanger.value = fx.danger; u.uTime.value = fx.time;
    u.uAspect.value = this.sceneRT.width / this.sceneRT.height;
    if (INK && camera instanceof THREE.PerspectiveCamera) inkUpdate(u, camera, this.sceneRT, U.uFogDensity.value, fx.deep, fx.underwater);
    if (LOOK_NEW) {
      // the toe's colour and height, eased by night and by the Dry Deep (bible §10.3's table)
      const n = fx.night, d = fx.deep, L = u.uLift.value as THREE.Vector4;
      L.set(0.62 + (0.30 - 0.62) * n, 0.66 + (0.55 - 0.66) * n, 0.69 + (1.0 - 0.69) * n, 0.045 + (0.10 - 0.045) * n);
      L.set(L.x + (0.42 - L.x) * d, L.y + (0.60 - L.y) * d, L.z + (1.0 - L.z) * d, L.w + (0.09 - L.w) * d);
    }
    this.quad.material = this.mFinal;
    r.setRenderTarget(this.ldr);
    r.render(this.scene, this.cam);
    // §10.1: the phone has no MSAA; FXAA runs in display tones, after the grade
    if (this.ldr && this.mFxaa) this.pass(this.mFxaa, this.ldr.texture, null, this.ldr);
  }
}
