import type { BodyHands, HandPlace, PictureFrame, Vec3 } from "@/core/performance/types";
import { focalPixels } from "./handSpace";

// The hands of a whole body. From across the room they are too small for the hand model to find in
// the whole picture, but the body model tells where its wrists are. Pure functions.

type Point = { x: number; y: number };

/** MediaPipe's pose landmark order, the left one first. */
const SHOULDERS = [11, 12] as const;
const ELBOWS = [13, 14] as const;
const WRISTS = [15, 16] as const;
const LITTLE = [17, 18] as const;
const INDEX = [19, 20] as const;
const HIPS = [23, 24] as const;

const SEEN = 0.5;
/** A hand plays from this far above the hips, in torso lengths. Hanging hands are around 0. */
const RAISED = 0.15;
/** A hand counts as the one at a wrist when its own is this near, in sides of the square. */
const NEAR = 0.35;
/** Closer than this, two hands are the same one, seen twice. */
const SAME = 0.1;

export const NO_HANDS: BodyHands = [null, null];

/** Where a body's raised hands are. `aspect`: the picture's width / its height. */
export function handPlaces(
  points: readonly (Point & { visibility?: number })[],
  aspect: number,
): BodyHands {
  const length = (a: Point, b: Point) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const middle = ([a, b]: readonly [number, number]) => ({
    x: (points[a].x + points[b].x) / 2,
    y: (points[a].y + points[b].y) / 2,
  });
  const hips = middle(HIPS);
  const torso = length(middle(SHOULDERS), hips);
  const shoulders = length(points[SHOULDERS[0]], points[SHOULDERS[1]]);
  const place = (n: 0 | 1): HandPlace | null => {
    const wrist = points[WRISTS[n]];
    if ((wrist.visibility ?? 1) < SEEN || hips.y - wrist.y < RAISED * torso) return null;
    const knuckles = middle([LITTLE[n], INDEX[n]]);
    // Whatever way the body turns or leans, one of these is seen at about its full length.
    const forearm = length(points[ELBOWS[n]], wrist);
    return {
      wrist: { x: wrist.x, y: wrist.y },
      x: wrist.x + (knuckles.x - wrist.x) * 1.1,
      y: wrist.y + (knuckles.y - wrist.y) * 1.1,
      size: Math.max(torso, shoulders * 1.3, forearm * 1.8) * 0.9,
    };
  };
  return [place(0), place(1)];
}

/**
 * Which of the hands found is the left one and which the right one, by their wrists. Both as an
 * index into `wrists`, or null.
 */
export function matchHands(
  wrists: readonly Point[],
  places: BodyHands,
  aspect: number,
): [number | null, number | null] {
  const length = (a: Point, b: Point) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const pairs = places.flatMap((place, side) =>
    place
      ? wrists.map((w, hand) => ({ side, hand, off: length(w, place.wrist) / place.size }))
      : [],
  );
  const out: [number | null, number | null] = [null, null];
  for (const { side, hand, off } of pairs.sort((a, b) => a.off - b.off)) {
    if (off > NEAR || out[side] !== null) continue;
    const other = out[1 - side];
    if (other !== null && length(wrists[other], wrists[hand]) < SAME * places[side]!.size) continue;
    out[side] = hand;
  }
  return out;
}

/** Where in the picture a point in the scene is: the opposite of placeHand. */
export function inPicture(p: Vec3, picture: PictureFrame): Point {
  const focal = focalPixels(picture.width, picture.height, picture.fov);
  const side = picture.mirrored ? -1 : 1;
  return {
    x: 0.5 + ((p.x / -p.z) * focal * side) / picture.width,
    y: 0.5 - ((p.y / -p.z) * focal) / picture.height,
  };
}
