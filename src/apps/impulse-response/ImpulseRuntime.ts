import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { clamp, DryWet, glide } from "@/core/audio/util";
import { noise, normalizeImpulse, shapeImpulse } from "./impulse";
import { IMPULSE_DEFAULTS, type ImpulseSettings } from "./settings";

const ID = "impulse-response";
const FADE = 0.08;
/** Wait for the dials to rest before rebuilding the impulse. */
const SETTLE_SECONDS = 0.18;

/** Convolution: the sound is played "through" noise or any sample, as if it were a room. */
export class ImpulseRuntime implements AppRuntime<ImpulseSettings> {
  private readonly mix: DryWet;
  private readonly preDelay: DelayNode;
  private current: { convolver: ConvolverNode; gain: GainNode } | null = null;
  private builtKey = "";
  private pendingKey = "";
  private pendingSince = 0;
  private building = false;

  constructor(private readonly app: SceneAppContext) {
    const { ctx } = app.rig;
    this.mix = new DryWet(ctx);
    this.preDelay = ctx.createDelay(0.6);
    this.mix.send.connect(this.preDelay);
    app.rig.addInsert(ID, 20, this.mix.input, this.mix.output);
  }

  startup() {
    this.app.rig.setInsertActive(ID, true);
  }

  shutdown() {
    this.app.rig.setInsertActive(ID, false);
  }

  frame({ performance: perf, time }: FrameContext, s: Readonly<ImpulseSettings>) {
    this.mix.setMix(perf.mod("irMix") ?? s.irMix / 100);
    glide(this.preDelay.delayTime, clamp(s.irPreDelay / 1000, 0, 0.5), this.app.rig.ctx, 0.05);
    const { irMix: _mix, irPreDelay: _delay, ...shape } = s;
    const key = JSON.stringify(shape);
    if (key === this.builtKey || this.building) return;
    if (key !== this.pendingKey) {
      this.pendingKey = key;
      this.pendingSince = time;
    }
    if (this.current && time - this.pendingSince < SETTLE_SECONDS) return;
    this.building = true;
    void this.build(s)
      .catch((e) => console.error("[impulse-response]", e))
      .finally(() => {
        this.builtKey = key;
        this.building = false;
      });
  }

  dispose() {
    this.app.rig.removeInsert(ID);
    this.current?.gain.disconnect();
    this.preDelay.disconnect();
    this.mix.dispose();
  }

  private async build(s: Readonly<ImpulseSettings>) {
    const { ctx } = this.app.rig;
    const { sampleRate } = ctx;
    let raw: Float32Array[];
    const sample =
      s.irSource === "sample"
        ? ((await this.app.samples.load(s.irSample)) ??
          (await this.app.samples.load(IMPULSE_DEFAULTS.irSample)))
        : null;
    if (sample) {
      const { buffer } = sample;
      raw = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, c) =>
        buffer.getChannelData(c),
      );
    } else {
      const length = Math.ceil(clamp(s.irLength, 0.02, 10) * sampleRate);
      raw = [noise(s.irNoise, length, 11), noise(s.irNoise, length, 23)];
    }
    const channels = raw.map((c) => shapeImpulse(c, s, sampleRate));
    normalizeImpulse(channels);
    const buffer = ctx.createBuffer(channels.length, channels[0].length, sampleRate);
    channels.forEach((c, i) => buffer.copyToChannel(c, i));

    // Crossfade to a fresh convolver: swapping the buffer of a running one clicks.
    const convolver = new ConvolverNode(ctx, { buffer, disableNormalization: true });
    const gain = ctx.createGain();
    gain.gain.value = 0;
    this.preDelay.connect(convolver).connect(gain).connect(this.mix.ret);
    gain.gain.setTargetAtTime(1, ctx.currentTime, FADE / 3);
    const old = this.current;
    this.current = { convolver, gain };
    if (old) {
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3);
      setTimeout(() => {
        this.preDelay.disconnect(old.convolver);
        old.convolver.disconnect();
        old.gain.disconnect();
      }, FADE * 3000);
    }
  }
}
