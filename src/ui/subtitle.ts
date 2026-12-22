// The subtitle: one line at a time, said in the middle of play. Conversations have their own box.

import { type Line, WHO } from '../story';
import { h } from './hud';
import './subtitle.css';

export class Subtitle {
  private el: HTMLElement;
  private p: HTMLElement;
  private shown: Line | null = null;

  constructor(ui: HTMLElement) {
    this.el = h('h said', '<p></p>', ui);
    this.p = this.el.firstElementChild as HTMLElement;
    this.el.setAttribute('role', 'status');
  }

  show(line: Line | null): void {
    if (line === this.shown) return;
    this.shown = line;
    this.el.classList.toggle('on', !!line);
    if (!line) return; // the words stay while it fades
    const who = document.createElement('b');
    who.textContent = WHO[line.who]?.name ?? line.who;
    this.p.replaceChildren(who, line.say);
    this.el.classList.toggle('kit', line.who === 'kit');
  }
}
