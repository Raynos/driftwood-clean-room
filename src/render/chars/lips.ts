// Speech moves the mouth of whoever is speaking (V3, lane hero). The words give the shapes: the line's letters are
// walked at the pace of its recording. The recording gives the rest: one analyser on the voice bus says how loud it is
// now, so a mouth closes on a pause and opens wide on a shout. A line with no recording yet is walked at reading pace.
// Costs one 512-sample read a frame, and only while somebody speaks.

import type { Game } from '../../game/game';
import type { Story } from '../../game/story/story';
import { WHO } from '../../story';
import { faceOf } from '../../game/shots/talk';
import type { Viseme } from './faceRig';

const SHAPE: Record<string, Viseme> = { a: 'AA', e: 'EH', i: 'IY', y: 'IY', o: 'OH', u: 'UW', w: 'UW', m: 'MBP', b: 'MBP', p: 'MBP', f: 'FV', v: 'FV', l: 'L', r: 'L', s: 'S', z: 'S', c: 'S', t: 'S', d: 'L', n: 'S', k: 'EH', g: 'EH', q: 'UW', x: 'S', j: 'S' };
/** how long each holds, in shares */
const HOLD: Partial<Record<Viseme, number>> = { AA: 1.5, OH: 1.5, EH: 1.25, IY: 1.2, UW: 1.3, MBP: 0.8, rest: 2.2 };
/** letters a second when nothing is heard */
export const READ_PACE = 14;

/** the mouth shapes of a line, each with its end as a share 0..1 of the whole */
export function shapesOf(text: string): { v: Viseme; end: number }[] {
  const out: { v: Viseme; end: number }[] = []; let sum = 0, last: Viseme | null = null;
  for (const ch of text.toLowerCase()) {
    const v = SHAPE[ch] ?? (/[.,!?;:\u2026-]/.test(ch) ? 'rest' : null);
    if (!v || v === last) continue;                 // a doubled letter is one shape; spaces and marks inside words none
    sum += HOLD[v] ?? 0.7; last = v; out.push({ v, end: sum });
  }
  for (const s of out) s.end /= sum || 1;
  return out;
}

/** loudness (rms) to 0..1: a quiet word opens the mouth, room noise does not */
export const openOf = (rms: number): number => Math.max(0, Math.min(1, (rms - 0.008) / 0.07));

/** One line being said. */
export class LineMouth {
  private shapes: { v: Viseme; end: number }[]; private t = 0; private i = 0;
  constructor(text: string, readonly secs: number) { this.shapes = shapesOf(text); }
  /** the shape now, or null when the line is over; `open` 0..1 from the sound, null when there is none */
  step(dt: number, open: number | null): Viseme | null {
    this.t += dt; const u = this.t / Math.max(0.2, this.secs);
    if (u >= 1 || !this.shapes.length) return null;
    while (this.i < this.shapes.length - 1 && this.shapes[this.i].end < u) this.i++;
    const v = this.shapes[this.i].v;
    return open === null ? v : open < 0.06 ? 'rest' : open < 0.3 && (v === 'AA' || v === 'OH') ? 'EH' : open > 0.75 && v === 'EH' ? 'AA' : v;
  }
}

export function attachLips(g: Game, story: Story): void {
  let key = '', face: ReturnType<typeof faceOf> = null, line: LineMouth | null = null, voiced = false, who = '', tap: AnalyserNode | null = null, buf: Float32Array<ArrayBuffer> | null = null;
  const loud = (): number | null => {
    const e = g.audio?.engine; if (!e || e.ctx.state !== 'running') return null;
    if (!tap || tap.context !== e.ctx) { tap = e.ctx.createAnalyser(); tap.fftSize = 512; tap.smoothingTimeConstant = 0; e.voiceBus.connect(tap); buf = new Float32Array(512); }
    tap.getFloatTimeDomainData(buf!); let s = 0; for (const x of buf!) s += x * x;
    return openOf(Math.sqrt(s / 512) / Math.max(0.15, story.speech.volume));
  };
  g.onFrame.push((dt) => {
    // a page of a conversation, else a line in the middle of play
    const d = g.quests.dialog, now = d ? null : story.speaker.now, id = d ? d.voice ?? '' : now?.id ?? '', text = d ? d.text : now?.say ?? '', k = d || now ? id + '|' + text : '';
    if (k !== key) {
      key = k; face = faceOf(id); voiced = !!id && story.speech.has(id); who = d ? d.who ?? d.npcId ?? '' : now?.who ?? '';
      line = k ? new LineMouth(text, voiced ? story.speech.secs(id) : text.length / READ_PACE) : null;
      g.hero.say?.(null); g.hero.mood = null; g.actors.speaking = null; g.throne.marin.mouth = null;
    }
    if (!line) return;
    const v = line.step(dt, voiced && story.speech.volume > 0.02 ? loud() : null), kit = who === 'kit';
    g.hero.say?.(kit ? v : null); g.hero.mood = kit ? face : null; g.actors.speaking = { id: kit ? '' : WHO[who]?.npc ?? who, shape: v, face }; g.throne.marin.mouth = who === 'marin' ? v : null;
    if (v === null) { line = null; g.hero.mood = null; }
  });
}
