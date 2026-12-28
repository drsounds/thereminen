import { KEYS_DEFAULTS } from "@/apps/keys/settings";
import { pickSlice } from "@/core/apps/settings";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { glide } from "@/core/audio/util";
import { midiToHz } from "@/core/performance/music";
import type { KeyEvent } from "@/core/performance/KeyBus";
import { TONE_DEFAULTS, type ToneSettings } from "./settings";
import { ToneVoice } from "./ToneVoice";

const MAX_KEY_VOICES = 12;
/** How much of the brightness is left when a body has its back to the camera. */
const MUFFLED = 0.35;

/** The oscillators: one voice for the theremin, one more for every held key. */
export class ToneRuntime implements AppRuntime<ToneSettings> {
  private readonly bus: GainNode;
  private readonly keysBus: GainNode;
  private readonly drive: WaveShaperNode;
  private readonly level: GainNode;
  private readonly lfo: OscillatorNode;
  private readonly vibrato: GainNode;
  private readonly lead: ToneVoice;
  private readonly held = new Map<number, ToneVoice>();
  private readonly unsubscribe: () => void;
  private driveAmount = -1;
  private on = false;
  private brightness = 0.5;
  private settings: Readonly<ToneSettings> = TONE_DEFAULTS;

  constructor(private readonly app: SceneAppContext) {
    const { ctx } = app.rig;
    this.bus = ctx.createGain();
    this.keysBus = ctx.createGain();
    this.drive = ctx.createWaveShaper();
    this.drive.oversample = "2x";
    this.level = ctx.createGain();
    this.level.gain.value = 0;
    this.keysBus.connect(this.bus).connect(this.drive).connect(this.level);
    this.level.connect(app.rig.sources);
    this.lfo = ctx.createOscillator();
    this.vibrato = ctx.createGain();
    this.vibrato.gain.value = 0;
    this.lfo.connect(this.vibrato);
    this.lfo.start();
    this.lead = new ToneVoice(ctx, this.bus, this.vibrato);
    this.unsubscribe = app.keys.subscribe(this.onKey);
  }

  startup() {
    this.on = true;
  }

  shutdown() {
    this.on = false;
    glide(this.level.gain, 0, this.app.rig.ctx, 0.02);
    for (const note of [...this.held.keys()]) this.release(note);
  }

  frame({ performance: perf }: FrameContext, s: Readonly<ToneSettings>) {
    const { ctx } = this.app.rig;
    this.settings = s;
    const keys = pickSlice(KEYS_DEFAULTS, this.app.currentSettings());
    const muffled = perf.reaching("pitch") ? 0 : (perf.body?.muffled ?? 0);
    const base = (s.toneBrightness / 100) * (1 - (1 - MUFFLED) * muffled);
    this.brightness = base + (1 - base) * (perf.mod("filter") ?? 0);
    const depth =
      s.vibratoDepth + (100 - Math.min(100, s.vibratoDepth)) * (perf.mod("vibrato") ?? 0);
    glide(this.vibrato.gain, depth, ctx, 0.03);
    glide(this.lfo.frequency, s.vibratoRate, ctx, 0.05);
    glide(this.level.gain, (s.toneLevel / 100) ** 1.5, ctx, 0.03);
    glide(this.keysBus.gain, keys.keysLevel / 100, ctx, 0.03);
    this.setDrive(s.toneDrive);
    this.lead.update(perf.hz, s, { brightness: this.brightness });
    glide(this.lead.amp.gain, perf.gain, ctx, 0.012);
    for (const [note, voice] of this.held)
      voice.update(midiToHz(note), s, { brightness: this.brightness });
  }

  dispose() {
    this.unsubscribe();
    for (const note of [...this.held.keys()]) this.release(note);
    this.lead.stop(0);
    this.lfo.stop();
    this.level.disconnect();
  }

  private readonly onKey = (e: KeyEvent) => {
    if (e.type === "off") return this.release(e.note);
    if (!this.on) return;
    // The oldest note gives way when there are too many.
    if (this.held.size >= MAX_KEY_VOICES) this.release(this.held.keys().next().value!);
    const { ctx } = this.app.rig;
    const { keysAttack } = pickSlice(KEYS_DEFAULTS, this.app.currentSettings());
    const voice = new ToneVoice(ctx, this.keysBus, this.vibrato);
    voice.update(midiToHz(e.note), this.settings, { brightness: this.brightness });
    voice.amp.gain.setTargetAtTime(e.velocity * 0.6, ctx.currentTime, keysAttack / 3000 + 0.002);
    this.held.set(e.note, voice);
  };

  private release(note: number) {
    const voice = this.held.get(note);
    if (!voice) return;
    this.held.delete(note);
    const { ctx } = this.app.rig;
    const { keysRelease } = pickSlice(KEYS_DEFAULTS, this.app.currentSettings());
    const tau = Math.max(0.005, keysRelease / 4000);
    voice.amp.gain.cancelScheduledValues(ctx.currentTime);
    voice.amp.gain.setTargetAtTime(0, ctx.currentTime, tau);
    voice.stop(tau * 7);
  }

  private setDrive(percent: number) {
    if (percent === this.driveAmount) return;
    this.driveAmount = percent;
    const k = 1 + (percent / 100) ** 2 * 25;
    const curve = new Float32Array(1025);
    const norm = Math.tanh(k);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(k * (i / 512 - 1)) / norm;
    this.drive.curve = curve;
  }
}
