import { expect, mock, test } from "bun:test";
import * as THREE from "three";
import type { FrameContext, SceneAppContext } from "@/core/apps/types";
import { hzToMidi } from "@/core/performance/music";
import { Performance } from "@/core/performance/Performance";
import { THEREMIN_DEFAULTS } from "./settings";

// The instrument is drawn on a canvas, which there is none of here.
mock.module("./ThereminModel", () => ({
  ThereminModel: class {
    group = new THREE.Group();
    beams = new THREE.Group();
    setPose() {}
    setGuide() {}
    setHeight() {}
    update() {}
  },
}));
const { ThereminRuntime } = await import("./ThereminRuntime");

/** What a body's quick movement from the lowest note to the highest plays. */
function sweep(chords: boolean) {
  const performance = new Performance();
  const runtime = new ThereminRuntime({
    performance,
    scene: new THREE.Scene(),
    rig: { setVolume() {} },
    currentSettings: () => ({}),
  } as unknown as SceneAppContext);
  if (chords)
    performance.harmony = {
      notes: { root: 0, steps: [0, 4, 7] },
      handNote: null,
      shift: 0,
      limits: { top: 91, leap: 1 },
      height: null,
      leadSilent: false,
      fullVolume: true,
    };
  const camera = new THREE.PerspectiveCamera();
  return [0, 1].map((height) => {
    performance.body = {
      height,
      volume: 1,
      shift: 0,
      muffled: 0,
      hands: [null, null],
      parts: null,
      sign: null,
    };
    for (let i = 0; i < 60; i++)
      runtime.frame(
        { performance, camera, time: 0, dt: 1 / 60 } as FrameContext,
        THEREMIN_DEFAULTS,
      );
    return Math.round(hzToMidi(performance.hz));
  });
}

test("over chords a quick movement stays within an octave; the theremin alone goes all the way", () => {
  expect(sweep(true)).toEqual([48, 60]);
  expect(sweep(false)).toEqual([48, 84]);
});
