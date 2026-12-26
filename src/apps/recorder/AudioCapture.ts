import type { AudioRig } from "@/core/audio/AudioRig";
import { encodeWav, interleave16 } from "@/core/audio/wav";

const loadedIn = new WeakSet<BaseAudioContext>();

/** Records what comes out of the speakers, sample for sample, as WAV. */
export class AudioCapture {
  private readonly chunks: Int16Array<ArrayBuffer>[] = [];
  private finished: (() => void) | null = null;

  private constructor(
    private readonly rig: AudioRig,
    private readonly node: AudioWorkletNode,
  ) {
    node.port.onmessage = (e: MessageEvent<[Float32Array, Float32Array] | "done">) => {
      if (e.data === "done") this.finished?.();
      else this.chunks.push(interleave16(e.data));
    };
    rig.output.connect(node);
  }

  static async start(rig: AudioRig): Promise<AudioCapture> {
    if (!loadedIn.has(rig.ctx)) {
      await rig.ctx.audioWorklet.addModule("/worklets/recorder.js");
      loadedIn.add(rig.ctx);
    }
    const node = new AudioWorkletNode(rig.ctx, "thereminen-recorder", {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      channelCount: 2,
      channelCountMode: "explicit",
    });
    return new AudioCapture(rig, node);
  }

  async stop(): Promise<Blob> {
    await new Promise<void>((resolve) => {
      this.finished = resolve;
      this.node.port.postMessage("stop");
      // The audio thread doesn't answer while the context is suspended; keep what we have.
      setTimeout(resolve, 500);
    });
    this.rig.output.disconnect(this.node);
    return encodeWav(this.chunks, this.rig.ctx.sampleRate, 2);
  }
}
