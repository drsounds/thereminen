import { pitchPoint } from "@/apps/hands/handSpace";
import { stepAtHeight } from "@/apps/theremin/mapping";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { gridOf } from "./BeatClock";
import { ChordPlayer, type ChordOptions } from "./ChordPlayer";
import { chordsGuest } from "./chordsGuest";
import { chordsLink } from "./chordsLink";
import { FingerReader } from "./fingers";
import { makesGesture, touchedFinger } from "./handGesture";
import { CHORD_SCALES } from "./harmony";
import type { ChordsSettings } from "./settings";

/**
 * Chords for the pitch hand and melodies for the volume hand. The notes go through the KeyBus like
 * any key, so every sound source plays them and takes record them.
 */
export class ChordsRuntime implements AppRuntime<ChordsSettings> {
  private readonly player: ChordPlayer;
  private readonly fingers = new FingerReader();
  private readonly chordFingers = new FingerReader();
  private gesture = false;
  private height = 0;

  constructor(private readonly ctx: SceneAppContext) {
    this.player = new ChordPlayer(ctx.keys);
  }

  frame({ performance: perf, time }: FrameContext, s: Readonly<ChordsSettings>) {
    // A take has its chords among its keys.
    if (!s.chordsOn || perf.playback) return this.shutdown();
    const options: ChordOptions = {
      root: s.chordsRoot,
      scale: s.chordsScale,
      format: s.chordsFormat,
      progression: s.chordsProgression,
      riffs: s.chordsRiffs,
      gap: s.chordsGap,
      tempo: s.chordsTempo,
      meter: s.chordsMeter,
      chordGrid: gridOf(s.chordsTiming, s.chordsMeter),
      melodyGrid: gridOf(s.chordsMelodyTiming, s.chordsMeter),
      chordLevel: s.chordsLevel / 100,
      melodyLevel: s.chordsMelodyLevel / 100,
    };
    if (chordsLink.tapped) this.player.advance();
    chordsLink.tapped = false;
    chordsGuest.options = options;

    const pitch = perf.hand("pitch");
    const other = s.chordsFingers ? perf.hand("volume") : undefined;
    this.gesture = !!pitch && makesGesture(pitch, s.chordsGesture, this.gesture);
    this.height = pitch ? stepAtHeight(pitchPoint(pitch), perf.instrument, this.height) : 0;
    // A finger on the screen has no others to bend.
    const bending = s.chordsBends && pitch && !pitch.touch;
    if (bending) this.chordFingers.read(pitch.points);
    else this.chordFingers.reset();
    // Pinching bends the index finger too, and that isn't meant for its note.
    const pinching = s.chordsGesture === "pinch" && !!pitch && pitch.pinch > 0.5;
    let finger: number | null = null;
    if (other?.touch) finger = touchedFinger(other, perf.instrument);
    else if (other) finger = this.fingers.read(other.points);
    else this.fingers.reset();
    this.player.frame(
      {
        time,
        reach: perf.reach,
        note: perf.handNote,
        noteShift: s.chordsHeight === "note" ? this.height : 0,
        chordShift: s.chordsHeight === "chord" ? this.height : 0,
        bends: this.chordFingers.held.filter((f) => !(pinching && f === 0)),
        // Down in the lower half of the rod, up in the rest.
        bendBy: this.height || 1,
        // A whole body plays chords too, without hands to make a gesture with.
        gesture: pitch ? this.gesture : perf.body ? false : null,
        touch: !!pitch?.touch,
        finger,
        hum: chordsGuest.hum,
        song: chordsGuest.song,
      },
      options,
    );

    const inTime = s.chordsMelodyTiming !== "off";
    perf.harmony = {
      notes: {
        chord: this.player.harmony(options),
        scale: { root: s.chordsRoot, steps: CHORD_SCALES[s.chordsScale] },
        free: null,
        silent: null,
      }[s.chordsLead],
      // In time, the hand is where it was on the beat, and is first heard on one.
      handNote: (inTime && this.player.lead?.note) || null,
      shift: this.player.lead?.shift ?? 0,
      height: s.chordsHeight === "off" && !bending ? null : this.height,
      leadSilent: s.chordsLead === "silent" || (inTime && !this.player.lead),
      fullVolume: s.chordsFingers,
    };
    chordsLink.setView({
      ...this.player.names(options),
      changes: this.player.changes(),
      riff: this.player.riff(options),
      waiting: this.player.waiting,
      beat: options.chordGrid || options.melodyGrid ? this.player.beatOf(s.chordsMeter) : null,
      meter: s.chordsMeter,
    });
  }

  shutdown() {
    this.player.silence();
    this.fingers.reset();
    this.chordFingers.reset();
    this.gesture = false;
    this.height = 0;
    this.ctx.performance.harmony = null;
    chordsLink.tapped = false;
    chordsLink.setView(null);
    chordsGuest.options = null;
  }

  dispose() {
    this.shutdown();
  }
}
