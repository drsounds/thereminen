import { describe, expect, test } from "bun:test";
import { TUNING_DEFAULTS } from "@/apps/tuning/settings";
import type { InstrumentPose } from "@/core/performance/types";
import {
  distanceOfNote,
  PITCH_ANTENNA,
  pitchDistance,
  heightOfStep,
  readPitch,
  stepAtHeight,
  tuneNote,
  readVolume,
  VOLUME_LOOP,
  volumeDistance,
} from "./mapping";

const pose: InstrumentPose = { x: 0.1, y: -0.2, z: -0.5, scale: 0.5, flipped: false };

describe("theremin mapping", () => {
  test("pitch rises as the hand nears the antenna, over the whole range", () => {
    const notes = [0.3, 0.2, 0.1, 0.05, 0.01].map((d) => readPitch(d, 0.3, TUNING_DEFAULTS).note);
    expect(notes).toEqual([...notes].sort((a, b) => a - b));
    expect(notes[0]).toBeCloseTo(TUNING_DEFAULTS.tuningLow);
    expect(notes[4]).toBeCloseTo(TUNING_DEFAULTS.tuningHigh);
  });

  test("the sound fades out outside the field", () => {
    expect(readPitch(0.29, 0.3, TUNING_DEFAULTS).presence).toBe(1);
    expect(readPitch(0.5, 0.3, TUNING_DEFAULTS).presence).toBe(0);
  });

  test("the note guide marks where notes really are", () => {
    for (const note of [50, 60, 71, 83])
      expect(
        readPitch(distanceOfNote(note, 0.3, TUNING_DEFAULTS), 0.3, TUNING_DEFAULTS).note,
      ).toBeCloseTo(note);
  });

  test("full correction lands on the scale", () => {
    const tuning = { ...TUNING_DEFAULTS, tuningCorrection: 100, tuningScale: "major" as const };
    for (let d = 0.03; d < 0.3; d += 0.011)
      expect([0, 2, 4, 5, 7, 9, 11]).toContain(readPitch(d, 0.3, tuning).note % 12);
  });

  test("volume: silent on the loop, full at the reach", () => {
    expect(readVolume(0, 0.16)).toBe(0);
    expect(readVolume(0.16, 0.16)).toBe(1);
    expect(readVolume(0.08, 0.16)).toBeGreaterThan(0);
  });

  test("distances follow the instrument's place, size and handedness", () => {
    const at = (side: number) => ({
      x: pose.x + side * PITCH_ANTENNA.x * pose.scale,
      y: pose.y + 0.15 * pose.scale,
      z: pose.z,
    });
    expect(pitchDistance(at(1), pose, 1)).toBeCloseTo(0);
    expect(pitchDistance(at(-1), { ...pose, flipped: true }, 1)).toBeCloseTo(0);
    const loop = { x: pose.x + VOLUME_LOOP.x * pose.scale, y: pose.y + 0.09 * pose.scale, z: -0.5 };
    expect(volumeDistance(loop, pose, 1)).toBeCloseTo(0.05);
  });
});

test("the height of the hand moves its note by whole notes of the harmony", () => {
  const tuning = { ...TUNING_DEFAULTS, notes: { root: 0, steps: [0, 4, 7] } };
  const at = (shift: number) => Math.round(tuneNote(64.2, tuning, shift));
  expect([-2, -1, 0, 1, 2].map(at)).toEqual([55, 60, 64, 67, 72]);
});

test("a hand between two steps stays at the one it was on", () => {
  const pose = { x: 0, y: 1, z: 0, scale: 2, flipped: false };
  const step = (height: number, before: number) =>
    stepAtHeight({ x: 0, y: 1 + height * 2, z: 0 }, pose, before);
  expect([-2, -1, 0, 1, 2].map((n) => step(heightOfStep(n), 0))).toEqual([-2, -1, 0, 1, 2]);
  const between = (heightOfStep(0) + heightOfStep(1)) / 2;
  expect(step(between + 0.002, 0)).toBe(0);
  expect(step(between - 0.002, 1)).toBe(1);
  expect(step(9, 0)).toBe(2);
});
