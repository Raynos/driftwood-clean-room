// The script, spoken. Reads conversations aloud, says lines in the middle of play when their moment comes
// (src/story/cues.ts), shows them as subtitles, and has the music step back for a voice.

import { block } from '../../story';
import { type Cue, type CueFacts, cueId, dueCues, type Happened } from '../../story/cues';
import { Speaker } from '../../story/speaker';
import { Speech } from '../../audio/speech';
import { Subtitle } from '../../ui/subtitle';
import type { Hud } from '../../ui/hud';
import type { Game } from '../game';
import { entranceSays, hasScene, playStory } from '../shots/story';

export interface Story { readonly speaker: Speaker; readonly speech: Speech; readonly said: readonly string[] }

export function attachStory(g: Game, hud: Hud, note: () => string | null): Story {
  const speech = new Speech(() => g.audio), speaker = new Speaker(speech), sub = new Subtitle(g.ui);
  const said: string[] = [];
  let happened = new Set<Happened>(), pollT = 0;
  const bus = g.bus, foe = (id: number) => g.combat.get(id)?.defId;
  const saw = (s: Happened) => happened.add(s);
  bus.on('trigger', (e) => saw(`trigger:${e.id}`));
  bus.on('interact', (e) => saw(`use:${e.id}`));
  bus.on('boss:start', (e) => saw(`boss:${e.defId}`));
  bus.on('boss:phase', (e) => saw(`phase:${e.defId}:${e.phase}`));
  bus.on('enemy:death', (e) => saw(`dead:${e.defId}`));
  bus.on('enemy:aggro', (e) => { const d = foe(e.id); if (d) saw(`aggro:${d}`); });
  bus.on('player:damaged', () => saw('hurt'));
  bus.on('place:enter', (e) => saw(`place:${e.id}`));
  bus.on('quest:complete', (e) => saw(`done:${e.id}`));
  bus.on('player:death', () => speaker.hush());
  hud.voiced = (id) => !!id && speech.has(id);

  const facts: CueFacts = {
    quest(id) { const s = g.quests.questState(id); return s.state === 'active' ? s.step : s.state === 'ready' || s.state === 'done' ? s.state : null; },
    flag: (id) => g.quests.flag(id),
    near(id) { const i = g.quests.interactables.find((x) => x.id === id); return i ? i.pos.distanceTo(g.player.pos) : Infinity; },
    used: (ids) => g.quests.interactables.filter((x) => ids.includes(x.id) && x.used).length,
    get mode() { return g.player.mode; },
    get y() { return g.player.pos.y; },
    get gull() { return g.setPieces.gull.pos.distanceTo(g.player.pos); },
  };
  const say = (c: Cue) => {
    // said once a save, however the save goes on from here
    g.quests.setFlag(cueId(c));
    said.push(cueId(c));
    // a cutscene says its own words; a boss's entrance has them already
    const first = c.lines?.[0] ?? 1;
    if (c.scene && entranceSays(c.block, first)) return;
    if (c.scene && hasScene(c.block)) { playStory(g, c.block); return; }
    const all = block(c.block);
    speaker.say(c.lines ? all.slice(c.lines[0] - 1, c.lines[1]) : all, c.wait);
  };

  let scene: string | null = null;
  g.onFrame.push((dt) => {
    // a scene's words are fetched as it opens
    if (g.director.scene !== scene) { scene = g.director.scene; speech.warm((g.director.playing?.subs ?? []).flatMap((s) => s.line ?? [])); }
    const view = g.quests.dialog, held = g.paused || hud.menuOpen || (hud.cine && !hud.spoken) || g.director.holds || g.systems.dead;
    // (a scene's line is read like a page of talk: it starts with its subtitle and stops with it, skipped or not)
    speaker.dialog(view ? view.voice ?? '' : g.director.sub?.line ?? note());
    speaker.step(dt, held);
    sub.show(held || view ? null : speaker.now);
    g.audio?.engine?.duck(speaker.talking);
    // moments are kept, not lost, while a menu or a cutscene is up
    if (held || (pollT += dt) < 0.25) return;
    pollT = 0;
    for (const c of dueCues(facts, happened)) say(c);
    happened = new Set();
  });
  return { speaker, speech, said };
}
