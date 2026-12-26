import type { AudioRig } from "@/core/audio/AudioRig";

const FORMATS = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

/** Films the 3D view (the camera picture is part of it) together with the sound. */
export class VideoCapture {
  private readonly parts: Blob[] = [];

  private constructor(
    private readonly recorder: MediaRecorder,
    private readonly cleanup: () => void,
  ) {
    recorder.ondataavailable = (e) => {
      if (e.data.size) this.parts.push(e.data);
    };
    recorder.start(1000);
  }

  /** Null when this browser can't record video. */
  static start(canvas: HTMLCanvasElement, rig: AudioRig): VideoCapture | null {
    if (typeof MediaRecorder === "undefined" || !canvas.captureStream) return null;
    const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
    if (!mimeType) return null;
    const sound = rig.ctx.createMediaStreamDestination();
    rig.output.connect(sound);
    const stream = canvas.captureStream(30);
    for (const t of sound.stream.getAudioTracks()) stream.addTrack(t);
    const cleanup = () => {
      rig.output.disconnect(sound);
      for (const t of stream.getTracks()) t.stop();
    };
    try {
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
      return new VideoCapture(recorder, cleanup);
    } catch (e) {
      console.error("[recorder] video", e);
      cleanup();
      return null;
    }
  }

  async stop(): Promise<Blob | undefined> {
    if (this.recorder.state !== "inactive") {
      await new Promise<void>((resolve) => {
        this.recorder.onstop = () => resolve();
        this.recorder.stop();
      });
    }
    this.cleanup();
    if (!this.parts.length) return undefined;
    return new Blob(this.parts, { type: this.recorder.mimeType.split(";")[0] });
  }
}
