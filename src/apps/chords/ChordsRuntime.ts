import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { ChordPlayer, type ChordOptions } from "./ChordPlayer";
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
  private gesture = false;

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
      tempo: s.chordsTempo,
      chordLevel: s.chordsLevel / 100,
      melodyLevel: s.chordsMelodyLevel / 100,
    };
    if (chordsLink.tapped) this.player.advance(options);
    chordsLink.tapped = false;

    const pitch = perf.hand("pitch");
    const other = s.chordsFingers ? perf.hand("volume") : undefined;
    this.gesture = !!pitch && makesGesture(pitch, s.chordsGesture, this.gesture);
    let finger: number | null = null;
    if (other?.touch) finger = touchedFinger(other, perf.instrument);
    else if (other) finger = this.fingers.read(other.points);
    else this.fingers.reset();
    this.player.frame(
      {
        time,
        reach: perf.reach,
        note: perf.handNote,
        gesture: pitch ? this.gesture : null,
        touch: !!pitch?.touch,
        finger,
      },
      options,
    );

    perf.harmony = {
      notes: {
        chord: this.player.harmony(options),
        scale: { root: s.chordsRoot, steps: CHORD_SCALES[s.chordsScale] },
        free: null,
        silent: null,
      }[s.chordsLead],
      leadSilent: s.chordsLead === "silent",
      fullVolume: s.chordsFingers,
    };
    chordsLink.setNames(this.player.names(options));
  }

  shutdown() {
    this.player.silence();
    this.fingers.reset();
    this.gesture = false;
    this.ctx.performance.harmony = null;
    chordsLink.tapped = false;
    chordsLink.setNames(null);
  }

  dispose() {
    this.shutdown();
  }
}
