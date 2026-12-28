import { expect, test } from "bun:test";
import type { FrameContext, SceneAppContext } from "@/core/apps/types";
import { KeyBus } from "@/core/performance/KeyBus";
import { Performance } from "@/core/performance/Performance";
import type { BodyParts, Hand, HandRole, Vec3 } from "@/core/performance/types";
import { closedHand } from "./closedHand.testing";
import { chordsLink } from "./chordsLink";
import { ChordsRuntime } from "./ChordsRuntime";
import {
  CHORD_FORMAT_IDS,
  CHORD_SCALE_IDS,
  CHORD_SCALES,
  chordRoot,
  chordSteps,
  varyNote,
  voiceChord,
} from "./harmony";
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
  performance.body = {
    height: 0.55,
    volume: 0.6,
    shift: 0,
    muffled: 0,
    hands: [null, null],
    parts: null,
    sign: null,
  };
  performance.reach = 0.6;
  let time = 0;
  const play = (hands: Hand[], seconds = 0.3) => {
    performance.setHands(hands);
    for (const end = time + seconds; time < end; time += 1 / 60)
      runtime.frame({ performance, time, dt: 1 / 60 } as FrameContext, s);
    return runtime["player"].degree;
  };
  const notes = (source: string) => [...(held.get(source) ?? [])].sort((a, b) => a - b);
  return { play, notes, performance, set: s };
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

const REST: BodyParts = { head: 0, lean: 0, elbows: [0, 0], knee: null };
/** Pitches of C major, and of C minor. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

test("each part of a body varies its own note, in the scale, and gives it back", () => {
  const { play, notes, performance } = rig();
  const pose = (parts: Partial<BodyParts>) => {
    performance.body = { ...performance.body!, parts: { ...REST, ...parts } };
    play([]);
    const chord = notes("chord");
    expect(chord.every((n) => MAJOR.includes(n % 12))).toBe(true);
    return chord;
  };
  const rest = pose({});
  const left = pose({ elbows: [1, 0] });
  const right = pose({ elbows: [0, 1] });
  const further = pose({ elbows: [0, 2] });
  // One note of the chord is another one, and the bass stays.
  for (const chord of [left, right, further]) {
    expect(chord[0]).toBe(rest[0]);
    expect(chord.filter((n) => !rest.includes(n))).toHaveLength(1);
  }
  expect(new Set([left, right, further].map(String)).size).toBe(3);
  expect(pose({ knee: "left" }).map((n) => n % 12)[0]).toBe(4);
  expect(pose({ knee: "right" }).map((n) => n % 12)[0]).toBe(7);
  expect(Math.max(...pose({ lean: 1 }))).toBeGreaterThan(Math.max(...rest));
  expect(Math.max(...pose({ lean: -1 }))).toBeLessThan(Math.max(...rest));
  expect(pose({ head: 1 })).toEqual(rest);
  expect(performance.harmony!.shift).toBe(1);
  expect(pose({})).toEqual(rest);
});

test("the parts of a body do nothing when that is switched off", () => {
  const { play, notes, performance } = rig({ chordsParts: false });
  play([]);
  const rest = notes("chord");
  performance.body = {
    ...performance.body!,
    parts: { head: 1, lean: 2, elbows: [1, 2], knee: "left" },
  };
  play([]);
  expect(notes("chord")).toEqual(rest);
  expect(performance.harmony!.shift).toBe(0);
});

test("signs change the scale of everything that plays, until another one is set", () => {
  const { play, notes, performance, set } = rig({ chordsLead: "scale", chordsGesture: "fist" });
  const steps = () => performance.harmony!.notes!.steps;
  play([]);
  expect(steps()).toEqual(MAJOR);
  // A thumb sign of either hand, which is no fist that asks for the next chord.
  expect(play([closedHand("down", "pitch")], 1)).toBe(0);
  expect(steps()).toEqual(MINOR);
  expect(notes("chord").every((n) => MINOR.includes(n % 12))).toBe(true);
  play([closedHand("side", "volume")], 1);
  expect(steps()).toEqual([0, 2, 3, 5, 7, 8, 11]);
  // The arms can do it too.
  performance.body = { ...performance.body!, sign: "major" };
  play([], 1);
  expect(steps()).toEqual(MAJOR);
  performance.body = { ...performance.body!, sign: "minor" };
  play([], 1);
  expect(steps()).toEqual(MINOR);
  set.chordsScale = "lydian";
  play([], 1);
  expect(steps()).toEqual([0, 2, 4, 6, 7, 9, 11]);
});

test("a new scale waits for the grid like a new chord", () => {
  const { play, performance } = rig({ chordsLead: "scale", chordsTiming: "bar" });
  play([], 0.1);
  performance.body = { ...performance.body!, sign: "minor" };
  play([], 1);
  expect(performance.harmony!.notes!.steps).toEqual(MAJOR);
  play([], 2.5);
  expect(performance.harmony!.notes!.steps).toEqual(MINOR);
});

test("a part of a body is heard in every chord, two steps more than one, and never beside a note", () => {
  for (const scale of CHORD_SCALE_IDS)
    for (const format of CHORD_FORMAT_IDS)
      for (let degree = 0; degree < 7; degree++) {
        const key = { root: 2, scale };
        const steps = chordSteps(degree, key, format);
        const chord = voiceChord(chordRoot(degree, key), steps, [], 1);
        for (const i of [1, 2]) {
          const [one, two] = [1, 2].map((by) => varyNote(chord, i, by, key, 91));
          expect(one[i]).toBeGreaterThan(chord[i]);
          expect(two[i]).toBeGreaterThan(one[i]);
          for (const varied of [one, two]) {
            expect(CHORD_SCALES[scale]).toContain((varied[i] - key.root + 12) % 12);
            varied.forEach((n, j) => {
              if (j !== i) expect(Math.abs(n - varied[i])).toBeGreaterThan(1);
            });
          }
        }
      }
});
