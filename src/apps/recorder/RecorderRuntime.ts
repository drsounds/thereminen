import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { subscribeSettings } from "@/core/apps/settings";
import { AudioCapture } from "./AudioCapture";
import type { RecorderSettings } from "./settings";
import { TakePlayer } from "./TakePlayer";
import { TakeRecorder } from "./TakeRecorder";
import { getTake, saveTake } from "./takeStore";
import { VideoCapture } from "./VideoCapture";

/** A take stops by itself here; the sound is held in memory until it is saved. */
export const MAX_TAKE_MINUTES = 15;

export type RecorderState =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "recording" }
  | { kind: "saving" }
  | { kind: "playing"; takeId: string };

export type RecorderNotice = "saved" | "saveFailed" | "startFailed" | "noVideo" | "limit" | null;

/** Records and replays takes: movements, keys, turned dials, the sound and (if wanted) film. */
export class RecorderRuntime implements AppRuntime<RecorderSettings> {
  state: RecorderState = { kind: "idle" };
  notice: RecorderNotice = null;
  private readonly listeners = new Set<() => void>();
  private session: {
    recorder: TakeRecorder;
    audio: AudioCapture;
    video: VideoCapture | null;
    unsubscribe: () => void;
  } | null = null;
  private player: TakePlayer | null = null;

  constructor(private readonly ctx: SceneAppContext) {
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Milliseconds into the take being recorded or played. */
  elapsed(): number {
    const now = performance.now();
    return this.session?.recorder.elapsed(now) ?? this.player?.elapsed(now) ?? 0;
  }

  async record(withVideo: boolean) {
    if (this.state.kind === "playing") this.stopPlaying();
    if (this.state.kind !== "idle") return;
    this.setState({ kind: "starting" }, null);
    try {
      const audio = await AudioCapture.start(this.ctx.rig);
      const video = withVideo ? VideoCapture.start(this.ctx.canvas, this.ctx.rig) : null;
      const recorder = new TakeRecorder(
        performance.now(),
        this.ctx.performance,
        this.ctx.currentSettings(),
      );
      // Keys already down when the take starts belong to it too.
      for (const note of this.ctx.keys.heldNotes())
        recorder.key(performance.now(), { type: "on", note, velocity: 0.8, source: "computer" });
      const offKeys = this.ctx.keys.subscribe((e) => recorder.key(performance.now(), e));
      const offSettings = subscribeSettings(() =>
        recorder.settings(performance.now(), this.ctx.currentSettings()),
      );
      this.session = {
        recorder,
        audio,
        video,
        unsubscribe: () => {
          offKeys();
          offSettings();
        },
      };
      this.setState({ kind: "recording" }, withVideo && !video ? "noVideo" : null);
    } catch (e) {
      console.error("[recorder]", e);
      this.setState({ kind: "idle" }, "startFailed");
    }
  }

  async stopRecording(notice: RecorderNotice = "saved") {
    const { session } = this;
    if (!session) return;
    this.session = null;
    session.unsubscribe();
    const now = performance.now();
    this.setState({ kind: "saving" }, null);
    try {
      const [audio, video] = await Promise.all([session.audio.stop(), session.video?.stop()]);
      const stamp = new Date().toLocaleString(undefined, {
        dateStyle: "short",
        timeStyle: "short",
      });
      await saveTake(session.recorder.finish(now, stamp), { audio, ...(video ? { video } : {}) });
      this.setState({ kind: "idle" }, notice);
    } catch (e) {
      console.error("[recorder]", e);
      this.setState({ kind: "idle" }, "saveFailed");
    }
  }

  async play(takeId: string, withSound: boolean) {
    if (this.state.kind === "playing") this.stopPlaying();
    if (this.state.kind !== "idle") return;
    this.setState({ kind: "starting" }, null);
    const take = await getTake(takeId).catch(() => undefined);
    if (!take) return this.setState({ kind: "idle" }, "startFailed");
    this.player = new TakePlayer(take, performance.now(), this.ctx.keys, withSound);
    this.player.advance(performance.now());
    this.ctx.setPlayback(this.player);
    this.setState({ kind: "playing", takeId }, null);
  }

  stopPlaying() {
    if (!this.player) return;
    this.player.stop();
    this.player = null;
    this.ctx.setPlayback(null);
    this.setState({ kind: "idle" }, null);
  }

  frame({ performance: perf }: FrameContext) {
    const now = performance.now();
    if (this.player && !this.player.advance(now)) this.stopPlaying();
    if (this.session) {
      this.session.recorder.frame(now, perf);
      if (this.session.recorder.elapsed(now) > MAX_TAKE_MINUTES * 60_000)
        void this.stopRecording("limit");
    }
  }

  shutdown() {
    this.stopPlaying();
    void this.stopRecording();
  }

  dispose() {
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.shutdown();
  }

  /** In the background nothing is drawn or tracked, so finish and save rather than lose it. */
  private readonly onVisibility = () => {
    if (!document.hidden) return;
    this.stopPlaying();
    void this.stopRecording();
  };

  private setState(state: RecorderState, notice: RecorderNotice) {
    this.state = state;
    this.notice = notice;
    for (const l of [...this.listeners]) l();
  }
}
