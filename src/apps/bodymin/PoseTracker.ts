import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import type { Landmark } from "./BodyReader";

/** MediaPipe's pose model (lite), running on this device from files bundled with the app. */
export class PoseTracker {
  private lastTimestamp = 0;

  private constructor(private readonly landmarker: PoseLandmarker) {}

  static async create(): Promise<PoseTracker> {
    const { PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const { startTask } = await import("@/apps/hands/visionTasks");
    return new PoseTracker(
      await startTask((files, delegate) =>
        PoseLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task", delegate },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        }),
      ),
    );
  }

  /** Null when nobody is in the picture. */
  detect(video: HTMLVideoElement): { image: Landmark[]; world: Landmark[] } | null {
    // MediaPipe rejects timestamps that don't increase.
    this.lastTimestamp = Math.max(this.lastTimestamp + 1, Math.round(performance.now()));
    const result = this.landmarker.detectForVideo(video, this.lastTimestamp);
    const [image] = result.landmarks;
    const [world] = result.worldLandmarks;
    result.close();
    return image && world ? { image, world } : null;
  }

  dispose() {
    this.landmarker.close();
  }
}
