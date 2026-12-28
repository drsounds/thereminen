import { pitchPoint } from "@/apps/hands/handSpace";
import { stepAtHeight, stepOfBody } from "@/apps/theremin/mapping";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { gridOf } from "./BeatClock";
import { ChordPlayer, NO_MOVES, type ChordOptions } from "./ChordPlayer";
import { chordsGuest } from "./chordsGuest";
import { chordsLink } from "./chordsLink";
import { FingerReader } from "./fingers";
import { makesGesture, touchedFinger } from "./handGesture";
import { CHORD_SCALES, type ChordScaleId } from "./harmony";
import { scaleAfter, SignReader, thumbSign } from "./keySigns";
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
  private readonly signs = new SignReader();
  /** The scale a sign has changed to; null for the one that is set. */
  private scale: ChordScaleId | null = null;
  /** The scale that is set, to tell when somebody sets another. */
  private setScale: ChordScaleId | null = null;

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
      limits: { top: s.chordsTop, leap: s.chordsLeap },
      tempo: s.chordsTempo,
      meter: s.chordsMeter,
      chordGrid: gridOf(s.chordsTiming, s.chordsMeter),
      melodyGrid: gridOf(s.chordsMelodyTiming, s.chordsMeter),
      chordLevel: s.chordsLevel / 100,
      melodyLevel: s.chordsMelodyLevel / 100,
    };
    if (chordsLink.tapped) this.player.advance();
    chordsLink.tapped = false;

    const pitch = perf.hand("pitch");
    const other = s.chordsFingers ? perf.hand("volume") : undefined;
    // A whole body plays chords too, with or without its hands. A hand of it that is lost for a
    // moment in the middle of a gesture must not make another one when it is back.
    const body = perf.reaching("pitch") ? null : perf.body;
    const thumb = s.chordsSigns && pitch && !pitch.touch ? thumbSign(pitch) : null;
    // A thumb sign is also a closed hand, and often a tilted one, which isn't meant for the chord.
    if (pitch) this.gesture = !thumb && makesGesture(pitch, s.chordsGesture, this.gesture);
    else if (!body) this.gesture = false;
    if (body) this.height = stepOfBody(body.height, this.height);
    else if (pitch) this.height = stepAtHeight(pitchPoint(pitch), perf.instrument, this.height);
    else this.height = 0;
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
    const volume = perf.hand("volume");
    const otherThumb = volume && !volume.touch ? thumbSign(volume) : null;
    if (s.chordsScale !== this.setScale || !s.chordsSigns) this.scale = null;
    this.setScale = s.chordsScale;
    const shown = s.chordsSigns ? (thumb ?? otherThumb ?? body?.sign ?? null) : null;
    const sign = this.signs.read(shown, time);
    if (sign) this.scale = scaleAfter(sign, this.scale ?? s.chordsScale);
    const parts = s.chordsParts ? body?.parts : null;
    const tilted = parts?.head ?? 0;
    this.player.frame(
      {
        time,
        reach: perf.reach,
        note: perf.handNote,
        // The height of a body's hand is its note already.
        noteShift: (s.chordsHeight === "note" && !body ? this.height : 0) + tilted,
        chordShift: (s.chordsHeight === "chord" ? this.height : 0) + (parts?.lean ?? 0),
        bends: this.chordFingers.held.filter((f) => !(pinching && f === 0)),
        // Down in the lower half of the rod, up in the rest.
        bendBy: this.height || 1,
        parts: parts
          ? { notes: parts.elbows, bass: parts.knee ? (parts.knee === "left" ? 1 : 2) : 0 }
          : NO_MOVES,
        scale: this.scale,
        gesture: pitch || body ? this.gesture : null,
        touch: !!pitch?.touch,
        finger,
        hum: chordsGuest.hum,
        song: chordsGuest.song,
      },
      options,
    );

    // What plays along keeps to the scale that is heard.
    const heard = this.player.inScale(options);
    chordsGuest.options = heard;
    const inTime = s.chordsMelodyTiming !== "off";
    perf.harmony = {
      notes: {
        chord: this.player.harmony(options),
        scale: { root: s.chordsRoot, steps: CHORD_SCALES[heard.scale] },
        free: null,
        silent: null,
      }[s.chordsLead],
      // In time, the hand is where it was on the beat, and is first heard on one.
      handNote: (inTime && this.player.lead?.note) || null,
      shift: this.player.lead?.shift ?? 0,
      limits: options.limits,
      height: s.chordsHeight === "off" && !bending ? null : this.height,
      leadSilent: s.chordsLead === "silent" || (inTime && !this.player.lead),
      fullVolume: s.chordsFingers,
    };
    chordsLink.setView({
      ...this.player.names(options),
      scale: heard.scale,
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
    this.signs.reset();
    this.scale = null;
    this.ctx.performance.harmony = null;
    chordsLink.tapped = false;
    chordsLink.setView(null);
    chordsGuest.options = null;
  }

  dispose() {
    this.shutdown();
  }
}
