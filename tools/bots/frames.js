// A fight, frame by frame: stops the page's own loop, steps the game 1/60 s at a time, and lays the frames out as one
// sheet over the page for a screenshot. Eval in the running game, then: await __frames({...}).
//   foe, level, dist     who to fight, and how far off (m)
//   weapon, hero         the melee weapon, the hero's level
//   keys                 { frame: ['attack', ...] }  presses, by frame number
//   from, every, n       first frame on the sheet, frames between two, how many
//   crop, cols           the share of the screen's height kept around the middle, sheet columns
//   at, yaw, pitch       where (default a flat bit of Driftwood's east meadow), the camera
//   prep(g, e)           anything else to set up (runs after the foe stands there)
// Returns what happened on each frame: the hero's move, the freeze, the foe's health and place.
window.__frames = async (o = {}) => {
  const d = window.__dw, g = d.game, w = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = g.player, pr = g.progress;
  g.combat.naturalSpawns = false;
  for (const e of [...g.combat.enemies]) g.combat.despawn(e, 1e9);
  while (pr.sheet.level < (o.hero ?? 5)) pr.addXp(200);
  if (o.weapon) { pr.give(o.weapon, 1, true); pr.equip('melee', o.weapon); }
  const [x, z] = o.at ?? [-100, 90];
  d.tp(x, z); d.day(0.32);
  await w(o.settle ?? 900);
  const yaw = o.yaw ?? 0.6, dist = o.dist ?? 2.6;
  const e = g.combat.spawn(o.foe ?? 'barnacleBruiser', x + Math.sin(yaw) * dist, P.pos.y + 0.5, z + Math.cos(yaw) * dist, { level: o.level ?? 5, aggro: o.aggro ?? true, elite: !!o.elite });
  P.yaw = yaw; g.cam.yaw = yaw + (o.side ?? 0.9); g.cam.pitch = o.pitch ?? -0.2; g.cam.zoom = o.zoom ?? 0.75;
  o.prep && o.prep(g, e);
  await w(o.wait ?? 700);
  // take the clock
  window.requestAnimationFrame = () => 0;
  await w(120);
  const src = g.gfx.renderer.domElement, n = o.n ?? 24, cols = o.cols ?? 6, crop = o.crop ?? 0.62;
  const sh = src.height * crop, sw = sh, cell = Math.floor(innerWidth / cols), rows = Math.ceil(n / cols);
  const c = document.createElement('canvas'); c.width = cell * cols; c.height = cell * rows;
  c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; const x2 = c.getContext('2d'); x2.font = '13px sans-serif';
  const log = []; let now = g.last;
  const last = (o.from ?? 0) + n * (o.every ?? 1);
  for (let f = 0, k = 0; f < last; f++) {
    for (const a of (o.keys ?? {})[f] ?? []) { g.input.press(a); }
    for (const a of (o.keys ?? {})[f - 3] ?? []) g.input.release(a);
    o.frame && o.frame(g, e, f);
    const froze = g.hitStop > 0;
    now += 1000 / 60; g.frame(now);
    const F = g.actions.fighter;
    log.push([f, F.move ? F.move.id : '-', +F.t.toFixed(3), +g.hitStop.toFixed(3), Math.round(e.hp), e.ai, +e.pos.distanceTo(P.pos).toFixed(2), P.mode, P.dodging ? 'roll' : '']);
    if (f >= (o.from ?? 0) && (f - (o.from ?? 0)) % (o.every ?? 1) === 0 && k < n) {
      const cx = (k % cols) * cell, cy = Math.floor(k / cols) * cell;
      x2.drawImage(src, (src.width - sw) / 2, (src.height - sh) * (o.top ?? 0.5), sw, sh, cx, cy, cell - 2, cell - 2);
      x2.fillStyle = 'rgba(0,0,0,.6)'; x2.fillRect(cx, cy, 128, 18);
      x2.fillStyle = g.hitStop > 0 || froze ? '#ffd84a' : '#fff'; x2.fillText(`${f} ${F.move ? F.move.id.split('.').pop() : ''} ${g.hitStop > 0 ? 'HOLD' : ''} ${Math.round(e.hp)}`, cx + 4, cy + 13);
      k++;
    }
  }
  document.body.appendChild(c);
  return JSON.stringify(log.filter((r, i) => !i || r.slice(1).join() !== log[i - 1].slice(1).join()));
};
'ready';
