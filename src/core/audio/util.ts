export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Moves an AudioParam smoothly (no clicks). Skips work when the target hasn't changed. */
export function glide(param: AudioParam, value: number, ctx: BaseAudioContext, tau = 0.015) {
  const p = param as AudioParam & { __target?: number };
  if (p.__target === value) return;
  p.__target = value;
  param.setTargetAtTime(value, ctx.currentTime, tau);
}

/** Small seeded random generator, so a noise impulse sounds the same every time it is built. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A dry/wet pair whose loudness stays even while turning the dial (equal power). */
export class DryWet {
  readonly input: GainNode;
  readonly output: GainNode;
  /** Connect the effect between `send` and `ret`. */
  readonly send: GainNode;
  readonly ret: GainNode;
  private readonly dry: GainNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.send = ctx.createGain();
    this.ret = ctx.createGain();
    this.dry = ctx.createGain();
    this.ret.gain.value = 0;
    this.input.connect(this.dry).connect(this.output);
    this.input.connect(this.send);
    this.ret.connect(this.output);
  }

  setMix(mix: number) {
    const m = clamp(mix, 0, 1);
    glide(this.dry.gain, Math.cos((m * Math.PI) / 2), this.ctx, 0.03);
    glide(this.ret.gain, Math.sin((m * Math.PI) / 2), this.ctx, 0.03);
  }

  dispose() {
    for (const n of [this.input, this.output, this.send, this.ret, this.dry]) n.disconnect();
  }
}
