import { chordsLink } from "@/apps/chords/chordsLink";
import { handPlaces, NO_HANDS } from "@/apps/hands/bodyHands";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import type { Performance } from "@/core/performance/Performance";
import type {
  BodyHands,
  BodyParts,
  CameraView,
  KeySign,
  RoamingFrame,
  RoamingView,
} from "@/core/performance/types";
import { BodyMesh } from "./BodyMesh";
import { activityOf, BodyReader, type BodyReading, type Landmark } from "./BodyReader";
import { BodyVoice } from "./BodyVoice";
import { bodyminLink, type BodyminStatus } from "./bodyminLink";
import { MovementReader } from "./MovementReader";
import { NO_PARTS, PartsReader } from "./PartsReader";
import { PoseTracker } from "./PoseTracker";
import type { BodyminSettings } from "./settings";

/** A lost body is still drawn for this many seconds (a blurred frame or two). */
const HOLD_SECONDS = 0.3;
const NO_POSE = { parts: NO_PARTS, sign: null };
const KNEES_AND_ANKLES = [25, 26, 27, 28];

/**
 * Plays the theremin with the whole body: finds it in the camera picture and tells the theremin
 * what to play (Performance.body). Steps play notes through the KeyBus, so takes record them.
 */
export class BodyminRuntime implements AppRuntime<BodyminSettings> {
  private readonly mesh = new BodyMesh();
  private readonly reader = new BodyReader();
  private readonly partsReader = new PartsReader();
  private readonly movement = new MovementReader();
  private readonly voice = new BodyVoice();
  private tracker: PoseTracker | null = null;
  private loading = false;
  private failed = false;
  private disposed = false;
  private playing = false;
  /** The picture the body is seen in, or Roaming, which sees it for us. */
  private source: HTMLVideoElement | "roaming" | null = null;
  private roamingSeen: RoamingFrame | null = null;
  private videoTime = -1;
  private lastSeen = -Infinity;
  private reading: BodyReading | null = null;
  private legs = true;
  private hands: BodyHands = NO_HANDS;
  private pose: { parts: BodyParts; sign: KeySign | null } = NO_POSE;

  constructor(private readonly ctx: SceneAppContext) {
    ctx.scene.add(this.mesh.group);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  frame({ performance: perf, time, dt }: FrameContext, s: Readonly<BodyminSettings>) {
    const { view, roaming } = perf;
    if (!s.bodyminOn || perf.playback || !(view || roaming)) return this.shutdown();
    const source = roaming ? "roaming" : view!.video;
    if (source !== this.source) {
      // Another camera sees the body from somewhere else.
      this.forget();
      this.source = source;
    }
    this.playing = true;
    if (roaming) this.follow(perf, roaming, time, dt, s);
    else if (!this.watch(perf, view!, time, s)) return;
    const lead = this.voice.lead(this.reading, time, dt, {
      sensitivity: s.bodyminSensitivity / 100,
      still: s.bodyminStill / 100,
      turn: s.bodyminTurn,
      posture: s.bodyminPosture,
    });
    perf.body = { ...lead, hands: this.hands, ...this.pose };
    if (this.voice.lifts(time)) this.liftFoot();
    this.mesh.group.visible = s.bodyminFigure;
    this.mesh.glow(perf.gain);
    bodyminLink.setStatus(this.status());
  }

  shutdown() {
    if (!this.playing) return;
    this.playing = false;
    this.forget();
    this.source = null;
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

  /** Looks for the body in a new picture. False while there is no model to look with. */
  private watch(perf: Performance, view: CameraView, time: number, s: Readonly<BodyminSettings>) {
    if (!this.tracker) {
      void this.load();
      // The hands play until the body can.
      perf.body = null;
      bodyminLink.setStatus(this.failed ? "failed" : "loading");
      return false;
    }
    if (view.video.currentTime !== this.videoTime) {
      this.videoTime = view.video.currentTime;
      this.look(perf, view, time, s);
    }
    return !!this.tracker;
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
        this.hands = NO_HANDS;
        this.rest();
        this.mesh.update(null, null);
      }
      return;
    }
    this.lastSeen = time;
    this.reading = reading;
    this.legs = seesLegs(pose.image);
    this.hands = handPlaces(pose.image, view.width / view.height);
    this.pose = this.partsReader.read(pose.image, view.width / view.height, reading.posture);
    this.mesh.update(pose.image, view);
    if (reading.step) this.step(perf, time, s);
  }

  /** Roaming has read the body already, or noticed steps and movements without seeing it. */
  private follow(
    perf: Performance,
    roaming: RoamingView,
    time: number,
    dt: number,
    s: Readonly<BodyminSettings>,
  ) {
    const moved = this.movement.read(roaming.moves, time, dt);
    const frame = s.bodyminInput === "movement" ? null : roaming.frame;
    const body = frame?.body ?? null;
    if (!frame || !body) {
      this.roamingSeen = null;
      this.reading = s.bodyminInput === "body" ? null : moved;
      this.legs = true;
      this.hands = NO_HANDS;
      this.rest();
      this.mesh.update(null, null);
      if (this.reading?.step) this.step(perf, time, s);
      return;
    }
    // Without the legs in the picture, the steps can still be felt or heard in the rhythm.
    this.legs = seesLegs(body.points);
    let step = !this.legs && s.bodyminInput === "auto" && !!moved?.step;
    if (frame !== this.roamingSeen) {
      const before = this.roamingSeen?.body?.steps ?? body.steps;
      step ||= body.steps > before;
      this.roamingSeen = frame;
      this.reading = { ...body, step };
      const aspect = roaming.picture.width / roaming.picture.height;
      this.hands = handPlaces(body.points, aspect);
      this.pose = this.partsReader.read(body.points, aspect, body.posture);
      this.mesh.update(body.points, roaming.picture);
    }
    if (step) this.step(perf, time, s);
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

  /** Without a body its parts vary nothing. */
  private rest() {
    this.partsReader.reset();
    this.pose = NO_POSE;
  }

  private forget() {
    this.rest();
    this.liftFoot();
    this.reader.reset();
    this.movement.reset();
    this.roamingSeen = null;
    this.reading = null;
    this.hands = NO_HANDS;
    this.videoTime = -1;
    this.mesh.update(null, null);
  }

  private status(): BodyminStatus {
    if (!this.reading) return this.source === "roaming" ? "unseen" : "nobody";
    return this.legs ? activityOf(this.reading) : "legs";
  }

  /** Without frames nobody would lift the foot. */
  private readonly onVisibility = () => {
    if (document.hidden) this.liftFoot();
  };
}

const seesLegs = (points: readonly Landmark[]) =>
  KNEES_AND_ANKLES.some((i) => (points[i].visibility ?? 1) > 0.4);
