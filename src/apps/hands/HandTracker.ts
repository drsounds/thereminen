import type { HandLandmarker, HandLandmarkerResult } from "@mediapipe/tasks-vision";
import type { BodyHands } from "@/core/performance/types";
import { matchHands } from "./bodyHands";

type Landmark = { x: number; y: number; z: number };
/** As placeHand takes them. */
export type SeenHand = { image: Landmark[]; world: Landmark[] };

/** Pixels to a side of each square that is cut out around a body's hand. */
const CUT = 320;

/** MediaPipe's hand landmark model, running on this device from files bundled with the app. */
export class HandTracker {
  private lastTimestamp = 0;
  /** The squares around a body's hands, side by side. */
  private cuts: CanvasRenderingContext2D | null = null;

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
    return this.run(video);
  }

  /** Looks for a body's left and right hand where they should be, which also finds small ones. */
  detectAt(video: HTMLVideoElement, places: BodyHands): [SeenHand | null, SeenHand | null] {
    const { videoWidth: width, videoHeight: height } = video;
    const c = (this.cuts ??= cutCanvas());
    c.clearRect(0, 0, CUT * 2, CUT);
    places.forEach((place, n) => {
      if (!place) return;
      const side = place.size * height;
      const left = place.x * width - side / 2;
      const top = place.y * height - side / 2;
      c.drawImage(video, left, top, side, side, n * CUT, 0, CUT, CUT);
    });
    const { landmarks, worldLandmarks } = this.run(c.canvas);
    const hands = landmarks.flatMap((points, i): SeenHand[] => {
      const n = points[0].x < 0.5 ? 0 : 1;
      const place = places[n];
      if (!place) return [];
      const image = points.map((p) => ({
        x: place.x + ((p.x * 2 - n - 0.5) * place.size * height) / width,
        y: place.y + (p.y - 0.5) * place.size,
        z: p.z,
      }));
      return [{ image, world: worldLandmarks[i] }];
    });
    const wrists = hands.map((h) => h.image[0]);
    const [left, right] = matchHands(wrists, places, width / height);
    return [left === null ? null : hands[left], right === null ? null : hands[right]];
  }

  private run(picture: HTMLVideoElement | HTMLCanvasElement): HandLandmarkerResult {
    // MediaPipe rejects timestamps that don't increase.
    this.lastTimestamp = Math.max(this.lastTimestamp + 1, Math.round(performance.now()));
    return this.landmarker.detectForVideo(picture, this.lastTimestamp);
  }

  dispose() {
    this.landmarker.close();
  }
}

function cutCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = CUT * 2;
  canvas.height = CUT;
  return canvas.getContext("2d")!;
}
