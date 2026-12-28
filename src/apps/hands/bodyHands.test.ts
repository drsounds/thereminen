import { describe, expect, test } from "bun:test";
import { handPlaces, inPicture, matchHands } from "./bodyHands";
import { placeHand } from "./handSpace";

const ASPECT = 16 / 9;
type At = [x: number, y: number];

/** Somebody facing the camera: a torso of 0.3 picture heights, with the hips at 0.6. */
function body(left: At, right: At, hidden: number[] = []) {
  const points = Array.from({ length: 33 }, (_, i) => ({
    x: 0.5,
    y: 0.2,
    visibility: hidden.includes(i) ? 0.1 : 0.9,
  }));
  const put = (i: number, [x, y]: At) => Object.assign(points[i], { x, y });
  put(11, [0.55, 0.3]);
  put(12, [0.45, 0.3]);
  put(23, [0.53, 0.6]);
  put(24, [0.47, 0.6]);
  [left, right].forEach(([x, y], n) => {
    put(13 + n, [x, y + 0.12]);
    put(15 + n, [x, y]);
    put(17 + n, [x, y - 0.04]);
    put(19 + n, [x, y - 0.04]);
  });
  return points;
}

describe("the hands of a body", () => {
  test("a raised hand lies whole in its square, a hanging or hidden one has none", () => {
    const [left, right] = handPlaces(body([0.65, 0.35], [0.42, 0.62]), ASPECT);
    expect(right).toBeNull();
    expect(left!.wrist).toEqual({ x: 0.65, y: 0.35 });
    // A hand is about 0.4 torsos long: 0.12, up from the wrist.
    expect(left!.y - left!.size / 2).toBeLessThan(0.35 - 0.12);
    expect(left!.y + left!.size / 2).toBeGreaterThan(0.35);
    expect(left!.size).toBeLessThan(0.35);
    expect(handPlaces(body([0.65, 0.35], [0.35, 0.35], [15]), ASPECT)[0]).toBeNull();
  });

  test("each hand goes to its own wrist, also when they cross", () => {
    const places = handPlaces(body([0.4, 0.35], [0.6, 0.35]), ASPECT);
    const found = [
      { x: 0.61, y: 0.35 },
      { x: 0.4, y: 0.36 },
    ];
    expect(matchHands(found, places, ASPECT)).toEqual([1, 0]);
    expect(matchHands([{ x: 0.8, y: 0.7 }], places, ASPECT)).toEqual([null, null]);
  });

  test("one hand seen in both squares is one hand", () => {
    const places = handPlaces(body([0.52, 0.35], [0.48, 0.35]), ASPECT);
    const twice = [
      { x: 0.48, y: 0.35 },
      { x: 0.481, y: 0.351 },
    ];
    expect(matchHands(twice, places, ASPECT)).toEqual([null, 0]);
  });

  test("a placed hand is found again where it was in the picture", () => {
    const image = Array.from({ length: 21 }, (_, i) => ({
      x: 0.3 + i / 200,
      y: 0.4 - i / 300,
      z: 0,
    }));
    const world = image.map((p) => ({ x: p.x, y: p.y, z: 0 }));
    for (const mirrored of [true, false]) {
      const picture = { width: 1280, height: 720, mirrored, fov: 65 };
      const placed = placeHand(image, world, picture, 65, mirrored)!;
      const wrist = inPicture(placed[0], picture);
      expect(wrist.x).toBeCloseTo(0.3, 6);
      expect(wrist.y).toBeCloseTo(0.4, 6);
    }
  });
});
