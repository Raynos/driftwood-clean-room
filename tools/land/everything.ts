// Everything that stands in the world, one line each: `key<TAB>x<TAB>y<TAB>z` to the millimetre (some lines are a
// count and a fingerprint). Used by tools/land/where.ts (compare the world before and after a change) and by
// tests/island-moves.test.ts. Collected headless from the tables and builders the game itself uses, with the kit's
// pieces marked loaded (tests/world-solids.ts), so the colliders are the browser's.
import { ISLE_LIST, PADS, PLACES, TRAILS, CAMP_CHANNEL } from '../../src/world/layout';
import { getTerrain } from '../../src/world/terrain';
import { GameWorld } from '../../src/world/world';
import { SWELL_CALM_AT } from '../../src/world/sea';
import { INTERACTABLES } from '../../src/sim/quests/content/interactables';
import { COLLECTIBLES } from '../../src/sim/quests/content/collectibles';
import { NPCS } from '../../src/sim/quests/content/npcs';
import { HAPPENINGS } from '../../src/sim/quests/content/happenings';
import { MAIN_QUESTS } from '../../src/sim/quests/content/main';
import { SAFE_SPOTS } from '../../src/sim/quests/content/world';
import { snapY } from '../../src/sim/quests/positions';
import { STOPS } from '../../src/game/life/sailors';
import { ROUNDS } from '../../src/game/life/rounds';
import { generateSlots, LAIRS } from '../../src/sim/combat/spawner';
import { LIFTS, VENTS, ZIPLINES } from '../../src/game/traversal';
import { SYSTEMS_TUNING } from '../../src/game/systems';
import { FLOOD_SWEEP_TO, LOCAL_STORMWATCH, WRECK } from '../../src/game/setpieces';
import { TRAILS as PRINTS, buildShoreGeometry } from '../../src/render/shore';
import { cliffPlan, CLIFF_ISLES } from '../../src/render/cliffRocks';
import { buildWays } from '../../src/world/ways';
import { browserSolids } from '../../tests/world-solids';

export async function everything(): Promise<string[]> {
  const out: string[] = [];
  const say = (key: string, x: number, y: number, z: number) => out.push([key, ...[x, y, z].map((v) => (Math.round(v * 1000) / 1000 + 0).toFixed(3))].join('\t'));
  /** order-free fingerprint of a list of numbers, to the millimetre */
  const print = (a: ArrayLike<number>): string => { let h = 0x811c9dc5; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ Math.round(a[i] * 1000), 0x01000193); return (h >>> 0).toString(16); };

  const T = getTerrain(), W = new GameWorld(undefined, T);
  const { sites, scatter } = await browserSolids(T);

  for (const i of ISLE_LIST) {
    say(`isle:${i.id}`, i.x, i.r, i.z);
    const top: number[] = [], under: number[] = [];
    for (let k = 0; k < T.upper.length; k++) if (T.isle[k] === ISLE_LIST.indexOf(i)) { top.push(T.upper[k]); under.push(T.root[k]); }
    out.push(`land:${i.id}\t${top.length}\t${print(top)}`, `root:${i.id}\t${under.length}\t${print(under)}`);
  }
  out.push(`land:deep\t${T.lower.length}\t${print(T.lower)}`);
  PADS.forEach((p, i) => say(`pad:${i}`, p.x, p.y, p.z));
  for (const p of PLACES) { say(`${p.layer === 'deep' ? 'deep-' : ''}place:${p.id}`, p.x, p.r, p.z); if ('mark' in p && p.mark) say(`mark:${p.id}`, p.mark[0], 0, p.mark[1]); }
  for (const t of TRAILS) T.trailLine(t).forEach(([x, z, y], i) => say(`trail:${t.id}:${i}`, x, y, z));
  CAMP_CHANNEL.forEach(([x, z], i) => say(`channel:${i}`, x, 0, z));
  SWELL_CALM_AT.forEach(([x, z, r], i) => say(`calm:${i}`, x, r, z));
  for (const d of [...INTERACTABLES, ...COLLECTIBLES]) say(`thing:${d.id}`, d.at[0], snapY(W, d.at), d.at[1]);
  for (const n of NPCS) { say(`folk:${n.id}`, n.at[0], snapY(W, n.at), n.at[1]); say(`folk-yaw:${n.id}`, n.yaw, 0, 0); }
  for (const h of HAPPENINGS) for (const s of h.sites) {
    if (s.at) say(`happening:${h.id}:${s.id}`, s.at[0], snapY(W, s.at), s.at[1]);
    s.spots?.forEach((p, i) => say(`happening:${h.id}:${s.id}:spot${i}`, p[0], snapY(W, p), p[1]));
    s.rings?.forEach((p, i) => say(`happening:${h.id}:${s.id}:ring${i}`, p[0], 0, p[1]));
  }
  for (const q of MAIN_QUESTS) q.steps.forEach((s, i) => s.objectives.forEach((o, j) => {
    const any = o as unknown as { at?: { at?: readonly [number, number] }; alt?: Record<string, { x: number; z: number }> };
    if (any.at?.at) say(`quest:${q.id}:${i}:${j}`, any.at.at[0], 0, any.at.at[1]);
    for (const [k, v] of Object.entries(any.alt ?? {})) if (v && typeof v === 'object') say(`quest:${q.id}:${i}:${j}:${k}`, v.x, 0, v.z);
  }));
  for (const [id, s] of Object.entries(SAFE_SPOTS)) say(`respawn:${id}`, s.x, s.y, s.z);
  for (const s of STOPS) { say(`stop:${s.id}`, s.landing[0], s.face, s.landing[1]); s.walk.forEach((p, i) => say(`stop:${s.id}:walk${i}`, p[0], 0, p[1])); }
  for (const [id, r] of Object.entries(ROUNDS)) {
    const round = NPCS.find((n) => n.id === id)?.at[2] === 'deep' ? 'deep-round' : 'round';
    [...r.stops, ...(r.lamps ?? [])].forEach((s, i) => { say(`${round}:${id}:${i}`, s.x, s.face, s.z); s.via?.forEach((p, k) => say(`${round}:${id}:${i}:via${k}`, p[0], 0, p[1])); });
    if (r.shelter) say(`${round}:${id}:shelter`, r.shelter[0], 0, r.shelter[1]);
  }
  LAIRS.forEach((l) => say(`${l.layer === 'upper' ? '' : 'deep-'}lair:${l.defId}${l.echoOnly ? ':echo' : ''}`, l.x, l.y ?? 0, l.z));
  generateSlots(W).forEach((s, i) => say(`slot:${i}:${s.place}:${s.defId}`, s.x, s.y, s.z));
  for (const l of LIFTS) l.path.forEach((p, i) => say(`lift:${l.id}:${i}`, p.x, p.y, p.z));
  for (const z of ZIPLINES) z.cable.forEach((p, i) => say(`zip:${z.id}:${i}`, p.x, p.y, p.z));
  for (const v of VENTS) say(`vent:${v.id}`, v.x, v.y0, v.z);
  say('boat:home', SYSTEMS_TUNING.boatHome.x, 0, SYSTEMS_TUNING.boatHome.z);
  say('summit', SYSTEMS_TUNING.summit.x, 0, SYSTEMS_TUNING.summit.z);
  say('wreck', SYSTEMS_TUNING.wreck.x, 0, SYSTEMS_TUNING.wreck.z);
  say('wreck:setpiece', WRECK.x, 0, WRECK.z); say('storm:local', LOCAL_STORMWATCH.x, 0, LOCAL_STORMWATCH.z); say('flood:to', FLOOD_SWEEP_TO.x, 0, FLOOD_SWEEP_TO.z);
  for (const s of sites) {
    s.solids.hulls.forEach((h, i) => { let x = 0, y = 0, z = 0; for (let k = 0; k < h.length; k += 3) { x += h[k]; y += h[k + 1]; z += h[k + 2]; } const n = h.length / 3; say(`solid:${s.name}:${i}`, x / n, y / n, z / n); });
    const P = s.mesh.geometry.getAttribute('position').array;
    out.push(`site:${s.name}\t${P.length / 9}\t${print(P)}\t${s.solids.sheets ? print(s.solids.sheets) : '-'}`);
    s.lights.forEach((l, i) => say(`light:${s.name}:${i}`, l.x, l.y, l.z));
    for (const [k, a] of Object.entries(s.anchors)) say(`anchor:${s.name}:${k}`, a.x, a.y, a.z);
    s.flights.forEach((f, i) => { say(`flight:${s.name}:${i}:foot`, f.foot.x, f.foot.y, f.foot.z); say(`flight:${s.name}:${i}:top`, f.top.x, f.top.y, f.top.z); });
  }
  scatter.colliders.forEach((c, i) => say(`scatter:${i}`, c.x, c.y, c.z));
  PRINTS.forEach((t, i) => t.forEach(([x, z], k) => say(`prints:${i}:${k}`, x, 0, z)));
  { const s = buildShoreGeometry(T); out.push(`shore\t${s.items}\t${print(s.solid.getAttribute('position').array)}`); }
  for (const c of CLIFF_ISLES) { const p = cliffPlan((x, z) => T.upperAt(x, z), c); out.push(`cliffs:${c.id}\t${p.length}\t${print(p.flatMap((q) => q.m.elements))}`); }
  for (const s of buildWays(T, sites.flatMap((x) => x.flights)).spots) say(`way:${s.id}`, s.pos.x, s.pos.y, s.pos.z);
  return out;
}
