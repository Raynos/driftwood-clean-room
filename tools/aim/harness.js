// The aim lane's test rig, evaluated in the page (tools/aim/measure.mjs does it). It takes the game's clock
// (one call = one 1/60 s frame, so a busy Mac changes nothing) and plays by real DOM events only: keys,
// mouse moves, touch pointers and a stand-in gamepad. It reads the game through window.__dw and writes only
// to set a scene (place, gear, foes); every number is of what the input did.
(() => {
  const D = window.__dw, g = D.game, I = g.input, canvas = g.canvas;
  if (window.__ah) return;
  const F = g.frame.bind(g);
  let now = performance.now();
  g.frame = () => {}; // the page's own loop draws nothing from here on
  let locked = false, pad = null;
  Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => (locked ? canvas : null) });
  canvas.requestPointerLock = () => { locked = true; document.dispatchEvent(new Event('pointerlockchange')); };
  document.exitPointerLock = () => { locked = false; document.dispatchEvent(new Event('pointerlockchange')); };
  navigator.getGamepads = () => [pad];
  const V3 = g.player.pos.constructor;
  const H = (window.__ah = {
    g, V3,
    /** run n frames, calling each(i) before each */
    step(n = 1, each) { for (let i = 0; i < n; i++) { each?.(i); now += 1000 / 60; g.last = now - 1000 / 60; F(now); } },
    secs(s, each) { H.step(Math.round(s * 60), each); },
    key(code, on) { window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { bubbles: true, cancelable: true, code, key: code })); },
    tapKey(code) { H.key(code, true); H.step(1); H.key(code, false); },
    lock() { canvas.requestPointerLock(); },
    mouse(dx, dy) { document.dispatchEvent(Object.assign(new MouseEvent('mousemove', { bubbles: true, movementX: dx, movementY: dy }))); },
    ptr(type, el, id, x, y, kind = 'touch', button = 0) { el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: kind, clientX: x, clientY: y, button, buttons: type === 'pointerup' ? 0 : 1 })); },
    click(on, button = 0) { H.ptr(on ? 'pointerdown' : 'pointerup', canvas, 1, innerWidth / 2, innerHeight / 2, 'mouse', button); },
    btn(name) { return [...document.querySelectorAll(`[data-btn="${name}"]`)].find((e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05) ?? null; },
    touchBtn(name, on, id = 30) { const e = H.btn(name); if (!e) return false; const r = e.getBoundingClientRect(); H.ptr(on ? 'pointerdown' : 'pointerup', e, id, r.left + r.width / 2, r.top + r.height / 2); return true; },
    /** the left thumb: x right, y forward, -1..1; (0, 0) lifts it */
    stick(x, y) {
      const ox = innerWidth * 0.2, oy = innerHeight * 0.75, R = Math.min(innerWidth, innerHeight) * 0.13;
      if (!x && !y) { if (H.on) H.ptr('pointerup', document.body, 11, ox, oy); H.on = false; return; }
      if (!H.on) { H.ptr('pointerdown', canvas, 11, ox, oy); H.on = true; }
      H.ptr('pointermove', document.body, 11, ox + x * R, oy - y * R);
    },
    pad(axes = [0, 0, 0, 0], buttons = []) { pad = { axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0 })) }; },
    noPad() { pad = null; },
    /** the scene: no foes, awake and healthy, at (x, z) facing yaw */
    place(x, z, yaw = 0, y) {
      for (const e of g.combat.enemies) if (!e.removed) g.combat.despawn(e, 1e6);
      g.player.teleport(x, y ?? g.world.groundAt(x, z, 400) + 0.05, z, yaw);
      g.cur.copy(g.player.pos); g.prev.copy(g.player.pos); g.cam.snapBehind(yaw);
      H.step(90);
    },
    gun(id) { const P = g.progress; P.give(id, 1); P.equip('ranged', id); },
    deg(r) { return (r * 180) / Math.PI; },
    /** what the screen's centre looks at: a world point */
    under(far = 200) { const c = g.gfx.camera; c.updateMatrixWorld(); const d = new V3(); c.getWorldDirection(d); const h = g.world.raycast(c.position.x, c.position.y, c.position.z, d.x, d.y, d.z, far); const L = h ? h.dist : far; return { p: c.position.clone().addScaledVector(d, L), dist: L, hit: !!h }; },
    /** how far off the screen's centre a world point sits (degrees, and CSS px) */
    off(p) { const c = g.gfx.camera; c.updateMatrixWorld(); const v = p.clone().project(c), px = Math.hypot(v.x * innerWidth, v.y * innerHeight) / 2; const d = new V3(); c.getWorldDirection(d); return { deg: H.deg(d.angleTo(p.clone().sub(c.position))), px }; },
    shots: [],
  });
  g.bus.on('sfx', (s) => { if (/^(gun_fire|blunderbuss_fire|harpoon_fire|bolt_fire)$/.test(s.name)) H.shots.push({ name: s.name, t: now }); });
  Object.defineProperty(H, 'now', { get: () => now });
})();
