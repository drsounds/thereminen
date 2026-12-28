import * as THREE from "three";
import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import type {
  Body,
  CameraView,
  Hand,
  HandRole,
  PictureFrame,
  RoamingFrame,
  RoamingLink,
  Vec3,
} from "@/core/performance/types";
import { inPicture, matchHands } from "./bodyHands";
import { Camera, CameraError, type CameraProblem } from "./Camera";
import { HandSmoother } from "./HandSmoother";
import { HandTracker } from "./HandTracker";
import { HandsMesh } from "./HandsMesh";
import { assignRoles, coverFov, pinchOf, placeHand, pointerHand } from "./handSpace";
import { RoamingFeed, roamingPicture } from "./RoamingFeed";
import { sourceOf, type HandsSettings } from "./settings";

export type CameraStatus =
  | { state: "off" }
  | { state: "starting" }
  /** `tracking` is false while the hand model is still loading, or when it couldn't load. */
  | { state: "on"; tracking: boolean; trackerFailed: boolean }
  | { state: "error"; problem: CameraProblem }
  /** The Roaming app watches instead of the camera in here. */
  | { state: "roaming"; link: RoamingLink };

/** Keeps playing through this many seconds of lost tracking (a blurred frame or two). */
const HOLD_SECONDS = 0.15;
/** The same for a hand of a whole body, which is smaller and more often blurred. */
const HOLD_BODY_HAND = 0.3;
/** Without a camera the scene is framed as if there was a widescreen one. */
const VIRTUAL_VIDEO = { width: 1280, height: 720 };

/**
 * The camera picture behind the scene and the hands in it: opens the camera, runs the hand model
 * on every new picture, and places the hands in 3D. Touch and mouse work as stand-in hands.
 */
export class HandsRuntime implements AppRuntime<HandsSettings> {
  status: CameraStatus = { state: "off" };
  private readonly listeners = new Set<() => void>();
  private readonly mesh = new HandsMesh();
  private readonly smoothers = { pitch: new HandSmoother(), volume: new HandSmoother() };
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private readonly ray = new THREE.Vector3();
  private camera: Camera | null = null;
  /** What was asked for, also while it opens or after it failed. */
  private opened: HandsSettings["cameraFacing"] | "roaming" | null = null;
  private roaming: RoamingFeed | null = null;
  private roamingSeen: RoamingFrame | null = null;
  private texture: THREE.VideoTexture | null = null;
  private readonly backdrop = backdropTexture();
  private tracker: HandTracker | null = null;
  private trackerLoad: Promise<void> | null = null;
  private lastVideoTime = -1;
  private lastSeen = -Infinity;
  /** The left and right hand of a whole body, and when they were seen. */
  private bodyHands: ({ points: Vec3[]; at: number } | null)[] = [null, null];
  private restUntil = 0;
  private single: HandRole | null = null;
  private drawnVersion = -1;
  private pointersWereDown = false;
  /** Bumped by every open/close, so a slow getUserMedia can tell it is no longer wanted. */
  private session = 0;
  private disposed = false;

  constructor(private readonly ctx: SceneAppContext) {
    ctx.scene.add(this.mesh.group);
    ctx.scene.background = this.backdrop;
    ctx.canvas.addEventListener("pointerdown", this.onPointer);
    ctx.canvas.addEventListener("pointermove", this.onPointer);
    window.addEventListener("pointerup", this.onPointerEnd);
    window.addEventListener("pointercancel", this.onPointerEnd);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Starts whatever is set to watch the hands. */
  open(s: Pick<HandsSettings, "handSource" | "cameraFacing">) {
    if (sourceOf(s) === "camera") return void this.openCamera(s.cameraFacing);
    this.close();
    this.opened = "roaming";
    this.roaming = new RoamingFeed((link) => this.setStatus({ state: "roaming", link }));
  }

  private async openCamera(facing: HandsSettings["cameraFacing"]) {
    this.close();
    const session = this.session;
    this.opened = facing;
    this.setStatus({ state: "starting" });
    let camera: Camera;
    try {
      camera = await Camera.open(facing);
    } catch (e) {
      if (session !== this.session) return;
      console.error(e);
      const problem = e instanceof CameraError ? e.problem : "failed";
      this.setStatus({ state: "error", problem });
      return;
    }
    if (session !== this.session) return camera.close();
    this.camera = camera;
    this.lastVideoTime = -1;
    this.texture = new THREE.VideoTexture(camera.video);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.ctx.scene.background = this.texture;
    this.setCameraOn(false);
    this.trackerLoad ??= HandTracker.create().then(
      (t) => {
        if (this.disposed) return t.dispose();
        this.tracker = t;
      },
      (e) => {
        this.trackerLoad = null;
        console.error("[hands] the hand model could not load", e);
      },
    );
    await this.trackerLoad;
    if (session === this.session) this.setCameraOn(!this.tracker);
  }

  close() {
    this.session++;
    this.opened = null;
    this.roaming?.close();
    this.roaming = null;
    this.roamingSeen = null;
    this.ctx.performance.roaming = null;
    this.camera?.close();
    this.camera = null;
    this.texture?.dispose();
    this.texture = null;
    this.ctx.scene.background = this.backdrop;
    this.ctx.scene.backgroundIntensity = 1;
    this.dropHands();
    this.ctx.performance.view = null;
    this.setStatus({ state: "off" });
  }

  frame(frame: FrameContext, s: Readonly<HandsSettings>) {
    const { camera } = this;
    if (camera && !camera.live) {
      this.close();
      this.setStatus({ state: "error", problem: "busy" });
    } else if (this.opened && !frame.performance.playback) {
      // Not while a take plays: that brings the settings it was recorded with.
      const wanted = sourceOf(s) === "roaming" ? "roaming" : s.cameraFacing;
      if (this.opened !== wanted && this.status.state !== "starting") this.open(s);
    }
    frame.performance.roaming = this.roaming && {
      frame: this.roaming.latest(),
      moves: this.roaming.takeMoves(),
      picture: roamingPicture(this.ctx.canvas.clientHeight > this.ctx.canvas.clientWidth),
    };
    this.frameView(frame.camera, s);
    frame.performance.view = this.view(s);
    if (!frame.performance.playback) this.readHands(frame, s);
    this.mesh.group.visible = s.handsVisible;
    if (this.drawnVersion !== frame.performance.handsVersion) {
      this.drawnVersion = frame.performance.handsVersion;
      this.mesh.update(frame.performance.hands);
    }
  }

  dispose() {
    this.disposed = true;
    this.close();
    this.ctx.canvas.removeEventListener("pointerdown", this.onPointer);
    this.ctx.canvas.removeEventListener("pointermove", this.onPointer);
    window.removeEventListener("pointerup", this.onPointerEnd);
    window.removeEventListener("pointercancel", this.onPointerEnd);
    this.ctx.scene.remove(this.mesh.group);
    this.mesh.dispose();
    this.backdrop.dispose();
    this.tracker?.dispose();
    this.tracker = null;
  }

  private setCameraOn(trackerFailed: boolean) {
    this.setStatus({ state: "on", tracking: !!this.tracker, trackerFailed });
  }

  private setStatus(status: CameraStatus) {
    this.status = status;
    for (const l of [...this.listeners]) l();
  }

  private view(s: Readonly<HandsSettings>): CameraView | null {
    if (!this.camera || this.camera.video.readyState < 2) return null;
    const { video, mirrored } = this.camera;
    const { videoWidth: width, videoHeight: height } = video;
    return { video, width, height, mirrored, fov: s.cameraFov };
  }

  /** Lines the 3D camera up with the picture and crops the picture to cover the view. */
  private frameView(view: THREE.PerspectiveCamera, s: Readonly<HandsSettings>) {
    const { clientWidth: width, clientHeight: height } = this.ctx.canvas;
    if (!width || !height) return;
    const video = this.camera?.video;
    const seen: PictureFrame | undefined = this.ctx.performance.roaming?.picture;
    const source =
      seen ??
      (video?.videoWidth
        ? { width: video.videoWidth, height: video.videoHeight }
        : height > width
          ? { width: VIRTUAL_VIDEO.height, height: VIRTUAL_VIDEO.width }
          : VIRTUAL_VIDEO);
    const fov = coverFov(source, { width, height }, seen?.fov ?? s.cameraFov);
    const aspect = width / height;
    if (Math.abs(view.fov - fov) > 0.01 || Math.abs(view.aspect - aspect) > 0.001) {
      view.fov = fov;
      view.aspect = aspect;
      view.updateProjectionMatrix();
    }
    if (this.texture && this.camera) {
      const videoAspect = source.width / source.height;
      const rx = Math.min(1, aspect / videoAspect);
      const ry = Math.min(1, videoAspect / aspect);
      const flip = this.camera.mirrored ? -1 : 1;
      this.texture.repeat.set(rx * flip, ry);
      this.texture.offset.set(0.5 - (rx * flip) / 2, 0.5 - ry / 2);
      this.ctx.scene.backgroundIntensity = s.cameraDim / 100;
    }
  }

  private readHands(frame: FrameContext, s: Readonly<HandsSettings>) {
    if (this.pointers.size > 0) {
      this.pointersWereDown = true;
      this.setHands(this.pointerHands(frame), frame, true);
      return;
    }
    if (this.pointersWereDown) {
      this.pointersWereDown = false;
      this.dropHands();
    }
    const { body, roaming } = frame.performance;
    if (roaming) return this.readRoaming(roaming.frame, frame);
    const video = this.camera?.video;
    if (!video || !this.tracker || video.readyState < 2) return;
    if (video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = video.currentTime;
    if (body) return this.readBodyHands(body, this.tracker, video, frame, s);

    const size = { width: video.videoWidth, height: video.videoHeight };
    const result = this.tracker.detect(video);
    const placed: Vec3[][] = [];
    result.landmarks.forEach((image, i) => {
      const p = placeHand(
        image,
        result.worldLandmarks[i],
        size,
        s.cameraFov,
        this.camera!.mirrored,
      );
      if (p) placed.push(p);
    });
    if (placed.length === 0) {
      if (frame.performance.hands.length && frame.time - this.lastSeen > HOLD_SECONDS)
        this.dropHands();
      return;
    }
    this.lastSeen = frame.time;
    this.setHands(placed, frame, false, s.handSmoothing / 100);
  }

  /** The raised hands of a whole body. Each is held on its own, so losing one lets go of no chord. */
  private readBodyHands(
    { hands: places }: Body,
    tracker: HandTracker,
    video: HTMLVideoElement,
    frame: FrameContext,
    s: Readonly<HandsSettings>,
  ) {
    const mirrored = this.camera!.mirrored;
    if (places.some((p) => p)) {
      // The body comes first: on a slow computer the hands only take every other moment.
      const began = performance.now();
      if (began < this.restUntil) return;
      const size = { width: video.videoWidth, height: video.videoHeight };
      tracker.detectAt(video, places).forEach((hand, side) => {
        const points = hand && placeHand(hand.image, hand.world, size, s.cameraFov, mirrored);
        if (points) this.bodyHands[side] = { points, at: frame.time };
      });
      const ended = performance.now();
      this.restUntil = ended + (ended - began);
    }
    this.bodyHands = this.bodyHands.map((h) =>
      h && frame.time - h.at <= HOLD_BODY_HAND ? h : null,
    );
    if (!this.bodyHands.some((h) => h)) return this.dropHands();
    // In a mirror the right hand is on the right, by the rod. It stays that hand when they cross.
    const pitchSide = mirrored !== frame.performance.instrument.flipped ? 1 : 0;
    const seen = this.bodyHands.flatMap((h, side) =>
      h ? [{ points: h.points, role: side === pitchSide ? ("pitch" as const) : "volume" }] : [],
    ) as { points: Vec3[]; role: HandRole }[];
    this.setHands(
      seen.map((h) => h.points),
      frame,
      false,
      s.handSmoothing / 100,
      seen.map((h) => h.role),
    );
  }

  /** Roaming has already placed and smoothed the hands, and held them through a blurred picture. */
  private readRoaming(seen: RoamingFrame | null, frame: FrameContext) {
    if (!seen?.hands.length) return this.dropHands();
    if (seen === this.roamingSeen && frame.performance.hands.length > 0) return;
    this.roamingSeen = seen;
    const { body, roaming } = frame.performance;
    let { hands } = seen;
    if (body && roaming) {
      const { picture } = roaming;
      const wrists = hands.map((points) => inPicture(points[0], picture));
      const raised = matchHands(wrists, body.hands, picture.width / picture.height);
      hands = hands.filter((_, i) => raised.includes(i));
      if (!hands.length) return this.dropHands();
    }
    this.setHands(hands, frame, false);
  }

  private setHands(
    placed: Vec3[][],
    frame: FrameContext,
    touch: boolean,
    smoothing = 0,
    roles = assignRoles(placed, frame.performance.instrument, this.single),
  ) {
    this.single = roles.length === 1 ? roles[0] : null;
    const hands: Hand[] = placed.slice(0, 2).map((raw, i) => {
      const role = roles[i];
      const points = this.smoothers[role].apply(raw, smoothing, frame.time);
      return { role, points, pinch: pinchOf(points), touch };
    });
    frame.performance.setHands(hands);
  }

  private dropHands() {
    this.smoothers.pitch.reset();
    this.smoothers.volume.reset();
    this.single = null;
    this.bodyHands = [null, null];
    if (!this.ctx.performance.playback && this.ctx.performance.hands.length)
      this.ctx.performance.setHands([]);
  }

  /** Fingers or mouse on the glass, projected onto the plane the instrument stands in. */
  private pointerHands(frame: FrameContext): Vec3[][] {
    const { instrument } = frame.performance;
    const rect = this.ctx.canvas.getBoundingClientRect();
    return [...this.pointers.values()].slice(0, 2).map((p) => {
      this.ray
        .set(
          ((p.x - rect.left) / rect.width) * 2 - 1,
          1 - ((p.y - rect.top) / rect.height) * 2,
          0.5,
        )
        .unproject(frame.camera);
      this.ray.multiplyScalar(instrument.z / this.ray.z);
      return pointerHand(this.ray, instrument.scale, instrument.flipped);
    });
  }

  private readonly onPointer = (e: PointerEvent) => {
    if (e.type === "pointerdown") {
      if (e.button !== 0) return;
    } else if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  private readonly onPointerEnd = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
  };
}

/** Dusk colors behind the instrument while there is no camera picture. */
function backdropTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const c = canvas.getContext("2d")!;
  const sky = c.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, "#120b24");
  sky.addColorStop(0.55, "#33194d");
  sky.addColorStop(0.8, "#6b2c50");
  sky.addColorStop(1, "#1a0e1f");
  c.fillStyle = sky;
  c.fillRect(0, 0, 4, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
