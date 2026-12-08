#!/usr/bin/env node
// Sea shader cost (bible §1.8d). Draws ONLY the sea mesh, 12 times over, into a 4096 x 4096 target (so the
// GPU, not the page, sets the time), waits for the GPU with a one-pixel read, and prints ms per draw: the
// least and the middle of nine runs, from three lenses (over a shoal, over open water, low at the helm).
// Run it against two builds in turn, several times, and compare the least: the machine is shared.
//   node tools/look/seabench.mjs <url> [phone|desktop] [session]
// Serve a built dist/ first (vite preview). The browser is headless and silent.
import { execFileSync } from 'node:child_process';
const [url, tier = 'phone', session = 'laneW-bench'] = process.argv.slice(2);
const env = { ...process.env, AGENT_BROWSER_ARGS: '--disable-background-timer-throttling,--disable-backgrounding-occluded-windows,--disable-renderer-backgrounding,--use-mock-keychain,--password-store=basic,--mute-audio' };
const ab = (...a) => execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', env, maxBuffer: 1 << 24 }).trim();
const run = (js) => { const out = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', env, maxBuffer: 1 << 24 }).trim(); let v = out; try { v = JSON.parse(out); } catch {} if (typeof v === 'string') { try { v = JSON.parse(v); } catch {} } return v; };
const SIZE = tier === 'phone' ? ['402', '874', '2'] : ['1440', '900', '1'];
const q = tier === 'phone' ? 'tier=phone&touch' : 'tier=desktop';
ab('set', 'viewport', ...SIZE);
ab('open', `${url}?nt&new&res=1&${q}`);
ab('set', 'viewport', ...SIZE);
ab('wait', '--fn', 'window.__dw && __dw.stats().calls > 0');
const VIEWS = { shoal: [[-30, 45, 150], [-70, 0, 100]], open: [[0, 30, 60], [60, 0, 0]], low: [[-40, 3, 30], [-100, 1, 30]] };
const out = {};
for (const [name, [pos, at]] of Object.entries(VIEWS)) {
  out[name] = run(`(async () => {
    const dw = window.__dw, g = dw.game, gfx = dw.gfx, r = gfx.renderer, gl = r.getContext();
    const frames = (n) => new Promise((res) => { let i = 0; const t = () => (++i >= n ? res() : requestAnimationFrame(t)); requestAnimationFrame(t); });
    g.world.env.dayPhase = 0.24;
    const V = g.player.pos.constructor;
    g.cam.shot = { pos: new V(${pos.join(',')}), look: new V(${at.join(',')}), fov: 50 }; g.cam.shotK = 1;
    await frames(40);
    const sea = gfx.water.sea, home = sea.parent, sc = new gfx.scene.constructor();
    sc.add(sea);
    const px = new Uint8Array(4), K = 12, ts = [];
    const rt = r.getRenderTarget(); const big = new gfx.post.sceneRT.constructor(4096, 4096); r.setRenderTarget(big);
    for (let rep = 0; rep < 9; rep++) {
      r.readRenderTargetPixels(big, 0, 0, 1, 1, px);
      const t0 = performance.now();
      for (let k = 0; k < K; k++) r.render(sc, gfx.camera);
      r.readRenderTargetPixels(big, 0, 0, 1, 1, px);
      ts.push((performance.now() - t0) / K);
    }
    r.setRenderTarget(rt); big.dispose(); home.add(sea);
    ts.sort((a, b) => a - b);
    return JSON.stringify({ min: +ts[0].toFixed(3), med: +ts[4].toFixed(3), w: gl.drawingBufferWidth, h: gl.drawingBufferHeight });
  })()`);
}
ab('close');
console.log(JSON.stringify({ url, tier, ...out }));
