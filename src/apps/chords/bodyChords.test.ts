import { expect, test } from "bun:test";
import type { FrameContext, SceneAppContext } from "@/core/apps/types";
import { KeyBus } from "@/core/performance/KeyBus";
import { Performance } from "@/core/performance/Performance";
import type { Hand, HandRole, Vec3 } from "@/core/performance/types";
import { chordsLink } from "./chordsLink";
import { ChordsRuntime } from "./ChordsRuntime";
import { CHORDS_DEFAULTS, type ChordsSettings } from "./settings";

/** An upright hand far from the instrument, with these fingers bent. */
function hand(role: HandRole, bent: number[] = [], pinch = 0): Hand {
  const points: Vec3[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: -2.5 }));
  for (let f = 0; f < 4; f++) {
    const up = bent.includes(f) ? [0.09, 0.12, 0.11, 0.09] : [0.09, 0.12, 0.14, 0.16];
    up.forEach((y, i) => (points[5 + f * 4 + i] = { x: f * 0.02, y, z: -2.5 }));
  }
  return { role, points, pinch };
}

/** A body that plays chords at any time, so that nothing waits for a beat. */
function rig(settings: Partial<ChordsSettings> = {}) {
  const performance = new Performance();
  const keys = new KeyBus();
  const runtime = new ChordsRuntime({ performance, keys } as unknown as SceneAppContext);
  const s: ChordsSettings = {
    ...CHORDS_DEFAULTS,
    chordsOn: true,
    chordsTiming: "off",
    chordsMelodyTiming: "off",
    chordsProgression: "I V VI IV",
    chordsRiffs: false,
    ...settings,
  };
  const held = new Map<string, Set<number>>();
  const { on, off } = keys;
  keys.on = (note, velocity, source) => {
    held.set(source, (held.get(source) ?? new Set()).add(note));
    on.call(keys, note, velocity, source);
  };
  keys.off = (note, source) => {
    held.get(source)?.delete(note);
    off.call(keys, note, source);
  };
  performance.body = { height: 0.55, volume: 0.6, shift: 0, muffled: 0, hands: [null, null] };
  performance.reach = 0.6;
  let time = 0;
  const play = (hands: Hand[], seconds = 0.3) => {
    performance.setHands(hands);
    for (const end = time + seconds; time < end; time += 1 / 60)
      runtime.frame({ performance, time, dt: 1 / 60 } as FrameContext, s);
    return runtime["player"].degree;
  };
  const notes = (source: string) => [...(held.get(source) ?? [])].sort((a, b) => a - b);
  return { play, notes, performance };
}

test("a body plays a chord without hands, and a step brings the next", () => {
  const { play, notes } = rig();
  expect(play([])).toBe(0);
  expect(notes("chord").length).toBeGreaterThan(2);
  chordsLink.tapped = true;
  expect(play([])).toBe(4);
});

test("a pinch of a body's hand brings the next chord, once, also if the hand is lost in it", () => {
  const { play } = rig();
  expect(play([hand("pitch")])).toBe(0);
  expect(play([hand("pitch", [], 1)])).toBe(4);
  expect(play([])).toBe(4);
  expect(play([hand("pitch", [], 1)])).toBe(4);
  play([hand("pitch")]);
  expect(play([hand("pitch", [], 1)])).toBe(5);
});

test("a body's fingers bend the chord and play melodies while it plays the note", () => {
  const { play, notes, performance } = rig();
  play([hand("pitch"), hand("volume")]);
  const plain = notes("chord");
  expect(notes("melody")).toEqual([]);
  play([hand("pitch", [1]), hand("volume", [2])]);
  expect(notes("chord")).not.toEqual(plain);
  expect(notes("melody")).toHaveLength(1);
  expect(performance.reaching("pitch")).toBeUndefined();
  expect(performance.harmony!.shift).toBe(0);
  play([hand("pitch"), hand("volume")]);
  expect(notes("chord")).toEqual(plain);
  expect(notes("melody")).toEqual([]);
});

test("a body's height moves the notes of the chord when that is chosen", () => {
  const { play, notes, performance } = rig({ chordsHeight: "chord" });
  play([]);
  const middle = notes("chord");
  performance.body = { ...performance.body!, height: 0.9 };
  play([]);
  expect(Math.max(...notes("chord"))).toBeGreaterThan(Math.max(...middle));
});
