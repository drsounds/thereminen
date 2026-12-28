import { palmPoint, pitchPoint } from "@/apps/hands/handSpace";
import { stepAtHeight, stepOfBody } from "@/apps/theremin/mapping";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import type { Hand } from "@/core/performance/types";
import { gridOf } from "./BeatClock";
import { ChordPlayer, NO_MOVES, type ChordOptions } from "./ChordPlayer";
import { chordsGuest } from "./chordsGuest";
import { chordsLink } from "./chordsLink";
import { FingerReader, isFist } from "./fingers";
import { makesGesture, touchedFinger } from "./handGesture";
import { CHORD_SCALES } from "./harmony";
import { scaleAfter, SignReader, thumbSign } from "./keySigns";
import type { ChordsSettings } from "./settings";
import {
  FingerSteps,
  HandDial,
  steer,
  steerByFinger,
  type FingerSteer,
  type Harmonic,
} from "./steering";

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
  private readonly steps = new FingerSteps();
  private readonly dial = new HandDial();
  /** The finger whose melody plays. */
  private melody: number | null = null;
  /** What signs and the volume hand have changed, in place of what is set. */
  private steered: Partial<Harmonic> = {};
  /** What was set then, to tell when somebody sets something else. */
  private set: Harmonic | null = null;
  private steering = false;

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
    const volume = perf.hand("volume");
    this.keepSteered(s);
    const finger = this.readVolumeHand(volume, time, s);
    const otherThumb = volume && !volume.touch ? thumbSign(volume) : null;
    const shown = s.chordsSigns ? (thumb ?? otherThumb ?? body?.sign ?? null) : null;
    const sign = this.signs.read(shown, time);
    if (sign)
      this.steered = {
        ...this.steered,
        scale: scaleAfter(sign, this.steered.scale ?? s.chordsScale),
      };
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
        steered: this.steered,
        gesture: pitch || body ? this.gesture : null,
        touch: !!pitch?.touch,
        finger,
        hum: chordsGuest.hum,
        song: chordsGuest.song,
      },
      options,
    );

    // What plays along keeps to the harmony that is heard.
    const heard = this.player.asSteered(options);
    chordsGuest.options = heard;
    const inTime = s.chordsMelodyTiming !== "off";
    perf.harmony = {
      notes: {
        chord: this.player.harmony(options),
        scale: { root: heard.root, steps: CHORD_SCALES[heard.scale] },
        free: null,
        silent: null,
      }[s.chordsLead],
      // In time, the hand is where it was on the beat, and is first heard on one.
      handNote: (inTime && this.player.lead?.note) || null,
      shift: this.player.lead?.shift ?? 0,
      limits: options.limits,
      height: s.chordsHeight === "off" && !bending ? null : this.height,
      leadSilent: s.chordsLead === "silent" || (inTime && !this.player.lead),
      // A hand that is raised to change the harmony must not turn the volume up.
      fullVolume: s.chordsFingers || (s.chordsSteer && s.chordsSteerHand !== "none"),
    };
    chordsLink.setView({
      ...this.player.names(options),
      root: heard.root,
      scale: heard.scale,
      changes: this.player.changes(),
      riff: this.player.riff(options),
      waiting: this.player.waiting,
      beat: options.chordGrid || options.melodyGrid ? this.player.beatOf(s.chordsMeter) : null,
      meter: s.chordsMeter,
    });
  }

  /** Forgets what was changed from settings that are no longer the same. */
  private keepSteered(s: Readonly<ChordsSettings>) {
    const set: Harmonic = { root: s.chordsRoot, scale: s.chordsScale, format: s.chordsFormat };
    const kept = { ...this.steered };
    const stopped = this.steering && !s.chordsSteer;
    if (stopped || set.root !== this.set?.root) delete kept.root;
    if (stopped || set.format !== this.set?.format) delete kept.format;
    if (stopped || set.scale !== this.set?.scale || !(s.chordsSigns || s.chordsSteer))
      delete kept.scale;
    this.steered = kept;
    this.steering = s.chordsSteer;
    this.set = set;
  }

  /** Lets the volume hand change the harmony, and gives the finger that plays a melody, if any. */
  private readVolumeHand(hand: Hand | undefined, time: number, s: Readonly<ChordsSettings>) {
    // A finger on the screen has no others: its height picks the one it stands for.
    const touched = hand?.touch ? touchedFinger(hand, this.ctx.performance.instrument) : null;
    let latest = touched;
    if (hand && !hand.touch) latest = this.fingers.read(hand.points);
    else this.fingers.reset();
    const does: readonly FingerSteer[] = s.chordsSteer
      ? [s.chordsSteerIndex, s.chordsSteerMiddle, s.chordsSteerRing, s.chordsSteerLittle]
      : [];
    const steers = (finger: number) => (does[finger] ?? "melody") !== "melody";

    const held = touched === null ? this.fingers.held : [touched];
    // A finger that changes the harmony leaves the melody of another one alone.
    if (latest === null || !steers(latest)) this.melody = latest;
    else if (this.melody !== null && !held.includes(this.melody)) this.melody = null;

    if (!hand?.touch) this.steps.lift();
    if (!s.chordsSteer) {
      this.steps.reset();
      this.dial.reset();
    } else if (hand) {
      const fist = !hand.touch && isFist(hand.points);
      const finger = hand.touch
        ? this.steps.touch(touched!)
        : this.steps.read(hand.points, held, fist, time);
      if (finger !== null && steers(finger))
        this.steered = steerByFinger({ ...this.set!, ...this.steered }, does[finger]);
      // A closed hand can be moved without turning anything.
      if (fist) this.dial.reset();
      else if (s.chordsSteerHand !== "none" && !hand.touch) {
        const by = this.dial.read(palmPoint(hand).y, time);
        if (by) this.steered = steer({ ...this.set!, ...this.steered }, s.chordsSteerHand, by);
      }
    }
    return s.chordsFingers ? this.melody : null;
  }

  shutdown() {
    this.player.silence();
    this.fingers.reset();
    this.chordFingers.reset();
    this.gesture = false;
    this.height = 0;
    this.signs.reset();
    this.steps.reset();
    this.dial.reset();
    this.melody = null;
    this.steered = {};
    this.ctx.performance.harmony = null;
    chordsLink.tapped = false;
    chordsLink.setView(null);
    chordsGuest.options = null;
  }

  dispose() {
    this.shutdown();
  }
}
