import type { HandLandmarker, HandLandmarkerResult } from "@mediapipe/tasks-vision";

/** MediaPipe's hand landmark model, running on this device from files bundled with the app. */
export class HandTracker {
  private lastTimestamp = 0;

  private constructor(private readonly landmarker: HandLandmarker) {}

  static async create(): Promise<HandTracker> {
    const { HandLandmarker } = await import("@mediapipe/tasks-vision");
    const { startTask } = await import("./visionTasks");
    return new HandTracker(
      await startTask((files, delegate) =>
        HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        }),
      ),
    );
  }

  detect(video: HTMLVideoElement): HandLandmarkerResult {
    // MediaPipe rejects timestamps that don't increase.
    this.lastTimestamp = Math.max(this.lastTimestamp + 1, Math.round(performance.now()));
    return this.landmarker.detectForVideo(video, this.lastTimestamp);
  }

  dispose() {
    this.landmarker.close();
  }
}
