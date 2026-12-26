import { glide } from "./util";

type Insert = {
  id: string;
  order: number;
  input: AudioNode;
  output: AudioNode;
  active: boolean;
};

/**
 * The mixing desk. Sound sources play into `sources`; effects are inserts between that bus and
 * the master, in `order`. An insert that is switched off is taken out of the chain completely, so
 * it costs nothing.
 *
 *   sources → [equalizer] → [impulse response] → [reverb] → master → limiter → output, recorder
 */
export class AudioRig {
  readonly ctx: AudioContext;
  readonly sources: GainNode;
  /** What you hear, after master volume and limiter. Recorders tap this. */
  readonly output: GainNode;
  readonly analyser: AnalyserNode;
  private readonly master: GainNode;
  private readonly limiter: DynamicsCompressorNode;
  private readonly speakers: GainNode;
  private readonly inserts: Insert[] = [];

  constructor() {
    this.ctx = new AudioContext({ latencyHint: "interactive" });
    const { ctx } = this;
    this.sources = ctx.createGain();
    this.master = ctx.createGain();
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -6;
    this.limiter.knee.value = 4;
    this.limiter.ratio.value = 16;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.12;
    this.output = ctx.createGain();
    this.speakers = ctx.createGain();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.master.connect(this.limiter).connect(this.output);
    this.output.connect(this.speakers).connect(ctx.destination);
    this.output.connect(this.analyser);
    this.rewire();
  }

  addInsert(id: string, order: number, input: AudioNode, output: AudioNode) {
    this.inserts.push({ id, order, input, output, active: false });
    this.inserts.sort((a, b) => a.order - b.order);
  }

  setInsertActive(id: string, active: boolean) {
    const insert = this.inserts.find((i) => i.id === id);
    if (!insert || insert.active === active) return;
    insert.active = active;
    this.rewire();
  }

  removeInsert(id: string) {
    this.setInsertActive(id, false);
    const i = this.inserts.findIndex((x) => x.id === id);
    if (i >= 0) this.inserts.splice(i, 1);
  }

  /** Ids of the effects in use, in signal order. */
  chain(): string[] {
    return this.inserts.filter((i) => i.active).map((i) => i.id);
  }

  setVolume(volume: number) {
    glide(this.master.gain, volume, this.ctx, 0.03);
  }

  /** Silences the speakers only: a recording still gets the sound. */
  setMuted(muted: boolean) {
    glide(this.speakers.gain, muted ? 0 : 1, this.ctx, 0.02);
  }

  async resume() {
    if (this.ctx.state !== "running") await this.ctx.resume();
  }

  dispose() {
    void this.ctx.close().catch(() => {});
  }

  private rewire() {
    this.sources.disconnect();
    for (const i of this.inserts) i.output.disconnect();
    let tail: AudioNode = this.sources;
    for (const i of this.inserts) {
      if (!i.active) continue;
      tail.connect(i.input);
      tail = i.output;
    }
    tail.connect(this.master);
  }
}
