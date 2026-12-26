import { KEYS_DEFAULTS } from "@/apps/keys/settings";
import { pickSlice } from "@/core/apps/settings";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import type { LoadedSample } from "@/core/audio/SampleBank";
import { clamp, glide } from "@/core/audio/util";
import type { KeyEvent } from "@/core/performance/KeyBus";
import { midiToHz } from "@/core/performance/music";
import { GRAIN_WINDOW, overlapGain, planGrain } from "./grain";
import { GRAINS_DEFAULTS, type GrainsSettings } from "./settings";

/** Grains are scheduled this far ahead, so a slow frame doesn't leave a hole in the sound. */
const LOOKAHEAD = 0.1;
const MAX_LIVE_GRAINS = 220;
const FALLBACK_SAMPLE = GRAINS_DEFAULTS.grainSample;

type GrainVoice = {
  hz: number;
  out: GainNode;
  /** AudioContext time of the next grain. */
  next: number;
  /** Set when the key is let go: no new grains after this. */
  until: number;
};

/**
 * Granular synthesis: the theremin's pitch (and every held key) is played as a cloud of tiny
 * overlapping pieces of a sample.
 */
export class GrainsRuntime implements AppRuntime<GrainsSettings> {
  private readonly level: GainNode;
  private readonly keysBus: GainNode;
  private readonly lead: GrainVoice;
  private readonly keys = new Map<number, GrainVoice>();
  private readonly fading: GrainVoice[] = [];
  private readonly unsubscribe: () => void;
  private live = 0;
  private drift = 0;
  private on = false;

  constructor(private readonly app: SceneAppContext) {
    const { ctx } = app.rig;
    this.level = ctx.createGain();
    this.level.gain.value = 0;
    this.keysBus = ctx.createGain();
    this.keysBus.connect(this.level).connect(app.rig.sources);
    this.lead = this.voice(this.level, 220);
    this.unsubscribe = app.keys.subscribe(this.onKey);
  }

  startup() {
    this.on = true;
  }

  shutdown() {
    this.on = false;
    glide(this.level.gain, 0, this.app.rig.ctx, 0.02);
    for (const note of [...this.keys.keys()]) this.release(note);
  }

  frame({ performance: perf, dt }: FrameContext, user: Readonly<GrainsSettings>) {
    const { ctx } = this.app.rig;
    const size = perf.mod("grainSize");
    const position = perf.mod("grainPosition");
    const mix = perf.mod("grainMix") ?? 0;
    const s: GrainsSettings = {
      ...user,
      grainSize: size === undefined ? user.grainSize : 20 + size * 480,
      grainPosition: position === undefined ? user.grainPosition : position * 100,
    };
    const level = s.grainLevel + (100 - Math.min(100, s.grainLevel)) * mix;
    glide(this.level.gain, (level / 100) ** 1.5, ctx, 0.03);
    const keys = pickSlice(KEYS_DEFAULTS, this.app.currentSettings());
    glide(this.keysBus.gain, keys.keysLevel / 100, ctx, 0.03);
    glide(this.lead.out.gain, perf.gain, ctx, 0.012);
    this.lead.hz = perf.hz;

    // A steered position is exact; otherwise the head also drifts, looping around the sample.
    this.drift = position === undefined ? (this.drift + (s.grainDrift / 100) * dt) % 1 : 0;
    const head = (((s.grainPosition / 100 + this.drift) % 1) + 1) % 1;

    // A sample deleted since (or a take made on another device) falls back to the built-in one.
    const wanted = this.app.samples.peek(s.grainSample);
    const sample = wanted === null ? this.app.samples.peek(FALLBACK_SAMPLE) : wanted;
    if (!sample || level <= 0) return;
    const id = wanted ? s.grainSample : FALLBACK_SAMPLE;
    const rootHz = midiToHz(this.app.samples.rootNote(id));
    if (perf.gain > 0) this.schedule(this.lead, s, sample, head, rootHz);
    for (const v of this.keys.values()) this.schedule(v, s, sample, head, rootHz);
    for (let i = this.fading.length - 1; i >= 0; i--) {
      if (ctx.currentTime > this.fading[i].until) this.fading.splice(i, 1);
      else this.schedule(this.fading[i], s, sample, head, rootHz);
    }
  }

  dispose() {
    this.unsubscribe();
    this.level.disconnect();
  }

  private voice(out: AudioNode, hz: number): GrainVoice {
    const gain = this.app.rig.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(out);
    return { hz, out: gain, next: 0, until: Infinity };
  }

  private readonly onKey = (e: KeyEvent) => {
    if (e.type === "off") return this.release(e.note);
    if (!this.on) return;
    const { ctx } = this.app.rig;
    const { keysAttack } = pickSlice(KEYS_DEFAULTS, this.app.currentSettings());
    const v = this.voice(this.keysBus, midiToHz(e.note));
    v.out.gain.setTargetAtTime(e.velocity * 0.7, ctx.currentTime, keysAttack / 3000 + 0.002);
    this.keys.set(e.note, v);
  };

  private release(note: number) {
    const v = this.keys.get(note);
    if (!v) return;
    this.keys.delete(note);
    const { ctx } = this.app.rig;
    const { keysRelease } = pickSlice(KEYS_DEFAULTS, this.app.currentSettings());
    const tau = Math.max(0.005, keysRelease / 4000);
    v.out.gain.cancelScheduledValues(ctx.currentTime);
    v.out.gain.setTargetAtTime(0, ctx.currentTime, tau);
    v.until = ctx.currentTime + tau * 6;
    this.fading.push(v);
  }

  private schedule(
    v: GrainVoice,
    s: Readonly<GrainsSettings>,
    sample: LoadedSample,
    head: number,
    rootHz: number,
  ) {
    const now = this.app.rig.ctx.currentTime;
    const gap = 1 / clamp(s.grainDensity, 0.5, 100);
    if (v.next < now) v.next = now + 0.002;
    // A lowered density takes effect at once, not after a long wait set by the old one.
    if (v.next > now + gap + LOOKAHEAD) v.next = now + gap;
    const volume = overlapGain(s);
    while (v.next < Math.min(now + LOOKAHEAD, v.until)) {
      if (this.live < MAX_LIVE_GRAINS) this.play(v, s, sample, head, rootHz, volume);
      // Not quite evenly spaced: a perfect grid would add a buzz at the density's own pitch.
      v.next += gap * (0.75 + Math.random() * 0.5);
    }
  }

  private play(
    v: GrainVoice,
    s: Readonly<GrainsSettings>,
    sample: LoadedSample,
    head: number,
    rootHz: number,
    volume: number,
  ) {
    const { ctx } = this.app.rig;
    const g = planGrain(s, sample.buffer.duration, head, v.hz / rootHz, Math.random);
    const source = ctx.createBufferSource();
    source.buffer = g.reversed ? sample.reversed : sample.buffer;
    source.playbackRate.value = g.rate;
    const envelope = ctx.createGain();
    envelope.gain.value = 0;
    envelope.gain.setValueCurveAtTime(
      GRAIN_WINDOW.map((x) => x * volume),
      v.next,
      g.duration,
    );
    const pan = ctx.createStereoPanner();
    pan.pan.value = g.pan;
    source.connect(envelope).connect(pan).connect(v.out);
    source.start(v.next, g.offset, g.length);
    this.live++;
    source.onended = () => {
      this.live--;
      pan.disconnect();
    };
  }
}
