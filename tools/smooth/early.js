// Runs before any of the game's code (tools/smooth/lib.mjs): keeps a ledger of everything the page holds on the GPU
// and in audio, and of what is sent there, by watching the browser's own calls. It changes nothing the game sees,
// but for one thing: whatever is played goes through a gain of 0, so no run is ever heard.
(() => {
  window.__realNow = performance.now.bind(performance); // (the harness sets the game's clock; this is the wall's)
  const L = (window.__ledger = {
    tex: new Map(), buf: new Map(), rb: new Map(), programs: 0, live: new Set(),
    /** counted up for ever; a reader takes differences */
    n: { link: 0, compile: 0, texUp: 0, texBytes: 0, bufNew: 0, bufNewBytes: 0, bufSub: 0, bufSubBytes: 0, decode: 0, decodeSecs: 0 },
    /** what happened, with the frame it happened in, while `on` */
    on: false, events: [], frame: 0,
    audio: new Set(), wasm: new Set(), lost: 0,
  });
  const note = (kind, what, ms) => { if (L.on) L.events.push({ f: window.__media?.frame ?? 0, kind, what, ms }); };
  const G = window.WebGL2RenderingContext?.prototype;
  if (G) {
    const C = window.WebGL2RenderingContext;
    // bytes of a texel by sized internal format (what three asks for)
    const BPP = new Map([[C.RGBA8, 4], [C.SRGB8_ALPHA8, 4], [C.RGB8, 4], [C.SRGB8, 4], [C.RGBA16F, 8], [C.RGBA32F, 16], [C.R8, 1], [C.RG8, 2], [C.R16F, 2], [C.RG16F, 4], [C.R32F, 4], [C.RG32F, 8], [C.R11F_G11F_B10F, 4],
      [C.DEPTH_COMPONENT16, 2], [C.DEPTH_COMPONENT24, 4], [C.DEPTH_COMPONENT32F, 4], [C.DEPTH24_STENCIL8, 4], [C.RGBA, 4], [C.RGB, 4], [C.DEPTH_COMPONENT, 4], [C.RGBA4, 2], [C.RGB565, 2], [C.RED, 1], [C.RG, 2], [C.R8UI, 1], [C.R16UI, 2], [C.R32UI, 4]]);
    // compressed: bytes a texel. ASTC 4x4, BC7, ETC2 RGBA 1; ETC2 RGB, BC1 0.5
    const CBPP = new Map([[0x93B0, 1], [0x93D0, 1], [0x8E8C, 1], [0x8E8D, 1], [0x9278, 1], [0x9279, 1], [0x9274, 0.5], [0x9275, 0.5], [0x83F0, 0.5], [0x83F1, 0.5], [0x83F3, 1], [0x8C4F, 1], [0x8C4C, 0.5], [0x8C4D, 0.5]]);
    const bpp = (f) => BPP.get(f) ?? CBPP.get(f) ?? 4;
    const bound = new WeakMap(), of = (gl) => { let b = bound.get(gl); if (!b) bound.set(gl, b = { unit: 0, tex: {}, buf: {}, rb: null }); return b; };
    const wrap = (name, fn) => { const was = G[name]; G[name] = function (...a) { return fn.call(this, was, a); }; };
    const texOf = (gl, target) => { const b = of(gl), t = target >= C.TEXTURE_CUBE_MAP_POSITIVE_X && target <= C.TEXTURE_CUBE_MAP_NEGATIVE_Z ? C.TEXTURE_CUBE_MAP : target; return b.tex[b.unit + ':' + t]; };
    // (a context that is lost takes all it held with it)
    addEventListener('webglcontextlost', () => { for (const k of ['tex', 'buf', 'rb', 'live']) L[k].clear(); }, true);
    wrap('activeTexture', function (was, a) { of(this).unit = a[0]; return was.apply(this, a); });
    wrap('bindTexture', function (was, a) { const b = of(this); b.tex[b.unit + ':' + a[0]] = a[1]; return was.apply(this, a); });
    wrap('bindBuffer', function (was, a) { of(this).buf[a[0]] = a[1]; return was.apply(this, a); });
    wrap('bindRenderbuffer', function (was, a) { of(this).rb = a[1]; return was.apply(this, a); });
    const storage = (gl, target, levels, fmt, w, h, d) => {
      const t = texOf(gl, target); if (!t) return;
      let bytes = 0; for (let i = 0; i < levels; i++) bytes += Math.max(1, w >> i) * Math.max(1, h >> i) * (target === C.TEXTURE_3D ? Math.max(1, d >> i) : d) * bpp(fmt);
      if (target === C.TEXTURE_CUBE_MAP) bytes *= 6;
      L.tex.set(t, { bytes, w, h, d, fmt, levels }); note('texture', `${w}x${h}${d > 1 ? 'x' + d : ''}`);
    };
    wrap('texStorage2D', function (was, a) { storage(this, a[0], a[1], a[2], a[3], a[4], 1); return was.apply(this, a); });
    wrap('texStorage3D', function (was, a) { storage(this, a[0], a[1], a[2], a[3], a[4], a[5]); return was.apply(this, a); });
    wrap('texImage2D', function (was, a) {
      const [target, level, fmt] = a, src = a.length <= 6 ? a[5] : null, w = src ? src.videoWidth ?? src.width : a[3], h = src ? src.videoHeight ?? src.height : a[4];
      if (level === 0) { const t = texOf(this, target); if (t) { const f = bpp(fmt); L.tex.set(t, { bytes: w * h * f, w, h, d: 1, fmt, levels: 1 }); } }
      L.n.texUp++; L.n.texBytes += w * h * bpp(fmt);
      return was.apply(this, a);
    });
    wrap('texSubImage2D', function (was, a) { const src = a.length <= 7 ? a[6] : null, w = src ? src.width : a[4], h = src ? src.height : a[5]; L.n.texUp++; L.n.texBytes += w * h * 4; note('upload', `texture ${w}x${h}`); return was.apply(this, a); });
    wrap('texSubImage3D', function (was, a) { L.n.texUp++; L.n.texBytes += a[5] * a[6] * a[7] * 4; note('upload', `texture ${a[5]}x${a[6]}x${a[7]}`); return was.apply(this, a); });
    for (const k of ['compressedTexSubImage2D', 'compressedTexSubImage3D']) wrap(k, function (was, a) { const d = a.find((x) => ArrayBuffer.isView(x)); L.n.texUp++; L.n.texBytes += d?.byteLength ?? 0; note('upload', 'compressed'); return was.apply(this, a); });
    wrap('generateMipmap', function (was, a) { const t = L.tex.get(texOf(this, a[0])); if (t && t.levels === 1) { t.bytes = Math.round(t.bytes * 4 / 3); t.levels = 0; } return was.apply(this, a); });
    wrap('deleteTexture', function (was, a) { L.tex.delete(a[0]); return was.apply(this, a); });
    wrap('bufferData', function (was, a) {
      const b = of(this).buf[a[0]], n = typeof a[1] === 'number' ? a[1] : a[4] ? a[4] * a[1].BYTES_PER_ELEMENT : a[1]?.byteLength ?? 0;
      if (b) L.buf.set(b, n); L.n.bufNew++; L.n.bufNewBytes += n; if (n > 65536) note('buffer', `${Math.round(n / 1024)} KB`);
      return was.apply(this, a);
    });
    wrap('bufferSubData', function (was, a) { const v = a[2]; L.n.bufSub++; L.n.bufSubBytes += a[4] ? a[4] * v.BYTES_PER_ELEMENT : v?.byteLength ?? 0; return was.apply(this, a); });
    wrap('deleteBuffer', function (was, a) { L.buf.delete(a[0]); return was.apply(this, a); });
    wrap('renderbufferStorage', function (was, a) { const r = of(this).rb; if (r) L.rb.set(r, { bytes: a[2] * a[3] * bpp(a[1]), w: a[2], h: a[3], s: 1 }); return was.apply(this, a); });
    wrap('renderbufferStorageMultisample', function (was, a) { const r = of(this).rb; if (r) L.rb.set(r, { bytes: a[3] * a[4] * bpp(a[2]) * Math.max(1, a[1]), w: a[3], h: a[4], s: a[1] }); return was.apply(this, a); });
    wrap('deleteRenderbuffer', function (was, a) { L.rb.delete(a[0]); return was.apply(this, a); });
    // a program goes by what made it: the material, what it is drawn on (its #defines), and what of the game was drawing
    const src = new WeakMap(), parts = new WeakMap();
    const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
    wrap('shaderSource', function (was, a) { src.set(a[0], a[1]); return was.apply(this, a); });
    wrap('attachShader', function (was, a) { const l = parts.get(a[0]) ?? []; l.push(src.get(a[1]) ?? ''); parts.set(a[0], l); return was.apply(this, a); });
    wrap('compileShader', function (was, a) { L.n.compile++; return was.apply(this, a); });
    wrap('linkProgram', function (was, a) {
      L.n.link++; L.live.add(a[0]);
      const t = (parts.get(a[0]) ?? []).join('\n'), d = [...new Set([...t.matchAll(/^#define ((?:USE_|DOUBLE|FLIP|TOON|DEPTH_P|ALPHA|OPAQUE)\w*)/gm)].map((m) => m[1].replace('USE_', '')))], name = /#define SHADER_NAME (\S+)/.exec(t)?.[1] ?? /#define SHADER_TYPE (\S+)/.exec(t)?.[1] ?? '?';
      const label = JSON.parse(JSON.stringify(`${name} ${hash(t)} [${d.join(' ')}]`)); /* (a copy: a piece cut from a string holds the whole shader) */ (L.made ??= []).push(label);
      if (L.on) note('program', `${label} for ${window.__drawing?.() ?? '?'}: ${[...new Set([...t.matchAll(/^\s*uniform [\w ]+? (u[A-Z][^;]*);/gm)].map((m) => m[1]))].slice(-14).join(', ')}`);
      return was.apply(this, a);
    });
    wrap('deleteProgram', function (was, a) { L.live.delete(a[0]); return was.apply(this, a); });
  }
  // ---- sound: what is decoded, and never heard
  const A = window.BaseAudioContext?.prototype;
  if (A) {
    const keep = (b) => { L.audio.add(new WeakRef(b)); return b; };
    const dec = A.decodeAudioData, make = A.createBuffer, con = AudioNode.prototype.connect, zero = new WeakMap();
    A.decodeAudioData = function (...a) { const n = a[0]?.byteLength ?? 0; return dec.apply(this, a).then((b) => { L.n.decode++; L.n.decodeSecs += b.duration; note('decode', `${b.duration.toFixed(1)} s from ${Math.round(n / 1024)} KB`); return keep(b); }); };
    A.createBuffer = function (...a) { return keep(make.apply(this, a)); };
    AudioNode.prototype.connect = function (to, ...a) {
      if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) { let g = zero.get(to); if (!g) { g = this.context.createGain(); g.gain.value = 0; con.call(g, to); zero.set(to, g); } return con.call(this, g, ...a); }
      return con.call(this, to, ...a);
    };
  }
  const inst = WebAssembly.instantiate;
  WebAssembly.instantiate = async function (...a) { const r = await inst.apply(this, a), e = (r.instance ?? r).exports; for (const k in e) if (e[k] instanceof WebAssembly.Memory) L.wasm.add(e[k]); return r; };

  const sum = (it) => { let s = 0; for (const v of it) s += typeof v === 'number' ? v : v.bytes; return s; };
  L.held = () => {
    let audio = 0, clips = 0;
    for (const r of L.audio) { const b = r.deref(); if (!b) { L.audio.delete(r); continue; } audio += b.length * b.numberOfChannels * 4; clips++; }
    return { textures: L.tex.size, texBytes: sum(L.tex.values()), buffers: L.buf.size, bufBytes: sum(L.buf.values()), rbBytes: sum(L.rb.values()), programs: L.live.size, audio, clips, wasm: sum([...L.wasm].map((m) => m.buffer.byteLength)) };
  };
  L.count = () => ({ ...L.n });
})();
