import * as THREE from "three";
import { palmPoint, pitchPoint } from "@/apps/hands/handSpace";
import { TUNING_DEFAULTS } from "@/apps/tuning/settings";
import { pickSlice } from "@/core/apps/settings";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { hzToMidi, midiToHz, nearestScaleNote } from "@/core/performance/music";
import { NoteLimiter } from "@/core/performance/NoteLimiter";
import type { Performance } from "@/core/performance/Performance";
import type { InstrumentPose } from "@/core/performance/types";
import {
  INSTRUMENT_WIDTH,
  noteAtHeight,
  notesOf,
  type Tuning,
  pitchDistance,
  readPitch,
  readVolume,
  tuneNote,
  volumeDistance,
} from "./mapping";
import type { ThereminSettings } from "./settings";
import { ThereminModel } from "./ThereminModel";

const RAD = Math.PI / 180;

/** Turns hands near the antennas, or a whole body, into pitch and loudness, and draws the instrument. */
export class ThereminRuntime implements AppRuntime<ThereminSettings> {
  private readonly model = new ThereminModel();
  private readonly lights = new THREE.Group();
  private heldVolume = 1;
  /** Keeps the note near the one before while chords play. */
  private readonly limiter = new NoteLimiter();
  /** Semitones it has moved the note, whole octaves. */
  private moved = 0;

  constructor(private readonly ctx: SceneAppContext) {
    const key = new THREE.DirectionalLight(0xfff0e0, 2.4);
    key.position.set(-0.5, 1.2, 1);
    const rim = new THREE.DirectionalLight(0x9b7bff, 1.4);
    rim.position.set(1, 0.6, -0.6);
    this.lights.add(key, rim, new THREE.HemisphereLight(0xdfe6ff, 0x2a1a30, 1.3));
    ctx.scene.add(this.model.group, this.model.beams, this.lights);
  }

  frame({ performance: perf, camera, dt }: FrameContext, s: Readonly<ThereminSettings>) {
    const tuning: Tuning = {
      ...pickSlice(TUNING_DEFAULTS, this.ctx.currentSettings()),
      notes: perf.harmony?.notes,
    };
    perf.notes = notesOf(tuning);
    this.ctx.rig.setVolume((s.masterVolume / 100) ** 2);
    if (!perf.playback) {
      perf.instrument = poseIn(camera, s);
      this.play(perf, s, tuning, dt);
    }
    const pitch = perf.reaching("pitch");
    const volume = perf.reaching("volume");
    // A whole body plays without the instrument, unless a finger reaches for it.
    const reached = !perf.body || !!pitch || !!volume;
    this.model.group.visible = s.instrumentVisible && reached;
    this.model.setPose(perf.instrument);
    this.model.setGuide(s.noteGuide, s.pitchReach / 100, tuning);
    this.model.setHeight(perf.playback ? null : (perf.harmony?.height ?? null));
    this.model.update(
      perf.instrument,
      pitch ? pitchPoint(pitch) : null,
      volume ? palmPoint(volume) : null,
      perf.gain,
    );
  }

  shutdown() {
    this.ctx.performance.gain = this.ctx.performance.reach = 0;
  }

  dispose() {
    this.ctx.scene.remove(this.model.group, this.model.beams, this.lights);
    this.model.dispose();
  }

  private play(perf: Performance, s: Readonly<ThereminSettings>, tuning: Tuning, dt: number) {
    const depth = s.depthInfluence / 100;
    const pitchHand = perf.reaching("pitch");
    const volumeHand = perf.reaching("volume");

    let volume: number;
    if (perf.harmony?.fullVolume) {
      volume = 1;
    } else if (volumeHand) {
      const d = volumeDistance(palmPoint(volumeHand), perf.instrument, depth);
      volume = this.heldVolume = readVolume(d, s.volumeReach / 100);
    } else {
      volume = { full: 1, hold: this.heldVolume, silent: 0 }[s.noVolumeHand] ?? 1;
    }

    let target = 0;
    if (pitchHand) {
      const d = pitchDistance(pitchPoint(pitchHand), perf.instrument, depth);
      const reading = readPitch(d, s.pitchReach / 100, tuning);
      const pinched = !s.pinchToPlay || pitchHand.pinch > 0.75;
      perf.handNote = reading.raw;
      target = pinched ? volume * reading.presence : 0;
    } else if (perf.body) {
      perf.handNote = noteAtHeight(perf.body.height, tuning) + perf.body.shift;
      target = perf.body.volume;
    }
    if (pitchHand || perf.body) {
      // Out of silence a note starts where the hand is, instead of sliding there.
      const tau = tuning.tuningGlide / 1000;
      const follow = perf.gain < 0.01 || tau <= 0 ? 1 : 1 - Math.exp(-dt / tau);
      const from = hzToMidi(perf.hz);
      const tuned = tuneNote(perf.harmony?.handNote ?? perf.handNote, tuning, perf.harmony?.shift);
      this.limit(tuned, perf, tuning, target > 0);
      const to = tuned + this.moved;
      perf.hz = midiToHz(from + (to - from) * follow);
    }
    perf.reach = target;
    if (perf.harmony?.leadSilent) target = 0;
    perf.gain += (target - perf.gain) * (1 - Math.exp(-dt / 0.03));
    if (perf.gain < 1e-4) perf.gain = 0;
  }

  /** Only notes that are heard count, not where a silent hand has been. */
  private limit(tuned: number, { harmony }: Performance, tuning: Tuning, sounds: boolean) {
    if (!harmony) {
      this.limiter.reset();
      this.moved = 0;
    } else if (sounds && !harmony.leadSilent) {
      const { root, steps } = notesOf(tuning);
      const note = nearestScaleNote(tuned, steps, root);
      this.moved = this.limiter.place(note, harmony.limits) - note;
    }
  }
}

/** Where the instrument stands: placed in the view, and never wider than it. */
export function poseIn(
  camera: THREE.PerspectiveCamera,
  s: Readonly<ThereminSettings>,
): InstrumentPose {
  const z = -Math.max(0.15, s.instrumentDistance / 100);
  const halfHeight = -z * Math.tan((camera.fov * RAD) / 2);
  const halfWidth = halfHeight * camera.aspect;
  const fit = Math.min(1, (halfWidth * 2 * 0.92) / INSTRUMENT_WIDTH);
  return {
    x: (s.instrumentX / 100) * halfWidth,
    y: (s.instrumentY / 100) * halfHeight,
    z,
    scale: Math.max(0.05, (fit * s.instrumentSize) / 100),
    flipped: s.leftHanded,
  };
}
