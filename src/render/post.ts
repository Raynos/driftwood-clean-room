// Post chain: HDR scene target -> soft bloom -> grade (tone curve, saturation, vignette,
// underwater wobble, hit flash, fades) -> screen. Cheap enough for a phone.

import * as THREE from 'three';

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function fsMaterial(frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
}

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
    bloom: 0.55,
    exposure: 1.0,
    saturation: 1.12,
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
  };

  constructor(private renderer: THREE.WebGLRenderer, w: number, h: number, samples: number) {
    const gl = renderer.getContext();
    const hdr = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float'));
    const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    void gl;
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { type, samples, depthBuffer: true, stencilBuffer: false, colorSpace: THREE.LinearSRGBColorSpace });
    for (let i = 0; i < 4; i++) {
      this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), { type, depthBuffer: false, colorSpace: THREE.LinearSRGBColorSpace }));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.mPre = fsMaterial(/* glsl */ `
      varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      vec3 pre(vec2 uv) { vec3 c = texture2D(tSrc, uv).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(0.82, 1.5, l); }
      void main() {
        vec3 c = pre(vUv + uTexel * vec2(-1.0, -1.0)) + pre(vUv + uTexel * vec2(1.0, -1.0)) + pre(vUv + uTexel * vec2(-1.0, 1.0)) + pre(vUv + uTexel * vec2(1.0, 1.0));
        gl_FragColor = vec4(min(c * 0.25, vec3(6.0)), 1.0);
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
    this.mFinal = fsMaterial(/* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tScene, tBloom;
      uniform float uBloom, uExposure, uSat, uVig, uUnder, uHurt, uFade, uFlash, uDanger, uTime, uAspect;
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main() {
        vec2 uv = vUv;
        // underwater: the view swims
        uv += uUnder * 0.0035 * vec2(sin(uv.y * 22.0 + uTime * 1.9), cos(uv.x * 18.0 + uTime * 1.6));
        vec3 c = texture2D(tScene, uv).rgb;
        vec3 b = texture2D(tBloom, uv).rgb;
        c += b * (uBloom + uUnder * 0.25);
        c *= uExposure;
        // hue-preserving soft shoulder
        float l = max(max(c.r, c.g), c.b);
        float ld = l < 0.75 ? l : 0.75 + 0.25 * (1.0 - exp(-(l - 0.75) / 0.42));
        c *= ld / max(l, 1e-4);
        // a touch of highlight desaturation so glints go white, not neon
        float over = smoothstep(0.9, 2.5, l);
        c = mix(c, vec3(ld), over * 0.7);
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(lum), c, uSat);
        c = (c - 0.5) * 1.04 + 0.5;
        vec2 q = vUv - 0.5;
        q.x *= mix(1.0, uAspect, 0.5);
        float v = dot(q, q);
        c *= 1.0 - uVig * smoothstep(0.12, 0.75, v);
        c = mix(c, c * vec3(0.72, 1.0, 1.08), uUnder * smoothstep(0.05, 0.6, v));
        c = mix(c, vec3(0.95, 0.12, 0.1), (uHurt * 0.75 + uDanger * (0.25 + 0.15 * sin(uTime * 5.0))) * smoothstep(0.08, 0.5, v));
        c = mix(c, vec3(1.0), uFlash);
        c *= 1.0 - uFade;
        gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);
      }`, {
      tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.5 }, uExposure: { value: 1 }, uSat: { value: 1.1 }, uVig: { value: 0.3 },
      uUnder: { value: 0 }, uHurt: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uDanger: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
    });
    this.quad = new THREE.Mesh(geo, this.mPre);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  setSize(w: number, h: number): void {
    this.sceneRT.setSize(w, h);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }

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
    this.quad.material = this.mFinal;
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
  }
}
