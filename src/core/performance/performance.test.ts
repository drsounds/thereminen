import { describe, expect, test } from "bun:test";
import { pickSlice } from "@/core/apps/settings";
import { KeyBus, type KeyEvent } from "./KeyBus";
import { correctPitch, hzToMidi, midiToHz, nearestScaleNote, noteName, SCALES } from "./music";

describe("music", () => {
  test("notes and frequencies", () => {
    expect(midiToHz(69)).toBe(440);
    expect(hzToMidi(midiToHz(61.3))).toBeCloseTo(61.3);
    expect(noteName(60)).toBe("C4");
    expect(noteName(70)).toBe("A♯4");
    expect(noteName(-1)).toBe("B-2");
  });
  test("scales, across the octave and for any root", () => {
    expect(nearestScaleNote(71.9, SCALES.pentatonicMinor, 0)).toBe(72);
    expect(nearestScaleNote(61, SCALES.major, 2)).toBe(61);
    expect(correctPitch(60.4, SCALES.chromatic, 0, 0.5)).toBeCloseTo(60.2);
  });
});

test("a key held from two places sounds until both let go", () => {
  const bus = new KeyBus();
  const seen: string[] = [];
  bus.subscribe((e: KeyEvent) => seen.push(e.type + e.note));
  bus.on(60, 1, "computer");
  bus.on(60, 1, "computer");
  bus.on(60, 1, "screen");
  bus.off(60, "computer");
  expect(bus.heldNotes()).toEqual([60]);
  bus.releaseAll("screen");
  bus.off(60, "screen");
  expect(seen).toEqual(["on60", "off60"]);
});

test("damaged settings fall back to defaults", () => {
  const defaults = { a: 1, b: "x", c: true };
  expect(pickSlice(defaults, { a: "1", b: null, c: false, d: 4 })).toEqual({
    a: 1,
    b: "x",
    c: false,
  });
  expect(pickSlice(defaults, { a: NaN }).a).toBe(1);
});
