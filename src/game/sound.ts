// Drives the audio engine from game state: listener, music state, ambience mix, loops.

import { createAudio, bindAudio } from '../audio';
import type { AmbienceParams, MusicState } from '../sim/api';
import { CEIL, MAELSTROM } from '../world/layout';
import { RecordedScore, trackFor } from '../audio/score';
import type { Game } from './game';

export function attachSound(g: Game): void {
  const audio = createAudio();
  bindAudio(audio, g.bus, { combat: g.combat });
  g.input.onFirstGesture = () => { void audio.unlock(); };
  const amb: AmbienceParams = { surf: 0, openSea: 0, wind: 0, birds: 0, jungle: 0, night: 0, underwater: 0, deep: 0, storm: 0, fire: 0, maelstrom: 0 };
  const score = new RecordedScore(audio);
  let t = 0, music: MusicState = 'silence', calm = 0;
  g.onFrame.push((dt) => {
    const p = g.player.pos, cam = g.gfx.camera.position;
    audio.setListener(cam.x, cam.y, cam.z, g.cam.yaw + Math.PI);
    audio.step(dt);
    audio.loop('sail', g.systems.sailing, Math.min(1, Math.abs(g.systems.boat?.speed ?? 0) / 13));
    audio.loop('zipline', g.player.mode === 'zip', 1);
    audio.loop('reel', g.player.mode === 'grapple', 1);
    t -= dt;
    if (t > 0) return;
    t = 0.25;
    const env = g.world.env, deep = p.y < CEIL - 2, under = g.gfx.camUnder;
    const up = g.world.terrain.upperAt(p.x, p.z), onLand = !deep && up > 0.5 && p.y > 0;
    const place = g.systems.place;
    const shore = onLand ? Math.max(0, 1 - Math.max(0, up - 1) / 14) : 0;
    amb.underwater = under ? 1 : 0;
    amb.deep = deep && !under ? 1 : 0;
    amb.surf = deep || under ? 0 : onLand ? shore : 0.25;
    amb.openSea = deep || under ? 0 : onLand ? 0.15 : 0.9;
    amb.wind = deep ? 0 : 0.2 + Math.min(0.6, Math.max(0, p.y) / 60) + (g.systems.sailing ? 0.25 : 0);
    amb.birds = onLand && !env.isNight ? 0.7 : 0;
    amb.jungle = onLand && (place?.id === 'mossback' || place?.id === 'ember') ? 0.8 : 0;
    amb.night = !deep && env.isNight ? 0.8 : 0;
    amb.fire = place?.id === 'forge' || (place?.id === 'ember' && p.y > 150) ? 0.8 : 0;
    amb.maelstrom = Math.max(0, 1 - Math.hypot(p.x - MAELSTROM.x, p.z - MAELSTROM.z) / (deep ? 70 : 110));
    amb.storm = g.storm;
    audio.ambience(amb);
    // music: combat has to hold a moment before the score swells, and lingers after
    calm = g.combat.inCombat ? 0 : calm + 0.25;
    const boss = g.combat.activeBoss;
    const want: MusicState = g.musicOverride ?? (boss ? (boss.defId === 'oldHunger' ? 'finale' : 'boss') : g.combat.inCombat || calm < 3 && music === 'combat' ? 'combat'
      : under ? 'underwater' : deep ? 'deep' : g.systems.sailing ? 'sail' : place?.safe && place.id !== 'camp' ? 'town' : env.isNight ? 'explore_night' : 'explore_day');
    if (want !== music) { music = want; audio.music(want); }
    audio.recorded(score.play(trackFor(want, { boss: boss?.defId, place: place?.id, y: p.y })));
  });
  g.audio = audio;
}
