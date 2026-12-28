import { expect, test } from "bun:test";
import type { Landmark } from "./BodyReader";
import { NO_PARTS, PartsReader } from "./PartsReader";

type Points = Record<number, [number, number]>;

/** Someone facing the camera, in torso lengths from the hips, y up; the body's left is on the right. */
const STANDING: Points = {
  0: [0, 1.5],
  7: [0.15, 1.55],
  8: [-0.15, 1.55],
  11: [0.36, 1],
  12: [-0.36, 1],
  13: [0.45, 0.4],
  14: [-0.45, 0.4],
  15: [0.45, -0.1],
  16: [-0.45, -0.1],
  23: [0.2, 0],
  24: [-0.2, 0],
  25: [0.2, -0.85],
  26: [-0.2, -0.85],
};
const ASPECT = 16 / 9;

function picture(change: Points = {}, mirrored = false, hidden: number[] = []): Landmark[] {
  const at = { ...STANDING, ...change };
  return Array.from({ length: 33 }, (_, i) => {
    const [x, y] = at[i] ?? [0, 0];
    return {
      x: 0.5 + ((mirrored ? -x : x) * 0.25) / ASPECT,
      y: 0.55 - y * 0.25,
      z: 0,
      visibility: hidden.includes(i) ? 0.1 : 0.95,
    };
  });
}
const see = (change?: Points, mirrored?: boolean, hidden?: number[]) =>
  new PartsReader().read(picture(change, mirrored, hidden), ASPECT, "standing");

test("a body at rest varies nothing and gives no sign", () => {
  expect(see()).toEqual({ parts: NO_PARTS, sign: null });
});

test("each part has its own steps, also in a mirrored picture", () => {
  for (const mirrored of [false, true]) {
    const parts = (change: Points) => see(change, mirrored).parts;
    expect(parts({ 7: [0.14, 1.62], 8: [-0.14, 1.48] })).toEqual({ ...NO_PARTS, head: 1 });
    expect(parts({ 7: [0.14, 1.48], 8: [-0.14, 1.62] })).toEqual({ ...NO_PARTS, head: -1 });
    expect(parts({ 13: [0.8, 0.8] })).toEqual({ ...NO_PARTS, elbows: [1, 0] });
    expect(parts({ 14: [-0.7, 1.3] })).toEqual({ ...NO_PARTS, elbows: [0, 2] });
    expect(parts({ 25: [0.25, -0.2] })).toEqual({ ...NO_PARTS, knee: "left" });
    expect(parts({ 26: [-0.25, -0.2] })).toEqual({ ...NO_PARTS, knee: "right" });
    // Sitting, also a little unevenly.
    expect(parts({ 25: [0.25, -0.2], 26: [-0.25, -0.2] })).toEqual(NO_PARTS);
    expect(parts({ 25: [0.25, -0.45], 26: [-0.25, -0.55] })).toEqual(NO_PARTS);
  }
});

test("leaning goes to the side the body leans to, and leaves the head alone", () => {
  /** Everything over the hips turned this many degrees towards the body's right. */
  const leaning = (by: number) => {
    const a = (by * Math.PI) / 180;
    const upper = Object.entries(STANDING).filter(([i]) => Number(i) < 17);
    return Object.fromEntries(
      upper.map(([i, [x, y]]) => [
        i,
        [x * Math.cos(a) - y * Math.sin(a), y * Math.cos(a) + x * Math.sin(a)],
      ]),
    ) as Points;
  };
  expect(see(leaning(12)).parts).toMatchObject({ lean: 1, head: 0 });
  expect(see(leaning(24)).parts).toMatchObject({ lean: 2, head: 0 });
  expect(see(leaning(-12), true).parts).toMatchObject({ lean: -1, head: 0 });
  expect(see(leaning(4)).parts.lean).toBe(0);
});

test("a part between two steps stays where it was", () => {
  const reader = new PartsReader();
  const elbow = (height: number) =>
    reader.read(picture({ 13: [0.7, 1 + height] }), ASPECT, "standing").parts.elbows[0];
  expect([-0.6, -0.24, -0.1, -0.25, -0.35].map(elbow)).toEqual([0, 0, 1, 1, 0]);
});

test("what isn't seen varies nothing", () => {
  expect(see({ 13: [0.8, 0.8], 25: [0.25, -0.2] }, false, [13, 25]).parts).toEqual(NO_PARTS);
  // At a desk the hips are out of the picture, and the head and the elbows still play.
  const desk = see({ 13: [0.8, 0.8], 25: [0.25, -0.2] }, false, [23, 24]).parts;
  expect(desk).toEqual({ ...NO_PARTS, elbows: [1, 0] });
  const lying = new PartsReader().read(picture({ 13: [0.8, 0.8] }), ASPECT, "lying");
  expect(lying.parts).toEqual(NO_PARTS);
});

test("arms up, crossed and on the hips are signs, and one arm isn't", () => {
  const up: Points = { 13: [0.5, 1.4], 15: [0.5, 1.95], 14: [-0.5, 1.4], 16: [-0.5, 1.95] };
  const crossed: Points = { 13: [0.45, 0.45], 15: [-0.2, 0.6], 14: [-0.45, 0.45], 16: [0.2, 0.65] };
  const akimbo: Points = { 13: [0.7, 0.4], 15: [0.3, 0.05], 14: [-0.7, 0.4], 16: [-0.3, 0.05] };
  for (const mirrored of [false, true]) {
    expect(see(up, mirrored).sign).toBe("major");
    expect(see(crossed, mirrored).sign).toBe("minor");
    expect(see(akimbo, mirrored).sign).toBe("next");
  }
  expect(see({ 13: up[13], 15: up[15] }).sign).toBeNull();
  expect(see({ 13: akimbo[13], 15: akimbo[15] }).sign).toBeNull();
  // Playing in front of the chest.
  expect(see({ 15: [0.2, 0.7], 16: [-0.2, 0.7] }).sign).toBeNull();
});
