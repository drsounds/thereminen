import type {
  Body,
  CameraView,
  Hand,
  Harmony,
  InstrumentPose,
  ModTarget,
  NoteSet,
  RoamingView,
} from "./types";

/**
 * What is being played right now. The theremin app writes pitch and loudness, gestures write the
 * modulations, and the sound sources and the display read them. One instance lives as long as the
 * studio.
 */
export class Performance {
  /** The hands in the scene, live or from a take. Replaced (never mutated) on new tracking data. */
  hands: Hand[] = [];
  /** Goes up every time `hands` is replaced. */
  handsVersion = 0;
  /** Pitch of the theremin voice, glide included. */
  hz = 220;
  /** Loudness of the theremin voice, 0..1. */
  gain = 0;
  /** How much the pitch hand would sound, 0..1, also when its own voice is silent. */
  reach = 0;
  /** The note (MIDI) the pitch hand is at, before it is pulled to a scale. */
  handNote = 60;
  /** Set by the chords while they are on. */
  harmony: Harmony | null = null;
  /** The notes the pitch is pulled to, the chord's while chords play. */
  notes: NoteSet = { root: 0, steps: [0] };
  /** Set while a whole body plays the note and the volume instead of the hands. */
  body: Body | null = null;
  /** The camera picture; null while there is none. */
  view: CameraView | null = null;
  /** What the Roaming app sees; null while the camera in here is used instead. */
  roaming: RoamingView | null = null;
  instrument: InstrumentPose = { x: 0, y: 0, z: -0.5, scale: 1, flipped: false };
  /** True while a take is playing instead of the live hands. */
  playback = false;
  private readonly mods = new Map<ModTarget, number>();

  setHands(hands: Hand[]) {
    this.hands = hands;
    this.handsVersion++;
  }

  hand(role: Hand["role"]): Hand | undefined {
    return this.hands.find((h) => h.role === role);
  }

  /**
   * The hand, if it is at the instrument. Those of a whole body are not: they only gesture, and the
   * body plays the note and the volume. A finger on the screen always reaches it.
   */
  reaching(role: Hand["role"]): Hand | undefined {
    const hand = this.hand(role);
    return this.body && !hand?.touch ? undefined : hand;
  }

  clearMods() {
    this.mods.clear();
  }

  setMod(target: ModTarget, amount: number) {
    if (target !== "none") this.mods.set(target, Math.max(0, Math.min(1, amount)));
  }

  /** How far a gesture pushes `target`, 0..1; undefined when no gesture is assigned to it. */
  mod(target: ModTarget): number | undefined {
    return this.mods.get(target);
  }
}
