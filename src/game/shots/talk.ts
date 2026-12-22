// A conversation, staged: whoever has the page has the lens, Kit too. He turns to them, answers with his hands and his
// face (chars/heroV3.ts), and nods when he has said yes. The page itself is the HUD's (ui/hud.ts).
import { Vector3 } from 'three';
import { HEAD_TOP, headroomLook } from '../../ui/layout';
import type { DialogView } from '../../sim/api';
import { LOOKS } from '../../story/looks.gen';
import { WHO } from '../../story';
import type { ExprName } from '../../render/chars/faceRig';
import type { Game } from '../game';

const FACE = new Map<string, ExprName>(Object.entries(LOOKS).flatMap(([f, ids]) => ids.split(' ').map((id) => [id, f as ExprName] as const)));
/** the face a line is said with; null: their own */
export const faceOf = (line: string): ExprName | null => FACE.get(line) ?? null;

/** What his hands do with a line of his: nothing with a sad one, a nod with a word, a shrug with a puzzle. */
export function handsOf(text: string, face: ExprName | null): string | null {
  if (face === 'sad') return null;
  if (text.length < 16 && !/[?!]/.test(text)) return 'nod';
  if (/\?/.test(text) && text.length < 46) return 'shrug';
  return 'talk';
}
/** clips that end: the next thing after them is to stand and listen */
const ONCE: Record<string, number> = { nod: 1.2, shrug: 1.4 };

type Npc = Game['quests']['npcs'][number];
/** whom a page is said by, of those who stand here; null: Kit */
export function speakerOf(g: Game, v: DialogView): Npc | null {
  if (v.who === 'kit') return null;
  const own = g.quests.npcs.find((n) => n.id === v.npcId) ?? null, id = v.who ? WHO[v.who]?.npc ?? v.who : v.npcId;
  if (id === v.npcId) return own;
  const o = g.quests.npcs.find((n) => n.id === id && n.visible);
  return o && o.pos.distanceTo(g.player.pos) < 9 ? o : own;
}

/** Put the lens on whoever says this page. */
export function talkShot(g: Game, v: DialogView): void {
  const npc = g.quests.npcs.find((n) => n.id === v.npcId); if (!npc) return;
  const who = speakerOf(g, v), port = innerHeight > innerWidth, his = who === null && !!g.hero.act;
  const at = his ? g.player.pos : (who ?? npc).pos, to = his ? npc.pos : g.player.pos;
  const shot = g.cam.speakerShot(at, to, port);
  // on a wide screen the panel (and an offer's card) fills the lower half: aim lower so the face sits a fifth down, clear of it
  if (!port) shot.look.y = headroomLook(shot.pos, shot.look, at.y + Math.min(HEAD_TOP, (his ? 1.78 : g.actors.headOf((who ?? npc).id)) ?? HEAD_TOP), shot.fov);
  g.director.show('talk', shot, { rank: 'talk', hold: true, focus: shot.focus });
  g.heroHidden = !his; g.actors.unseen = his ? npc.id : null; // (the lens is over their shoulder, and their hand was in it)
}

export function attachTalk(g: Game): void {
  let page: DialogView | null = null, his = false, back = 0, t = 0, clip: string | null = null, on = false, yes = 0;
  const eyes = new Vector3();
  g.bus.on('quest:start', () => { if (on) yes = 1; });
  g.onFrame.push((dt) => {
    const v = g.quests.dialog;
    if (v !== page) {
      if (!v && his) { back = 3; g.director.hide('talk'); }
      page = v; t = 0; his = v?.who === 'kit' && !!g.hero.act;
      if (!v) g.actors.unseen = null;
      const line = v?.who === 'kit' ? v : null, face = line ? faceOf(line.voice ?? '') : null;
      clip = line ? handsOf(line.text, face) : null;
      if (v) g.hero.act?.(clip, line ? face ?? 'smile' : null);
    }
    t += dt;
    // (from before his face to behind his back is half way round him: that is a cut)
    if (back > 0) { back--; g.director.cutTo(null); }
    if (!v) {
      if (on) { on = false; g.hero.lookAt?.(undefined); clip = yes ? 'nod' : null; yes = 0; g.hero.act?.(clip, clip ? 'smile' : null); }
      // (a nod on the way out, and never in the way of his legs)
      if (clip && (t > ONCE.nod || g.player.anim.state !== 'idle' || g.director.scene)) { clip = null; if (!g.director.scene) g.hero.act?.(null); }
      return;
    }
    if (clip && t > (ONCE[clip] ?? Infinity)) { clip = null; g.hero.act?.(null, faceOf(v.voice ?? '') ?? 'smile'); }
    const npc = g.quests.npcs.find((n) => n.id === v.npcId); if (!npc) return;
    // he faces them: at once while nobody sees him, else as fast as anybody turns
    const by = Math.atan2(npc.pos.x - g.player.pos.x, npc.pos.z - g.player.pos.z) - g.player.yaw, d = Math.atan2(Math.sin(by), Math.cos(by));
    if (g.player.mode === 'ground') g.player.yaw += g.heroHidden && on ? d : d * Math.min(1, dt * 9);
    on = true;
    const who = speakerOf(g, v) ?? npc, tall = g.actors.headOf(who.id);
    g.hero.lookAt?.(eyes.copy(who.pos).setY(who.pos.y + (tall ? tall * 0.86 : 1.45)));
  });
}
