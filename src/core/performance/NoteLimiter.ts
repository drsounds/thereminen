/** How high notes go, and how far apart two in a row may be. */
export type NoteLimits = {
  /** The highest note (MIDI). */
  top: number;
  /** Octaves from one note to the next at most; 0 for any. */
  leap: number;
};

/**
 * Keeps the notes of one voice from leaping far and from getting shrill. A note that would is played
 * in another octave, so it is still in harmony. No drawing, no audio.
 */
export class NoteLimiter {
  private asked: number | null = null;
  private played: number | null = null;

  /**
   * The note to play for `note`, whole octaves away from it. While the same note is asked for it
   * stays where it is, or a hand that keeps still would climb.
   */
  place(note: number, { top, leap }: NoteLimits): number {
    if (note === this.asked && this.played !== null && this.played <= top) return this.played;
    let placed = note;
    while (placed > top) placed -= 12;
    if (leap > 0 && this.played !== null) {
      const from = Math.min(this.played, top);
      while (placed - from > 12 * leap) placed -= 12;
      while (from - placed > 12 * leap) placed += 12;
    }
    this.asked = note;
    this.played = placed;
    return placed;
  }

  /** The next note may be anywhere under the top. */
  reset() {
    this.asked = this.played = null;
  }
}
