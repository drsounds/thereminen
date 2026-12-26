import { chordsLink } from "@/apps/chords/chordsLink";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import type { Performance } from "@/core/performance/Performance";
import type { CameraView } from "@/core/performance/types";
import { BodyMesh } from "./BodyMesh";
import { activityOf, BodyReader, type BodyReading, type Landmark } from "./BodyReader";
import { BodyVoice } from "./BodyVoice";
import { bodyminLink, type BodyminStatus } from "./bodyminLink";
import { PoseTracker } from "./PoseTracker";
import type { BodyminSettings } from "./settings";

/** A lost body is still drawn for this many seconds (a blurred frame or two). */
const HOLD_SECONDS = 0.3;
const KNEES_AND_ANKLES = [25, 26, 27, 28];

/**
 * Plays the theremin with the whole body: finds it in the camera picture and tells the theremin
 * what to play (Performance.body). Steps play notes through the KeyBus, so takes record them.
 */
export class BodyminRuntime implements AppRuntime<BodyminSettings> {
  private readonly mesh = new BodyMesh();
  private readonly reader = new BodyReader();
  private readonly voice = new BodyVoice();
  private tracker: PoseTracker | null = null;
  private loading = false;
  private failed = false;
  private disposed = false;
  private playing = false;
  private video: HTMLVideoElement | null = null;
  private videoTime = -1;
  private lastSeen = -Infinity;
  private reading: BodyReading | null = null;
  private legs = true;

  constructor(private readonly ctx: SceneAppContext) {
    ctx.scene.add(this.mesh.group);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  frame({ performance: perf, time, dt }: FrameContext, s: Readonly<BodyminSettings>) {
    const { view } = perf;
    if (!s.bodyminOn || perf.playback || !view) return this.shutdown();
    if (view.video !== this.video) {
      // Another camera sees the body from somewhere else.
      this.forget();
      this.video = view.video;
    }
    this.playing = true;
    if (!this.tracker) {
      void this.load();
      // The hands play until the body can.
      perf.body = null;
      return bodyminLink.setStatus(this.failed ? "failed" : "loading");
    }

    if (view.video.currentTime !== this.videoTime) {
      this.videoTime = view.video.currentTime;
      this.look(perf, view, time, s);
      if (!this.tracker) return;
    }
    perf.body = this.voice.lead(this.reading, time, dt, {
      sensitivity: s.bodyminSensitivity / 100,
      still: s.bodyminStill / 100,
      turn: s.bodyminTurn,
      posture: s.bodyminPosture,
    });
    if (this.voice.lifts(time)) this.liftFoot();
    this.mesh.group.visible = s.bodyminFigure;
    this.mesh.glow(perf.gain);
    bodyminLink.setStatus(this.status());
  }

  shutdown() {
    if (!this.playing) return;
    this.playing = false;
    this.forget();
    this.video = null;
    // Switching it off and on again gives a model that failed another try.
    this.failed = false;
    this.ctx.performance.body = null;
    bodyminLink.setStatus(null);
  }

  dispose() {
    this.disposed = true;
    this.shutdown();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.tracker?.dispose();
    this.tracker = null;
    this.mesh.dispose();
  }

  private async load() {
    if (this.loading || this.failed) return;
    this.loading = true;
    try {
      const tracker = await PoseTracker.create();
      if (this.disposed) tracker.dispose();
      else this.tracker = tracker;
    } catch (e) {
      console.error("[bodymin] the pose model could not load", e);
      this.failed = true;
    }
    this.loading = false;
  }

  private look(perf: Performance, view: CameraView, time: number, s: Readonly<BodyminSettings>) {
    let pose: { image: Landmark[]; world: Landmark[] } | null;
    try {
      pose = this.tracker!.detect(view.video);
    } catch (e) {
      // A model that breaks down must not take the studio with it.
      console.error("[bodymin] pose tracking stopped", e);
      this.tracker?.dispose();
      this.tracker = null;
      this.failed = true;
      this.forget();
      perf.body = null;
      return;
    }
    const reading = pose && this.reader.read({ ...pose, aspect: view.width / view.height }, time);
    if (!pose || !reading) {
      if (time - this.lastSeen > HOLD_SECONDS) {
        this.reading = null;
        this.mesh.update(null, null);
      }
      return;
    }
    this.lastSeen = time;
    this.reading = reading;
    this.legs = KNEES_AND_ANKLES.some((i) => (pose.image[i].visibility ?? 1) > 0.4);
    this.mesh.update(pose.image, view);
    if (reading.step) this.step(perf, time, s);
  }

  private step(perf: Performance, time: number, s: Readonly<BodyminSettings>) {
    if (s.bodyminSteps === "chord" && perf.harmony) chordsLink.tapped = true;
    else if (s.bodyminSteps !== "off" && s.bodyminStepLevel > 0) {
      this.liftFoot();
      this.ctx.keys.on(this.voice.step(time, perf.notes), s.bodyminStepLevel / 100, "step");
    }
  }

  private liftFoot() {
    if (this.voice.foot === null) return;
    this.ctx.keys.off(this.voice.foot, "step");
    this.voice.foot = null;
  }

  private forget() {
    this.liftFoot();
    this.reader.reset();
    this.reading = null;
    this.videoTime = -1;
    this.mesh.update(null, null);
  }

  private status(): BodyminStatus {
    if (!this.reading) return "nobody";
    return this.legs ? activityOf(this.reading) : "legs";
  }

  /** Without frames nobody would lift the foot. */
  private readonly onVisibility = () => {
    if (document.hidden) this.liftFoot();
  };
}
