/** Set with the story's last quest, cleared as the end card is put away: a page closed in between still owes the ending. */
export const ENDING_PENDING = 'ending_pending';

/** Says, once each time play is entered (from the loading screen or the title), whether the saved game still owes its ending. */
export class EndingOwed {
  private in = false;
  frame(inPlay: boolean, pending: boolean): boolean {
    const entered = inPlay && !this.in;
    this.in = inPlay;
    return entered && pending;
  }
}
